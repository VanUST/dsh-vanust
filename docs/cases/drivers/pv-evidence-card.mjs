// Acceptance driver: the requirement card shows the proof state from state/views/coverage.json, with
// its reason, and says "not measured" when the projection is unavailable, incomplete or rowless.
//
// Oracle: docs/analysis/panel-owner-view.json R-1 (REQ-353), PV-AC-1..2 and docs/OWNER-BRIEF.md
// (sha256 39587a29…): the owner sees whether a requirement's proof holds now, and why it does not.
// Public surface: the panel bundle's own test hook (RequirementCard / analysisRequirementRows), the
// same entry the panel's tests and the served client use. No server, no live home write.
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

const textOf = (node) => {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  if (typeof node === 'object' && typeof node.type === 'function') return textOf(node.type(node.props))
  if (typeof node === 'object' && node.props !== undefined) return textOf(node.props.children)
  return ''
}

const record = {
  id: 'init-panel', rev: 3,
  requirements: [{ id: 'P-1', text: 'A requirement.', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [{ id: 'AC-1', text: 'first' }] }],
  trace: [{ requirementId: 'P-1', tasks: [{ taskId: 'TASK-1', evidence: [{ runId: 'run-9', finishedAt: '2026-12-04T08:52:44.256Z', exitCode: 0, caseId: 'case-1' }] }] }],
}
const data = { phase: 'ready', analysis: [record], index: { debt: { items: [] }, tasks: [] }, entities: new Map() }

let api = null
try {
  api = loadPanel().__test
  check('panel-loads', api !== null && typeof api.RequirementCard === 'function', api === null ? 'the bundle exported no test hook' : 'ok')
} catch (error) {
  check('panel-loads', false, error?.message ?? String(error))
}

const projection = (overrides = {}) => ({
  schemaVersion: 1, complete: true,
  inputs: { analysis: 'a-digest', cases: 'b-digest', mirrors: 'c-digest' },
  requirements: [{ initiative: 'init-panel', requirementId: 'P-1' }],
  rows: [{ initiative: 'init-panel', requirementId: 'P-1', case: 'case-1', state: 'stale', run: 'run-9', runState: 'passed', fingerprint: 'unknown', reason: '', criteria: [], coveredCriterionIds: [], decisions: [] }],
  unresolved: [],
  ...overrides,
})

const cardText = (coverage) => textOf(api.RequirementCard({
  row: api.analysisRequirementRows(data)[0], coverage, busy: false, notice: null,
  onClose() {}, onSave() {}, onOpenRequirement() {}, onFilter() {},
})).replace(/\s+/g, ' ').trim()

if (api !== null && typeof api.RequirementCard === 'function') {
  const stale = cardText({ phase: 'ready', value: projection() })
  check('stale-card-shows-proof-and-state', /Доказательство/.test(stale) && /устарело/.test(stale), stale.slice(0, 300))
  check('stale-card-names-the-reason', /проверенные файлы изменились после последнего прогона/.test(stale), stale.slice(0, 400))
  check('stale-card-shows-the-last-run', /Последний прогон/.test(stale) && /run-9/.test(stale) && /прошёл/.test(stale), stale.slice(0, 400))
  check('stale-card-names-the-unknown-fingerprint', /отпечаток сборки/.test(stale), stale.slice(0, 500))

  const uncoveredRow = { ...projection().rows[0], case: '', run: '', runState: '', state: 'uncovered', reason: 'no active case' }
  const uncovered = cardText({ phase: 'ready', value: projection({ rows: [uncoveredRow] }) })
  check('uncovered-card-names-the-state', /не покрыто/.test(uncovered), uncovered.slice(0, 400))
  check('uncovered-card-names-the-reason', /нет действующего кейса/.test(uncovered), uncovered.slice(0, 400))

  for (const [label, coverage] of [
    ['unavailable', { phase: 'unavailable', code: 'coverage_unreadable', message: 'coverage.json could not be read' }],
    ['incomplete', { phase: 'ready', value: projection({ complete: false }) }],
    ['rowless', { phase: 'ready', value: projection({ requirements: [], rows: [], unresolved: [] }) }],
  ]) {
    const text = cardText(coverage)
    check(`${label}-projection-reads-as-not-measured`, /Не измерено/.test(text), text.slice(0, 300))
    check(`${label}-projection-draws-no-run-row`, !/Состояние прогона/.test(text), text.slice(0, 300))
  }
}

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
const failed = results.filter((entry) => !entry.pass)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['PV-AC-1', 'PV-AC-2'], results: results.map(({ name, pass, detail }) => ({ name, pass, detail })) }
console.log(JSON.stringify({ root: ROOT, failed: failed.map((entry) => entry.name), results }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
