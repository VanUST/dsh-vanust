/*
PROOF: the plan, its counters and the trace tell one story about a requirement
Behavior: a trace link names the board row (task-mx…) and still finds the journal task
  (TASK-NNN) through its boardId frontmatter; counters.json reads the stored legacy status
  planned as unverified, the same dictionary the plan uses; the derived "remaining" list does
  not count a deferred requirement as owed work, because the plan's remaining group excludes it.
Fails when: an open traced task is missing from the plan because the trace and the journal spell
  its id differently, counters count a planned requirement as neither unverified nor anything
  else, or a deferred requirement is reported as remaining work.
Production path: scripts/ledger/project-state/lib/views.mjs (planSections, taskOf, remaining,
  countersProjection, requirementStatusOf).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { countersProjection, renderPlan, renderPlanJson } from '../../../scripts/ledger/project-state/lib/views.mjs'

const CLOCK = '2026-12-08T00:00:00.000Z'
const OPTIONS = {
  complete: true,
  generatedAt: CLOCK,
  inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) },
  problems: [],
}

const requirement = (overrides = {}) => ({
  id: 'R-1',
  kind: 'FR',
  text: 'The owner sees one state of the requirement.',
  acceptance: ['one state'],
  status: 'unverified',
  tier: 'must',
  ...overrides,
})

/** The journal row is TASK-1; the analysis trace carries the board id. */
const model = () => ({
  tasks: [{ id: 'TASK-1', boardId: 'task-board-1', title: 'do the work', status: 'active', reqId: 'R-1' }],
  reqs: [],
})

const initiative = (req, traceStatus = 'planned') => ({
  id: 'init-truth',
  title: 'One truth',
  status: 'ready',
  requirements: [req],
  trace: [{ requirementId: req.id, status: traceStatus, tasks: [{ taskId: 'task-board-1', role: 'BACKEND' }] }],
})

const planOf = (req, traceStatus) => JSON.parse(renderPlanJson([initiative(req, traceStatus)], model(), [], OPTIONS))

test('a trace link by boardId finds the journal task in the plan', () => {
  const plan = planOf(requirement())
  assert.deepEqual(plan.openTasks.map((task) => [task.initiative, task.id]), [['init-truth', 'TASK-1']], JSON.stringify(plan.openTasks))
  const remaining = plan.initiatives[0].groups.find((group) => group.id === 'remaining')
  assert.equal(remaining.requirements[0].workingTask?.id, 'TASK-1', JSON.stringify(remaining.requirements[0].workingTask))
})

test('counters read planned as the unverified the plan draws', () => {
  const counters = countersProjection({ generatedAt: CLOCK, lastSeq: 1, tasks: [], reqs: [{ id: 'REQ-1', status: 'planned' }], debt: null, drift: null })
  assert.equal(counters.requirements.unverified, 1, JSON.stringify(counters.requirements))
  const plan = planOf(requirement({ status: 'planned' }))
  const drawn = plan.initiatives[0].groups.flatMap((group) => group.requirements).find((row) => row.id === 'R-1')
  assert.equal(drawn.status, 'unverified', JSON.stringify(drawn))
  assert.equal(plan.initiatives[0].groups.find((group) => group.id === 'remaining').requirements[0].id, 'R-1')
})

test('the derived remaining list does not count a deferred requirement', () => {
  const text = renderPlan([initiative(requirement({ status: 'deferred', reason: 'wait for the owner' }), 'deferred')], model(), [])
  assert.match(text, /с несделанными требованиями: 0/, text.split('\n').find((line) => line.includes('с несделанными')) ?? text.slice(0, 400))
})
