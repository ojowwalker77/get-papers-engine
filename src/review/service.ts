import { Effect } from "effect"
import { join } from "path"
import { homedir } from "os"
import { existsSync, mkdirSync, renameSync, readdirSync } from "fs"
import { ReviewError } from "../types/errors"

export interface ReviewConfig {
  enabled: boolean
  directory?: string
}

const DEFAULT_REVIEW_DIR = join(homedir(), ".get-papers", "review")

export const getReviewDirs = (config: ReviewConfig) => {
  const base = config.directory || DEFAULT_REVIEW_DIR
  return {
    base,
    pending: join(base, "pending"),
    approved: join(base, "approved"),
    rejected: join(base, "rejected"),
  }
}

export const ensureReviewDirs = (config: ReviewConfig) =>
  Effect.try({
    try: () => {
      const dirs = getReviewDirs(config)
      for (const dir of Object.values(dirs)) {
        if (!existsSync(dir)) {
          mkdirSync(dir, { recursive: true })
        }
      }
    },
    catch: (e) => new ReviewError({ operation: "ensureReviewDirs", cause: e }),
  })

export interface ReviewFileData {
  id: string
  openalexId: string
  doi: string | null
  title: string
  authors: string[]
  abstract: string
  publishedDate: string | null
  url: string
  oaPdfUrl: string | null
  citedByCount: number
  tags: string[]
}

export const writeReviewFile = (data: ReviewFileData, config: ReviewConfig) =>
  Effect.gen(function* () {
    yield* ensureReviewDirs(config)

    const dirs = getReviewDirs(config)

    const content = `# Paper Review

ID: ${data.id}
OpenAlex: ${data.openalexId}
DOI: ${data.doi ?? "N/A"}

## Title
${data.title}

## Authors
${data.authors.join(", ") || "Unknown"}

## Published
${data.publishedDate ?? "Unknown"}

## Citations
${data.citedByCount}

## URL
${data.url}

## Open Access PDF
${data.oaPdfUrl ?? "N/A"}

## Tags
${data.tags.join(", ") || "None"}

---

## Abstract

${data.abstract}

---

## Review Actions

To approve: engine.approve("${data.id}")
To reject: engine.reject("${data.id}", "reason")
`

    const filePath = join(dirs.pending, `${data.id}.md`)

    yield* Effect.tryPromise({
      try: () => Bun.write(filePath, content),
      catch: (e) => new ReviewError({ operation: "writeReviewFile", paperId: data.id, cause: e }),
    })

    return { filePath }
  })

export const moveReviewFile = (
  paperId: string,
  destination: "approved" | "rejected",
  config: ReviewConfig
) =>
  Effect.gen(function* () {
    const dirs = getReviewDirs(config)
    const srcPath = join(dirs.pending, `${paperId}.md`)
    const destDir = destination === "approved" ? dirs.approved : dirs.rejected
    const destPath = join(destDir, `${paperId}.md`)

    yield* Effect.try({
      try: () => {
        if (existsSync(srcPath)) {
          renameSync(srcPath, destPath)
        }
      },
      catch: (e) => new ReviewError({ operation: "moveReviewFile", paperId, cause: e }),
    })
  })

export const listPendingReviewIds = (config: ReviewConfig) =>
  Effect.gen(function* () {
    yield* ensureReviewDirs(config)

    const dirs = getReviewDirs(config)

    const files = yield* Effect.try({
      try: () => readdirSync(dirs.pending).filter((f) => f.endsWith(".md")),
      catch: (e) => new ReviewError({ operation: "listPendingReviews", cause: e }),
    })

    return files.map((f) => f.replace(".md", ""))
  })
