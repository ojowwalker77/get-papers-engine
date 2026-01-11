import { Context, Effect, Layer, Data } from "effect"
import { Database, type SQLQueryBindings } from "bun:sqlite"
import { join, dirname } from "path"
import { existsSync, mkdirSync, readFileSync } from "fs"

type SqlParams = SQLQueryBindings[]

export class StorageError extends Data.TaggedError("StorageError")<{
  readonly operation: string
  readonly cause: unknown
}> {}

export interface StorageClient {
  readonly db: Database
  readonly query: <T>(sql: string, params?: SqlParams) => Effect.Effect<T[], StorageError>
  readonly queryOne: <T>(sql: string, params?: SqlParams) => Effect.Effect<T | null, StorageError>
  readonly run: (sql: string, params?: SqlParams) => Effect.Effect<void, StorageError>
  readonly transaction: <A, E>(effect: Effect.Effect<A, E>) => Effect.Effect<A, E | StorageError>
}

export class DbClient extends Context.Tag("DbClient")<DbClient, StorageClient>() {}

export const makeStorageClient = (dbPath?: string) =>
  Effect.gen(function* () {
    const actualPath = dbPath ?? ":memory:"

    if (actualPath !== ":memory:") {
      const dir = dirname(actualPath)
      yield* Effect.try({
        try: () => {
          if (!existsSync(dir)) {
            mkdirSync(dir, { recursive: true })
          }
        },
        catch: (e) => new StorageError({ operation: "mkdir", cause: e }),
      })
    }

    const db = yield* Effect.try({
      try: () => new Database(actualPath),
      catch: (e) => new StorageError({ operation: "connect", cause: e }),
    })

    yield* Effect.try({
      try: () => db.run("PRAGMA journal_mode = WAL"),
      catch: (e) => new StorageError({ operation: "pragma", cause: e }),
    })

    const client: StorageClient = {
      db,

      query: <T>(sql: string, params: SqlParams = []) =>
        Effect.try({
          try: () => db.query(sql).all(...params) as T[],
          catch: (e) => new StorageError({ operation: "query", cause: e }),
        }),

      queryOne: <T>(sql: string, params: SqlParams = []) =>
        Effect.try({
          try: () => db.query(sql).get(...params) as T | null,
          catch: (e) => new StorageError({ operation: "queryOne", cause: e }),
        }),

      run: (sql: string, params: SqlParams = []) =>
        Effect.try({
          try: () => {
            db.query(sql).run(...params)
          },
          catch: (e) => new StorageError({ operation: "run", cause: e }),
        }),

      transaction: <A, E>(effect: Effect.Effect<A, E>) =>
        Effect.acquireUseRelease(
          Effect.try({
            try: () => {
              db.run("BEGIN TRANSACTION")
              return db
            },
            catch: (e) => new StorageError({ operation: "begin", cause: e }),
          }),
          () => effect,
          (_, exit) =>
            Effect.sync(() => {
              try {
                if (exit._tag === "Success") {
                  db.run("COMMIT")
                } else {
                  db.run("ROLLBACK")
                }
              } catch {}
            })
        ),
    }

    return client
  })

export const makeStorageLayer = (dbPath?: string) =>
  Layer.effect(DbClient, makeStorageClient(dbPath))

export const runMigrations = Effect.gen(function* () {
  const client = yield* DbClient
  const schemaPath = join(import.meta.dir, "schema.sql")
  const schema = yield* Effect.try({
    try: () => readFileSync(schemaPath, "utf-8"),
    catch: (e) => new StorageError({ operation: "read schema", cause: e }),
  })
  yield* Effect.try({
    try: () => client.db.exec(schema),
    catch: (e) => new StorageError({ operation: "exec schema", cause: e }),
  })

  const columns = yield* Effect.try({
    try: () => client.db.query("PRAGMA table_info(papers)").all() as Array<{ name: string }>,
    catch: (e) => new StorageError({ operation: "pragma table_info", cause: e }),
  })

  const hasEmbedding = columns.some((col) => col.name === "abstract_embedding")
  if (!hasEmbedding) {
    yield* Effect.try({
      try: () => client.db.run("ALTER TABLE papers ADD COLUMN abstract_embedding BLOB"),
      catch: (e) => new StorageError({ operation: "add embedding column", cause: e }),
    })
  }
})
