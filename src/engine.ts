import { Effect } from "effect"
import type { PapersEngineConfig } from "./config"
import type {
  Paper,
  PaperStatus,
  SearchOptions,
  SearchResult,
  FetchResult,
} from "./types/paper"
import { PaperNotFoundError, ReviewError, OpenAlexError } from "./types/errors"
import { StorageError } from "./storage/client"
import {
  makeStorageLayer,
  runMigrations,
  createPaper,
  getPaper,
  listPapers,
  countPapers,
  deletePaper,
  updatePaperStatus,
  paperExists,
  updatePaperEmbedding,
  getPapersWithoutEmbeddings,
  searchSimilarPapers,
} from "./storage"
import type { ListOptions, CountOptions, SimilarPaperResult } from "./storage/repository"
import { searchWorks, fetchAllPapers } from "./openalex"
import type { OpenAlexConfig } from "./openalex"
import {
  writeReviewFile,
  moveReviewFile,
  listPendingReviewIds,
} from "./review"
import type { ReviewConfig } from "./review"
import { getEmbedding, EmbeddingError } from "./embeddings"

export interface SemanticSearchOptions {
  limit?: number
  minScore?: number
  status?: PaperStatus
}

export interface EmbedResult {
  embedded: number
  failed: number
}

export interface PapersEngine {
  search: (options: SearchOptions) => Effect.Effect<SearchResult, OpenAlexError>
  fetch: (
    options: SearchOptions & { maxPapers?: number }
  ) => Effect.Effect<FetchResult, OpenAlexError | StorageError | ReviewError>
  get: (id: string) => Effect.Effect<Paper | null, StorageError>
  list: (options?: ListOptions) => Effect.Effect<Paper[], StorageError>
  count: (options?: CountOptions) => Effect.Effect<number, StorageError>
  delete: (id: string) => Effect.Effect<boolean, StorageError>
  migrate: () => Effect.Effect<void, StorageError>
  approve: (id: string) => Effect.Effect<void, ReviewError | PaperNotFoundError | StorageError>
  reject: (
    id: string,
    reason: string
  ) => Effect.Effect<void, ReviewError | PaperNotFoundError | StorageError>
  listPendingReviews: () => Effect.Effect<string[], ReviewError>
  embed: (id: string) => Effect.Effect<void, StorageError | EmbeddingError | PaperNotFoundError>
  embedAll: (batchSize?: number) => Effect.Effect<EmbedResult, StorageError | EmbeddingError>
  similar: (
    query: string,
    options?: SemanticSearchOptions
  ) => Effect.Effect<SimilarPaperResult[], StorageError | EmbeddingError>
  similarTo: (
    paperId: string,
    options?: SemanticSearchOptions
  ) => Effect.Effect<SimilarPaperResult[], StorageError | EmbeddingError | PaperNotFoundError>
}

export function createPapersEngine(config: PapersEngineConfig = {}): PapersEngine {
  const storageLayer = makeStorageLayer(config.dbPath)

  const openalexConfig: OpenAlexConfig = {
    email: config.openalex?.email,
  }

  const reviewConfig: ReviewConfig = {
    enabled: config.review?.enabled ?? false,
    directory: config.review?.directory,
  }

  const engine: PapersEngine = {
    search: (options) => searchWorks(options, openalexConfig),

    fetch: (options) =>
      Effect.gen(function* () {
        const { papers, total } = yield* fetchAllPapers(options, openalexConfig)

        const results: FetchResult["papers"] = []
        let imported = 0
        let skipped = 0

        for (const paper of papers) {
          const exists = yield* paperExists(paper.openalexId, paper.doi)

          if (exists) {
            results.push({ id: paper.openalexId, status: "duplicate" })
            skipped++
            continue
          }

          const status: PaperStatus = reviewConfig.enabled ? "pending_review" : "active"

          const { id } = yield* createPaper(paper, status)

          if (reviewConfig.enabled) {
            yield* writeReviewFile(
              {
                id,
                openalexId: paper.openalexId,
                doi: paper.doi ?? null,
                title: paper.title,
                authors: paper.authors,
                abstract: paper.abstract,
                publishedDate: paper.publishedDate ?? null,
                url: paper.url,
                oaPdfUrl: paper.oaPdfUrl ?? null,
                citedByCount: paper.citedByCount ?? 0,
                tags: paper.tags ?? [],
              },
              reviewConfig
            )
          }

          results.push({ id, status: "imported" })
          imported++
        }

        return {
          imported,
          skipped,
          total,
          papers: results,
        }
      }).pipe(Effect.provide(storageLayer)),

    get: (id) => getPaper(id).pipe(Effect.provide(storageLayer)),

    list: (options) => listPapers(options).pipe(Effect.provide(storageLayer)),

    count: (options) => countPapers(options).pipe(Effect.provide(storageLayer)),

    delete: (id) => deletePaper(id).pipe(Effect.provide(storageLayer)),

    migrate: () => runMigrations.pipe(Effect.provide(storageLayer)),

    approve: (id) =>
      Effect.gen(function* () {
        if (!reviewConfig.enabled) {
          return yield* Effect.fail(
            new ReviewError({
              operation: "approve",
              paperId: id,
              cause: "Review workflow is not enabled",
            })
          )
        }

        const paper = yield* getPaper(id)
        if (!paper) {
          return yield* Effect.fail(new PaperNotFoundError({ id }))
        }

        yield* updatePaperStatus(id, "approved")
        yield* moveReviewFile(id, "approved", reviewConfig)
      }).pipe(Effect.provide(storageLayer)),

    reject: (id, reason) =>
      Effect.gen(function* () {
        if (!reviewConfig.enabled) {
          return yield* Effect.fail(
            new ReviewError({
              operation: "reject",
              paperId: id,
              cause: "Review workflow is not enabled",
            })
          )
        }

        const paper = yield* getPaper(id)
        if (!paper) {
          return yield* Effect.fail(new PaperNotFoundError({ id }))
        }

        yield* updatePaperStatus(id, "rejected", reason)
        yield* moveReviewFile(id, "rejected", reviewConfig)
      }).pipe(Effect.provide(storageLayer)),

    listPendingReviews: () => listPendingReviewIds(reviewConfig),

    embed: (id) =>
      Effect.gen(function* () {
        const paper = yield* getPaper(id)
        if (!paper) {
          return yield* Effect.fail(new PaperNotFoundError({ id }))
        }

        const text = paper.abstract || paper.title
        const embedding = yield* getEmbedding(text)
        yield* updatePaperEmbedding(id, embedding)
      }).pipe(Effect.provide(storageLayer)),

    embedAll: (batchSize = 100) =>
      Effect.gen(function* () {
        let embedded = 0
        let failed = 0

        let papers = yield* getPapersWithoutEmbeddings(batchSize)

        while (papers.length > 0) {
          for (const paper of papers) {
            const text = paper.abstract || paper.title
            const result = yield* Effect.either(getEmbedding(text))

            if (result._tag === "Right") {
              yield* updatePaperEmbedding(paper.id, result.right)
              embedded++
            } else {
              failed++
            }
          }

          papers = yield* getPapersWithoutEmbeddings(batchSize)
        }

        return { embedded, failed }
      }).pipe(Effect.provide(storageLayer)),

    similar: (query, options = {}) =>
      Effect.gen(function* () {
        const queryEmbedding = yield* getEmbedding(query)
        return yield* searchSimilarPapers(queryEmbedding, options)
      }).pipe(Effect.provide(storageLayer)),

    similarTo: (paperId, options = {}) =>
      Effect.gen(function* () {
        const paper = yield* getPaper(paperId)
        if (!paper) {
          return yield* Effect.fail(new PaperNotFoundError({ id: paperId }))
        }

        if (!paper.abstractEmbedding) {
          const text = paper.abstract || paper.title
          const embedding = yield* getEmbedding(text)
          yield* updatePaperEmbedding(paperId, embedding)
          return yield* searchSimilarPapers(embedding, options)
        }

        return yield* searchSimilarPapers(paper.abstractEmbedding, options)
      }).pipe(Effect.provide(storageLayer)),
  }

  return engine
}
