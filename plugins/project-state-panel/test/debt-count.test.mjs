/*
PROOF: the panel corner shows the build and the brief queue, and the debt window is gone
Behavior: the page shows one build line from index.drift and no debt counter/DebtList window; the
  State badge shows the debt number and only opens the panel; "Only debt" filters requirements.
Fails when: a debt counter or dialog returns, the build line leaves drift, or the badge promises a list.
Production path: src/page/page-view.mjs, src/page.mjs, src/requirements.mjs over index.json.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')
const react = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
  Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
}
globalThis.require = (name) => (name === 'react' ? react : null)
const { renderPage } = await import('../src/page/page-view.mjs')
function loadPanel(useState) {
  const hooks = useState === undefined ? react : { ...react, useState }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? hooks : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported
}
const api = loadPanel().__test
const readyApi = loadPanel(() => [{ phase: 'ready', debt: 2, unfinished: 1, active: 0 }, () => {}]).__test
const noop = () => {}
const find = (node, pred, out = []) => { if (node === null || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) find(child, pred, out); return out } if (pred(node)) out.push(node); if (node.props !== undefined) find(node.props.children, pred, out); return out }
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : textOf(node.props?.children))
const page = (mode, drift = null) => renderPage({
  acceptRunFromCard: noop, analysisLinks: [], analysisRecords: [], changeStatus: noop, clearFilter: noop, closeDrawer: noop, closeSheet: noop, confirmDraft: noop, createInitiativeFromForm: noop, createRequirementFromForm: noop, data: { phase: 'ready' }, decideRequirementFromCard: noop, docs: { phase: 'unavailable' }, drawer: null, entityBusy: false, entityNotice: null, filter: null, filterTitle: '', filteredTasks: null, filteredTests: null, generatedAtLabel: '', heroTitle: { current: null }, hideChores: false, index: { lastSeq: 1, tasks: [], reqs: [], tests: [], decisions: [], drift }, intakeRequirement: noop, mode, modeButton: (id, label) => react.createElement('button', { id: 'ps-tab-' + id }, label), openEntity: noop, openIntake: noop, openMode: noop, openSession: noop, plan: { phase: 'idle' }, props: { layout: { selectPanel: noop } }, provenRequirements: [], railOpen: false, ready: true, refreshViews: noop, releaseEntityField: noop, remote: {}, removeRequirementFromCard: noop, reqBusy: false, reqCardKey: null, reqNotice: null, requirementRows: [], saveEntityFields: noop, saveRequirement: noop, selection: null, sessionId: 's', sessionsById: {}, setDocTarget: noop, setDrawerTab: noop, setFilter: noop, setHideChores: noop, setModeState: noop, setRailOpen: noop, setReloadToken: noop, setReqCardKey: noop, setReqNotice: noop, setTaskSort: noop, setTaskView: noop, sheet: null, sheetBusy: false, sheetNotice: null, startWork: noop, statusBusy: false, statusNotice: null, statusPinned: null, submitIntake: noop, taskSort: null, taskView: null, unfinishedTasks: 0, unpinRows: noop, verifiedTests: [], viewsBusy: false, viewsNote: null,
})
const namesOf = (node, out = []) => { for (const found of find(node, () => true)) if (typeof found.type === 'function') out.push(found.type.name); return out }

test('the header draws no debt counter', () => {
  const drawn = JSON.stringify(page('docs'))
  assert.equal(drawn.includes('"type":"dialog"'), false, 'a debt dialog came back')
  assert.equal(/DebtList|debt list|debt-list|DEBT_OPEN/.test(drawn), false, 'the debt window or its opener came back')
  assert.equal(/"className":"[^"]*\bdebt\b[^"]*"/.test(drawn), false, 'the corner still draws a DEBT counter')
})
test('the build line is one sentence from the drift projection', () => {
  assert.equal(api.buildLineOf({ status: 'in-sync', count: 0 }), 'Build: in sync')
  assert.equal(api.buildLineOf({ status: 'behind', count: 30 }), 'Build: behind (30)')
  assert.equal(api.buildLineOf({ status: 'unknown', count: null }), 'Build: not measured')
  assert.equal(api.buildLineOf(null), 'Build: not measured')
  const drawn = page('docs', { status: 'behind', count: 30 })
  assert.match(textOf(drawn), /Сборки различаются/, 'the left column has no divergence line')
  assert.equal((textOf(drawn).match(/Сборки различаются/g) ?? []).length, 1, 'the divergence line is drawn more than once')
  assert.equal(textOf(drawn).includes('Build: behind'), false, 'the old header build badge came back')
  const tabs = find(drawn, (node) => node.type === 'button' && String(node.props?.id ?? '').startsWith('ps-tab-')).map((node) => node.props.id)
  assert.equal(tabs.includes('ps-tab-drift'), false, 'drift is still a navigation mode')
  assert.equal(namesOf(drawn).includes('DriftMode'), false, 'the drift page component came back')
})
test('the debt lives on the requirements filter, and the badge keeps only its number', () => {
  const row = { id: 'P-1', key: 'init-panel#P-1', reqId: 'REQ-001', title: 'A requirement.', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [], covered: [], evidence: null, debt: true }
  const other = { ...row, id: 'P-2', key: 'init-panel#P-2', debt: false }
  const tree = api.RequirementsMode({ rows: [row, other], data: { analysis: [{ id: 'init-panel' }] }, analysisState: null, selection: null, onReload: noop, selectedReqId: null, expandedKey: null, coverage: null, busy: false, notice: null, onToggle: noop, onClose: noop, onSave: noop, onIntake: noop, onStartWork: noop, onOpenRequirement: noop, onFilter: noop, onOpenDocument: noop, onOpenMode: noop, remote: {}, sessionId: 's', onCreateRequirement: noop, onCreateInitiative: noop, onRetire: noop, onAcceptRun: noop, onCloseByDecision: noop })
  assert.match(textOf(tree), /Debt only/, 'the requirements filter lost the debt option')
  assert.deepEqual(api.filterRequirementRows([row, other], { debt: true }).map((entry) => entry.id), ['P-1'])
  const opened = []
  const badge = readyApi.PanelTrigger({ layout: { selectPanel: (id) => opened.push(id) }, sessionId: 's', remote: {} })
  const drawn = JSON.stringify(badge)
  assert.match(drawn, /Evidence debt: 2/, 'the State badge lost its debt number')
  assert.doesNotMatch(drawn, /debt list|debt-list|evidence-debt list/, 'the badge still points at a removed debt list')
  assert.equal(namesOf(badge).includes('DebtList'), false, 'the debt dialog came back')
  find(badge, (node) => node.type === 'button')[0].props.onClick()
  assert.deepEqual(opened, ['project-state'], 'the badge opens the panel, not a debt window')
})
