import { Data } from "effect"

export class PapersEngineError extends Data.TaggedError("PapersEngineError")<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class OpenAlexError extends Data.TaggedError("OpenAlexError")<{
  readonly operation: string
  readonly statusCode?: number
  readonly cause: unknown
}> {}

export class ReviewError extends Data.TaggedError("ReviewError")<{
  readonly operation: string
  readonly paperId?: string
  readonly cause: unknown
}> {}

export class PaperNotFoundError extends Data.TaggedError("PaperNotFoundError")<{
  readonly id: string
}> {}

export { StorageError } from "../storage/client"
