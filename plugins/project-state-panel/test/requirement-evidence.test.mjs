/*
PROOF: the requirement card shows whether the projected proof holds now, or says it is not measured
Behavior: RequirementCard draws the coverage row(s) for the requirement's initiative and
  requirementId: state, the stale reason, the last run id, the run state and the fingerprint, and
  names an unknown fingerprint as unknown. When the projection is unavailable, incomplete or has no
  row for the requirement, the card says "Not measured" instead of drawing an empty evidence block.
Fails when: the card shows only the analysis evidence object, so a stale case or an unknown build
  looks like current proof, or an unreadable projection reads as "no evidence".
Production path: plugins/project-state-panel/client.js - requirementCoverageOf, RequirementEvidence,
  RequirementCard; the projection is state/views/coverage.json written by project-state.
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

/** The visible text of a rendered tree; a function component is called like React would call it. */
function textOf(node) {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  if (typeof node === 'object' && typeof node.type === 'function') return textOf(node.type(node.props))
  if (typeof node === 'object' && node.props !== undefined) return textOf(node.props.children)
  return ''
}

function rowOf() {
  const record = {
    id: 'init-panel',
    rev: 3,
    requirements: [{ id: 'P-1', text: 'A requirement.', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [{ id: 'AC-1', text: 'first' }] }],
    trace: [{
      requirementId: 'P-1',
      tasks: [{ taskId: 'TASK-1', evidence: [{ runId: 'run-9', finishedAt: '2026-12-04T08:52:44.256Z', exitCode: 0, caseId: 'case-1' }] }],
    }],
  }
  const data = { phase: 'ready', analysis: [record], index: { debt: { items: [] }, tasks: [] }, entities: new Map() }
  return api.analysisRequirementRows(data)[0]
}

function cardText(coverage) {
  const card = api.RequirementCard({ row: rowOf(), coverage, busy: false, notice: null, onClose() {}, onSave() {}, onOpenRequirement() {}, onFilter() {} })
  return textOf(card).replace(/\s+/g, ' ').trim()
}

function projection(overrides = {}) {
  return {
    schemaVersion: 1,
    complete: true,
    inputs: { analysis: 'analysis-digest', cases: 'cases-digest', mirrors: 'mirrors-digest' },
    requirements: [{ initiative: 'init-panel', requirementId: 'P-1' }],
    rows: [{
      initiative: 'init-panel', requirementId: 'P-1', case: 'case-1', state: 'stale', run: 'run-9', runState: 'passed',
      fingerprint: 'unknown', reason: '', criteria: [], coveredCriterionIds: [], decisions: [],
    }],
    unresolved: [],
    ...overrides,
  }
}

test('the card names the stale proof, its reason, the last run and the unknown fingerprint', () => {
  const text = cardText({ phase: 'ready', value: projection() })
  assert.match(text, /Доказательство/)
  assert.match(text, /устарело/)
  assert.match(text, /проверенные файлы изменились после последнего прогона/)
  assert.match(text, /Последний прогон/)
  assert.match(text, /run-9/)
  assert.match(text, /Состояние прогона/)
  assert.match(text, /прошёл/)
  assert.match(text, /Завершён/)
  assert.match(text, /Код возврата/)
  assert.match(text, /принятый прогон/)
  assert.match(text, /неизвестен — проекция не записала отпечаток сборки/)
})

test('an unavailable, incomplete or rowless projection reads as not measured', () => {
  for (const coverage of [
    { phase: 'unavailable', code: 'coverage_unreadable', message: 'coverage.json could not be read' },
    { phase: 'ready', value: projection({ complete: false }) },
    { phase: 'ready', value: projection({ requirements: [], rows: [], unresolved: [] }) },
  ]) {
    const text = cardText(coverage)
    assert.match(text, /Не измерено/, JSON.stringify(coverage))
    assert.doesNotMatch(text, /Состояние прогона/, 'an unmeasured card must not draw an empty run row')
  }
})
