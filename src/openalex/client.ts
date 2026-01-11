import { Effect } from "effect"
import { OpenAlexError } from "../types/errors"
import { workToPaperInput } from "./transform"
import type { OpenAlexResponse, OpenAlexConfig } from "./types"
import type { SearchOptions, SearchResult, PaperInput } from "../types/paper"

const API_BASE = "https://api.openalex.org"
const DEFAULT_RATE_LIMIT_MS = 100

const delay = (ms: number) => Effect.promise(() => new Promise((r) => setTimeout(r, ms)))

function buildFilter(options: SearchOptions): string {
  const parts: string[] = []

  if (options.fromYear) {
    parts.push(`from_publication_date:${options.fromYear}-01-01`)
  }

  if (options.minCitations !== undefined) {
    parts.push(`cited_by_count:>${options.minCitations}`)
  }

  if (options.hasAbstract) {
    parts.push("has_abstract:true")
  }

  if (options.language) {
    parts.push(`language:${options.language}`)
  }

  if (options.filter) {
    parts.push(options.filter)
  }

  return parts.join(",")
}

export const searchWorks = (options: SearchOptions, config: OpenAlexConfig = {}) =>
  Effect.gen(function* () {
    const {
      query,
      perPage = 100,
      page = 1,
      sort = "cited_by_count:desc",
    } = options

    const rateLimitMs = config.rateLimitMs ?? DEFAULT_RATE_LIMIT_MS

    const params = new URLSearchParams({
      per_page: String(perPage),
      page: String(page),
      sort,
    })

    if (config.email) {
      params.set("mailto", config.email)
    }

    if (query) {
      params.set("search", query)
    }

    const filter = buildFilter(options)
    if (filter) {
      params.set("filter", filter)
    }

    yield* delay(rateLimitMs)

    const response = yield* Effect.tryPromise({
      try: () =>
        fetch(`${API_BASE}/works?${params}`, {
          headers: { Accept: "application/json" },
        }),
      catch: (e) => new OpenAlexError({ operation: "search", cause: e }),
    })

    if (!response.ok) {
      return yield* Effect.fail(
        new OpenAlexError({
          operation: "search",
          statusCode: response.status,
          cause: `HTTP ${response.status}`,
        })
      )
    }

    const data = (yield* Effect.tryPromise({
      try: () => response.json(),
      catch: (e) => new OpenAlexError({ operation: "search.json", cause: e }),
    })) as OpenAlexResponse

    const papers: PaperInput[] = []
    for (const work of data.results) {
      const paper = workToPaperInput(work)
      if (paper) {
        papers.push(paper)
      }
    }

    const result: SearchResult = {
      papers,
      meta: {
        total: data.meta.count,
        page: data.meta.page,
        perPage: data.meta.per_page,
        hasMore: data.meta.page * data.meta.per_page < data.meta.count,
      },
    }

    return result
  })

export const fetchAllPapers = (
  options: SearchOptions & { maxPapers?: number },
  config: OpenAlexConfig = {}
) =>
  Effect.gen(function* () {
    const { maxPapers = 100, ...searchOptions } = options

    const allPapers: PaperInput[] = []
    let page = 1
    let total = 0

    while (allPapers.length < maxPapers) {
      const result = yield* searchWorks(
        {
          ...searchOptions,
          perPage: Math.min(100, maxPapers - allPapers.length),
          page,
        },
        config
      )

      total = result.meta.total

      if (result.papers.length === 0) break

      allPapers.push(...result.papers)

      if (!result.meta.hasMore) break

      page++

      if (page > 100) break
    }

    return { papers: allPapers, total }
  })
