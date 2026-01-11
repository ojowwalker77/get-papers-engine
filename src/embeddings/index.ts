import { Effect, Data } from "effect"

export { cosineSimilarity, EMBEDDING_DIM, embeddingToBuffer, bufferToEmbedding } from "./utils"

export class EmbeddingError extends Data.TaggedError("EmbeddingError")<{
  readonly operation: string
  readonly cause: unknown
}> {}

export const getEmbedding = (text: string): Effect.Effect<Float32Array, EmbeddingError> =>
  Effect.tryPromise({
    try: async () => {
      const { getEmbeddingRaw } = await import("./local")
      return getEmbeddingRaw(text)
    },
    catch: (e) => new EmbeddingError({ operation: "getEmbedding", cause: e }),
  })

export const getEmbeddings = (texts: string[]): Effect.Effect<Float32Array[], EmbeddingError> =>
  Effect.tryPromise({
    try: async () => {
      const { getEmbeddingsRaw } = await import("./local")
      return getEmbeddingsRaw(texts)
    },
    catch: (e) => new EmbeddingError({ operation: "getEmbeddings", cause: e }),
  })

export interface SimilarityResult {
  id: string
  similarity: number
}

export const findSimilar = (
  queryEmbedding: Float32Array,
  embeddings: Array<{ id: string; embedding: Float32Array }>,
  options: { limit?: number; minScore?: number } = {}
): SimilarityResult[] => {
  const { limit = 10, minScore = 0.3 } = options

  const { cosineSimilarity } = require("./utils")

  const scored = embeddings
    .map(({ id, embedding }) => ({
      id,
      similarity: cosineSimilarity(queryEmbedding, embedding),
    }))
    .filter((r) => r.similarity >= minScore)
    .sort((a, b) => b.similarity - a.similarity)

  return scored.slice(0, limit)
}
