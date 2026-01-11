import type { OpenAlexWork } from "./types"
import type { PaperInput } from "../types/paper"

export function reconstructAbstract(invertedIndex: Record<string, number[]> | null): string {
  if (!invertedIndex) return ""

  const words: Array<[string, number]> = []

  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words.push([word, pos])
    }
  }

  words.sort((a, b) => a[1] - b[1])

  return words.map(([word]) => word).join(" ")
}

export function workToPaperInput(work: OpenAlexWork): PaperInput | null {
  const abstract = reconstructAbstract(work.abstract_inverted_index)

  if (!abstract) {
    return null
  }

  const openalexId = work.id.replace("https://openalex.org/", "")
  const doi = work.doi?.replace("https://doi.org/", "") || null

  const authors = work.authorships.map((a) => a.author.display_name)
  const oaPdfUrl = work.open_access?.oa_url || work.primary_location?.pdf_url || null

  const url =
    oaPdfUrl ||
    work.primary_location?.landing_page_url ||
    (doi ? `https://doi.org/${doi}` : null) ||
    `https://openalex.org/${openalexId}`

  return {
    openalexId,
    doi,
    title: work.title,
    authors,
    abstract,
    publishedDate: work.publication_date,
    publishedYear: work.publication_year,
    url,
    oaPdfUrl,
    citedByCount: work.cited_by_count,
    isOpenAccess: work.open_access?.is_oa ?? false,
    type: work.type,
    tags: [],
  }
}
