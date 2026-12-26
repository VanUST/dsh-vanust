/*
PROOF: a partial, failed or foreign run is recorded at most but never proves the requirement, and
the requirement stays in the evidence debt
Behavior: three separate closes present (1) an accepted run whose coveredCriterionIds name only one
  of the requirement's two current criteria, (2) a run the case library holds with exitCode 1, and
  (3) a run id that does not exist / belongs to another case. In every case the requirement does
  not become proven, the requirement is still counted by debt(), and no evidence object is written
  for a run that was not admissible. The partial run IS written (coveredCriterionIds shorter than
  the criteria) so the record says what was checked without claiming proof.
Fails when: a partial run proves the requirement, a failed or foreign run is written as evidence,
  the requirement leaves the debt count, or the partial run leaves no trace at all.
Production path: scripts/ledger/taskboard/service.mjs (close) and scripts/ledger/analysis/store.mjs (debt and
  the evidence write), per ARCH-EVIDENCE-1 and AC-2.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  acceptedCase, analysisPatch, closeArgs, createAnalysis, mountTaskboard,
  requirement, runRef, seedRecord, traceRow, workspace,
} from './harness.mjs'

const TWO_CRITERIA = ['the accepted run is recorded on the traced task', 'a failed run never proves it']
const taskEvidence = (record) => record.trace
  .find((row) => row.requirementId === 'FR1')
  .tasks.find((task) => task.taskId === 'task-1').evidence
const evidenceRunIds = (record) => taskEvidence(record)
  .filter((entry) => entry !== null && typeof entry === 'object')
  .map((entry) => entry.runId)

async function seedTwoCriteria(t) {
  const cwd = workspace(t)
  const analysis = createAnalysis()
  const seeded = seedRecord(analysis, cwd, {
    patch: analysisPatch({
      requirements: [requirement({ acceptance: TWO_CRITERIA })],
      trace: [traceRow()],
    }),
  })
  assert.equal(seeded.ok, true, seeded.message)
  return { cwd, analysis }
}

function assertNotProvenAndInDebt(analysis, cwd) {
  const read = analysis.read(cwd, { initiative: 'evidence' })
  assert.equal(read.ok, true, read.message)
  assert.notEqual(read.record.requirements[0].status, 'proven', 'an inadmissible run must not prove the requirement')
  const debt = analysis.debt(cwd)
  assert.equal(debt.ok, true, debt.message)
  assert.equal(debt.count, 1, 'the unproven requirement is still debt')
  assert.deepEqual(debt.items.map((item) => `${item.initiative}/${item.requirementId}`), ['evidence/FR1'])
}

test('AC-2: a partial, failed or foreign run does not prove the requirement and does not leave the debt', async (t) => {
  await t.test('a run covering part of the criteria is recorded but does not prove', async (t) => {
    const { cwd, analysis } = await seedTwoCriteria(t)
    acceptedCase(cwd, { criterionId: 'AC-1', runId: 'run-a' })
    const board = mountTaskboard(cwd, { analysis })
    const reference = runRef({ coveredCriterionIds: ['AC-1'] })
    const closed = board.close(cwd, closeArgs({ id: 'task-1', result: { summary: 'accepted', evidence: ['node --test'], runs: [reference] } }))
    assert.equal(closed.ok, true, JSON.stringify(closed))

    assertNotProvenAndInDebt(analysis, cwd)
    const evidence = taskEvidence(analysis.read(cwd, { initiative: 'evidence' }).record)
    assert.equal(evidence.length, 1, 'partial coverage is recorded, not dropped')
    assert.equal(typeof evidence[0], 'object', 'the partial run is stored as the contract object')
    assert.deepEqual(evidence[0].coveredCriterionIds, ['FR1#AC-1'], 'the object names only the criteria the run covered')
    assert.equal(evidence[0].runId, 'run-a')
  })

  await t.test('a run with a non-zero exit code is not written as evidence', async (t) => {
    const { cwd, analysis } = await seedTwoCriteria(t)
    acceptedCase(cwd, {
      criterionId: 'AC-1',
      runId: 'run-a',
      extraRuns: [{ runId: 'run-fail', exitCode: 1, passed: false, head: 'fail-head' }],
    })
    const board = mountTaskboard(cwd, { analysis })
    const reference = runRef({ runId: 'run-fail', coveredCriterionIds: TWO_CRITERIA.map((_item, index) => `AC-${index + 1}`) })
    board.close(cwd, closeArgs({ id: 'task-1', result: { summary: 'accepted', evidence: ['node --test'], runs: [reference] } }))

    assertNotProvenAndInDebt(analysis, cwd)
    assert.deepEqual(evidenceRunIds(analysis.read(cwd, { initiative: 'evidence' }).record), [], 'a failed run leaves no evidence')
  })

  await t.test('a run id that does not exist or belongs to another case is not written as evidence', async (t) => {
    const { cwd, analysis } = await seedTwoCriteria(t)
    acceptedCase(cwd, { criterionId: 'AC-1', runId: 'run-a' })
    acceptedCase(cwd, { id: 'case-b', linkedTaskId: 'task-2', criterionId: 'AC-1', runId: 'run-b' })
    const board = mountTaskboard(cwd, { analysis })
    const references = [
      runRef({ runId: 'run-missing', coveredCriterionIds: ['AC-1', 'AC-2'] }),
      runRef({ caseId: 'case-a', runId: 'run-b', coveredCriterionIds: ['AC-1', 'AC-2'] }),
    ]
    board.close(cwd, closeArgs({ id: 'task-1', result: { summary: 'accepted', evidence: ['node --test'], runs: references } }))

    assertNotProvenAndInDebt(analysis, cwd)
    assert.deepEqual(evidenceRunIds(analysis.read(cwd, { initiative: 'evidence' }).record), [], 'a foreign or missing run leaves no evidence')
  })
})
