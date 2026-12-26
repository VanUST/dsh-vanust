/*
PROOF: one atomic requirement change with the owner quote, an impact report and no stale proof
Behavior: analysis_change changes text, criteria and status in one upsert; it returns tasks, cases,
  runs, disappeared criteria and invalidated cases; a changed criteria set returns the requirement
  to unverified and removes evidence that covered a vanished criterion; a refusal (stale revision,
  empty quote, proven status) writes nothing.
Fails when: the change needs several calls, the report omits affected tasks/cases/runs, a vanished
  criterion keeps its evidence, or a refused change leaves the record at a new revision.
Production path: scripts/ledger/analysis/store.mjs (change) and scripts/ledger/analysis/store.mjs
  (analysis_change tool).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../scripts/ledger/analysis/store.mjs'

const logger = { warn() {}, info() {} }
const service = () => createService({}, logger)

const requirement = () => ({
  id: 'FR1',
  kind: 'FR',
  text: 'The owner can see the configured budget and the gate refuses a silent pass.',
  acceptance: ['the budget is visible', 'a silent pass is refused'],
  capability: 'The owner can see the configured budget and rely on the gate refusing a silent pass.',
  // Current contract (proofRuns): a hand write cannot set a requirement proven; the change still
  // resets the requirement and drops evidence for a vanished criterion from this open record.
  status: 'unverified',
  criteria: [{ id: 'AC-1', text: 'the budget is visible' }, { id: 'AC-2', text: 'a silent pass is refused' }],
})

async function readyRecord(cwd) {
  const made = await service().upsert(cwd, {
    initiative: 'change-one',
    patch: {
      title: 'Change one',
      requestedSolution: 'Change one requirement atomically.',
      businessOutcome: { problem: 'a change spans calls', outcome: 'one change reports impact', successMetrics: ['one call'] },
      process: { current: [{ id: 'P-1', name: 'write', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'store', responsibility: 'write', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      invariants: [{ id: 'I-1', text: 'One change is one write.' }],
      requirements: [requirement()],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [{ caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1', 'AC-2'], exitCode: 0, finishedAt: '2026-12-03T10:00:00.000Z', build: { kind: 'tree', hash: 'deadbeef' } }] }] }],
      sizing: { class: 'L1', reasons: ['one requirement'] },
      status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  return made
}

test('one change reports tasks, cases, runs and the vanished criterion, and resets the proof', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'b17-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  const made = await readyRecord(cwd)
  const changed = service().change(cwd, {
    initiative: 'change-one',
    requirementId: 'FR1',
    expectedRev: made.rev,
    ownerQuote: 'replace the budget criterion with the spend criterion',
    text: 'The owner can see the configured spend and the gate refuses a silent pass.',
    criteria: [{ id: 'AC-1', text: 'the spend is visible' }, { id: 'AC-2', text: 'a silent pass is refused' }],
  })
  assert.equal(changed.ok, true, JSON.stringify(changed))
  assert.equal(changed.status, 'unverified')
  assert.deepEqual(changed.impact.taskIds, ['TASK-1'])
  assert.ok(changed.impact.caseIds.includes('CASE-1'), JSON.stringify(changed.impact))
  assert.ok(changed.impact.runIds.includes('RUN-1'))
  assert.deepEqual(changed.impact.changedCriteria, ['AC-1'])
  assert.ok(changed.impact.invalidatedCases.some((entry) => entry.startsWith('CASE-1')), JSON.stringify(changed.impact))
  assert.deepEqual(changed.impact.willBecomeUnverified, ['FR1'])
  const read = service().read(cwd, { initiative: 'change-one' }).record
  const after = read.requirements.find((entry) => entry.id === 'FR1')
  assert.equal(after.status, 'unverified')
  assert.equal(after.text, 'The owner can see the configured spend and the gate refuses a silent pass.')
  assert.deepEqual(after.source, { by: 'owner', quote: 'replace the budget criterion with the spend criterion' })
  assert.deepEqual(after.criteria.map((entry) => entry.id), ['AC-1', 'AC-2'])
  const evidence = read.trace[0].tasks[0].evidence
  assert.deepEqual(evidence, [], 'the case covering the vanished criterion is no longer evidence')
})

test('a refusal changes nothing', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'b17-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  const made = await readyRecord(cwd)
  const before = service().read(cwd, { initiative: 'change-one' }).record
  const stale = service().change(cwd, { initiative: 'change-one', requirementId: 'FR1', expectedRev: made.rev + 1, ownerQuote: 'q', text: 'x' })
  assert.equal(stale.code, 'stale')
  const noQuote = service().change(cwd, { initiative: 'change-one', requirementId: 'FR1', expectedRev: made.rev, ownerQuote: ' ', text: 'x' })
  assert.equal(noQuote.code, 'owner_quote_required')
  const proven = service().change(cwd, { initiative: 'change-one', requirementId: 'FR1', expectedRev: made.rev, ownerQuote: 'q', status: 'proven' })
  assert.equal(proven.code, 'owner_status_forbidden')
  const after = service().read(cwd, { initiative: 'change-one' }).record
  assert.equal(after.rev, before.rev)
  assert.deepEqual(after.requirements, before.requirements)
})
