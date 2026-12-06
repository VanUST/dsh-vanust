/*
PROOF: a criteria edit from the requirement card keeps the id of every criterion whose text did not change
Behavior: requirementEditChanges maps the edited lines onto the requirement's own criterion ids: an
  unchanged line keeps its id, a new or rewritten line takes an unused id in the same style
  (PA-AC-4 after PA-AC-1..3, AC-4 after AC-1..3), and a removed line's id is not handed to a new
  line; the unverified warning appears whenever the set of ids changes.
Fails when: a save renumbers the criteria by position (AC-1..N), so editing one line moves the
  coverage of its neighbours to another id, or a deleted id comes back on a new line.
Production path: plugins/project-state-panel/client.js - requirementEditChanges, the criteria
  branch of RequirementCard's save; the write is one /analysis upsert carrying the requirements.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')

function loadPanel() {
  const react = {
    createElement: () => null,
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

/** One analysis row whose criteria carry explicit ids, the shape the owner edits in the card. */
function rowWith(criteria) {
  const record = {
    id: 'init-panel',
    rev: 3,
    requirements: [{ id: 'P-1', text: 'A requirement.', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria }],
  }
  const data = { phase: 'ready', analysis: [record], index: { debt: { items: [] }, tasks: [] }, entities: new Map() }
  return api.analysisRequirementRows(data)[0]
}

const three = [
  { id: 'PA-AC-1', text: 'first' },
  { id: 'PA-AC-2', text: 'second' },
  { id: 'PA-AC-3', text: 'third' },
]

test('a new line inserted before the others leaves their ids alone and takes the next free id', () => {
  const edit = api.requirementEditChanges(rowWith(three), { kind: 'criteria', criteria: ['new first', 'first', 'second', 'third'] })
  assert.equal(edit.ok, true)
  assert.deepEqual(edit.changes.criteria.map((criterion) => criterion.id), ['PA-AC-4', 'PA-AC-1', 'PA-AC-2', 'PA-AC-3'])
  assert.match(edit.warning ?? '', /unverified/)
})

test('editing the text of one criterion does not move the ids of its neighbours', () => {
  const edit = api.requirementEditChanges(rowWith(three), { kind: 'criteria', criteria: ['first', 'second changed', 'third'] })
  assert.equal(edit.ok, true)
  const ids = edit.changes.criteria.map((criterion) => criterion.id)
  assert.equal(ids[0], 'PA-AC-1')
  assert.equal(ids[2], 'PA-AC-3')
  assert.equal(ids.includes('PA-AC-2'), false, 'the rewritten line must not reuse the id it had')
  assert.equal(new Set(ids).size, ids.length, 'the ids stay unique')
  assert.match(edit.warning ?? '', /unverified/)
})

test('a new line takes the free id in the record own style, and a removed id stays removed', () => {
  const row = rowWith([
    { id: 'AC-1', text: 'first' },
    { id: 'AC-2', text: 'second' },
    { id: 'AC-3', text: 'third' },
  ])
  const edit = api.requirementEditChanges(row, { kind: 'criteria', criteria: ['first', 'third', 'fourth'] })
  assert.equal(edit.ok, true)
  assert.deepEqual(edit.changes.criteria.map((criterion) => criterion.id), ['AC-1', 'AC-3', 'AC-4'])
  assert.match(edit.warning ?? '', /unverified/)
})

test('an acceptance-only requirement keeps the acceptance shape and still warns when the id set changes', () => {
  const record = {
    id: 'init-panel',
    rev: 3,
    requirements: [{ id: 'P-1', text: 'A requirement.', status: 'unverified', tier: 'normal', source: { by: 'agent' }, acceptance: ['first', 'second'] }],
  }
  const row = api.analysisRequirementRows({ phase: 'ready', analysis: [record], index: { debt: { items: [] }, tasks: [] }, entities: new Map() })[0]
  const edit = api.requirementEditChanges(row, { kind: 'criteria', criteria: ['first', 'second', 'third'] })
  assert.equal(edit.ok, true)
  assert.deepEqual(edit.changes.acceptance, ['first', 'second', 'third'])
  assert.equal(edit.changes.criteria, undefined)
  assert.match(edit.warning ?? '', /unverified/)
})
