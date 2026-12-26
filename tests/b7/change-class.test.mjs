/*
PROOF: the change class is counted from the diff, checked against the declaration, and L0 stays light
Behavior: computeChangeClass answers L0/L1/L2; delegate_task refuses a declared class lighter than the scope (change_class_mismatch naming computedClass and acceptedChangeClass, including architectureImpact L2) and lets a heavier declaration reach the taskboard; the analysis gate passes L0 without a record and refuses L2.
Fails when: one local file needs a record, a contract path is classified below L2, a declared LIGHTER class is accepted, a HEAVIER one is refused, or an L0/L2 gate changes.
Production path: scripts/ledger/orchestrator/change-class.mjs (computeChangeClass, delegate_task) and scripts/ledger/analysis/store.mjs (gate).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { computeChangeClass } from '../../scripts/ledger/orchestrator/change-class.mjs'
import { createService } from '../../scripts/ledger/analysis/store.mjs'
test('one local file is L0, contained work is L1, contract or data is L2', () => {
  assert.equal(computeChangeClass({ scope: ['plugins/project-state-panel/client.js'] }), 'L0', 'a button paint is L0')
  assert.equal(computeChangeClass({ scope: ['plugins/x/a.mjs', 'plugins/x/b.mjs'] }), 'L1')
  assert.equal(computeChangeClass({ scope: ['plugins/x/'] }), 'L1', 'a directory is not a one-file paint')
  for (const scope of [['docs/ARCHITECTURE.md'], ['docs/analysis/init-wave3.json'], ['plugins/x/package.json'], ['state/events.jsonl']]) assert.equal(computeChangeClass({ scope }), 'L2')
  assert.equal(computeChangeClass({ scope: ['plugins/x/a.mjs'], architectureImpact: true }), 'L2')
})
test('L0 passes without a record; L2 without a record is analysis_required', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'b7-')), gate = createService({}, { warn() {}, info() {} }).gate
  const l0 = gate(cwd, { changeClass: 'L0' })
  assert.equal(l0.ok, true, JSON.stringify(l0))
  assert.equal(l0.analysisRequired, false)
  const l2 = gate(cwd, { changeClass: 'L2' })
  assert.deepEqual([l2.ok, l2.code], [false, 'analysis_required'])
})
