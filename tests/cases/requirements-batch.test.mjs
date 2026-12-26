/*
PROOF: acceptance batch 1 - R-PLAN, R-INTAKE, R-CHAIN, R-LIFECYCLE, R-VERDICT
Behavior: drives the product's own proofs and behaviour suites for the remaining requirements against
  the tree in the working directory and requires every one to pass; writes the CASE_SUMMARY
  metrics the case library reads (one exit code per product run).
Fails when: any of the six requirements' behaviours regresses or the product lacks them.
Production path: scripts/ledger/project-state/lib/core.mjs and scripts/ledger/analysis/store.mjs
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const root = process.cwd()
const run = (args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' })
const jobs = {
  plan_exit: ['--test', 'tests/ledger/project-state/plan-entity.test.mjs', 'tests/ledger/project-state/completion-context.test.mjs'],
  intake_exit: ['--test', 'tests/ledger/analysis/document-intake.test.mjs'],
  chain_proof_exit: ['scripts/chain-proof.mjs'],
  check_chain_exit: ['scripts/check-chain.mjs'],
  lifecycle_child_exit: ['--test', 'tests/ledger/taskboard/child-end-rule.test.mjs'],
  verdict_close_exit: ['--test', 'tests/ledger/analysis/r-close.test.mjs'],
}
const metrics = {}
const tails = {}
for (const [name, args] of Object.entries(jobs)) {
  const r = run(args)
  metrics[name] = r.status ?? -1
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim()
  tails[name] = out.split('\n').slice(-1)[0].slice(0, 160)
}
const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2'], notes: JSON.stringify(tails) }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
for (const name of Object.keys(jobs)) {
  test(`${name} is green`, () => {
    assert.equal(metrics[name], 0, `${name} exited ${metrics[name]}: ${tails[name]}`)
  })
}

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
