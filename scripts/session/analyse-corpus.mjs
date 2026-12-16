/**
 * PURPOSE
 *   Cut the behavioural, cost and batching-baseline numbers out of the session corpus in one
 *   deterministic pass, so every finding can be re-derived by a command rather than asserted.
 * INPUTS
 *   --corpus <file>    corpus JSON from extract-corpus.mjs (default .cache/session-analysis/corpus.json).
 *   --json <file>      write the full result object there as well as printing it.
 *   --analysis <file>  Analysis Record joined by the batching section (default docs/analysis/harness-workflow.json).
 *   --events <file>    board ledger joined by the batching section (default state/events.jsonl).
 *   Paths resolve against the working directory; this tool never touches raw session logs or state.
 * OUTPUTS
 *   JSON on stdout (and at --json): structure, framing, effort, recovery, rework, delegation, cost,
 *   dominance and batching (the two PLAN 1.4 metrics with their definitions and corpus scope).
 *   A missing corpus exits 2; a corpus with no top-level sessions prints zeroed sections, exit 0.
 * KEYWORDS behaviour signals, task framing, verification, churn, cost, batching baseline, corpus analysis
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { buildEarlySections } from '../lib/session/analysis-structure.mjs'
import { buildResult } from '../lib/session/analysis-cost.mjs'
import { buildBatching } from '../lib/session/analysis-batching.mjs'

const argv = process.argv.slice(2)
const argOf = (flag, fallback) => {
  const i = argv.indexOf(flag)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
}
const corpusPath = resolve(argOf('--corpus', '.cache/session-analysis/corpus.json'))
const jsonPath = argOf('--json', '')
const analysisPath = resolve(argOf('--analysis', 'docs/analysis/harness-workflow.json'))
const eventsPath = resolve(argOf('--events', 'state/events.jsonl'))

let corpus
try {
  corpus = JSON.parse(readFileSync(corpusPath, 'utf8'))
} catch (error) {
  process.stderr.write(`analyse-corpus: cannot read corpus at ${corpusPath}: ${error?.message ?? error}\n`)
  process.exit(2)
}

const { sessions, top, structure, framing, effort, recovery, delegation } = buildEarlySections(corpus)
const result = buildResult({ corpus, corpusPath, sessions, top, structure, framing, effort, recovery, delegation })
result.batching = buildBatching({ sessions, structure, analysisPath, eventsPath })

if (jsonPath) {
  if (!existsSync(dirname(resolve(jsonPath)))) mkdirSync(dirname(resolve(jsonPath)), { recursive: true })
  writeFileSync(resolve(jsonPath), JSON.stringify(result, null, 2))
}
process.stdout.write(JSON.stringify(result, null, 2) + '\n')
