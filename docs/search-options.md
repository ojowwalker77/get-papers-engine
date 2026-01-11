# Search Options

## Basic Search

```typescript
yield* engine.fetch({
  query: "machine learning",
})
```

## All Options

| Option | Type | Description |
|--------|------|-------------|
| `query` | string | Search terms (required) |
| `fromYear` | number | Minimum publication year |
| `minCitations` | number | Minimum citation count |
| `maxPapers` | number | Maximum papers to fetch (default: 100) |
| `hasAbstract` | boolean | Only papers with abstracts |
| `language` | string | Language code (e.g., "en", "es", "zh") |
| `filter` | string | Raw OpenAlex filter string |

## Examples

### Recent highly-cited papers

```typescript
yield* engine.fetch({
  query: "CRISPR gene editing",
  fromYear: 2022,
  minCitations: 50,
  maxPapers: 100,
})
```

### English papers with abstracts only

```typescript
yield* engine.fetch({
  query: "renewable energy storage",
  hasAbstract: true,
  language: "en",
  maxPapers: 200,
})
```

### Using OpenAlex filters directly

```typescript
yield* engine.fetch({
  query: "climate change",
  filter: "type:article,is_oa:true",
})
```

See [OpenAlex filter documentation](https://docs.openalex.org/api-entities/works/filter-works) for all filter options.

## Search vs Fetch

- `engine.search()` - Returns papers without saving to database
- `engine.fetch()` - Saves papers to database (with deduplication)

```typescript
// Preview results first
const preview = yield* engine.search({
  query: "quantum computing",
  perPage: 10,
})
console.log(`Found ${preview.meta.total} papers`)

// Then fetch and save
const result = yield* engine.fetch({
  query: "quantum computing",
  maxPapers: 500,
})
```

## Rate Limits

OpenAlex allows ~10 requests/second. This library automatically:
- Adds 100ms delay between requests
- Handles pagination automatically
- Fetches up to 100 papers per request

For better rate limits, add your email:

```typescript
const engine = createPapersEngine({
  dbPath: "./papers.db",
  openalex: { email: "your@email.edu" },
})
```
