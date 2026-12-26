/*
PROOF: acceptance case R-PLANEXEC - execution conditions live in the plan item, not in the Analysis Record
Behavior: drives the product's spec-fields test, the analysis suite and the plan-item tests against
  the tree in the working directory and checks that no analysis-spec module is left; writes CASE_SUMMARY.
Fails when: spec/specProposal or spec.confirm comes back, an old record stops reading, plan-item role
  and revision checks break, or an analysis-spec module remains.
Production path: scripts/ledger/analysis/store.mjs and scripts/ledger/project-state/lib/core.mjs
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const root = process.cwd()
const run = (args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' })
const jobs = {
  planexec_spec_exit: ['--test', 'tests/ledger/analysis/spec-fields.test.mjs'],
  planexec_suite_exit: ['--test', 'tests/ledger/analysis'],
  planexec_plan_item_exit: ['--test', 'tests/ledger/project-state/plan-entity.test.mjs', 'tests/ledger/project-state/completion-context.test.mjs'],
}
const metrics = {}
const tails = {}
for (const [name, args] of Object.entries(jobs)) {
  const r = run(args)
  metrics[name] = r.status ?? -1
  tails[name] = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').slice(-1)[0].slice(0, 160)
}
let specModules = -1
try { specModules = readdirSync(join(root, 'scripts', 'ledger', 'analysis', 'lib')).filter((n) => /spec/i.test(n) && n.endsWith('.mjs')).length } catch {}
metrics.planexec_spec_modules = specModules
const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], notes: JSON.stringify(tails) }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-PLANEXEC: spec API gone, old record reads, plan-item role and revision hold', () => {
  for (const name of Object.keys(jobs)) assert.equal(metrics[name], 0, `${name} exited ${metrics[name]}: ${tails[name]}`)
  assert.equal(metrics.planexec_spec_modules, 0, 'an analysis-spec module is still present')
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
