import { Effect } from "effect"
import { DbClient } from "./client"
import type { Paper, PaperInput, PaperStatus } from "../types/paper"
import { cosineSimilarity, bufferToEmbedding, embeddingToBuffer } from "../embeddings"

interface PaperRow {
  id: string
  openalex_id: string
  doi: string | null
  title: string
  authors: string
  abstract: string
  abstract_embedding: Buffer | null
  published_date: string | null
  published_year: number | null
  url: string
  oa_pdf_url: string | null
  cited_by_count: number
  is_open_access: number
  type: string
  tags: string
  status: string
  review_notes: string | null
  created_at: string
  updated_at: string
}

const rowToPaper = (row: PaperRow): Paper => ({
  id: row.id,
  openalexId: row.openalex_id,
  doi: row.doi,
  title: row.title,
  authors: JSON.parse(row.authors) as string[],
  abstract: row.abstract,
  abstractEmbedding: row.abstract_embedding ? bufferToEmbedding(row.abstract_embedding) : null,
  publishedDate: row.published_date,
  publishedYear: row.published_year,
  url: row.url,
  oaPdfUrl: row.oa_pdf_url,
  citedByCount: row.cited_by_count,
  isOpenAccess: row.is_open_access === 1,
  type: row.type,
  tags: JSON.parse(row.tags) as string[],
  status: row.status as PaperStatus,
  reviewNotes: row.review_notes,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

export const createPaper = (input: PaperInput, status: PaperStatus = "active") =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const id = crypto.randomUUID()
    const now = new Date().toISOString()

    yield* db.run(
      `INSERT INTO papers (
        id, openalex_id, doi, title, authors, abstract,
        published_date, published_year, url, oa_pdf_url,
        cited_by_count, is_open_access, type, tags, status,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.openalexId,
        input.doi ?? null,
        input.title,
        JSON.stringify(input.authors),
        input.abstract,
        input.publishedDate ?? null,
        input.publishedYear ?? null,
        input.url,
        input.oaPdfUrl ?? null,
        input.citedByCount ?? 0,
        input.isOpenAccess ? 1 : 0,
        input.type ?? "article",
        JSON.stringify(input.tags ?? []),
        status,
        now,
        now,
      ]
    )

    return { id }
  })

export const getPaper = (id: string) =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const row = yield* db.queryOne<PaperRow>("SELECT * FROM papers WHERE id = ?", [id])
    return row ? rowToPaper(row) : null
  })

export const getPaperByOpenAlexId = (openalexId: string) =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const row = yield* db.queryOne<PaperRow>(
      "SELECT * FROM papers WHERE openalex_id = ?",
      [openalexId]
    )
    return row ? rowToPaper(row) : null
  })

export const getPaperByDoi = (doi: string) =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const row = yield* db.queryOne<PaperRow>("SELECT * FROM papers WHERE doi = ?", [doi])
    return row ? rowToPaper(row) : null
  })

export interface ListOptions {
  status?: PaperStatus
  limit?: number
  offset?: number
  orderBy?: "created_at" | "cited_by_count" | "published_year"
  orderDir?: "asc" | "desc"
}

export const listPapers = (options: ListOptions = {}) =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const {
      status,
      limit = 50,
      offset = 0,
      orderBy = "created_at",
      orderDir = "desc",
    } = options

    const columnMap: Record<string, string> = {
      created_at: "created_at",
      cited_by_count: "cited_by_count",
      published_year: "published_year",
    }
    const column = columnMap[orderBy] ?? "created_at"

    const where = status ? "WHERE status = ?" : ""
    const params = status ? [status, limit, offset] : [limit, offset]

    const rows = yield* db.query<PaperRow>(
      `SELECT * FROM papers ${where}
       ORDER BY ${column} ${orderDir.toUpperCase()}
       LIMIT ? OFFSET ?`,
      params
    )

    return rows.map(rowToPaper)
  })

export interface CountOptions {
  status?: PaperStatus
}

export const countPapers = (options: CountOptions = {}) =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const { status } = options

    const where = status ? "WHERE status = ?" : ""
    const params = status ? [status] : []

    const result = yield* db.queryOne<{ count: number }>(
      `SELECT COUNT(*) as count FROM papers ${where}`,
      params
    )

    return result?.count ?? 0
  })

export const deletePaper = (id: string) =>
  Effect.gen(function* () {
    const db = yield* DbClient
    yield* db.run("DELETE FROM papers WHERE id = ?", [id])
    return true
  })

export const updatePaperStatus = (id: string, status: PaperStatus, notes?: string) =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const now = new Date().toISOString()

    yield* db.run(
      `UPDATE papers SET status = ?, review_notes = ?, updated_at = ? WHERE id = ?`,
      [status, notes ?? null, now, id]
    )
  })

export const paperExists = (openalexId: string, doi?: string | null) =>
  Effect.gen(function* () {
    const db = yield* DbClient

    const byId = yield* db.queryOne<{ id: string }>(
      "SELECT id FROM papers WHERE openalex_id = ?",
      [openalexId]
    )
    if (byId) return true

    if (doi) {
      const byDoi = yield* db.queryOne<{ id: string }>(
        "SELECT id FROM papers WHERE doi = ?",
        [doi]
      )
      if (byDoi) return true
    }

    return false
  })

export const updatePaperEmbedding = (id: string, embedding: Float32Array) =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const now = new Date().toISOString()
    const buffer = embeddingToBuffer(embedding)

    yield* db.run(
      `UPDATE papers SET abstract_embedding = ?, updated_at = ? WHERE id = ?`,
      [buffer, now, id]
    )
  })

export const getPapersWithEmbeddings = () =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const rows = yield* db.query<PaperRow>(
      "SELECT * FROM papers WHERE abstract_embedding IS NOT NULL"
    )
    return rows.map(rowToPaper)
  })

export const getPapersWithoutEmbeddings = (limit: number = 100) =>
  Effect.gen(function* () {
    const db = yield* DbClient
    const rows = yield* db.query<PaperRow>(
      "SELECT * FROM papers WHERE abstract_embedding IS NULL LIMIT ?",
      [limit]
    )
    return rows.map(rowToPaper)
  })

export interface SimilarPaperResult {
  paper: Paper
  similarity: number
}

export const searchSimilarPapers = (
  queryEmbedding: Float32Array,
  options: { limit?: number; minScore?: number; status?: PaperStatus } = {}
) =>
  Effect.gen(function* () {
    const { limit = 10, minScore = 0.3, status } = options
    const db = yield* DbClient

    const where = status
      ? "WHERE abstract_embedding IS NOT NULL AND status = ?"
      : "WHERE abstract_embedding IS NOT NULL"
    const params = status ? [status] : []

    const rows = yield* db.query<PaperRow>(`SELECT * FROM papers ${where}`, params)

    const scored: SimilarPaperResult[] = []
    for (const row of rows) {
      if (!row.abstract_embedding) continue
      const embedding = bufferToEmbedding(row.abstract_embedding)
      const similarity = cosineSimilarity(queryEmbedding, embedding)
      if (similarity >= minScore) {
        scored.push({ paper: rowToPaper(row), similarity })
      }
    }

    scored.sort((a, b) => b.similarity - a.similarity)
    return scored.slice(0, limit)
  })
