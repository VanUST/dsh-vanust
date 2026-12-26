/*
PROOF: acceptance case R-PLANVIEW AC-2 - the plan screen stays readable on long sessions and adapts to a new plan
Behaviour: loads plugins/project-state-panel/client.js the way the panel host does and exercises the
  public __test surface: planWindow on a 2000-item projection (window of at most 8 items around the
  focus, at most 12 requirements and 80 edges, hidden sides reported, computation under 16 ms),
  PlanChronology wide (SVG) and narrow (list with no SVG, aria-label "Plan chronology as a list") and
  the narrow screen of the long plan shows the window, not all 2000 items; a plan whose requirements
  and items changed and a new plan load and draw without any manual setup.
Fails when: the window grows past its budgets, the focused item is missing, the far plan head is
  drawn, the computation takes 16 ms or more, the narrow screen draws an SVG or the whole long plan,
  or a changed plan is refused or drawn with stale requirements.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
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
const find = (node, pred, out = []) => {
  if (node === null || typeof node !== 'object') return out
  if (Array.isArray(node)) { for (const child of node) find(child, pred, out); return out }
  if (pred(node)) out.push(node)
  if (node.props) find(node.props.children, pred, out)
  return out
}
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : textOf(node.props?.children))
const metrics = {}

function fixture(itemCount) {
  const items = []
  for (let index = 0; index < itemCount; index += 1) {
    const id = 'PLAN-' + String(index + 1).padStart(4, '0')
    const batchId = Math.floor(index / 5) % 2 === 0 ? 'batch-a' : ''
    items.push({
      id, title: 'Plan item ' + id + ' delivers a capability linked to several requirements', order: index + 1,
      status: index % 3 === 0 ? 'proposed' : 'approved', planned: index % 3 === 0, batchId,
      verification: 'check', completionCondition: 'done', stopReasons: ['blocked'], createdAt: '2026-12-15', updatedAt: '2026-12-15',
      requirements: [
        { id: 'R-' + ((index % 7) + 1), reqId: 'REQ-0' + ((index % 7) + 1), title: 'Requirement ' + ((index % 7) + 1), status: index % 2 === 0 ? 'proven' : 'unverified', criteria: 1 },
        { id: 'R-SHARED', reqId: 'REQ-099', title: 'Shared requirement', status: 'unverified', criteria: 1 },
      ],
      cases: [{ id: 'case-' + index, status: 'verified' }], tasks: [{ id: 'TASK-' + index, title: 'Task', status: 'active' }],
    })
  }
  return {
    schemaVersion: 2, complete: true, counts: { approved: 1, proposed: 1, rejected: 0 },
    items, groups: [{ batchId: 'batch-a', order: 1, items: items.filter((item) => item.batchId === 'batch-a').map((item) => item.id) }],
    anchor: { planId: 'PLAN-' + String(Math.min(1000, itemCount)).padStart(4, '0'), order: Math.min(1000, itemCount) },
  }
}

// long session: the window keeps its budgets around the focus and hides the far ends
const long = fixture(2000)
let view
const started = performance.now()
for (let index = 0; index < 20; index += 1) view = api.planWindow(long, { selectedId: 'PLAN-1000' })
const elapsed = (performance.now() - started) / 20
assert.ok(view.items.length <= 8, 'the window shows ' + view.items.length + ' items')
assert.ok(view.items.some((item) => item.id === 'PLAN-1000'), 'the focused item is not in the window')
assert.ok(!view.items.some((item) => item.id === 'PLAN-0001'), 'the far plan head is shown')
assert.ok(view.requirements.length <= 12, 'the window shows ' + view.requirements.length + ' requirements')
assert.ok(view.edges.length <= 80, 'the window shows ' + view.edges.length + ' edges')
assert.ok(view.earlier > 0 && view.later > 0, 'the window does not report the hidden sides')
metrics.long_window_ok = 1
assert.ok(elapsed < 16, 'window computation took ' + elapsed.toFixed(3) + ' ms')
metrics.perf_ok = 1

// long session readability: wide screen draws the SVG, narrow screen is a list with the window only
const value = fixture(12)
const wide = api.PlanChronology({ value, narrow: false, onOpenRequirement: () => {}, onOpenMode: () => {} })
assert.equal(find(wide, (node) => node.type === 'svg').length, 1, 'the wide screen does not draw the SVG')
const narrow = api.PlanChronology({ value, narrow: true })
assert.equal(find(narrow, (node) => node.type === 'svg').length, 0, 'the narrow screen draws an SVG')
assert.equal(find(narrow, (node) => node.props?.['aria-label'] === 'Plan chronology as a list').length, 1, 'the narrow list label is missing')
const longNarrow = textOf(api.PlanChronology({ value: long, narrow: true }))
assert.ok(longNarrow.includes('PLAN-1000'), 'the window item is missing on the narrow screen')
assert.ok(!longNarrow.includes('PLAN-0001'), 'the narrow screen draws the whole long plan')
metrics.narrow_ok = 1

// adapts to changed requirements and a new plan without manual setup
const changed = fixture(20)
for (const item of changed.items) {
  item.requirements = [{ id: 'R-NEW-' + item.id, title: 'New requirement', status: 'unverified', criteria: 1 }]
}
changed.items[changed.items.length - 1].title = 'A new plan arrives without setup'
assert.equal(api.validatePlan(changed), null, 'a changed plan is refused without manual migration')
const changedView = api.planWindow(changed, {})
assert.ok(changedView.requirements.length > 0, 'the changed plan has no requirements')
assert.ok(changedView.requirements.every((req) => req.id.startsWith('R-NEW-')), 'old requirements survive a changed plan')
assert.ok(textOf(api.PlanChronology({ value: changed, narrow: true })).includes('A new plan arrives without setup'), 'the changed plan title is not drawn')
metrics.adapt_ok = 1

const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-2'] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-PLANVIEW AC-2: windowed chronology is readable on a long plan and adapts to a new plan', () => {
  for (const name of ['long_window_ok', 'perf_ok', 'narrow_ok', 'adapt_ok']) assert.equal(metrics[name], 1, name + ' did not hold')
})
