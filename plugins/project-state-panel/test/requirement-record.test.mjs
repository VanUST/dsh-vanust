/*
PROOF: the Requirements screen reads the analysis record, and the owner writes it through /analysis
Behavior: analysisRequirementRows builds rows with status, tier, source, criteria, evidence, deferral and
  the projection debt; requirementEditChanges builds only accepted edits; PlanMode and RequirementsMode
  draw the projection/record model; drift unmeasured is null; Drawer and TestsMode never use the REQ mirror.
Fails when: a row loses a field, an edit writes a run-only status or bare deferral, the panel regroups
  the plan, an unmeasured drift is zero, or a screen falls back to the REQ mirror.
Production path: src/store/requirement-rows.mjs, requirements.mjs, plan.mjs, tests.mjs, dialogs.mjs.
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
const { RequirementsMode, RequirementRow, RequirementCard } = await import('../src/requirements.mjs')
const { PlanMode: SrcPlanMode } = await import('../src/plan.mjs')
const { PlanGraph } = await import('../src/plan-graph.mjs')
const { TestsMode } = await import('../src/tests.mjs')
const { CaseDetail, CaseLibrarySection } = await import('../src/cases-mode.mjs')
const { Drawer } = await import('../src/dialogs.mjs')
const { renderPage } = await import('../src/page/page-view.mjs')
function loadPanel() {
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported
}
const api = loadPanel().__test
const noop = () => {}
const find = (node, pred, out = []) => { if (node === null || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) find(child, pred, out); return out } if (pred(node)) out.push(node); if (node.props !== undefined) find(node.props.children, pred, out); return out }
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : textOf(node.props?.children))
const namesOf = (node) => find(node, (entry) => typeof entry.type === 'function').map((entry) => entry.type.name)
const classesOf = (node) => find(node, (entry) => typeof entry.props?.className === 'string').map((entry) => entry.props.className)
const record = {
  id: 'init-panel', rev: 7, requirements: [
    { id: 'P-1', kind: 'BR', text: 'The owner sees the status from the analysis record.', acceptance: ['row shows status', 'row shows tier'], status: 'proven', tier: 'must', capability: 'the owner manages requirements', source: { by: 'owner', quote: 'yes' }, build: { kind: 'tree', hash: 'sha256:abc' }, provenAt: '2026-12-02T16:00:00.000Z' },
    { id: 'P-2', kind: 'FR', text: 'A deferred requirement stays visible.', acceptance: ['deferral has a date'], status: 'deferred', tier: 'normal', capability: 'nothing is lost', source: { by: 'owner', quote: 'later' }, reason: 'waiting', expiresAt: '2026-12-20T09:00:00.000Z', ownerQuote: 'later' },
    { id: 'P-3', kind: 'FR', text: 'A backlog idea.', acceptance: ['idea'], status: 'unverified', tier: 'backlog', capability: 'future', source: { by: 'agent' } },
    { id: 'P-4', kind: 'FR', text: 'An unproven requirement.', acceptance: ['proof'], status: 'unverified', tier: 'normal', capability: 'must be proven', source: { by: 'agent' } },
  ],
  trace: [{ requirementId: 'P-1', componentId: 'panel', status: 'proven', tasks: [{ taskId: 'TASK-1', evidence: [{ runId: 'run-1', build: { kind: 'tree', hash: 'sha256:abc' }, finishedAt: '2026-12-02T16:00:00.000Z', exitCode: 0, caseId: 'case-1', coveredCriterionIds: ['AC-1', 'AC-2'] }] }] }],
}
const data = {
  phase: 'ready', analysis: [record], index: { debt: { count: 2, threshold: 10, nextExpiry: '2026-12-20T09:00:00.000Z', items: [{ initiative: 'init-panel', requirementId: 'P-2', text: 'deferred', createdAt: '2026-12-02T00:00:00.000Z', status: 'deferred', tier: 'normal' }, { initiative: 'init-panel', requirementId: 'P-4', text: 'unproven', createdAt: '2026-12-02T00:00:00.000Z', status: 'unverified', tier: 'normal' }] }, tasks: [{ id: 'TASK-1', status: 'active', reqId: 'REQ-001' }], reqs: [], tests: [], decisions: [] },
  entities: new Map([['REQ-001', { kind: 'req', id: 'REQ-001', frontmatter: { analysisRef: { initiative: 'init-panel', requirementId: 'P-1' } } }]]),
}
const planValue = {
  schemaVersion: 1, counts: { nearestDeferral: null }, items: [], decisions: [], drafts: [], archived: [],
  initiatives: [{ id: 'init-panel', title: 'init', counts: {}, groups: [
    { id: 'decision', label: 'WRONG', requirements: [{ id: 'P-1', title: 'Принять.', status: 'proven', tier: 'must', debt: false, criteria: 2, evidence: { state: 'standing', verified: ['case-1'], failed: [], coveredCriterionIds: ['AC-1', 'AC-2'] }, workingTask: { id: 'TASK-1', title: 'Работа', status: 'active' } }] },
    { id: 'custom', label: 'Own words', requirements: [] },
  ] }],
}
const planTree = () => SrcPlanMode({ plan: { phase: 'ready', value: planValue }, rows: [], data: { index: { tasks: [] } }, selection: null, busy: false, notice: null, expandedKey: null, onToggle: noop, onReload: noop, remote: {}, sessionId: 's', onConfirmDraft: noop })
const pageFields = (mode) => ({ acceptRunFromCard: noop, analysisLinks: [], analysisRecords: [], changeStatus: noop, clearFilter: noop, closeDrawer: noop, closeSheet: noop, confirmDraft: noop, createInitiativeFromForm: noop, createRequirementFromForm: noop, data: { phase: 'ready' }, decideRequirementFromCard: noop, docs: { phase: 'unavailable' }, drawer: null, entityBusy: false, entityNotice: null, filter: null, filterTitle: '', filteredTasks: null, filteredTests: null, generatedAtLabel: '', heroTitle: { current: null }, hideChores: false, index: { lastSeq: 1, tasks: [], reqs: [], tests: [], decisions: [] }, intakeRequirement: noop, mode, modeButton: (id, label) => react.createElement('button', { id: 'ps-tab-' + id }, label), openEntity: noop, openIntake: noop, openMode: noop, openSession: noop, plan: { phase: 'ready', value: planValue }, props: { layout: { selectPanel: noop } }, provenRequirements: [], railOpen: false, ready: true, refreshViews: noop, releaseEntityField: noop, remote: {}, removeRequirementFromCard: noop, reqBusy: false, reqCardKey: null, reqNotice: null, requirementRows: [], saveEntityFields: noop, saveRequirement: noop, selection: null, sessionId: 's', sessionsById: {}, setDocTarget: noop, setDrawerTab: noop, setFilter: noop, setHideChores: noop, setModeState: noop, setRailOpen: noop, setReloadToken: noop, setReqCardKey: noop, setReqNotice: noop, setTaskSort: noop, setTaskView: noop, sheet: null, sheetBusy: false, sheetNotice: null, startWork: noop, statusBusy: false, statusNotice: null, statusPinned: null, submitIntake: noop, taskSort: null, taskView: null, unfinishedTasks: 0, unpinRows: noop, verifiedTests: [], viewsBusy: false, viewsNote: null })

test('the requirement row carries what the analysis record owns, not the REQ mirror', () => {
  const rows = api.analysisRequirementRows(data)
  assert.deepEqual(rows.map((row) => row.id), ['P-1', 'P-2', 'P-3', 'P-4'])
  const proven = rows[0]
  assert.equal(proven.status, 'proven')
  assert.equal(proven.tier, 'must')
  assert.deepEqual(proven.source, { by: 'owner', quote: 'yes' })
  assert.deepEqual(proven.criteria.map((criterion) => criterion.id), ['AC-1', 'AC-2'])
  assert.equal(proven.evidence.runId, 'run-1')
  assert.deepEqual(proven.covered, ['AC-1', 'AC-2'])
  assert.equal(proven.reqId, 'REQ-001')
  assert.equal(rows[1].deferral.expiresAt, '2026-12-20T09:00:00.000Z')
  assert.deepEqual(rows.filter((row) => row.debt).map((row) => row.id), ['P-2', 'P-4'], 'the debt flag is the projection list, not a second count')
})
test('the owner edit builds only the fields the analysis service accepts', () => {
  const rows = api.analysisRequirementRows(data)
  assert.deepEqual(api.requirementEditChanges(rows[3], { kind: 'text', text: 'New text' }).changes, { text: 'New text' })
  const criteria = api.requirementEditChanges(rows[0], { kind: 'criteria', criteria: ['new a', 'new b'] })
  assert.equal(criteria.ok, true)
  assert.match(criteria.warning, /returns this requirement to unverified/)
  assert.deepEqual(criteria.changes.acceptance, ['new a', 'new b'])
  const defer = api.requirementEditChanges(rows[1], { kind: 'defer', reason: 'r', expiresAt: '2026-12-30', quote: 'q' })
  assert.equal(defer.ok, true)
  assert.equal(defer.changes.status, 'deferred')
  assert.equal(defer.changes.expiresAt, '2026-12-30T23:59:59.000Z')
  assert.equal(defer.changes.source.by, 'owner')
  assert.equal(api.requirementEditChanges(rows[1], { kind: 'defer', reason: 'r', expiresAt: '2026-12-30', quote: '' }).code, 'deferral_owner_quote_required')
  assert.equal(api.requirementEditChanges(rows[1], { kind: 'defer', reason: 'r', expiresAt: '', quote: 'q' }).code, 'deferral_expires_required')
  const withdraw = api.requirementEditChanges(rows[1], { kind: 'withdraw', quote: 'stop it' })
  assert.equal(withdraw.changes.status, 'withdrawn')
  const supersede = api.requirementEditChanges(rows[1], { kind: 'supersede', replacement: 'P-1', quote: 'replaced' })
  assert.equal(supersede.changes.status, 'superseded')
  assert.equal(supersede.changes.by, 'P-1')
  assert.equal(api.requirementEditChanges(rows[1], { kind: 'supersede', replacement: 'NOPE', quote: 'q' }).code, 'supersession_owner_required')
})
test('the write is one /analysis upsert with the record revision and the full array', async () => {
  const calls = []
  const remote = { commands: { execute: async (sessionId, text) => { calls.push(text); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, initiative: 'init-panel', rev: 8 }) } } } } } }
  const requirements = api.requirementsAfterEdit(record, 'P-1', { text: 'changed' })
  const saved = await api.editAnalysisRequirement(remote, 'session-1', { initiative: 'init-panel', expectedRev: 7, requirements })
  assert.equal(saved.ok, true)
  assert.equal(calls.length, 1)
  assert.match(calls[0], /^\/analysis /)
  const op = JSON.parse(calls[0].slice('/analysis '.length))
  assert.equal(op.op, 'upsert')
  assert.equal(op.expectedRev, 7)
  assert.equal(op.patch.requirements.length, 4)
  assert.equal(op.patch.requirements.find((row) => row.id === 'P-1').text, 'changed')
  assert.equal(op.patch.requirements.find((row) => row.id === 'P-2').text, record.requirements[1].text)
  assert.equal((await api.editAnalysisRequirement(remote, 's', { initiative: 'x', expectedRev: null, requirements: [] })).code, 'revision_required')
})
test('a refusal keeps its code and a success keeps its payload', () => {
  const refused = api.parseAnalysisReply({ ok: true, value: { result: { kind: 'error', text: 'analysis: owner_status_forbidden; proven is set by an accepted run' } } })
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'owner_status_forbidden')
  assert.match(refused.message, /accepted run/)
  const ok = api.parseAnalysisReply({ ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, rev: 9 }) } } })
  assert.equal(ok.ok, true)
  assert.equal(ok.payload.rev, 9)
})
test('the plan groups by the next action come from the projection, not from the panel', () => {
  const tree = planTree()
  const text = textOf(tree)
  assert.match(text, /Needs decision/, 'the six group ids lose their panel words')
  assert.match(text, /Own words/, 'an unknown group loses the file label')
  assert.doesNotMatch(text, /WRONG|not started/i, 'the panel regroups or uses its old stage word')
  assert.equal(find(tree, (node) => node.type === PlanGraph).length, 1, 'the plan draws the graph instead of the repeated requirement list')
  assert.equal(find(tree, (node) => node.type === RequirementRow).length, 0, 'the plan repeats the requirement rows')
  assert.equal(namesOf(tree).includes('PlanRow'), false, 'the old plan row came back')
  const row = find(tree, (node) => node.type === PlanGraph)[0].props.rows.find((entry) => entry.key === 'init-panel#P-1')
  assert.equal(row.key, 'init-panel#P-1')
  assert.equal(row.workingTask.id, 'TASK-1')
  assert.deepEqual(row.evidence.coveredCriterionIds, ['AC-1', 'AC-2'])
  assert.equal(row.proofLabel, 'Evidence valid · cases: 1')
  const page = renderPage(pageFields('plan'))
  const tabs = find(page, (node) => node.type === 'button' && String(node.props?.id ?? '').startsWith('ps-tab-')).map((node) => node.props.id)
  assert.equal(tabs.filter((id) => id === 'ps-tab-plan').length, 1, 'the Plan tab is drawn twice')
  assert.equal(find(page, (node) => node.type === SrcPlanMode).length, 1, 'the Plan view is rendered twice')
  assert.equal(tabs.includes('ps-tab-drift'), false, 'drift is a line in the left column, not a mode')
})
test('an unmeasured drift is unknown and null, and an in-sync drift is zero', () => {
  assert.equal(api.driftWordOf(null), 'Not measured')
  assert.equal(api.driftCountOf(null), null)
  assert.equal(api.driftCountOf({ status: 'unknown', count: null }), null)
  assert.equal(api.driftCountOf({ status: 'in-sync', count: 0 }), 0)
  assert.equal(api.driftCountOf({ status: 'behind', count: 3 }), 3)
  assert.equal(api.buildLineOf({ status: 'behind', count: 30 }), 'Build: behind (30)')
})
test('Requirements and Plan share the model, not the card', () => {
  const row = api.analysisRequirementRows(data)[0]
  const reqTree = RequirementsMode({ rows: [row], data, analysisState: null, selection: null, onReload: noop, selectedReqId: null, expandedKey: null, coverage: null, busy: false, notice: null, onToggle: noop, onClose: noop, onSave: noop, onIntake: noop, onStartWork: noop, onOpenRequirement: noop, onFilter: noop, onOpenDocument: noop, onOpenMode: noop, remote: {}, sessionId: 's', onCreateRequirement: noop, onCreateInitiative: noop, onRetire: noop, onAcceptRun: noop, onCloseByDecision: noop })
  const line = RequirementRow({ row, selected: false, onToggle: noop, editor: null })
  const plan = planTree()
  assert.equal(find(reqTree, (node) => node.type === RequirementRow).length, 1, 'the requirements screen draws no requirement row')
  assert.match(line.props.children[0].props.className, /ps-reqrow/, 'the requirements screen lost the version-A row')
  assert.ok(find(plan, (node) => node.type === PlanGraph).length > 0, 'the plan does not draw the graph')
  assert.equal(find(plan, (node) => node.type === RequirementRow).length, 0, 'the plan repeats the requirement list')
  assert.equal(namesOf(plan).includes('PlanRow'), false, 'the old plan row came back')
  const planClasses = classesOf(plan)
  assert.ok(planClasses.some((name) => name.includes('ps-graph')), 'the plan lost its graph')
  assert.ok(planClasses.some((name) => name.includes('ps-navframe')), 'the plan lost the version-A two-pane frame')
  assert.ok(planClasses.some((name) => name.includes('ps-crumbs')), 'the plan lost the initiative breadcrumbs')
  assert.equal(/ps-reqtile|ps-reqgrid/.test(JSON.stringify([reqTree, plan])), false, 'the prototype card grid came back')
})
test("a requirement status is the analysis record's, never the REQ mirror's", () => {
  assert.equal(api.analysisStatusOf(data, { initiative: 'init-panel', requirementId: 'P-1' }), 'proven')
  assert.equal(api.analysisStatusOf(data, { analysisRef: { initiative: 'init-panel', requirementId: 'P-2' } }), 'deferred')
  assert.equal(api.analysisStatusOf(data, { initiative: 'init-panel', requirementId: 'missing' }), null)
  assert.equal(api.analysisStatusOf({ analysis: [] }, { initiative: 'init-panel', requirementId: 'P-1' }), null)
  const tests = TestsMode({ data: { phase: 'ready', index: { tests: [{ id: 'TEST-1', reqId: 'REQ-001', status: 'verified', updatedAt: '2026-12-01' }] }, entities: new Map([['REQ-001', { frontmatter: { status: 'done' } }]]) }, filter: null, cases: null, onOpenTest: noop, onSelectReq: noop, onEditTest: noop, onReload: noop })
  const statusOf = (tree) => find(tree, (node) => typeof node.type === 'function' && node.type.name === 'Status').map((node) => node.props?.status)
  assert.deepEqual(statusOf(tests), ['verified'], 'the tests screen shows the mirror status')
  assert.equal(namesOf(tests).includes('TraceMatrix'), false, 'the trace matrix came back')
  assert.equal(namesOf(tests).includes('CoverageMatrix'), false, 'the coverage matrix came back')
  const drawer = Drawer({ drawer: { kind: 'req', id: 'REQ-001' }, data: { analysis: [record], index: { reqs: [{ id: 'REQ-001' }], tasks: [], tests: [] }, entities: new Map([['REQ-001', { frontmatter: { analysisRef: { initiative: 'init-panel', requirementId: 'P-1' }, status: 'done' } }]]) }, analysisLinks: [], filter: null, onClose: noop, onOpenEntity: noop, onOpenRequirement: noop, onOpenRequirementCard: noop, onOpenMode: noop, onClearFilter: noop, tab: 'overview', setTab: noop, sessionsById: {}, onChangeStatus: noop, statusBusy: null, onSaveEntity: noop, onReleaseField: noop, entityBusy: false, entityNotice: null })
  const drawerText = textOf(drawer)
  assert.deepEqual(statusOf(drawer), ['proven'], 'the drawer shows the analysis status, not the mirror status')
  assert.match(drawerText, /Requirement card/, 'the requirement card link is missing')
  assert.equal(find(drawer, (node) => node.props?.id === 'ps-dtab-edit').length, 0, 'the REQ drawer offers a mirror edit')
})
test('the REQ drawer no longer offers a mirror edit; the requirements screen reads the record', () => {
  const drawer = Drawer({ drawer: { kind: 'req', id: 'REQ-001' }, data: { analysis: [record], index: { reqs: [{ id: 'REQ-001' }], tasks: [], tests: [] }, entities: new Map([['REQ-001', { frontmatter: { analysisRef: { initiative: 'init-panel', requirementId: 'P-1' }, status: 'done' } }]]) }, analysisLinks: [], filter: null, onClose: noop, onOpenEntity: noop, onOpenRequirement: noop, onOpenRequirementCard: noop, onOpenMode: noop, onClearFilter: noop, tab: 'overview', setTab: noop, sessionsById: {}, onChangeStatus: noop, statusBusy: null, onSaveEntity: noop, onReleaseField: noop, entityBusy: false, entityNotice: null })
  assert.match(textOf(drawer), /Requirement card/, 'the requirement card link is missing')
  assert.equal(find(drawer, (node) => node.props?.id === 'ps-dtab-edit').length, 0, 'the REQ drawer offers a mirror edit')
  const row = api.analysisRequirementRows(data)[0]
  const reqTree = RequirementsMode({ rows: [row], data, analysisState: null, selection: null, onReload: noop, selectedReqId: null, expandedKey: null, coverage: null, busy: false, notice: null, onToggle: noop, onClose: noop, onSave: noop, onIntake: noop, onStartWork: noop, onOpenRequirement: noop, onFilter: noop, onOpenDocument: noop, onOpenMode: noop, remote: {}, sessionId: 's', onCreateRequirement: noop, onCreateInitiative: noop, onRetire: noop, onAcceptRun: noop, onCloseByDecision: noop })
  assert.equal(find(reqTree, (node) => node.type === RequirementRow).length, 1, 'the requirements screen draws no row from the analysis record')
})
test('requirement quick actions open a row without a REQ mirror and never crash', () => {
  const row = { ...api.analysisRequirementRows(data)[3], reqId: null, draft: true }
  const props = {
    rows: [row], data: { ...data, entities: new Map() }, analysisState: null, selection: null, onReload: noop, selectedReqId: null,
    expandedKey: null, coverage: null, busy: false, notice: null, onToggle: noop, onClose: noop, onSave: noop, onConfirmDraft: noop,
    onStartWork: noop, onOpenRequirement: noop, onFilter: noop, onOpenDocument: noop, onOpenMode: noop, remote: {}, sessionId: 's',
    onRetire: noop, onAcceptRun: noop, onCloseByDecision: noop,
  }
  const opened = []
  const tree = RequirementsMode({ ...props, onOpenEntity: (id, requirement) => opened.push([id, requirement]) })
  find(tree, (node) => node.type === RequirementRow)[0].props.onQuickAction('edit')
  assert.equal(opened.length, 1, 'Edit did not open the requirement')
  assert.equal(opened[0][0], row.id)
  assert.equal(opened[0][1], row, 'Edit did not hand the analysis row to the drawer')
  let expanded = null
  const list = RequirementsMode({ ...props, onToggle: (key) => { expanded = key } })
  find(list, (node) => node.type === RequirementRow)[0].props.onQuickAction('change-status')
  assert.equal(expanded, row.key, 'Change status did not open the requirement card')
  const cardTree = RequirementsMode({ ...props, expandedKey: expanded })
  const editor = find(cardTree, (node) => node.type === RequirementRow)[0].props.editor
  assert.equal(editor.type, RequirementCard)
  assert.equal(editor.props.onFilter, props.onFilter, 'the card lost the requirement filter callback')
})
test('a requirement without a state file draws its analysis row in the drawer', () => {
  const row = api.analysisRequirementRows(data)[3]
  const drawer = Drawer({ drawer: { kind: 'req', id: row.id, requirement: row }, data: { ...data, entities: new Map() }, analysisLinks: [], filter: null, onClose: noop, onOpenEntity: noop, onOpenRequirement: noop, onOpenRequirementCard: noop, onOpenMode: noop, onClearFilter: noop, tab: 'overview', setTab: noop, sessionsById: {}, onChangeStatus: noop, statusBusy: null, onSaveEntity: noop, onReleaseField: noop, entityBusy: false, entityNotice: null })
  const text = textOf(drawer)
  assert.match(text, /An unproven requirement/, 'the drawer lost the requirement text')
  assert.match(text, /P-4/, 'the drawer lost the requirement id')
  assert.deepEqual(find(drawer, (node) => typeof node.type === 'function' && node.type.name === 'Status').map((node) => node.props?.status), ['unverified'])
})
test('Cases opens its details in the right column, not inside the list row', () => {
  const selection = { phase: 'ready', counts: { verified: 1, active: 1, failing: 0, flaky: 0, stale: 0, history: 0 }, active: [{ id: 'case-1', title: 'A case', status: 'verified', kind: 'manual', runs: 1 }], history: [] }
  const opened = []
  const list = CaseLibrarySection({ requirements: [], selection, remote: {}, sessionId: 's', onOpenCase: (row) => opened.push(row), openCaseId: null })
  find(list, (node) => node.type === 'button' && node.props?.['aria-label'] === 'Open case case-1')[0].props.onClick()
  assert.equal(opened.length, 1, 'Open case did not open the case')
  assert.equal(opened[0].id, 'case-1')
  const openList = CaseLibrarySection({ requirements: [], selection, remote: {}, sessionId: 's', onOpenCase: noop, openCaseId: 'case-1' })
  assert.equal(find(openList, (node) => node.props?.className === 'ps-drawer').length, 0, 'the case details rendered inside the list')
  assert.equal(textOf(openList).includes('Case details'), false, 'the list row carries the case details')
  const detail = CaseDetail({ caseId: 'case-1', requirements: [], remote: {}, sessionId: 's', onReload: noop, onClose: noop })
  assert.equal(detail.type, 'aside')
  assert.equal(detail.props.className, 'ps-drawer')
  assert.equal(find(detail, (node) => typeof node.type === 'function' && node.type.name === 'CaseLimit').length, 1, 'the right column carries no case details')
})
