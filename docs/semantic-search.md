# Semantic Search

Find papers by meaning, not just keywords. Uses AI embeddings to understand what papers are actually about.

## How It Works

1. Each paper's abstract gets converted to a 384-dimensional vector
2. Your search query also becomes a vector
3. Papers closest to your query (by cosine similarity) are returned

All processing happens locally using the `all-MiniLM-L6-v2` model.

## Generate Embeddings

Before searching, papers need embeddings:

```typescript
const program = Effect.gen(function* () {
  // Embed all papers that don't have embeddings yet
  const result = yield* engine.embedAll()
  console.log(`Embedded ${result.embedded} papers`)
})
```

First run downloads the model (~23MB) to `~/.get-papers/models/`.

You can also embed a single paper:

```typescript
yield* engine.embed("paper-id")
```

## Search by Query

Find papers similar to a natural language question:

```typescript
const program = Effect.gen(function* () {
  const results = yield* engine.similar("machine learning for drug discovery", {
    limit: 10,
    minScore: 0.5,
  })

  for (const { paper, similarity } of results) {
    console.log(`${paper.title} (${similarity.toFixed(2)})`)
  }
})
```

## Find Related Papers

Given one paper, find others like it:

```typescript
const program = Effect.gen(function* () {
  const related = yield* engine.similarTo("paper-id", { limit: 5 })

  for (const { paper, similarity } of related) {
    console.log(`${paper.title} (${similarity.toFixed(2)})`)
  }
})
```

## Options

| Option | Default | Description |
|--------|---------|-------------|
| `limit` | 10 | Maximum results to return |
| `minScore` | 0.3 | Minimum similarity (0-1) |
| `status` | all | Filter by paper status |

## Tips

- Higher `minScore` = more relevant but fewer results
- Embeddings persist in the database, so you only generate once
- Works best with papers that have abstracts
- Model is ~23MB and caches locally after first download
