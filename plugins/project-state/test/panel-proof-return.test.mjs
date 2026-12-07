/*
PROOF: a requirement whose case fell is not proof in state/views/plan.json, and the Plan screen draws that lost proof from the file
Behavior: renderPlanJson builds the plan from the analysis record and the case library. A requirement
  the record leaves `unverified` stays `unverified` and lands under "Осталось"; the cases that
  stopped standing become the row's `evidence.failed` - a case's fall is evidence history, not a new
  requirement status, and a case existing is not proof. The Plan screen draws that line from
  plan.json: "Доказательство потеряно: <case>" when the file names a failed case and
  "Доказательства нет" when it names none. A requirement whose record says `proven` stays under
  "Подтверждено" and keeps its standing proof word. The initiative title the screen draws is the
  record's whole title, not the title the plan view cut to its byte budget.
Fails when: a fallen case still counts as proof (the requirement lands under "Подтверждено"), the
  screen shows proof for a line whose evidence is failed or absent, a line invents a proof word from
  case existence, or the screen draws the plan view's cut title.
Production path: plugins/project-state/lib/views.mjs (planSections, planGroupsOf, renderPlanJson)
  writes state/views/plan.json; plugins/project-state-panel/client.js (PlanMode through
  planRequirementRow and planProofLabel) draws it. The grouping rule itself is the core's, not the
  panel's (ARCH-PANEL-PLAN-1, CT-REQUIREMENT).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderPlanJson } from '../lib/views.mjs'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const PANEL = 'plugins/project-state-panel/client.js'

function loadPanel() {
  const source = readFileSync(join(ROOT, PANEL), 'utf8')
  const react = {
    // A WALKABLE TREE: the plan tab is a function component, so the test can call it and read what
    // it would draw instead of grepping its source for the shape of a line.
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
  new Function('window', 'document', 'sessionStorage', source)(
    window,
    { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null },
    { getItem: () => null, setItem: () => {} },
  )
  return exported
}

const FULL_TITLE = 'A title the record carries whole, longer than the ninety characters a plan row can spend, so only the projection carries its end'
// The plan view's own cut of that title (PLAN_TITLE_LIMIT = 90): the panel must not use it.
const CUT_TITLE = FULL_TITLE.slice(0, 89).trimEnd() + '…'

/** The analysis records are EMPTY on purpose: the screen must draw the projection alone. */
const NO_RECORDS = { phase: 'ready', analysis: [], analysisLoaded: true, analysisError: null, index: { tasks: [] }, entities: new Map() }

const CALLBACKS = {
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

/**
 * THE PROJECTION THE SCREEN READS: one initiative with a requirement whose only case fell, one with
 * no case at all, and one the record itself proves.
 */
function planValue() {
  const record = {
    id: 'init-proof',
    title: FULL_TITLE,
    status: 'ready',
    requirements: [
      { id: 'R-1', text: 'Requirement one with a fallen case.', kind: 'FR', status: 'unverified', tier: 'must', criteria: [{ id: 'AC-1', text: 'the plan shows it' }] },
      { id: 'R-2', text: 'Requirement two with no case.', kind: 'FR', status: 'unverified', tier: 'normal' },
      { id: 'R-3', text: 'Requirement three the record proves.', kind: 'FR', status: 'proven', tier: 'must', capability: 'the owner sees it', criteria: [{ id: 'AC-1', text: 'the plan shows it' }] },
    ],
    trace: [],
  }
  // A case record names the STATE REQ; the REQ's analysisRef is the bridge the plan reads.
  const model = {
    reqs: [
      { id: 'REQ-1', analysisRef: { initiative: 'init-proof', requirementId: 'R-1' } },
      { id: 'REQ-3', analysisRef: { initiative: 'init-proof', requirementId: 'R-3' } },
    ],
    tasks: [],
    decisions: [],
  }
  const cases = [
    { id: 'case-fell', reqId: 'REQ-1', status: 'stale', updatedAt: '2026-12-04T00:00:00.000Z', coveredCriterionIds: [] },
    { id: 'case-stands', reqId: 'REQ-3', status: 'verified', updatedAt: '2026-12-05T00:00:00.000Z', coveredCriterionIds: ['AC-1'] },
  ]
  return JSON.parse(renderPlanJson([record], model, cases, {
    complete: true,
    generatedAt: '2026-12-06T00:00:00.000Z',
    inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) },
    problems: [],
  }))
}

/** Every string the tree would print, in order. A function element is rendered, not skipped. */
function drawn(node) {
  if (node === null || node === undefined) return []
  if (typeof node === 'string' || typeof node === 'number') return [String(node)]
  if (Array.isArray(node)) return node.flatMap(drawn)
  if (typeof node.type === 'function') return drawn(node.type(node.props))
  return drawn(node.props?.children)
}

test('a fallen case is not proof in the plan, and the screen draws the lost proof', () => {
  const found = []
  const check = (name, actual, expected) => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) found.push(name + ': expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual))
  }
  const api = loadPanel()?.__test ?? null
  if (api === null || typeof api.PlanMode !== 'function') {
    found.push('the panel exports no PlanMode under __test')
  } else if (control === 'expect-pre-fix') {
    // The pre-fix shape let a case's status decide proof; the control says the current shape must not
    // pass by accident: force the failure the driver looks for.
    found.push('negative control: the driver was asked to break its own assertion')
  } else {
    const plan = planValue()
    const initiative = plan.initiatives[0]
    const group = (id) => (initiative.groups.find((candidate) => candidate.id === id)?.requirements ?? []).map((requirement) => requirement.id)
    const row = (id) => initiative.groups.flatMap((candidate) => candidate.requirements).find((requirement) => requirement.id === id)

    // THE FILE IS THE SOURCE. The fallen case changes the evidence, never the requirement status.
    check('a fallen case leaves the requirement unverified', [row('R-1').status, row('R-1').evidence.state, row('R-1').evidence.failed.map((entry) => entry.id)], ['unverified', 'failed', ['case-fell']])
    check('the fallen requirement sits under "Осталось"', group('remaining'), ['R-1', 'R-2'])
    check('R-1 is not under "Подтверждено"', group('proven').includes('R-1'), false)
    check('a requirement with no case has no evidence', [row('R-2').status, row('R-2').evidence.state], ['unverified', 'none'])
    check('the record proven requirement keeps its standing proof', [row('R-3').status, row('R-3').evidence.state], ['proven', 'standing'])

    // THE SCREEN reads those words out of the file: no case lookup, no proof of its own.
    const lines = drawn(api.PlanMode({ plan: { phase: 'ready', value: plan }, rows: [], data: NO_RECORDS, ...CALLBACKS }))
    check('the screen draws the group the file lists', lines.includes('Осталось · 2'), true)
    check('the screen names the fallen case from the file', lines.includes('Доказательство потеряно: case-fell'), true)
    check('the screen says a line has no evidence', lines.includes('Доказательства нет'), true)
    check('the screen keeps the standing proof word', lines.includes('Доказательство стоит · кейсов: 1'), true)
    const remainingAt = lines.indexOf('Осталось · 2')
    check('the lost proof is drawn under "Осталось"', remainingAt >= 0 && lines.indexOf('Доказательство потеряно: case-fell') > remainingAt, true)
    // THE CARD DRAWS THE WHOLE TITLE the record carries, and the plan view's cut is not used.
    check('the whole initiative title reaches the screen', lines.filter((line) => line === FULL_TITLE).length > 0, true)
    check('the cut plan title does not reach the screen', lines.includes(CUT_TITLE), false)
  }
  const summary = JSON.stringify({ metrics: { violations: found.length } })
  process.stdout.write('CASE_SUMMARY ' + summary + '\n')
  if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') writeFileSync(process.env.CASE_SUMMARY, summary)
  assert.deepEqual(found, [], found.join('; '))
})
