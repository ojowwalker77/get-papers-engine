# Review Workflow

The optional review workflow lets you manually approve papers before adding them to your main database.

## Enable Review Mode

```typescript
const engine = createPapersEngine({
  dbPath: "./papers.db",
  review: { enabled: true },
})
```

## How It Works

1. When you fetch papers, they're saved with status `pending_review`
2. A markdown file is created for each paper in `~/.get-papers/review/pending/`
3. You review the files and decide to approve or reject
4. Approved papers get status `approved`, rejected get `rejected`

## Review Files

Each pending paper creates a file like `~/.get-papers/review/pending/{id}.md`:

```markdown
# Paper Review

ID: abc-123-def
OpenAlex: W1234567890
DOI: 10.1234/example

## Title
Machine Learning for Climate Prediction

## Authors
John Smith, Jane Doe

## Published
2023-06-15

## Citations
42

## Abstract

Full abstract text here...

---

## Review Actions

To approve: engine.approve("abc-123-def")
To reject: engine.reject("abc-123-def", "reason")
```

## Approving/Rejecting Papers

```typescript
// Approve a paper
yield* engine.approve("paper-id")

// Reject with reason
yield* engine.reject("paper-id", "Not relevant to research topic")
```

## List Pending Reviews

```typescript
const pendingIds = yield* engine.listPendingReviews()
console.log(`${pendingIds.length} papers awaiting review`)
```

## Custom Review Directory

```typescript
const engine = createPapersEngine({
  dbPath: "./papers.db",
  review: {
    enabled: true,
    directory: "./my-reviews",
  },
})
```

## Example: Batch Review Script

```typescript
import { createPapersEngine } from "get-papers-engine"
import { Effect } from "effect"

const engine = createPapersEngine({
  dbPath: "./papers.db",
  review: { enabled: true },
})

const program = Effect.gen(function* () {
  yield* engine.migrate()

  // Fetch papers for review
  yield* engine.fetch({
    query: "your topic",
    maxPapers: 50,
  })

  const pending = yield* engine.listPendingReviews()
  console.log(`Review files created: ${pending.length}`)
  console.log("Check ~/.get-papers/review/pending/")
})

Effect.runPromise(program)
```

After reviewing the markdown files, run another script to approve:

```typescript
const program = Effect.gen(function* () {
  // Approve specific papers
  yield* engine.approve("paper-id-1")
  yield* engine.approve("paper-id-2")

  // Reject others
  yield* engine.reject("paper-id-3", "Off topic")
})
```
