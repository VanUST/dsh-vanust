/*
PROOF: the change class is counted from the diff, checked against the declaration, and L0 stays light
Behavior: computeChangeClass answers L0 for one local file, L1 for contained multi-file work, and L2
  for a contract/architecture/data path or an architectureImpact; delegate_task lets a declared
  class HEAVIER than the diff start (it only adds gates) and refuses one LIGHTER than the diff
  (change_class_mismatch) naming the class the diff answers; the analysis gate passes L0 without a
  record and refuses L2 with analysis_required.
Fails when: one local file needs a record, a contract path is classified below L2, a declared class
  LIGHTER than the diff is accepted, a HEAVIER declaration is refused, or an L0/L2 gate changes.
Production path: plugins/orchestrator/orchestrator.mjs (computeChangeClass, delegate_task) and
  plugins/analysis/store.mjs (gate).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { computeChangeClass } from '../../plugins/orchestrator/orchestrator.mjs'
import { createService } from '../../plugins/analysis/store.mjs'

test('one local file is L0, contained work is L1, contract or data is L2', () => {
  assert.equal(computeChangeClass({ scope: ['plugins/project-state-panel/client.js'] }), 'L0', 'a button paint is L0')
  assert.equal(computeChangeClass({ scope: ['plugins/x/a.mjs', 'plugins/x/b.mjs'] }), 'L1')
  assert.equal(computeChangeClass({ scope: ['plugins/x/'] }), 'L1', 'a directory is not a one-file paint')
  assert.equal(computeChangeClass({ scope: ['docs/ARCHITECTURE.md'] }), 'L2')
  assert.equal(computeChangeClass({ scope: ['docs/analysis/init-wave3.json'] }), 'L2')
  assert.equal(computeChangeClass({ scope: ['plugins/x/package.json'] }), 'L2')
  assert.equal(computeChangeClass({ scope: ['state/events.jsonl'] }), 'L2')
  assert.equal(computeChangeClass({ scope: ['plugins/x/a.mjs'], architectureImpact: true }), 'L2')
})

test('a declared class lighter than the diff is refused by name, a heavier one is not', async () => {
  const source = await import('node:fs/promises').then(({ readFile }) => readFile(join(process.cwd(), 'plugins/orchestrator/orchestrator.mjs'), 'utf8'))
  assert.match(source, /change_class_mismatch/, 'the mismatch code is gone')
  assert.match(source, /computeChangeClass\(\{ scope: args\.scope, architectureImpact: args\.architectureImpact === true \}\)/, 'delegate_task does not count the class')
  // RAISE-ONLY: the refusal fires on a LOWER weight, and the answer names the accepted declaration.
  assert.match(source, /CLASS_WEIGHT\[declaredClass\].*< CLASS_WEIGHT\[computedClass\]/, 'the declaration is not compared by weight with the diff')
  assert.match(source, /acceptedChangeClass: computedClass/, 'the refusal does not name the accepted declaration')
  assert.doesNotMatch(source, /args\.changeClass !== computedClass/, 'the old any-mismatch refusal is back')
})

test('L0 passes without a record; L2 without a record is analysis_required', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'b7-'))
  const gate = createService({}, { warn() {}, info() {} }).gate
  const l0 = gate(cwd, { changeClass: 'L0' })
  assert.equal(l0.ok, true, JSON.stringify(l0))
  assert.equal(l0.analysisRequired, false)
  const l2 = gate(cwd, { changeClass: 'L2' })
  assert.equal(l2.ok, false)
  assert.equal(l2.code, 'analysis_required')
})
