export { createPapersEngine } from "./engine"
export type { PapersEngine, SemanticSearchOptions, EmbedResult } from "./engine"
export type { PapersEngineConfig } from "./config"

export type {
  Paper,
  PaperInput,
  PaperStatus,
  SearchOptions,
  SearchResult,
  FetchResult,
} from "./types/paper"

export {
  PapersEngineError,
  OpenAlexError,
  StorageError,
  ReviewError,
  PaperNotFoundError,
} from "./types/errors"

export {
  DbClient,
  makeStorageLayer,
  makeStorageClient,
} from "./storage"
export type { StorageClient, SimilarPaperResult } from "./storage"

export {
  searchWorks,
  fetchAllPapers,
  reconstructAbstract,
  workToPaperInput,
} from "./openalex"
export type { OpenAlexWork, OpenAlexConfig } from "./openalex"

export {
  getEmbedding,
  getEmbeddings,
  cosineSimilarity,
  embeddingToBuffer,
  bufferToEmbedding,
  EmbeddingError,
  EMBEDDING_DIM,
} from "./embeddings"
