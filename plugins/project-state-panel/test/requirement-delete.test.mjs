/*
PROOF: requirement deletion waits for an explicit reason and confirm from the owner
Behavior: the quick Delete action opens the existing confirmation form instead of calling the
  service; an empty reason disables confirmation; Cancel sends nothing; repeated clicks while a
  request is in flight do not call the service again; confirmation sends the entered reason,
  the record revision and confirm:true without substitution.
Fails when: the quick action calls the service directly, the reason is substituted, confirm is
  added without the owner's confirmation, or a second click during a request sends a second command.
Production path: plugins/project-state-panel/client.js - RequirementsMode, RequirementDelete, removeRequirement.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')

function hookedReact() {
  const slots = []; let cursor = 0; const effects = []
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'),
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], (next) => { slots[i] = typeof next === 'function' ? next(slots[i]) : next }] },
    useEffect(fn) { cursor++; effects.push(fn) }, useCallback(fn) { cursor++; return fn }, useMemo(fn) { cursor++; return fn() },
    useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i] },
  }
  return { react, render: (component) => { cursor = 0; effects.length = 0; const tree = component(); effects.forEach((fn) => fn()); return tree } }
}
function loadPanel(react) {
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported.__test
}
const findButton = (node, label) => {
  if (node === null || node === undefined || typeof node !== 'object') return null
  if (Array.isArray(node)) { for (const child of node) { const found = findButton(child, label); if (found !== null) return found } return null }
  const children = node.props?.children
  const flat = Array.isArray(children) ? children : [children]
  if (node.type === 'button' && flat.some((child) => child === label)) return node
  return findButton(children, label)
}
const findType = (node, type) => {
  if (node === null || node === undefined || typeof node !== 'object') return null
  if (Array.isArray(node)) { for (const child of node) { const found = findType(child, type); if (found !== null) return found } return null }
  if (node.type === type) return node
  return findType(node.props?.children, type)
}
function fixture() {
  return {
    key: 'init#R-1', id: 'R-1', reqId: null, title: 'Owner sees the requirement.', status: 'unverified', tier: 'must',
    source: { by: 'owner' }, criteria: [], covered: [], evidence: null, debt: false, draft: false, order: 0,
    record: { id: 'init', rev: 7, trace: [{ requirementId: 'R-1', tasks: [{ taskId: 'TASK-1' }] }] },
  }
}
test('the first Delete click only opens the confirmation form and never calls the service', () => {
  const hooks = hookedReact()
  const api = loadPanel(hooks.react)
  const row = fixture()
  let calls = 0
  const props = { rows: [row], data: { analysis: [] }, analysisState: null, selection: null, onReload() {}, selectedReqId: null, expandedKey: null, coverage: null, busy: false, notice: null, onToggle() {}, onClose() {}, onSave() {}, onConfirmDraft() {}, onStartWork() {}, onOpenRequirement() {}, onFilter() {}, onOpenDocument() {}, onOpenMode() {}, remote: {}, sessionId: 's', onRetire() { calls += 1 }, onAcceptRun() {}, onCloseByDecision() {} }
  let tree = hooks.render(() => api.RequirementsMode(props))
  const rowNode = findType(tree, api.RequirementRow)
  const del = findButton(rowNode.type(rowNode.props), 'Delete')
  assert.ok(del, 'the quick Delete action is missing')
  del.props.onClick({ stopPropagation() {} })
  tree = hooks.render(() => api.RequirementsMode({ ...props, expandedKey: row.key }))
  assert.equal(calls, 0, 'the first click must not call the service')
  const opened = findType(tree, api.RequirementRow)
  assert.equal(opened.props.editor?.type, api.RequirementDelete, 'the confirmation form did not open beside the requirement')
  assert.equal(opened.props.editor.props.row.id, 'R-1')
})
test('empty reason, cancel and a repeated click during the request delete nothing; confirm sends the entered reason, revision and confirm', async () => {
  const hooks = hookedReact()
  const api = loadPanel(hooks.react)
  const row = fixture()
  const calls = []
  let release
  const pending = new Promise((resolve) => { release = resolve })
  const onRetire = (...args) => { calls.push(args); return pending }
  let tree = hooks.render(() => api.RequirementDelete({ row, onRetire }))
  findButton(tree, 'Delete requirement').props.onClick()
  tree = hooks.render(() => api.RequirementDelete({ row, onRetire }))
  const emptyDelete = findButton(tree, 'Delete')
  assert.equal(emptyDelete.props.disabled, true, 'empty reason must not confirm')
  emptyDelete.props.onClick()
  assert.equal(calls.length, 0, 'empty reason must call nothing')
  const input = findType(tree, 'input')
  assert.equal(input.props.value, '', 'the reason starts empty')
  input.props.onChange({ target: { value: '   ' } })
  tree = hooks.render(() => api.RequirementDelete({ row, onRetire }))
  assert.equal(findButton(tree, 'Delete').props.disabled, true, 'whitespace-only reason must not confirm')
  findButton(tree, 'Cancel').props.onClick()
  tree = hooks.render(() => api.RequirementDelete({ row, onRetire }))
  assert.equal(calls.length, 0, 'Cancel must send nothing')
  assert.ok(findButton(tree, 'Delete requirement'), 'Cancel closes the form')
  findButton(tree, 'Delete requirement').props.onClick()
  tree = hooks.render(() => api.RequirementDelete({ row, onRetire }))
  findType(tree, 'input').props.onChange({ target: { value: 'owner reason' } })
  tree = hooks.render(() => api.RequirementDelete({ row, onRetire }))
  const confirm = findButton(tree, 'Delete')
  confirm.props.onClick()
  confirm.props.onClick()
  assert.equal(calls.length, 1, 'a repeated click during the request must not send a second command')
  assert.deepEqual(calls[0], [row, 'owner reason', true], 'the entered reason, revision row and confirm travel unchanged')
  release({ ok: true })
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(calls.length, 1)
})
test('removeRequirement does not add confirm:true on its own and passes the owner values unchanged', async () => {
  const api = loadPanel(hookedReact().react)
  const sent = []
  const remote = { commands: { execute: async (sessionId, text) => { sent.push(text); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true }) } } } } } }
  await api.removeRequirement(remote, 's', { initiative: 'init', expectedRev: 7, requirementId: 'R-1', reason: 'owner reason' })
  const withoutConfirm = JSON.parse(sent[0].slice('/analysis '.length))
  assert.equal('confirm' in withoutConfirm, false, 'confirm must not be substituted')
  assert.equal(withoutConfirm.reason, 'owner reason')
  assert.equal(withoutConfirm.expectedRev, 7)
  await api.removeRequirement(remote, 's', { initiative: 'init', expectedRev: 7, requirementId: 'R-1', reason: 'owner reason', confirm: true, operationId: 'op-1' })
  const confirmed = JSON.parse(sent[1].slice('/analysis '.length))
  assert.equal(confirmed.op, 'requirement.remove')
  assert.equal(confirmed.confirm, true)
  assert.equal(confirmed.reason, 'owner reason')
  assert.equal(confirmed.expectedRev, 7)
  assert.equal(confirmed.operationId, 'op-1')
})
