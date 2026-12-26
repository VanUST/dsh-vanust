/*
PROOF: acceptance case R-DOC - only the documentation preset writes registered documents, the docs preset writes no product code or design map, every preset may write a scratch note
Behavior: reads the registry from docs/INDEX.md through plugins/proof-guard/lib/policy.mjs and
  asks documentationRefusal(cwd, path, preset) for every preset: registered path docs/TERMINOLOGY.md
  (refused for every preset except docs), product code and design-map page (refused for docs),
  notes/scratch.md (open for every preset).
Fails when: a preset other than docs may write a registered path, the docs preset may write
  product code or a design-map page, or a scratch note under notes/ is refused for any preset.
Production path: plugins/proof-guard/lib/policy.mjs (documentationRefusal).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { documentationRefusal, registeredDocuments } from '../../plugins/proof-guard/lib/policy.mjs'
const cwd = process.cwd()
const presets = ['architect', 'backend', 'devops', 'orchestrator', 'reviewer', 'tester', 'docs']
const registered = 'docs/TERMINOLOGY.md'
const productCode = 'scripts/ledger/analysis/store.mjs'
const designMap = 'designmap/pages/example.md'
const scratch = 'notes/scratch.md'
const refused = presets.filter((preset) => preset !== 'docs').filter((preset) => documentationRefusal(cwd, registered, preset) !== null).length
const metrics = {
  registered_path_is_registered: registeredDocuments(cwd).has(registered) ? 1 : 0,
  non_docs_refused: refused,
  docs_seat_product_code_refused: documentationRefusal(cwd, productCode, 'docs') === null ? 0 : 1,
  docs_seat_design_map_refused: documentationRefusal(cwd, designMap, 'docs') === null ? 0 : 1,
  scratch_allowed: presets.filter((preset) => documentationRefusal(cwd, scratch, preset) === null).length,
  docs_registered_allowed: documentationRefusal(cwd, registered, 'docs') === null ? 1 : 0,
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }, null, 2) + '\n')
test('R-DOC: registered documentation is docs-only, the docs preset stays off product code and design map, notes/ is open to every preset', () => {
  assert.equal(metrics.registered_path_is_registered, 1, 'docs/TERMINOLOGY.md is not registered in the docs index')
  assert.equal(metrics.non_docs_refused, 6, 'a preset other than docs was not refused on a registered path')
  assert.equal(metrics.docs_seat_product_code_refused, 1, 'the docs preset was not refused on product code')
  assert.equal(metrics.docs_seat_design_map_refused, 1, 'the docs preset was not refused on design-map pages')
  assert.equal(metrics.scratch_allowed, 7, 'a scratch note under notes/ was refused for some preset')
  assert.equal(metrics.docs_registered_allowed, 1, 'the docs preset was refused on its own registered document')
})
