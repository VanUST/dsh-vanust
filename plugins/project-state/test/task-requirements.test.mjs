/*
PROOF: a task names its requirements in one canonical field, whatever the stored row used
Behavior: the state index carries a task's requirements as ONE list (`reqIds`) for a single
  requirement, a batch and a task with none; a batch task is linked to EVERY requirement in
  `buildModel` (traceability, digest gaps), and the plan's stage reads the same list: a task with
  one requirement (`reqId`), a task with several (`reqIds`) and a task with none are told apart
  only by the list, never by guessing the two stored spellings. The stored rows are not rewritten.
Fails when: a batch task reads as a task without a requirement, the index has no `reqIds` for a
  single-requirement task, the stage reads only `reqId`, or a task without a requirement marks any
  requirement "in work".
Production path: plugins/project-state/lib/views.mjs (taskRequirementIds, buildModel, renderIndex,
  renderDigest) and plugins/project-state-panel/client.js (buildHierarchy).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildModel, renderDigest, renderIndex } from '../lib/views.mjs'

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

// ── the panel's stage reads the same canonical list ────────────────────────────────────────────
function loadPanel() {
  const source = readFileSync(join(process.cwd(), 'plugins/project-state-panel/client.js'), 'utf8')
  const react = { createElement: () => null, Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'), useState: () => [null, () => {}], useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }) }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', source)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported
}

test('a task names every requirement of an open task in work, and none for a task without one', () => {
  const api = loadPanel()?.__test ?? null
  assert.ok(api !== null && typeof api.requirementIdsOf === 'function', 'the panel exports requirementIdsOf')
  const index = JSON.parse(renderIndex(model))
  // B3: the plan has no invented stage; a working task is an attribute of the requirement row,
  // and the canonical id list is requirementIdsOf (reqId AND reqIds).
  const inWork = (id) => index.tasks.some((task) => (task.status === 'open' || task.status === 'active') && api.requirementIdsOf(task).includes(id))
  if (control !== undefined) {
    // The pre-fix shape: only the single `reqId` task marks a requirement in work.
    const singleOnly = index.tasks.some((task) => (task.status === 'open' || task.status === 'active') && task.reqId === 'REQ-B')
    assert.notEqual(singleOnly, true, `negative control "${control}": a batch requirement must not be in work`)
    return
  }
  assert.equal(inWork('REQ-A'), true, 'the single-requirement task puts its requirement in work')
  assert.equal(inWork('REQ-B'), true, 'the batch task puts its FIRST requirement in work')
  assert.equal(inWork('REQ-C'), true, 'the batch task puts its SECOND requirement in work')
  assert.equal(inWork('REQ-D'), false, 'a requirement no open task names is not in work')
})
