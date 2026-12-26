/*
PROOF: the owner's three actions build the right commands and keep the record revision
Behavior: intakeDraftRequest builds one /analysis intake draft with the owner's quote; taskStartRequest
  links the task to the mirror REQ, carries the Analysis Record revision in constraints, and sends
  only the fields the taskboard create reads; startRequirementWork sends exactly one /taskboard create.
Fails when: a draft loses the quote, a task loses reqId or the revision, a task carries a field the
  taskboard has no schema for, or starting work sends more than one command.
Production path: plugins/project-state-panel/client.js - intakeDraftRequest, taskStartRequest,
  startRequirementWork; plugins/analysis/analysis.mjs serves the intake op.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')
function loadPanel() {
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported
}
const api = loadPanel().__test

test('a draft intake carries the owner quote and text', () => {
  const op = api.intakeDraftRequest({ initiative: 'init-panel', text: 'new text', quote: 'owner words' })
  assert.equal(op.op, 'intake')
  assert.equal(op.action, 'draft')
  assert.equal(op.initiative, 'init-panel')
  assert.equal(op.text, 'new text')
  assert.equal(op.quote, 'owner words')
})

test('starting work links the task to the REQ and the record revision', async () => {
  const row = { id: 'P-1', reqId: 'REQ-001', initiative: 'init-panel', record: { rev: 7 }, title: 'A task', text: 'Do it' }
  const op = api.taskStartRequest(row, { title: 'Start P-1', role: 'BACKEND' })
  assert.equal(op.op, 'create')
  assert.equal(op.task.reqId, 'REQ-001')
  assert.deepEqual(op.task.reqIds, ['REQ-001'])
  assert.deepEqual(Object.keys(op.task).sort(), ['constraints', 'objective', 'priority', 'reqId', 'reqIds', 'role', 'title', 'verification'])
  assert.deepEqual([op.task.analysisId, op.task.analysisRev], [undefined, undefined])
  assert.match(op.task.constraints[0], /init-panel@rev:7/)
  const calls = []
  const remote = { commands: { execute: async (sessionId, text) => { calls.push(text); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, task: { id: 'TASK-1' } }) } } } } } }
  const result = await api.startRequirementWork(remote, 's', row, { title: 'Start P-1', role: 'BACKEND' })
  assert.equal(result.ok, true)
  assert.equal(calls.length, 1)
  assert.match(calls[0], /^\/taskboard /)
})

test('confirmation names the draft and keeps the authority check in the service', () => {
  const op = api.intakeConfirmRequest({ initiative: 'init-panel', id: 'REQ-004' })
  assert.equal(op.op, 'intake')
  assert.equal(op.action, 'confirm')
  assert.equal(op.id, 'REQ-004')
  assert.equal(op.approval, undefined)
})
