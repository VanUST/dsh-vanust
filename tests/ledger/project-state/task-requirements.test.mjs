/*
PROOF: a task names its requirements in one canonical field, whatever the stored row used
Behavior: the state index carries a task's requirements as ONE list (`reqIds`) for a single
  requirement, a batch and a task with none; a batch task is linked to EVERY requirement in
  buildModel and the digest without rewriting stored rows.
Fails when: a batch task reads as a task without a requirement, the index has no `reqIds` for a
  single-requirement task, or a task without requirements is linked to one.
Production path: scripts/ledger/project-state/lib/views.mjs (taskRequirementIds, buildModel, renderIndex,
  renderDigest).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { buildModel, renderDigest, renderIndex } from '../../../scripts/ledger/project-state/lib/views.mjs'

const control = process.env.CASE_NEGATIVE_CONTROL

const reqs = [{ id: 'REQ-A', title: 'A', status: 'done' }, { id: 'REQ-B', title: 'B', status: 'done' }, { id: 'REQ-C', title: 'C', status: 'done' }, { id: 'REQ-D', title: 'D', status: 'done' }]
const tasks = [
  { id: 'TASK-1', title: 'one requirement', status: 'open', reqId: 'REQ-A' },
  { id: 'TASK-2', title: 'two requirements', status: 'open', reqIds: ['REQ-B', 'REQ-C'] },
  { id: 'TASK-3', title: 'no requirement', status: 'open' },
]
const model = buildModel({ reqs, tasks, tests: [], decisions: [] })

test('the index carries one canonical requirements list for every kind of task', () => {
  const index = JSON.parse(renderIndex(model))
  const row = (id) => index.tasks.find((task) => task.id === id)
  assert.deepEqual(row('TASK-1').reqIds, ['REQ-A'], 'a single stored reqId becomes the canonical list')
  assert.deepEqual(row('TASK-2').reqIds, ['REQ-B', 'REQ-C'], 'a batch keeps every requirement, in order')
  assert.deepEqual(row('TASK-3').reqIds, [], 'a task with no requirement carries an empty list, not a missing field')
  // A batch task is linked to EVERY requirement it names, so traceability and the digest see it.
  const byReq = new Map(model.reqs.map((entry) => [entry.id, entry]))
  assert.deepEqual(byReq.get('REQ-B').tasks, ['TASK-2'])
  assert.deepEqual(byReq.get('REQ-C').tasks, ['TASK-2'])
  // The digest counts a gap only for a task that names nothing.
  assert.match(renderDigest(model), /TASK without reqId: 1/)
})
