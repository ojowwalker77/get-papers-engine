export interface OpenAlexWork {
  id: string
  doi: string | null
  title: string
  abstract_inverted_index: Record<string, number[]> | null
  publication_date: string | null
  publication_year: number | null
  authorships: Array<{
    author: {
      id: string
      display_name: string
    }
    institutions: Array<{
      display_name: string
    }>
  }>
  primary_location?: {
    source?: {
      display_name: string
    }
    pdf_url?: string
    landing_page_url?: string
  }
  open_access?: {
    is_oa: boolean
    oa_url: string | null
  }
  cited_by_count: number
  concepts: Array<{
    id: string
    display_name: string
    level: number
    score: number
  }>
  type: string
  ids: {
    openalex: string
    doi?: string
    pmid?: string
  }
}

export interface OpenAlexResponse {
  meta: {
    count: number
    page: number
    per_page: number
  }
  results: OpenAlexWork[]
}

export interface OpenAlexConfig {
  email?: string
  rateLimitMs?: number
}
