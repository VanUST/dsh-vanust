/*
PROOF: acceptance case R-PLANVIEW AC-1 + AC-2 - chronology with linked and planned items, readable on long sessions
Behaviour: loads plugins/project-state-panel/client.js the way the panel host does and exercises the
  public __test surface in one run: planWindow and PlanChronology draw several plan items in order
  with links many-to-many (one shared requirement is one node with two itemIds and one edge per link,
  planned items present, tasks and cases carried); the same window keeps its budgets on a 2000-item
  projection around the focus under 16 ms; the wide screen draws the SVG, the narrow screen is a list
  with aria-label "Plan chronology as a list" showing only the window; a plan with changed
  requirements and a new plan load and draw without manual setup.
Fails when: items or planned items are missing, a shared requirement is split into two nodes or its
  edges are wrong, the window grows past 8 items/12 requirements/80 edges or loses the focus, the
  computation takes 16 ms or more, the narrow screen draws an SVG or the whole long plan, or a
  changed plan is refused or drawn with stale requirements.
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

// AC-1: several plan items in order, planned items, links many-to-many, tasks and cases carried
const plan = fixture(12)
const chrono = api.planWindow(plan, { selectedId: 'PLAN-0001' })
const ids = chrono.items.map((item) => item.id)
assert.ok(ids.length >= 2, 'the screen shows ' + ids.length + ' plan items')
assert.equal(ids[0], 'PLAN-0001', 'the selected item is not first')
assert.ok(ids.indexOf('PLAN-0002') > ids.indexOf('PLAN-0001'), 'items are out of order')
assert.ok(chrono.items.some((item) => item.planned === true && item.status === 'proposed'), 'no planned item in the chronology')
const shared = chrono.requirements.filter((req) => req.id === 'R-SHARED')
assert.equal(shared.length, 1, 'the shared requirement is split into ' + shared.length + ' nodes')
assert.ok(shared[0].itemIds.length >= 2, 'the shared requirement names fewer than two items')
const sharedEdges = chrono.edges.filter((edge) => edge.to === 'R-SHARED')
assert.equal(sharedEdges.length, shared[0].itemIds.length, 'one edge per (item, requirement) link')
assert.ok(chrono.requirements.length <= 12 && chrono.edges.length <= 80, 'requirement/edge budgets exceeded')
assert.ok(chrono.items[0].cases.length > 0 && chrono.items[0].tasks.length > 0, 'tasks or cases are not carried')
const wide = api.PlanChronology({ value: plan, narrow: false, onOpenRequirement: () => {}, onOpenMode: () => {} })
assert.equal(find(wide, (node) => node.type === 'svg').length, 1, 'the wide screen does not draw the SVG')
const wideText = textOf(wide)
assert.ok(wideText.includes('PLAN-0012') && wideText.includes('PLAN-0011'), 'the chronology does not draw the windowed plan items')
assert.ok(wideText.includes('batch-a'), 'the batch header is missing')
metrics.chronology_ok = 1
metrics.links_ok = 1

// AC-2: long session keeps the window budgets around the focus and computes under 16 ms
const long = fixture(2000)
let view
const started = performance.now()
for (let index = 0; index < 20; index += 1) view = api.planWindow(long, { selectedId: 'PLAN-1000' })
const elapsed = (performance.now() - started) / 20
assert.ok(view.items.length <= 8, 'the window shows ' + view.items.length + ' items')
assert.ok(view.items.some((item) => item.id === 'PLAN-1000'), 'the focused item is not in the window')
assert.ok(!view.items.some((item) => item.id === 'PLAN-0001'), 'the far plan head is shown')
assert.ok(view.requirements.length <= 12 && view.edges.length <= 80, 'requirement/edge budgets exceeded')
assert.ok(view.earlier > 0 && view.later > 0, 'the window does not report the hidden sides')
metrics.window_ok = 1
assert.ok(elapsed < 16, 'window computation took ' + elapsed.toFixed(3) + ' ms')
metrics.perf_ok = 1

// AC-2: narrow screen is a list showing only the window; long plan is not drawn whole
const narrow = api.PlanChronology({ value: plan, narrow: true })
assert.equal(find(narrow, (node) => node.type === 'svg').length, 0, 'the narrow screen draws an SVG')
assert.equal(find(narrow, (node) => node.props?.['aria-label'] === 'Plan chronology as a list').length, 1, 'the narrow list label is missing')
const longNarrow = textOf(api.PlanChronology({ value: long, narrow: true }))
assert.ok(longNarrow.includes('PLAN-1000'), 'the window item is missing on the narrow screen')
assert.ok(!longNarrow.includes('PLAN-0001'), 'the narrow screen draws the whole long plan')
metrics.narrow_ok = 1

// AC-2: changed requirements and a new plan load and draw without manual setup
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

const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2'] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-PLANVIEW: chronology with linked planned items and the windowed readable screen in one run', () => {
  for (const name of ['chronology_ok', 'links_ok', 'window_ok', 'perf_ok', 'narrow_ok', 'adapt_ok']) assert.equal(metrics[name], 1, name + ' did not hold')
})
