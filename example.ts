import { createPapersEngine } from "./src"
import { Effect } from "effect"

const engine = createPapersEngine({
  dbPath: "./example.db",
})

const program = Effect.gen(function* () {
  console.log("Running migrations...")
  yield* engine.migrate()

  console.log("\nSearching for papers on climate change...")
  const searchResult = yield* engine.search({
    query: "climate change mitigation strategies",
    fromYear: 2022,
    minCitations: 10,
    hasAbstract: true,
    perPage: 5,
  })

  console.log(`Found ${searchResult.meta.total} total papers`)
  console.log(`Showing first ${searchResult.papers.length}:\n`)

  for (const paper of searchResult.papers) {
    console.log(`- ${paper.title}`)
    console.log(`  Citations: ${paper.citedByCount}`)
    console.log(`  DOI: ${paper.doi ?? "N/A"}`)
    console.log()
  }

  console.log("Fetching and persisting papers...")
  const fetchResult = yield* engine.fetch({
    query: "renewable energy policy",
    fromYear: 2023,
    minCitations: 5,
    hasAbstract: true,
    maxPapers: 10,
  })

  console.log(`\nImported: ${fetchResult.imported}`)
  console.log(`Skipped (duplicates): ${fetchResult.skipped}`)

  const papers = yield* engine.list({ limit: 5 })
  console.log(`\nStored ${papers.length} papers:`)
  for (const paper of papers) {
    console.log(`- ${paper.title.slice(0, 60)}...`)
  }

  const total = yield* engine.count()
  console.log(`\nTotal papers in database: ${total}`)
})

Effect.runPromise(program)
  .then(() => {
    console.log("\nDone!")
    process.exit(0)
  })
  .catch((e) => {
    console.error("Error:", e)
    process.exit(1)
  })
