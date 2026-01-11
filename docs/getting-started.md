# Getting Started

## What You Need

1. **Bun** - A fast JavaScript runtime

```bash
curl -fsSL https://bun.sh/install | bash
```

2. **This repo**

```bash
git clone https://github.com/jowwalker77/get-papers-engine.git
cd get-papers-engine
bun install
```

## Your First Search

Create a file called `search.ts` in the project folder:

```typescript
import { createPapersEngine } from "./src"
import { Effect } from "effect"

const engine = createPapersEngine({
  dbPath: "./papers.db",
})

const program = Effect.gen(function* () {
  // Create database tables
  yield* engine.migrate()

  // Fetch papers
  const result = yield* engine.fetch({
    query: "machine learning healthcare",
    fromYear: 2022,
    maxPapers: 50,
  })

  console.log(`Downloaded ${result.imported} papers`)
  console.log(`Skipped ${result.skipped} duplicates`)

  // Show what we got
  const papers = yield* engine.list({ limit: 5 })
  for (const p of papers) {
    console.log(`\n${p.title}`)
    console.log(`Citations: ${p.citedByCount}`)
  }
})

Effect.runPromise(program)
```

Run it:

```bash
bun run search.ts
```

## What Just Happened?

1. Created a SQLite database (`papers.db`)
2. Searched OpenAlex for papers matching your query
3. Saved paper metadata to the database
4. Listed the top 5 papers

## View Your Data

Option 1: Use a SQLite viewer
- [DB Browser for SQLite](https://sqlitebrowser.org/) (free)
- [TablePlus](https://tableplus.com/) (free tier)

Option 2: Export to CSV
```bash
sqlite3 papers.db -header -csv "SELECT title, authors, cited_by_count FROM papers" > papers.csv
```

Option 3: Query in your script (see [Working with Data](./working-with-data.md))

## Understanding the Code

This library uses Effect.js for error handling. The pattern:

```typescript
const program = Effect.gen(function* () {
  // yield* runs an operation and returns the result
  const papers = yield* engine.list()

  // Regular JavaScript works normally
  console.log(papers.length)
})

// Actually run the program
Effect.runPromise(program)
```

Think of `yield*` as "await" but with better error handling.

## Next

- [Search Options](./search-options.md) - Refine your searches
- [Working with Data](./working-with-data.md) - Query and export
