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
} from "./storage"
import type { ListOptions, CountOptions } from "./storage/repository"
import { searchWorks, fetchAllPapers } from "./openalex"
import type { OpenAlexConfig } from "./openalex"
import {
  writeReviewFile,
  moveReviewFile,
  listPendingReviewIds,
} from "./review"
import type { ReviewConfig } from "./review"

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
  }

  return engine
}
