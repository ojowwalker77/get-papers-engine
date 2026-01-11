export interface PapersEngineConfig {
  dbPath?: string
  openalex?: {
    email?: string
  }
  review?: {
    enabled: boolean
    directory?: string
  }
}
