/*
PROOF: the owner's R-UXFEEDBACK panel changes are visible and the progress bug is fixed
Behavior: PlanMode shows the plan graph instead of the repeated requirements list; requirement
  rows carry quick actions; the card/import CSS keeps elements in flow; Documents has a manual
  registration form; Project summary is gone; requirement filters are reduced; the plan graph
  builds plan/requirement/case/task nodes and their links; done/cancelled tasks never show idle
  progress.
Fails when: the Plan screen repeats the .ps-reqlist rows, quick actions disappear, the card or
  import form can overlap again, the document register form is missing, Project summary returns,
  the filter bar regains the extra priority/debt controls, the graph loses its edges, or a closed
  task says "N idle".
Production path: plugins/project-state-panel/client.js - PlanMode, PlanGraph, RequirementsMode,
  RequirementCard, DocumentIntake, DocsMode, TaskListTable, progressLabelOf.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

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
const noop = () => {}
const find = (node, pred, out = []) => { if (node === null || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) find(child, pred, out); return out } if (pred(node)) out.push(node); if (node.props !== undefined) find(node.props.children, pred, out); return out }
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : typeof node.type === 'function' ? textOf(node.type(node.props)) : textOf(node.props?.children))
const row = {
  key: 'init#R-1', id: 'R-1', reqId: null, title: 'Owner sees the requirement.', status: 'unverified', tier: 'must',
  source: { by: 'owner' }, criteria: [], covered: [], evidence: null, debt: false, draft: true, record: null,
}

test('the Plan screen draws the graph, not the repeated requirement list', () => {
  const plan = {
    schemaVersion: 1, complete: true, counts: { nearestDeferral: null }, items: [], decisions: [], drafts: [], archived: [],
    initiatives: [{ id: 'init', title: 'Plan item', counts: {}, groups: [{ id: 'decision', requirements: [{ id: 'R-1', title: 'Owner sees the requirement.', status: 'unverified', tier: 'must', evidence: { state: 'none' }, workingTask: null }] }] }],
  }
  const tree = api.PlanMode({
    plan: { phase: 'ready', value: plan }, rows: [], data: { index: { tasks: [] } }, selection: null,
    busy: false, notice: null, expandedKey: null, onToggle: noop, onReload: noop, remote: {}, sessionId: 's', onConfirmDraft: noop,
  })
  assert.equal(find(tree, (node) => node.type === api.PlanGraph).length, 1, 'the plan does not draw the graph')
  assert.equal(find(tree, (node) => String(node.props?.className ?? '').includes('ps-reqlist')).length, 0, 'the plan repeats the requirements list')
  assert.equal(textOf(tree).split('R-1').length - 1, 1, 'the graph node does not show the requirement once')
})

test('the graph connects plan item, requirement, case and task from the rows', () => {
  const graph = api.buildPlanGraph({
    initiatives: [{ id: 'init', title: 'Plan item' }],
    rows: [{ key: 'init#R-1', id: 'R-1', initiative: 'init', title: 'Requirement', status: 'unverified', proofLabel: 'No evidence' }],
    tasks: [{ id: 'TASK-1', title: 'Task', status: 'active', reqIds: ['R-1'] }],
    cases: [{ id: 'case-1', title: 'Case', status: 'verified', reqId: 'R-1' }],
  })
  assert.deepEqual([...new Set(graph.nodes.map((node) => node.kind))].sort(), ['case', 'plan', 'req', 'task'])
  const has = (from, to) => graph.edges.some((edge) => edge.from === from && edge.to === to)
  assert.ok(has('plan:init', 'req:init#R-1'), 'plan item is not linked to its requirement')
  assert.ok(has('req:init#R-1', 'case:case-1'), 'requirement is not linked to its case')
  assert.ok(has('req:init#R-1', 'task:TASK-1'), 'requirement is not linked to its task')
})

test('requirement rows carry visible quick actions and the filters are reduced', () => {
  const tree = api.RequirementsMode({
    rows: [row], data: { analysis: [] }, analysisState: null, selection: null, onReload: noop, selectedReqId: null,
    expandedKey: null, coverage: null, busy: false, notice: null, onToggle: noop, onClose: noop, onSave: noop,
    onConfirmDraft: noop, onStartWork: noop, onOpenRequirement: noop, onFilter: noop, onOpenDocument: noop,
    onOpenMode: noop, remote: {}, sessionId: 's', onRetire: noop, onAcceptRun: noop, onCloseByDecision: noop,
  })
  const text = textOf(tree)
  for (const label of ['Open', 'Edit', 'Confirm draft', 'Cases', 'Change status']) {
    assert.ok(text.includes(label), 'the requirement quick action ' + label + ' is missing')
  }
  assert.ok(text.includes('Debt only'), 'the debtor filter option was lost')
  assert.equal(text.includes('Priority'), false, 'the separate priority select is back')
  assert.equal(find(tree, (node) => node.type === 'select').length, 2, 'the filter bar is not the two selects Status and Order')
})

test('the card and import styles keep chips, buttons, editors and fields in flow', () => {
  assert.match(SOURCE, /\.ps-reqeditor \{ max-height:none; overflow:visible; width:100%; box-sizing:border-box; \}/, 'the card can clip again')
  assert.match(SOURCE, /\.ps-reqeditor-head \{ display:grid; grid-template-columns:minmax\(0,1fr\) auto;/, 'the card heading can overlap chips again')
  assert.match(SOURCE, /\.ps-reqeditor-meta \{ display:flex; flex-wrap:wrap;/, 'the card chips no longer wrap')
  assert.match(SOURCE, /\.ps-form \{ display:grid; gap:10px; align-items:start; \}/, 'the import form can overlap its button again')
  const importTree = api.DocumentIntake({ remote: {}, sessionId: 's', onReload: noop, rows: [] })
  assert.ok(find(importTree, (node) => node.type === 'textarea').length > 0, 'the import textarea is gone')
  assert.ok(textOf(importTree).includes('Preview changes'), 'the import preview action is gone')
})

test('Documents offers manual registration and Project summary is gone everywhere', () => {
  const tree = api.DocsMode({ docs: { phase: 'ready', generatedAt: '2026-12-15T00:00:00.000Z', rows: [] }, target: null, remote: {}, sessionId: 's' })
  assert.ok(textOf(tree).includes('Register document'), 'the manual document register form is missing')
  assert.ok(find(tree, (node) => node.type === api.DocumentRegister).length === 1, 'the register form is not the shared component')
  assert.equal(SOURCE.includes('Project summary'), false, 'Project summary came back')
})

test('done and cancelled tasks show no idle progress', () => {
  const done = api.progressLabelOf({ status: 'done', steps: 0, stepsDone: 0, sessions: [{ running: false }], running: 0 })
  const cancelled = api.progressLabelOf({ status: 'cancelled', steps: 0, stepsDone: 0, sessions: [{ running: false }], running: 0 })
  const active = api.progressLabelOf({ status: 'active', steps: 0, stepsDone: 0, sessions: [{ running: false }], running: 0 })
  assert.doesNotMatch(done, /idle/, 'a done task still says idle')
  assert.doesNotMatch(cancelled, /idle/, 'a cancelled task still says idle')
  assert.match(active, /1 subagent session idle/, 'an open task lost its idle subagent count')
  assert.equal(api.taskTerminal('done'), true)
  assert.equal(api.taskTerminal('cancelled'), true)
  assert.equal(api.taskTerminal('active'), false)
  assert.match(SOURCE, /taskTerminal\(row\.status\)/, 'the progress cell does not check the terminal status')
  const table = api.TaskListTable({ rows: [{ id: 'TASK-9', title: 'Closed work', status: 'done', role: '', model: '', preset: '', reqIds: [], reqId: null, chore: true, sessions: [{ running: false }], running: 0, steps: 0, stepsDone: 0, run: null, inline: false }], onOpenTask: noop, onChangeStatus: noop, statusBusy: null })
  assert.doesNotMatch(textOf(table), /idle/, 'a closed task row still prints idle progress')
  assert.ok(textOf(table).includes('—'), 'a closed task with no steps does not print a dash')
})
