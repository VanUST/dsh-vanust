/*
PROOF: closing a task with an accepted full run writes the six-field evidence object and proves the
requirement; a refused close writes nothing
Behavior: the analysis record carries a requirement traced to task-1 and a case the real library
  gate accepts (runner-verified green run, wrong-product red, report the orchestrator signed). The
  close is called with the accepted run reference {caseId, runId, coveredCriterionIds}. The trace
  task then carries an evidence OBJECT {runId, build:{kind,hash}, finishedAt, exitCode, caseId,
  coveredCriterionIds} and the requirement becomes proven; the references stay in the closed task's
  result so a retry can reapply them. Closing a task that is not in review is refused and leaves
  the Analysis Record byte-identical.
Fails when: a close writes only the old string list, leaves the requirement planned/unverified,
  loses the run references, or a refused close changes the record; the six fields are incomplete or
  carry values that are not the run's own (time, exit code, case id).
Production path: plugins/taskboard/taskboard.mjs (close) and plugins/analysis/store.mjs (the one
  writer of trace[].tasks[].evidence), per ARCH-EVIDENCE-1 and AC-1.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createService } from '../../plugins/analysis/store.mjs'; import { requirementVerdictOf, runVerdictOf } from '../../plugins/test-cases/lib/acceptance.mjs'
import { createTools } from '../../plugins/test-cases/test-cases.mjs'
import {
  RUN_AT, acceptedCase, analysisPatch, boardTask, closeArgs, createAnalysis,
  mountTaskboard, requirement, runRef, seedRecord, traceRow, workspace,
} from './harness.mjs'

const verifyVerdict = (cwd, id, revision, verdicts, command = 'node --test test.mjs') => createTools({ dir: 'docs/cases' }).case_verify.execute({ id, expectedRevision: revision, passed: true, evidence: { command, output: 'ok', exitCode: 0, cwd }, verdicts }, { agent: { session: { id: 'sess-tester-1', header: { cwd, agentPreset: 'tester' } } } }).then((result) => assert.equal(result.ok, true, JSON.stringify(result)))
const analysisWithVerdict = () => createService({ independence: (cwd, q) => runVerdictOf(cwd, q), verdict: (cwd, q) => requirementVerdictOf(cwd, q) }, { warn() {}, info() {} })
const EVIDENCE_FIELDS = ['build', 'caseId', 'coveredCriterionIds', 'exitCode', 'finishedAt', 'runId']
const tracedTask = (record) => record.trace
  .find((row) => row.requirementId === 'FR1')
  .tasks.find((task) => task.taskId === 'task-1')

test('AC-1: an accepted full run is written as the six-field evidence object and proves the requirement', async (t) => {
  const cwd = workspace(t)
  const analysis = analysisWithVerdict()
  const seeded = seedRecord(analysis, cwd, {
    patch: analysisPatch({
      requirements: [requirement({ acceptance: ['the accepted run is recorded on the traced task'] })],
      trace: [traceRow()],
    }),
  })
  assert.equal(seeded.ok, true, seeded.message)
  acceptedCase(cwd, { criterionId: 'AC-1', runId: 'run-a' })
  await verifyVerdict(cwd, 'case-a', 1, [{ analysisRecord: 'evidence', requirementId: 'FR1', taskId: 'task-1', runId: 'run-a' }], 'node --test tests/b1/fixture-case.test.mjs')

  const board = mountTaskboard(cwd, {
    analysis,
    tasks: [
      boardTask(),
      boardTask({ id: 'task-open', title: 'not in review', status: 'open', caseIds: [] }),
    ],
  })

  // THE REFUSED DOOR. A task that is not in review cannot be accepted, so nothing may be written.
  const recordPath = join(cwd, 'docs', 'analysis', 'evidence.json')
  const beforeRefusal = readFileSync(recordPath, 'utf8')
  const refused = board.close(cwd, closeArgs({ id: 'task-open' }))
  assert.equal(refused.ok, false, 'a task outside review must not close')
  assert.equal(refused.code, 'needs_review')
  assert.equal(readFileSync(recordPath, 'utf8'), beforeRefusal, 'a refused close changed the Analysis Record')

  // THE ACCEPTED CLOSE. It carries the run the library accepted, not a text claim.
  const reference = runRef({ caseId: 'case-a', runId: 'run-a', coveredCriterionIds: ['AC-1'] })
  const closed = board.close(cwd, closeArgs({ id: 'task-1', result: { summary: 'accepted', evidence: ['node --test tests/b1'], runs: [reference] } }))
  assert.equal(closed.ok, true, JSON.stringify(closed))
  const read = analysis.read(cwd, { initiative: 'evidence' })
  assert.equal(read.ok, true, read.message)
  const record = read.record
  assert.equal(record.requirements[0].status, 'proven', 'a full accepted run proves the requirement')
  const task = tracedTask(record)
  assert.ok(task !== undefined, 'the trace still links task-1')
  assert.equal(Array.isArray(task.evidence), true, 'trace[].tasks[].evidence must be a list')
  assert.equal(task.evidence.length, 1, `one accepted run writes one evidence entry, got ${JSON.stringify(task.evidence)}`)
  const evidence = task.evidence[0]
  assert.equal(typeof evidence, 'object', 'the evidence entry must be the contract object, not the old string')
  assert.notEqual(evidence, null)
  assert.deepEqual(Object.keys(evidence).sort(), EVIDENCE_FIELDS, 'the object carries exactly the six contract fields')
  assert.equal(evidence.runId, 'run-a')
  assert.equal(evidence.caseId, 'case-a')
  assert.equal(evidence.finishedAt, RUN_AT, 'finishedAt is the run\'s own finish time')
  assert.equal(evidence.exitCode, 0, 'exitCode is the run\'s own return code')
  assert.deepEqual(evidence.coveredCriterionIds, ['AC-1'])
  assert.equal(typeof evidence.build, 'object')
  assert.ok(['tree', 'build'].includes(evidence.build.kind), `build.kind must be tree or build, got ${String(evidence.build.kind)}`)
  assert.equal(typeof evidence.build.hash, 'string')
  assert.notEqual(evidence.build.hash, '', 'build.hash names the bytes the run checked')
  // THE RETRY NEEDS THE REFERENCES. They stay in the existing result of the closed task.
  assert.deepEqual(closed.task.result.runs, [reference], 'the accepted run references must stay in the closed task result')
  // IDEMPOTENT RETRY: accepting the same closure again must not duplicate the evidence.
  const again = board.close(cwd, closeArgs({ id: 'task-1' }))
  assert.equal(again.ok, true, JSON.stringify(again))
  const after = analysis.read(cwd, { initiative: 'evidence' }).record
  assert.equal(tracedTask(after).evidence.length, 1, 'a repeated close must not duplicate the evidence')
})
