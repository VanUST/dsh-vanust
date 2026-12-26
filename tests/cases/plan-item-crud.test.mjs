/*
PROOF: acceptance case R-PLANVIEW (P3) - plan item CRUD through /state and the panel form
Behaviour: drives the product's /state command (apply from plugins/project-state/index.mjs) and the
  built panel (client.js loaded as the panel tests do, no source-text assertions). Asserts from the
  requirement: an owner create writes an approved plan item; a non-owner (architect) create stays
  proposed; an edit with expectedRevision succeeds and a stale revision is refused
  revision_conflict leaving the file unchanged; a reject sets rejected, keeps the reason and does
  not delete the item; the plan screen draws Create/Edit/Reject plan item forms with their fields
  and disables the inputs without a command transport.
Fails when: owner create is proposed, architect create is approved, a stale edit lands, reject
  deletes the item or loses its reason, a CRUD form or its fields is missing, or the form stays
  writable without transport. It proves the plan-item CRUD part of R-PLANVIEW AC-1 (the screen
  shows several plan items and their links).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../plugins/project-state/index.mjs'

function host(cwd) {
  let command = null
  const ctx = {
    logger: { warn() {}, info() {} },
    provide() { return () => {} },
    effect() { return () => {} },
    commands: { register(definition) { command = definition } },
  }
  const service = apply(ctx, { now: () => '2026-01-01T00:00:00.000Z' })
  const invoke = async (op) => command.handler({ rawInput: JSON.stringify(op), agent: { session: { header: { cwd } } } })
  return { service, invoke }
}
const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const readPanel = () => {
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props ?? {}), children } }),
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  const source = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')
  new Function('window', 'document', 'sessionStorage', source)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} }, () => {}, () => {})
  return exported
}
const render = (node) => (node === null || node === undefined || typeof node !== 'object' ? node : Array.isArray(node) ? node.map(render) : typeof node.type === 'function' ? render(node.type(node.props)) : { ...node, props: { ...(node.props ?? {}), children: render(node.props?.children) } })
const flatten = (node, out = []) => { if (node === null || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) flatten(child, out); return out } out.push(node); flatten(node.props?.children, out); return out }
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : typeof node.type === 'function' ? textOf(node.type(node.props)) : textOf(node.props?.children))
const metrics = {}

// 1. owner create writes an approved plan item; a non-owner create stays proposed
{
  const cwd = await mkdtemp(join(tmpdir(), 'accept-plan-'))
  const { service, invoke } = host(cwd)
  const created = await invoke({ op: 'create', kind: 'plan', title: 'First item', body: 'Do the work', order: 1, batchId: 'B-1', verification: 'proof', completionCondition: 'checks are green', stopReasons: ['blocked', 'wait'] })
  assert.equal(created.kind, 'success', created.text)
  const payload = JSON.parse(created.text)
  assert.match(payload.id, /^PLAN-\d{3,}$/)
  const file = await readFile(join(cwd, 'state', 'plan', payload.id + '.md'), 'utf8')
  assert.match(file, /status: approved/)
  assert.match(file, /batchId: B-1/)
  assert.match(file, /verification: proof/)
  metrics.owner_create_ok = 1
  const proposed = await service.create(cwd, 'plan', { title: 'Architect item', order: 2, role: 'architect' })
  assert.equal(proposed.ok, true, JSON.stringify(proposed))
  const proposedFile = await readFile(join(cwd, 'state', 'plan', proposed.id + '.md'), 'utf8')
  assert.match(proposedFile, /status: proposed/)
  metrics.nonowner_create_ok = 1
  // edit with expectedRevision succeeds; a stale revision is refused and the file stays unchanged
  const edited = await invoke({ op: 'edit', id: payload.id, expectedRevision: 1, patch: { title: 'Renamed' } })
  assert.equal(edited.kind, 'success', edited.text)
  const editedFile = await readFile(join(cwd, 'state', 'plan', payload.id + '.md'), 'utf8')
  assert.match(editedFile, /Renamed/)
  const stale = await invoke({ op: 'edit', id: payload.id, expectedRevision: 7, patch: { title: 'Stale' } })
  assert.equal(stale.kind, 'error')
  assert.match(stale.text, /revision_conflict/)
  assert.equal(await readFile(join(cwd, 'state', 'plan', payload.id + '.md'), 'utf8'), editedFile)
  metrics.cas_edit_ok = 1
  // reject sets rejected, keeps the reason, and does not delete the item
  const rejected = await invoke({ op: 'reject', id: payload.id, expectedRevision: 2, reason: 'No longer needed' })
  assert.equal(rejected.kind, 'success', rejected.text)
  const rejectedPath = join(cwd, 'state', 'plan', payload.id + '.md')
  assert.equal(existsSync(rejectedPath), true, 'reject must keep the plan item')
  const rejectedFile = await readFile(rejectedPath, 'utf8')
  assert.match(rejectedFile, /status: rejected/)
  assert.match(rejectedFile, /No longer needed/)
  const staleReject = await invoke({ op: 'reject', id: payload.id, expectedRevision: 2, reason: 'Again' })
  assert.equal(staleReject.kind, 'error')
  assert.match(staleReject.text, /revision_conflict/)
  metrics.reject_ok = 1
}

// 2. the plan screen draws the owner CRUD forms and is read-only without a command transport
{
  const api = readPanel().__test
  const plan = {
    schemaVersion: 2, complete: true, counts: { approved: 1, proposed: 0, rejected: 0 },
    items: [{ id: 'PLAN-001', title: 'First', order: 1, status: 'approved', planned: false, batchId: 'B-1', verification: 'proof', completionCondition: 'green', stopReasons: ['stop'], requirements: [], cases: [], tasks: [], revision: 1 }],
    groups: [{ batchId: 'B-1', order: 1, items: ['PLAN-001'] }], anchor: { planId: 'PLAN-001', order: 1 },
  }
  const tree = render(api.PlanMode({ plan: { phase: 'ready', value: plan }, rows: [], data: {}, remote: { commands: { execute: async () => ({ ok: true }) } }, sessionId: 's1', busy: false }))
  const forms = flatten(tree).filter((node) => node.type === 'form')
  assert.deepEqual(forms.map((form) => form.props['aria-label']), ['Create plan item', 'Edit plan item', 'Reject plan item'])
  const text = textOf(tree)
  for (const label of ['Title', 'Body', 'Order', 'Batch', 'Verification', 'Completion condition', 'Stop reasons', 'Reason', 'Create plan item', 'Save changes', 'Reject with reason']) {
    assert.ok(text.includes(label), 'the plan screen lost its CRUD label ' + label)
  }
  const blocked = render(api.PlanMode({ plan: { phase: 'ready', value: plan }, rows: [], data: {}, busy: false }))
  assert.ok(flatten(blocked).some((node) => node.type === 'input' && node.props.disabled === true), 'without a command transport the plan forms must be read-only')
  metrics.panel_form_ok = 1
}

const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1'] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-PLANVIEW: plan item CRUD through /state and the panel form', () => {
  for (const name of ['owner_create_ok', 'nonowner_create_ok', 'cas_edit_ok', 'reject_ok', 'panel_form_ok']) assert.equal(metrics[name], 1, name + ' did not hold')
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
