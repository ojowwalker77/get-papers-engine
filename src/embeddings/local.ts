import { join } from "path"
import { homedir } from "os"

export { cosineSimilarity, EMBEDDING_DIM } from "./utils"

const MODEL_NAME = "Xenova/all-MiniLM-L6-v2"

const MODELS_DIR =
  process.env["GET_PAPERS_MODELS"] || join(homedir(), ".get-papers", "models")

let embedder: unknown = null
let loadingPromise: Promise<unknown> | null = null
let transformersError: string | null = null

async function loadEmbedder(): Promise<unknown> {
  if (embedder) return embedder
  if (transformersError) throw new Error(transformersError)
  if (loadingPromise) return loadingPromise

  try {
    const { pipeline, env } = await import("@xenova/transformers")

    env.localModelPath = MODELS_DIR
    env.cacheDir = MODELS_DIR
    env.allowRemoteModels = true

    loadingPromise = pipeline("feature-extraction", MODEL_NAME, {
      quantized: true,
    })

    embedder = await loadingPromise
    loadingPromise = null

    return embedder
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    transformersError = `Embeddings unavailable: ${msg}. Run 'bun install' with network access to fix.`
    throw new Error(transformersError)
  }
}

export async function getEmbeddingRaw(text: string): Promise<Float32Array> {
  const model = await loadEmbedder()

  const truncated = text.slice(0, 2000)

  const output = await (model as (text: string, options: { pooling: string; normalize: boolean }) => Promise<{ data: ArrayLike<number> }>)(truncated, {
    pooling: "mean",
    normalize: true,
  })

  return new Float32Array(output.data)
}

export async function getEmbeddingsRaw(texts: string[]): Promise<Float32Array[]> {
  const results: Float32Array[] = []

  for (const text of texts) {
    const embedding = await getEmbeddingRaw(text)
    results.push(embedding)
  }

  return results
}
