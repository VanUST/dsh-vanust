/*
PROOF: a manifest version bump is an ops change and needs no Analysis Record
Behavior: store.gate() accepts changeClass 'ops' with analysisRequired false and no Analysis
  Record; it still refuses L1 and L2 without a ready record (analysis_required); the accepted
  class set has ONE owner: the taskboard's CHANGE_CLASSES equals the analysis store's export,
  contains 'ops' once, and reads it instead of restating it.
Fails when: a repack or a restore is refused for a missing record, L1/L2 stop demanding one, or
  the two lists drift apart.
Production path: scripts/ledger/analysis/store.mjs (CHANGE_CLASSES, gate) and
  scripts/ledger/taskboard/service.mjs (CHANGE_CLASSES read from the analysis store).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CHANGE_CLASSES, checkRecord, createService, emptyRecord } from '../../../scripts/ledger/analysis/store.mjs'
import { CHANGE_CLASSES as TASKBOARD_CLASSES } from '../../../scripts/ledger/taskboard/service.mjs'

const cwd = mkdtempSync(join(tmpdir(), 'ops-class-'))
test('a repack or a restore is class ops and needs no Analysis Record', () => {
  const service = createService()
  const ops = service.gate(cwd, { changeClass: 'ops', preset: 'devops', role: 'DEVOPS' })
  assert.equal(ops.ok, true, JSON.stringify(ops))
  assert.equal(ops.class, 'ops')
  assert.equal(ops.analysisRequired, false)
})
test('L1 and L2 still demand a ready record', () => {
  const service = createService()
  for (const klass of ['L1', 'L2']) {
    const refused = service.gate(cwd, { changeClass: klass, preset: 'backend', role: 'BACKEND' })
    assert.equal(refused.ok, false, klass + ' must be refused without a record: ' + JSON.stringify(refused))
    assert.equal(refused.code, 'analysis_required')
  }
})

test('the accepted class set has one owner', () => {
  const message = checkRecord(emptyRecord('missing-class'), {}).findings.find((entry) => entry.code === 'missing_change_class').message
  for (const klass of CHANGE_CLASSES) assert.match(message, new RegExp('\\b' + klass + '\\b'))
  assert.deepEqual([...TASKBOARD_CLASSES], [...CHANGE_CLASSES], 'the board restates the class list')
  assert.equal(CHANGE_CLASSES.filter((klass) => klass === 'ops').length, 1, 'ops appears once')
  assert.deepEqual([...CHANGE_CLASSES], ['L0', 'ops', 'L1', 'L2'], 'the owner order is L0, ops, L1, L2')
})
