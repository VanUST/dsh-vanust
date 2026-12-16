#!/usr/bin/env node
/**
 * PURPOSE
 *   PLAN.md and OWNER-ADDENDUM.md are prose, so the board cannot show what a wave contains and
 *   nobody can tell which row is still missing. This parser applies the plan's own grammar
 *   (PLAN.md Appendix A): it folds text for recognition (NFKC, the Cf strip, a confusable
 *   skeleton), reads waves, task rows, owner decisions from pipe tables and the addendum's E-rows,
 *   and gives every entity its verbatim quote and SHA-256 quote hash. What it cannot read is
 *   listed with its line instead of being guessed into an item.
 *
 * WHAT IT RECOGNISES
 *   Waves:  "### W0 — ..." in PLAN.md and "E-W1 — ..." in OWNER-ADDENDUM.md; an E-wave is also
 *           itemised, because the addendum has no separate row lines.
 *   Rows:   "**W2-T3 · Bundle freshness gate · BACKEND** — ..." and its variants
 *           "**W1-T6 · DOCS row**" and "**W12-T1**"; segments after the id are title, role and
 *           the optional class/chore attributes. A DOCS row names its seat in its own title
 *           (section 0.5 and section 5 of the plan call every such row a DOCS row).
 *   Fields: Objective / Scope / Non-scope / Accept / Oracle, plus Verification / Completion / Block triggers / Batch; SPEC headings carry architecture, data, contracts, invariants.
 *   Tables: every pipe table is recognised; a data row whose first cell is a D-label is an owner
 *           decision, every other data row is kept as a recognised table row with its quote.
 *   Addendum decisions: the E.1 block is a flattened table — "E-D1", the decision line, the
 *           recommendation line — and is read as a decision.
 *   Fenced code blocks are skipped line by line; the line number is kept for the report.
 *
 * FOLDING
 *   Appendix A: NFKC -> strip Cf -> confusable skeleton. The enumeration in Appendix A covers
 *   145 of the fixture's 149 Cf; the parser strips the whole Cf category so all 149 fold, and
 *   says so in "gaps". The repository has no committed table derived from Unicode confusables.txt
 *   (the fixture's gate); the script embeds a Cyrillic/Greek subset (CONFUSABLES_VERSION) and
 *   reports the gap. Folded text is in memory only: it is never written into the result.
 *
 * IDENTITY AND OUTPUT
 *   An id is the plan's own label (W7-T2, D1, E-W1), never a line number. Every entity carries
 *   its verbatim "quote" and "quoteHash" = sha256(quote bytes); no folded text, no paths, no
 *   spans. Nothing is written to disk: one JSON document goes to stdout, arrays in document
 *   order and objects in a fixed key order, so two runs over the same document are byte-identical.
 *   verificationLevel follows the harness rule (orchestrator.mjs: proof is L0, case is L1,
 *   independent is L2); an unknown class stays null and the row is listed under unclassified.
 *
 * INPUTS
 *   A document path, default PLAN.md.
 *
 * OUTPUTS
 *   {source, architecture[], data[], contracts[], invariants[], waves[], items[], decisions[], tables[], unclassified[], gaps[], folding, counts}
 *   and exit 0; a missing file or a document with no wave, row, decision or table is an error on
 *   stderr and exit 1.
 *
 * KEYWORDS
 *   plan parser, Appendix A, Unicode folding, confusables, wave, plan item, decision, pipe table,
 *   quote hash, stable id, verification level, unclassified
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parsePlan } from './lib/plan/parse.mjs'

export { parseFields, fold, parsePlan, quoteHashOf, slugOf, verificationOf } from './lib/plan/parse.mjs'

const invokedDirectly = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedDirectly) {
  const file = process.argv[2] ?? 'PLAN.md'
  let text
  try {
    text = readFileSync(resolve(file), 'utf8')
  } catch (error) {
    console.error('cannot read the plan document ' + file + ': ' + error.message)
    process.exit(1)
  }
  const result = parsePlan(text, file)
  if (result.waves.length === 0 && result.items.length === 0 && result.decisions.length === 0 && result.tables.length === 0) {
    console.error('nothing recognised in ' + file + '; the document shape is not the one this parser reads')
    process.exit(1)
  }
  process.stdout.write(JSON.stringify(result, null, 2) + '\n')
}
