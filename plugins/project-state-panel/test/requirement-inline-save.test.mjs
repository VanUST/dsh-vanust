/* PROOF: owner edits and confirmation
Behavior: one save edits one row; drafts say who confirms.
Fails when: another requirement changes, focus is lost or confirmation is hidden.
Production path: plugins/project-state-panel/src/requirements.mjs RequirementRow, RequirementCard. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')

function loadPanel(custom) {
  const react = custom ?? {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported
}
const api = loadPanel().__test

function fixture() {
  const record = { id: 'init-panel', rev: 7, requirements: [
    { id: 'P-1', text: 'first', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [{ id: 'AC-1', text: 'one' }, { id: 'AC-2', text: 'two' }] },
    { id: 'P-2', text: 'second', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [{ id: 'AC-1', text: 'other' }] },
  ] }
  const data = { phase: 'ready', analysis: [record], index: { debt: { items: [] }, tasks: [] }, entities: new Map() }
  return { record, row: api.analysisRequirementRows(data)[0] }
}
test('an unconfirmed draft says who must confirm it', () => {
  assert.match(JSON.stringify(api.RequirementRow({ row: { ...fixture().row, draft: true } })), /Awaiting owner confirmation/)
})
test('text, weight, capability and criteria travel in one combined change', () => {
  const { row } = fixture()
  const change = api.requirementEditChanges(row, { kind: 'combined', text: 'first changed', tier: 'must', capability: 'Просмотр', criteria: ['one changed', 'two'] })
  assert.equal(change.changes.capability, 'Просмотр')
  assert.equal(change.ok, true)
  assert.equal(change.changes.text, 'first changed')
  assert.equal(change.changes.tier, 'must')
  assert.deepEqual(change.changes.criteria.map((criterion) => criterion.text), ['one changed', 'two'])
  assert.match(change.warning ?? '', /unverified/, 'a changed criterion id must warn before the write')
})
test('one combined save is one /analysis upsert and changes exactly one row', async () => {
  const { record, row } = fixture()
  const change = api.requirementEditChanges(row, { kind: 'combined', text: 'first changed', tier: 'must', criteria: ['one changed', 'two'] })
  const requirements = api.requirementsAfterEdit(record, 'P-1', change.changes)
  const calls = []
  const remote = { commands: { execute: async (sessionId, text) => { calls.push(text); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, rev: 8 }) } } } } } }
  const saved = await api.editAnalysisRequirement(remote, 's', { initiative: 'init-panel', expectedRev: record.rev, requirements })
  assert.equal(saved.ok, true)
  assert.equal(calls.length, 1, 'one save must make one command call')
  const op = JSON.parse(calls[0].slice('/analysis '.length))
  assert.equal(op.op, 'upsert')
  assert.equal(op.patch.requirements.length, 2)
  assert.equal(op.patch.requirements.find((entry) => entry.id === 'P-1').text, 'first changed')
  assert.equal(op.patch.requirements.find((entry) => entry.id === 'P-1').tier, 'must')
  assert.equal(op.patch.requirements.find((entry) => entry.id === 'P-2').text, 'second')
  assert.deepEqual(op.patch.requirements.find((entry) => entry.id === 'P-2').criteria, [{ id: 'AC-1', text: 'other' }])
})
function treeButton(node, label) {
  if (node === null || node === undefined || typeof node !== 'object') return null
  if (Array.isArray(node)) { for (const child of node) { const found = treeButton(child, label); if (found !== null) return found } return null }
  const children = node.props?.children
  const flat = Array.isArray(children) ? children : [children]
  if (node.type === 'button' && flat.some((child) => child === label)) return node
  return treeButton(children, label)
}
function editorTree(row, onSave, onClose) {
  const coverage = { phase: 'ready', value: { schemaVersion: 1, complete: true, inputs: { analysis: 'a', cases: 'c', mirrors: 'm' }, requirements: [{ initiative: 'init-panel', requirementId: 'P-1' }], rows: [{ initiative: 'init-panel', requirementId: 'P-1', case: 'case-1', state: 'uncovered', run: '', runState: 'not run', fingerprint: 'unknown', reason: 'no active case', criteria: [], coveredCriterionIds: [], decisions: [] }], unresolved: [] } }
  return api.RequirementCard({ row, coverage, busy: false, notice: null, onClose, onSave, onOpenRequirement() {}, onFilter() {} })
}
test('Save is one onSave call, Cancel sends nothing, and Esc closes', () => {
  const { row } = fixture()
  let saved = 0
  let closed = 0
  const tree = editorTree(row, () => { saved += 1 }, () => { closed += 1 })
  const save = treeButton(tree, 'Save')
  assert.ok(save, 'the Save button is missing')
  save.props.onClick()
  assert.equal(saved, 1, 'one click must make one save call')
  const cancel = treeButton(tree, 'Cancel')
  assert.ok(cancel, 'the Cancel button is missing')
  cancel.props.onClick()
  assert.equal(closed, 1, 'Cancel must close the editor')
  assert.equal(saved, 1, 'Cancel must not save')
  tree.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  assert.equal(closed, 2, 'Esc must close the editor')
  assert.equal(saved, 1, 'Esc must not save')
})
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
test('the inline editor has one Save/Cancel pair and no modal or three save buttons', () => {
  const { row } = fixture()
  const tree = editorTree(row, () => {}, () => {})
  const drawn = JSON.stringify(tree)
  for (const label of ['Save text', 'Save weight', 'Save criteria']) assert.equal(drawn.includes(label), false, `${label} is back`)
  assert.doesNotMatch(drawn, /"type":"dialog"|"className":"ps-reqcard"/, 'the modal card is back')
  assert.match(drawn, /"className":"ps-reqeditor"/, 'the inline editor is missing')
  assert.ok(treeButton(tree, 'Save') && treeButton(tree, 'Cancel'), 'the Save/Cancel pair is missing')
  const hooks = hookedReact()
  const rowApi = loadPanel(hooks.react).__test
  const one = fixture().row
  const open = hooks.render(() => rowApi.RequirementRow({ row: one, selected: true, onToggle() {}, editor: null }))
  assert.equal(open.props.children[0].props['aria-expanded'], 'true', 'the row must announce its expanded state')
  let focused = 0
  open.props.children[0].props.ref.current = { focus: () => { focused += 1 } }
  const closed = hooks.render(() => rowApi.RequirementRow({ row: one, selected: false, onToggle() {}, editor: null }))
  assert.equal(closed.props.children[0].props['aria-expanded'], 'false')
  assert.equal(focused, 1, 'focus must return to the row when the editor closes')
})
