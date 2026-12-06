// Acceptance driver: a criteria edit keeps the id of every criterion whose text did not change, a
// new line takes a free id, and a removed id does not come back.
//
// Oracle: docs/analysis/panel-owner-view.json R-2 (REQ-354), PV-AC-3..4 and docs/OWNER-BRIEF.md:
// coverage must not move to another criterion because a neighbour line was edited.
// Public surface: the panel bundle's test hook (requirementEditChanges / analysisRequirementRows).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const SOURCE = readFileSync(join(ROOT, 'plugins', 'project-state-panel', 'client.js'), 'utf8')
const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail: String(detail).slice(0, 700) })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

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
  new Function('window', 'document', 'sessionStorage', SOURCE)(
    window,
    { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null },
    { getItem: () => null, setItem: () => {} },
  )
  return exported
}

const rowWith = (api, criteria) => {
  const record = {
    id: 'init-panel', rev: 3,
    requirements: [{ id: 'P-1', text: 'A requirement.', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria }],
  }
  return api.analysisRequirementRows({ phase: 'ready', analysis: [record], index: { debt: { items: [] }, tasks: [] }, entities: new Map() })[0]
}

let api = null
try {
  api = loadPanel().__test
  check('panel-loads', api !== null && typeof api.requirementEditChanges === 'function', api === null ? 'the bundle exported no test hook' : 'ok')
} catch (error) {
  check('panel-loads', false, error?.message ?? String(error))
}

const three = [{ id: 'PA-AC-1', text: 'first' }, { id: 'PA-AC-2', text: 'second' }, { id: 'PA-AC-3', text: 'third' }]

if (api !== null && typeof api.requirementEditChanges === 'function') {
  // A line inserted BEFORE the others: the existing ids stay with their own text.
  const inserted = api.requirementEditChanges(rowWith(api, three), { kind: 'criteria', criteria: ['new first', 'first', 'second', 'third'] })
  check('inserted-line-keeps-the-neighbour-ids', inserted?.ok === true && JSON.stringify(inserted.changes.criteria.map((c) => c.id)) === JSON.stringify(['PA-AC-4', 'PA-AC-1', 'PA-AC-2', 'PA-AC-3']), JSON.stringify(inserted?.changes?.criteria ?? inserted))
  check('inserted-line-carries-its-own-text', inserted?.changes?.criteria?.[0]?.text === 'new first', JSON.stringify(inserted?.changes?.criteria?.[0]))

  // Editing the text of one criterion must not move the ids of its neighbours.
  const edited = api.requirementEditChanges(rowWith(api, three), { kind: 'criteria', criteria: ['first', 'second changed', 'third'] })
  const ids = (edited?.changes?.criteria ?? []).map((c) => c.id)
  check('edited-line-keeps-the-neighbour-ids', edited?.ok === true && ids[0] === 'PA-AC-1' && ids[2] === 'PA-AC-3', JSON.stringify(ids))
  check('edited-line-does-not-reuse-its-old-id', ids.includes('PA-AC-2') === false, JSON.stringify(ids))
  check('edited-ids-stay-unique', new Set(ids).size === ids.length, JSON.stringify(ids))

  // A removed id is not handed to a new line.
  const removed = api.requirementEditChanges(rowWith(api, [{ id: 'AC-1', text: 'first' }, { id: 'AC-2', text: 'second' }, { id: 'AC-3', text: 'third' }]), { kind: 'criteria', criteria: ['first', 'third', 'fourth'] })
  check('removed-id-is-not-returned', removed?.ok === true && JSON.stringify(removed.changes.criteria.map((c) => c.id)) === JSON.stringify(['AC-1', 'AC-3', 'AC-4']), JSON.stringify(removed?.changes?.criteria ?? removed))
  check('changed-id-set-warns-unverified', /unverified/.test(removed?.warning ?? ''), String(removed?.warning))
}

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
const failed = results.filter((entry) => !entry.pass)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['PV-AC-3', 'PV-AC-4'], results: results.map(({ name, pass, detail }) => ({ name, pass, detail })) }
console.log(JSON.stringify({ root: ROOT, failed: failed.map((entry) => entry.name), results }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
