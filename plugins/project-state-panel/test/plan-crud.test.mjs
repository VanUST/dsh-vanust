/*
PROOF: the Plan screen offers owner CRUD controls that send plan create/edit/reject through /state
Behavior: PlanMode on a schemaVersion 2 plan draws a create form (title, body, order, batch,
  verification, completion condition, stop reasons), an edit form using the selected item, and a
  reject form with a reason; controls are disabled when the command transport or busy state
  forbids writes. createPlanItem and rejectPlanItem send /state ops create (kind plan) and reject
  (id, expectedRevision, reason) through the panel's one command door.
Fails when: a create/edit/reject control is missing, a write omits expectedRevision or the reason,
  or the panel offers writes when it has no command transport.
Production path: plugins/project-state-panel/src/plan.mjs (PlanItemCrud, PlanMode),
  src/store/commands.mjs (createPlanItem, rejectPlanItem, editStateEntity), client.js.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

globalThis.require = (name) => (name === 'react' ? { createElement: () => null } : null)
const { createPlanItem, rejectPlanItem } = await import('../src/store/commands.mjs')

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')
function loadPanel() {
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props ?? {}), children } }),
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
const render = (node) => (node === null || node === undefined || typeof node !== 'object' ? node : Array.isArray(node) ? node.map(render) : typeof node.type === 'function' ? render(node.type(node.props)) : { ...node, props: { ...node.props, children: render(node.props?.children) } })
const find = (node, pred, out = []) => { if (node === null || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) find(child, pred, out); return out } if (pred(node)) out.push(node); if (node.props !== undefined) find(node.props.children, pred, out); return out }
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : typeof node.type === 'function' ? textOf(node.type(node.props)) : textOf(node.props?.children))

const command = () => {
  const seen = []
  return {
    seen,
    remote: { commands: { execute: async (sessionId, raw, args) => { seen.push({ sessionId, raw, args }); const op = JSON.parse(raw.slice('/state '.length)); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, id: op.op === 'create' ? 'PLAN-001' : op.id, revision: 1 }) } } } } } },
  }
}

const plan = {
  schemaVersion: 2, complete: true, counts: { approved: 1, proposed: 0, rejected: 0 },
  items: [{ id: 'PLAN-001', title: 'First', order: 1, status: 'approved', planned: false, batchId: 'B-1', verification: 'proof', completionCondition: 'green', stopReasons: ['stop'], requirements: [], cases: [], tasks: [] }],
  groups: [{ batchId: 'B-1', order: 1, items: ['PLAN-001'] }],
  anchor: { planId: 'PLAN-001', order: 1 },
}

test('the plan screen draws owner create, edit and reject controls', () => {
  const { remote } = command()
  const tree = render(api.PlanMode({ plan: { phase: 'ready', value: plan }, rows: [], data: {}, remote, sessionId: 's1', busy: false }))
  const forms = find(tree, (node) => node.type === 'form')
  assert.deepEqual(forms.map((form) => form.props['aria-label']), ['Create plan item', 'Edit plan item', 'Reject plan item'])
  const text = textOf(tree)
  for (const label of ['Title', 'Body', 'Order', 'Batch', 'Verification', 'Completion condition', 'Stop reasons', 'Reason', 'Create plan item', 'Save changes', 'Reject with reason']) assert.ok(text.includes(label), 'missing control: ' + label)
  const disabled = find(tree, (node) => node.type === 'form' && node.props['aria-label'] === 'Create plan item')[0]
  assert.equal(disabled.props.onSubmit !== undefined, true, 'the create form must submit')
  const blocked = render(api.PlanMode({ plan: { phase: 'ready', value: plan }, rows: [], data: {}, busy: false }))
  assert.ok(find(blocked, (node) => node.type === 'input' && node.props.disabled === true).length > 0, 'a screen without a command transport disables the inputs')
})

test('createPlanItem and rejectPlanItem send the plan ops through /state with CAS', async () => {
  const { seen, remote } = command()
  const created = await createPlanItem(remote, 's1', { title: 'New', body: 'Text', order: 2, batchId: 'B-2', verification: 'proof', completionCondition: 'green', stopReasons: ['stop'] })
  assert.equal(created.ok, true)
  assert.deepEqual(JSON.parse(seen[0].raw.slice('/state '.length)), { op: 'create', kind: 'plan', input: { title: 'New', body: 'Text', order: 2, batchId: 'B-2', verification: 'proof', completionCondition: 'green', stopReasons: ['stop'] } })
  const rejected = await rejectPlanItem(remote, 's1', { id: 'PLAN-001', expectedRevision: 3, reason: 'Not now' })
  assert.equal(rejected.ok, true)
  assert.deepEqual(JSON.parse(seen[1].raw.slice('/state '.length)), { op: 'reject', id: 'PLAN-001', expectedRevision: 3, reason: 'Not now' })
})
