# Working with Data

## Listing Papers

```typescript
// Get all papers (default limit: 50)
const papers = yield* engine.list()

// With options
const papers = yield* engine.list({
  limit: 100,
  offset: 0,
  orderBy: "cited_by_count",  // "created_at" | "cited_by_count" | "published_year"
  orderDir: "desc",           // "asc" | "desc"
})
```

## Paper Fields

Each paper has:

```typescript
{
  id: "uuid",                    // Internal ID
  openalexId: "W1234567890",     // OpenAlex ID
  doi: "10.1234/example",        // DOI (may be null)
  title: "Paper Title",
  authors: ["Author One", "Author Two"],
  abstract: "Full abstract text...",
  publishedDate: "2023-06-15",
  publishedYear: 2023,
  url: "https://...",            // Best available URL
  oaPdfUrl: "https://...",       // Open access PDF (may be null)
  citedByCount: 42,
  isOpenAccess: true,
  type: "article",               // article, review, preprint, etc.
  tags: [],
  status: "active",
  createdAt: "2024-01-15T10:30:00Z",
  updatedAt: "2024-01-15T10:30:00Z",
}
```

## Counting Papers

```typescript
const total = yield* engine.count()
console.log(`Total papers: ${total}`)
```

## Getting a Single Paper

```typescript
const paper = yield* engine.get("paper-uuid-here")
if (paper) {
  console.log(paper.title)
}
```

## Deleting Papers

```typescript
yield* engine.delete("paper-uuid-here")
```

## Accessing the Database Directly

The database is standard SQLite. You can:

1. Open with any SQLite tool (DB Browser, TablePlus, DBeaver, etc.)
2. Query with SQL:

```sql
SELECT title, cited_by_count, published_year
FROM papers
WHERE cited_by_count > 100
ORDER BY cited_by_count DESC
LIMIT 20;
```

3. Export to CSV:

```bash
sqlite3 papers.db -header -csv "SELECT * FROM papers" > papers.csv
```

## Example: Export Top Papers

```typescript
import { createPapersEngine } from "get-papers-engine"
import { Effect } from "effect"

const engine = createPapersEngine({ dbPath: "./papers.db" })

const program = Effect.gen(function* () {
  const topPapers = yield* engine.list({
    orderBy: "cited_by_count",
    orderDir: "desc",
    limit: 100,
  })

  // Create CSV
  const csv = [
    "Title,Authors,Year,Citations,DOI",
    ...topPapers.map(p =>
      `"${p.title}","${p.authors.join("; ")}",${p.publishedYear},${p.citedByCount},"${p.doi || ""}"`
    )
  ].join("\n")

  await Bun.write("top-papers.csv", csv)
  console.log("Exported to top-papers.csv")
})

Effect.runPromise(program)
```
