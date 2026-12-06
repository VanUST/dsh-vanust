/*
PROOF: one inline save sends one /analysis upsert and changes one requirement row
Behavior: the expanded requirement editor builds a combined patch from its text, weight and
  criteria; requirementsAfterEdit changes only that row; editAnalysisRequirement sends exactly
  one /analysis upsert. Cancel calls onClose and sends nothing, and the old three save buttons
  and the modal card are gone.
Fails when: Save text / Save weight / Save criteria come back as three writes, a second
  requirement changes, the editor opens in a dialog, or Cancel writes.
Production path: plugins/project-state-panel/client.js - requirementEditChanges (combined),
  requirementsAfterEdit, editAnalysisRequirement, RequirementCard; one save through /analysis.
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
    useEffect: () => {},
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(
    window,
    { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null },
    { getItem: () => null, setItem: () => {} },
  )
  return exported
}

const api = loadPanel().__test

function fixture() {
  const record = {
    id: 'init-panel', rev: 7,
    requirements: [
      { id: 'P-1', text: 'first', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [{ id: 'AC-1', text: 'one' }, { id: 'AC-2', text: 'two' }] },
      { id: 'P-2', text: 'second', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [{ id: 'AC-1', text: 'other' }] },
    ],
  }
  const data = { phase: 'ready', analysis: [record], index: { debt: { items: [] }, tasks: [] }, entities: new Map() }
  return { record, row: api.analysisRequirementRows(data)[0] }
}

test('text, weight and criteria travel in one combined change', () => {
  const { row } = fixture()
  const change = api.requirementEditChanges(row, { kind: 'combined', text: 'first changed', tier: 'must', criteria: ['one changed', 'two'] })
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
  if (Array.isArray(node)) {
    for (const child of node) { const found = treeButton(child, label); if (found !== null) return found }
    return null
  }
  const children = node.props?.children
  const flat = Array.isArray(children) ? children : [children]
  if (node.type === 'button' && flat.some((child) => child === label)) return node
  return treeButton(children, label)
}

function editorTree(row, onSave, onClose) {
  const coverage = {
    phase: 'ready',
    value: {
      schemaVersion: 1, complete: true, inputs: { analysis: 'a', cases: 'c', mirrors: 'm' },
      requirements: [{ initiative: 'init-panel', requirementId: 'P-1' }],
      rows: [{ initiative: 'init-panel', requirementId: 'P-1', case: 'case-1', state: 'uncovered', run: '', runState: 'not run', fingerprint: 'unknown', reason: 'no active case', criteria: [], coveredCriterionIds: [], decisions: [] }],
      unresolved: [],
    },
  }
  return api.RequirementCard({ row, coverage, busy: false, notice: null, onClose, onSave, onOpenRequirement() {}, onFilter() {} })
}

test('Save is one onSave call, Cancel sends nothing, and Esc closes', () => {
  const { row } = fixture()
  let saved = 0
  let closed = 0
  const tree = editorTree(row, () => { saved += 1 }, () => { closed += 1 })
  const save = treeButton(tree, 'Сохранить')
  assert.ok(save, 'the Save button is missing')
  save.props.onClick()
  assert.equal(saved, 1, 'one click must make one save call')
  const cancel = treeButton(tree, 'Отмена')
  assert.ok(cancel, 'the Cancel button is missing')
  cancel.props.onClick()
  assert.equal(closed, 1, 'Cancel must close the editor')
  assert.equal(saved, 1, 'Cancel must not save')
  tree.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  assert.equal(closed, 2, 'Esc must close the editor')
  assert.equal(saved, 1, 'Esc must not save')
})

test('the inline editor has one Save/Cancel pair and no modal or three save buttons', () => {
  assert.equal(SOURCE.includes("'Save text'"), false, 'Save text is back')
  assert.equal(SOURCE.includes("'Save weight'"), false, 'Save weight is back')
  assert.equal(SOURCE.includes("'Save criteria'"), false, 'Save criteria is back')
  assert.equal(/dialog\.ps-reqcard|className: 'ps-reqcard'/.test(SOURCE), false, 'the modal card is back')
  assert.match(SOURCE, /className: 'ps-reqeditor'/, 'the inline editor is missing')
  assert.match(SOURCE, /'Сохранить'/, 'the save button is missing')
  assert.match(SOURCE, /'Отмена'/, 'the cancel button is missing')
  assert.match(SOURCE, /event\.key === 'Escape'/, 'Esc must close the inline editor without saving')
  assert.match(SOURCE, /buttonRef\.current\.focus\(\)/, 'focus must return to the row when the editor closes')
  assert.match(SOURCE, /'aria-expanded': selected \? 'true' : 'false'/, 'the row must announce its expanded state')
  assert.equal((SOURCE.match(/onSave\(row, changes\.changes\)/g) || []).length, 2, 'only the combined save and the decision save may call onSave')
})
