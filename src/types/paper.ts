export type PaperStatus = "pending_review" | "approved" | "rejected" | "active"

export interface Paper {
  id: string
  openalexId: string
  doi: string | null
  title: string
  authors: string[]
  abstract: string
  abstractEmbedding: Float32Array | null
  publishedDate: string | null
  publishedYear: number | null
  url: string
  oaPdfUrl: string | null
  citedByCount: number
  isOpenAccess: boolean
  type: string
  tags: string[]
  status: PaperStatus
  reviewNotes: string | null
  createdAt: string
  updatedAt: string
}

export interface PaperInput {
  openalexId: string
  doi?: string | null
  title: string
  authors: string[]
  abstract: string
  publishedDate?: string | null
  publishedYear?: number | null
  url: string
  oaPdfUrl?: string | null
  citedByCount?: number
  isOpenAccess?: boolean
  type?: string
  tags?: string[]
}

export interface SearchOptions {
  query: string
  filter?: string
  perPage?: number
  page?: number
  sort?: "cited_by_count:desc" | "publication_date:desc" | "relevance"
  fromYear?: number
  minCitations?: number
  hasAbstract?: boolean
  language?: string
}

export interface SearchResult {
  papers: PaperInput[]
  meta: {
    total: number
    page: number
    perPage: number
    hasMore: boolean
  }
}

export interface FetchResult {
  imported: number
  skipped: number
  total: number
  papers: Array<{ id: string; status: "imported" | "duplicate" | "skipped" }>
}
