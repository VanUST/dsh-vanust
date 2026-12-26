/*
PROOF: the Plan screen draws state/views/plan.json and decides no group itself
Behavior: PlanMode takes the projection's state as its input and draws the initiatives, the group
  labels, the counters, the nearest deferral, the open tasks, the decisions, the drafts and the
  archive from the file - with the analysis records empty. Every requirement the file lists is
  drawn exactly once, a plan line the records do not back draws its own fields (the proof word is
  the projection's evidence state), and the counters line is the tile groups: the figures add up to
  Requirements, Proven is the Proven tile and no overlapping "in debt" counter is printed. A missing,
  incomplete or older-schema file is "Plan not measured" with the reason and a reference to
  state/views/plan.md: the screen builds no plan of its own. validatePlan refuses the shapes the
  screen cannot draw, including a requirement the file lists twice. requirementProofState keeps
  its rule: an accepted run on an unverified requirement is "Last run accepted", and
  "Accepted run" stays reserved for a proven requirement.
Fails when: the screen groups rows itself (a second rule beside the core's), a requirement the
  projection lists in two groups is drawn twice instead of being refused, a missing or incomplete
  plan.json is drawn as an empty plan, the counters line disagrees with the tile groups, or an
  unverified requirement's accepted run reads "Accepted run".
Production path: plugins/project-state-panel/client.js - PlanMode, PlanMdLink, validatePlan,
  planRequirementRow, planProofLabel, requirementProofState; the projection is written by
  renderPlanJson in plugins/project-state/lib/views.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')

/** Load client.js the way the panel host does, with a walkable element tree. */
function loadPanel() {
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props ?? {}), children } }),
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

/** Every string the tree would print, in order. A function element is rendered, not skipped. */
function drawn(node) {
  if (node === null || node === undefined) return []
  if (typeof node === 'string' || typeof node === 'number') return [String(node)]
  if (Array.isArray(node)) return node.flatMap(drawn)
  if (typeof node.type === 'function') return drawn(node.type(node.props))
  return drawn(node.props?.children)
}

/** One requirement row exactly as the core emits it. */
function requirement(id, status, extra = {}) {
  return {
    id, reqId: null, title: status + ' требование ' + id, status, tier: 'must', debt: false,
    criteria: 2, covered: 1,
    evidence: { state: 'none', verified: [], failed: [], coveredCriterionIds: [] },
    workingTask: null,
    ...extra,
  }
}

/**
 * ONE INITIATIVE THAT MEETS THE GROUPS THE CORE WRITES, with a draft, an auto-archived row, one
 * open task and two decisions (one belonging to another initiative).
 */
function planValue(overrides = {}) {
  return {
    schemaVersion: 1,
    complete: true,
    generatedAt: '2026-12-06T00:00:00.000Z',
    inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) },
    problems: [],
    // inDebt null IS THE MEASUREMENT: the Analysis Record is not mounted, the debt is unknown.
    counts: { requirements: 3, confirmed: 1, inDebt: null, proven: 1, unverified: 2, violated: 0, deferred: 0, backlog: 0, closed: 0, nearestDeferral: null },
    initiatives: [{
      id: 'init-one',
      title: 'Инициатива плана',
      order: 0,
      status: 'ready',
      counts: { requirements: 3, confirmed: 1, inDebt: null, proven: 1, unverified: 2, violated: 0, deferred: 0, backlog: 0, closed: 0 },
      groups: [
        { id: 'decision', label: 'Нужно решение', requirements: [requirement('R-1', 'unverified', { debt: true })] },
        { id: 'deferred', label: 'Отложено', requirements: [] },
        { id: 'proven', label: 'Подтверждено', requirements: [requirement('R-3', 'proven', { debt: false, evidence: { state: 'standing', verified: ['case-1'], failed: [], coveredCriterionIds: ['AC-1'] } })] },
        { id: 'closed', label: 'Снято и заменено', requirements: [] },
        { id: 'backlog', label: 'Бэклог', requirements: [] },
        { id: 'remaining', label: 'Осталось', requirements: [requirement('R-2', 'unverified')] },
      ],
      openTasks: [{ id: 'TASK-1', title: 'Работа по R-1', status: 'active' }],
    }],
    openTasks: [{ initiative: 'init-one', id: 'TASK-1', title: 'Работа по R-1', status: 'active' }],
    decisions: [
      { id: 'DEC-1', title: 'Сначала план', status: 'accepted', initiative: 'init-one' },
      { id: 'DEC-2', title: 'Чужая инициатива', status: 'accepted', initiative: 'init-two' },
    ],
    drafts: [{ initiative: 'init-one', id: 'D-1', text: 'Черновик приёма' }],
    archived: [{ initiative: 'init-one', id: 'A-1', archivedAt: '2026-11-01T00:00:00.000Z', reason: 'старое' }],
    withoutProof: [],
    provenWithoutCapability: [],
    ...overrides,
  }
}

/** The analysis is EMPTY on purpose: the screen must draw the projection alone. */
const noRecords = { phase: 'ready', analysis: [], analysisLoaded: true, analysisError: null, index: { tasks: [] }, entities: new Map() }

const callbacks = {
  expandedKey: null,
  coverage: { phase: 'unavailable', code: 'no_coverage', message: 'not read' },
  busy: false,
  notice: null,
  remote: { workspaceFiles: { read: async () => ({ ok: false, error: { code: 'not-found' } }) } },
  sessionId: 's1',
  onToggle() {},
  onClose() {},
  onSave() {},
  onOpenRequirement() {},
  onFilter() {},
}

function renderPlan(plan) {
  return api.PlanMode({ plan, rows: [], data: noRecords, ...callbacks })
}

test('the plan screen draws the projection with the analysis records empty', () => {
  const tree = renderPlan({ phase: 'ready', value: planValue() })
  const lines = drawn(tree)
  // THE GROUPS AND THEIR LABELS ARE THE FILE'S: the screen printed the label it was given.
  // The projection names the group; the panel maps the six stable ids to its own words, so the
  // heading is the panel's English name for group `decision` (owner, 2026-12-07).
  assert.ok(lines.includes('Needs decision · 1'), 'the decision group is missing: ' + JSON.stringify(lines.filter((line) => line.includes('·'))))
  assert.ok(lines.includes('Proven · 1'), 'the proven group is missing')
  assert.ok(lines.includes('Remaining · 1'), 'the remaining group is missing')
  // THE COUNTERS ARE THE TILE GROUPS: the parts add up to Requirements and the proven figure is
  // the Proven tile, not counts.confirmed; no overlapping "in debt" counter is printed.
  const counters = lines.find((line) => line.startsWith('Requirements: '))
  assert.ok(counters !== undefined, 'the counters line is missing')
  assert.equal(counters, 'Requirements: 3 · 1 Needs decision · 0 Deferred · 1 Proven · 0 Retired or superseded · 0 Later · 1 Remaining')
  assert.doesNotMatch(counters, /in debt/)
  assert.ok(lines.includes('Next deferral: none'), 'the deferral line is missing')
  // DRAFTS AND THE ARCHIVE COME FROM THEIR OWN LISTS.
  assert.ok(lines.includes('Drafts: D-1 — Черновик приёма'), 'the draft line is missing: ' + JSON.stringify(lines.filter((line) => line.startsWith('Drafts'))))
  assert.ok(lines.includes('Archive: A-1 — старое'), 'the archive line is missing')
  // THE OPEN TASKS AND THE DECISIONS OF THE SELECTED INITIATIVE, from the file.
  assert.ok(lines.includes('Open tasks (1)'), 'the open-task fold is missing')
  assert.ok(lines.includes('TASK-1'), 'the open task is not drawn')
  assert.ok(lines.includes('Requirement decisions (1)'), 'the decision fold is not counted from the file: ' + JSON.stringify(lines.filter((line) => line.startsWith('Decisions'))))
  assert.ok(lines.includes('DEC-1'), 'the decision is not drawn')
  // EVERY REQUIREMENT ONCE, and the proof word of a line the records do not back.
  const rowIds = lines.filter((line) => line === 'R-1' || line === 'R-2' || line === 'R-3')
  assert.deepEqual([...rowIds].sort(), ['R-1', 'R-2', 'R-3'], 'a requirement is missing or drawn twice')
  assert.equal(rowIds.length, 3)
  assert.ok(lines.some((line) => line.startsWith('Evidence valid · cases: 1')), 'the standing proof of the projection is not drawn')
  assert.ok(lines.some((line) => line.startsWith('No evidence')), 'a line without evidence must say so')
  // A GROUP THAT NAMES NOBODY IS NOT DRAWN AS AN EMPTY SECTION.
  assert.equal(lines.includes('Deferred · 0'), false)
})

test('a plan.json that lists a requirement twice is refused, not drawn twice', () => {
  const doubled = planValue()
  doubled.initiatives[0].groups.find((group) => group.id === 'remaining').requirements.push(requirement('R-1', 'unverified', { debt: true }))
  const problem = api.validatePlan(doubled)
  assert.match(String(problem), /lists R-1 twice/)
  // The complete, single listing passes the same validator.
  assert.equal(api.validatePlan(planValue()), null)
})

test('a missing, incomplete or older-schema plan is not measured and points at plan.md', () => {
  const missing = renderPlan({ phase: 'unavailable', code: 'plan_unreadable', message: 'state/views/plan.json could not be read' })
  const missingLines = drawn(missing)
  assert.ok(missingLines.includes('Plan unavailable'), 'a missing plan is not named: ' + JSON.stringify(missingLines))
  assert.ok(missingLines.some((line) => line.includes('state/views/plan.json could not be read')), 'the reason is not shown')
  assert.ok(missingLines.includes('state/views/plan.md'), 'the reference to the human plan is missing')
  assert.equal(missingLines.some((line) => line.includes('Needs decision')), false, 'a missing plan built a group anyway')
  assert.equal(missingLines.some((line) => /^R-\d+$/.test(line)), false, 'a missing plan drew requirement rows')

  // INCOMPLETE IS NAMED WITH ITS PROBLEMS: the core writes complete:false when an input failed.
  const incomplete = planValue({ complete: false, problems: ['docs/analysis/broken.json: unexpected end of JSON input'] })
  const problem = api.validatePlan(incomplete)
  assert.match(String(problem), /marked incomplete/)
  assert.match(String(problem), /docs\/analysis\/broken\.json/)
  const stale = renderPlan({ phase: 'unavailable', code: 'plan_incomplete', message: String(problem) })
  const staleLines = drawn(stale)
  assert.ok(staleLines.includes('Plan unavailable'))
  assert.ok(staleLines.some((line) => line.includes('broken.json')), 'the incomplete reason is not shown')
  // A FILE FROM ANOTHER SCHEMA IS NOT READ AS THIS ONE.
  assert.match(String(api.validatePlan(planValue({ schemaVersion: 3 }))), /unsupported plan schemaVersion 3/)
  assert.match(String(api.validatePlan(null)), /not an object/)
})

test('a plan line carries the projection row and adds only the view key and proof word', () => {
  const source = requirement('R-1', 'unverified', { debt: null, criteria: 3, evidence: { state: 'failed', verified: [], failed: [{ id: 'case-2', status: 'stale', at: '2026-12-04T00:00:00.000Z' }], coveredCriterionIds: [] } })
  const line = api.planRequirementRow({ id: 'init-one' }, source)
  assert.deepEqual([line.key, line.initiative], ['init-one#R-1', 'init-one'])
  assert.equal(line.debt, null, 'an unknown debt must not read as no debt')
  assert.equal(line.criteria, 3)
  assert.equal(line.evidence, source.evidence, 'the projection evidence is carried as written, not rebuilt')
  assert.match(line.proofLabel, /^Evidence invalid: case-2/)
  const deferred = api.planRequirementRow({ id: 'init-one' }, requirement('R-4', 'deferred', { expiresAt: '2027-03-01T00:00:00.000Z' }))
  assert.equal(deferred.proofLabel, undefined, 'a deferred line keeps the status word')
  assert.equal(deferred.expiresAt, '2027-03-01T00:00:00.000Z', 'a projection field is not dropped')
  assert.equal(deferred.id, 'R-4')
  const unknown = api.planRequirementRow({ id: 'init-one' }, { id: 'R-9', title: 'Без статуса', status: 'unverified', tier: 'must', debt: null })
  assert.deepEqual([unknown.status, unknown.tier, unknown.debt], ['unverified', 'must', null])
})

/**
 * THE RECORD'S ROWS STILL LABEL A RUN AS A RUN. This rule outlived the panel's grouping and is
 * still drawn by RequirementRow on both screens, so its check moved here with the row model.
 */
function recordRowsForLabels() {
  const record = {
    id: 'init-plan',
    requirements: [
      { id: 'R-1', text: 'В долге, прогон принят.', status: 'unverified', tier: 'must' },
      { id: 'R-2', text: 'Без долга, прогон отказан.', status: 'unverified', tier: 'must' },
      { id: 'R-3', text: 'Подтверждено.', status: 'proven', tier: 'must' },
    ],
    trace: [
      { requirementId: 'R-1', tasks: [{ taskId: 'TASK-1', evidence: [{ runId: 'run-1', finishedAt: '2026-12-06T09:00:00.000Z', exitCode: 0, caseId: 'case-1' }] }] },
      { requirementId: 'R-2', tasks: [{ taskId: 'TASK-2', evidence: [{ runId: 'run-2', finishedAt: '2026-12-06T09:05:00.000Z', exitCode: 1, caseId: 'case-2' }] }] },
      { requirementId: 'R-3', tasks: [{ taskId: 'TASK-3', evidence: [{ runId: 'run-3', finishedAt: '2026-12-06T09:10:00.000Z', exitCode: 0, caseId: 'case-3' }] }] },
    ],
  }
  return api.analysisRequirementRows({ phase: 'ready', analysis: [record], index: { debt: { items: [], count: 0 }, tasks: [] }, entities: new Map() })
}

test('an accepted run on an unverified requirement is a run, not proof', () => {
  const byId = new Map(recordRowsForLabels().map((row) => [row.id, row]))
  const state = (id) => api.requirementProofState(byId.get(id))
  assert.match(state('R-1'), /^Last run accepted · /, 'an accepted run on an unverified requirement is history: ' + state('R-1'))
  assert.equal(state('R-1').startsWith('Accepted run'), false)
  assert.match(state('R-2'), /^Last run refused · /, 'a refused run names the refusal: ' + state('R-2'))
  assert.match(state('R-3'), /^Accepted run · /, 'a proven requirement keeps the accepted-proof label: ' + state('R-3'))
})
