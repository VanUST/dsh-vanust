/*
PROOF: one batch close hands every task its own accepted run, so each traced task gets the evidence of
the run that measured it and never another task's
Behavior: one board holds two review tasks and one Analysis Record holds two requirements, each
  traced to one task. The shared result of the batch close carries a summary and evidence but NO
  runs; each entry of results[] carries only its own run reference (task-a -> case-a/run-a,
  task-b -> case-b/run-b). The close runs once with ids: every row is accepted, each requirement
  becomes proven, each trace row carries exactly its own task's evidence (FR1 -> run-a/case-a,
  FR2 -> run-b/case-b), and each closed board row keeps only its own reference in result.runs.
Fails when: the batch ignores results[] and hands the shared result to every row (no run reaches a
  trace row), or hands one task's run to both rows (a trace row carries the other case, or a board
  row's result.runs holds the other task's reference).
Production path: plugins/taskboard/taskboard.mjs (closeMany -> closeOne per id with the per-task
  result) and plugins/analysis/store.mjs (recordEvidence, the one writer of
  trace[].tasks[].evidence), per AC-1 in batch form.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  acceptedCase, analysisPatch, boardTask, closeArgs, createAnalysis,
  mountTaskboard, requirement, runRef, seedRecord, traceRow, workspace,
} from './harness.mjs'
import { createTools } from '../../plugins/test-cases/test-cases.mjs'; import { createService } from '../../plugins/analysis/store.mjs'; import { requirementVerdictOf, runVerdictOf } from '../../plugins/test-cases/lib/acceptance.mjs'

const verifyVerdict = (cwd, id, revision, verdicts, command = 'node --test test.mjs') => createTools({ dir: 'docs/cases' }).case_verify.execute({ id, expectedRevision: revision, passed: true, evidence: { command, output: 'ok', exitCode: 0, cwd }, verdicts }, { agent: { session: { id: 'sess-tester-1', header: { cwd, agentPreset: 'tester' } } } }).then((result) => assert.equal(result.ok, true, JSON.stringify(result)))
const analysisWithVerdict = () => createService({ independence: (cwd, q) => runVerdictOf(cwd, q), verdict: (cwd, q) => requirementVerdictOf(cwd, q) }, { warn() {}, info() {} })
const boardRows = (cwd) => JSON.parse(readFileSync(join(cwd, 'taskboard.json'), 'utf8')).tasks
const tracedTask = (record, requirementId, taskId) => record.trace
  .find((row) => row.requirementId === requirementId)
  .tasks.find((task) => task.taskId === taskId)

test('AC-1: a batch close writes each task the run it was measured by, not one shared list', async (t) => {
  const cwd = workspace(t)
  const analysis = analysisWithVerdict()
  const seeded = seedRecord(analysis, cwd, {
    patch: analysisPatch({
      requirements: [
        requirement({ id: 'FR1', criteria: [{ id: 'AC-1', text: 'run a proves FR1' }], acceptance: ['run a proves FR1'] }),
        requirement({ id: 'FR2', criteria: [{ id: 'AC-2', text: 'run b proves FR2' }], acceptance: ['run b proves FR2'] }),
      ],
      trace: [
        traceRow({ requirementId: 'FR1', tasks: [{ taskId: 'task-a', role: 'BACKEND', at: '2026-12-02T00:00:00.000Z', evidence: [] }] }),
        traceRow({ requirementId: 'FR2', tasks: [{ taskId: 'task-b', role: 'BACKEND', at: '2026-12-02T00:00:00.000Z', evidence: [] }] }),
      ],
    }),
  })
  assert.equal(seeded.ok, true, seeded.message)

  // Two independent cases: each is linked to its own task and names its own criterion.
  acceptedCase(cwd, { id: 'case-a', linkedTaskId: 'task-a', criterionId: 'AC-1', runId: 'run-a' })
  acceptedCase(cwd, { id: 'case-b', linkedTaskId: 'task-b', criterionId: 'AC-2', runId: 'run-b' })
  await verifyVerdict(cwd, 'case-a', 1, [{ analysisRecord: 'evidence', requirementId: 'FR1', taskId: 'task-a', runId: 'run-a' }], 'node --test tests/b1/fixture-case.test.mjs'); await verifyVerdict(cwd, 'case-b', 1, [{ analysisRecord: 'evidence', requirementId: 'FR2', taskId: 'task-b', runId: 'run-b' }], 'node --test tests/b1/fixture-case.test.mjs')

  const board = mountTaskboard(cwd, {
    analysis,
    tasks: [
      boardTask({ id: 'task-a', title: 'batch A', caseIds: ['case-a'], reqIds: ['FR1'], criteria: [{ id: 'AC-1', text: 'run a proves FR1' }] }),
      boardTask({ id: 'task-b', title: 'batch B', caseIds: ['case-b'], reqIds: ['FR2'], criteria: [{ id: 'AC-2', text: 'run b proves FR2' }] }),
    ],
  })

  const referenceA = runRef({ caseId: 'case-a', runId: 'run-a', coveredCriterionIds: ['AC-1'] })
  const referenceB = runRef({ caseId: 'case-b', runId: 'run-b', coveredCriterionIds: ['AC-2'] })

  // EACH results[] ENTRY IS THE TASK'S OWN RESULT: its own run reference AND its own summary and
  // evidence, because the batch hands that entry to that row instead of merging the shared one.
  // The shared result is only a batch-level claim, so ignoring results[] cannot produce a run.
  const closed = board.closeMany(cwd, closeArgs({
    ids: ['task-a', 'task-b'],
    result: { summary: 'batch accepted', evidence: ['node --test tests/b1'] },
    results: [
      { id: 'task-a', summary: 'task a accepted', evidence: ['node --test tests/b1/ac5-batch-runs.test.mjs'], runs: [referenceA] },
      { id: 'task-b', summary: 'task b accepted', evidence: ['node --test tests/b1/ac5-batch-runs.test.mjs'], runs: [referenceB] },
    ],
  }))
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.requested, 2)
  assert.equal(closed.closed, 2, JSON.stringify(closed))
  assert.equal(closed.failed, 0, JSON.stringify(closed))
  // THE ANALYSIS RECORD: each trace row is proven by its own task's run, never by the other's.
  const read = analysis.read(cwd, { initiative: 'evidence' })
  assert.equal(read.ok, true, read.message)
  const record = read.record
  for (const id of ['FR1', 'FR2']) {
    const row = record.requirements.find((entry) => entry.id === id)
    assert.equal(row.status, 'proven', `${id} must be proven by the run of its own task`)
  }
  const evidenceA = tracedTask(record, 'FR1', 'task-a').evidence
  const evidenceB = tracedTask(record, 'FR2', 'task-b').evidence
  assert.equal(evidenceA.length, 1, `task-a must carry exactly one evidence entry, got ${JSON.stringify(evidenceA)}`)
  assert.equal(evidenceB.length, 1, `task-b must carry exactly one evidence entry, got ${JSON.stringify(evidenceB)}`)
  assert.equal(evidenceA[0].runId, 'run-a')
  assert.equal(evidenceA[0].caseId, 'case-a')
  assert.deepEqual(evidenceA[0].coveredCriterionIds, ['AC-1'])
  assert.equal(evidenceB[0].runId, 'run-b')
  assert.equal(evidenceB[0].caseId, 'case-b')
  assert.deepEqual(evidenceB[0].coveredCriterionIds, ['AC-2'])
  // THE BOARD ROWS: the reference each close accepted stays on that row alone, so a retry reapplies
  // the same closure. A common list on both rows is refused here even when the trace differs.
  const rows = boardRows(cwd)
  const rowA = rows.find((entry) => entry.id === 'task-a')
  const rowB = rows.find((entry) => entry.id === 'task-b')
  assert.deepEqual(rowA.result.runs, [referenceA], 'task-a must keep its own run reference')
  assert.deepEqual(rowB.result.runs, [referenceB], 'task-b must keep its own run reference')
})
