/*
PROOF: the panel reads plan schemaVersion 2, the pure window slice honours its budgets, and the
  chronology screen draws items in order with requirements linked many-to-many.
Behavior: validatePlan accepts 1 and 2 and refuses unknown versions with the old message;
  planWindow returns at most 8 items (up to 2 before the focus), 12 requirements and 80 edges;
  one requirement linked by two items is one node with two edges; the 2000-item fixture computes
  under 16 ms; the narrow screen is a list, not an SVG.
Fails when: a v2 plan is refused, the window grows past its budgets, a shared requirement is
  drawn as two nodes, the 2000-item slice takes 16 ms or more, or the narrow screen draws SVG.
Production path: plugins/project-state-panel/client.js - validatePlan, planWindow, PlanChronology.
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
const find = (node, pred, out = []) => { if (node === null || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) find(child, pred, out); return out } if (pred(node)) out.push(node); if (node.props !== undefined) find(node.props.children, pred, out); return out }
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : typeof node.type === 'function' ? textOf(node.type(node.props)) : textOf(node.props?.children))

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
        { id: 'R-' + ((index % 7) + 1), reqId: 'REQ-0' + ((index % 7) + 1), title: 'Requirement ' + ((index % 7) + 1), status: index % 2 === 0 ? 'proven' : 'unverified', criteria: 2 },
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

test('validatePlan accepts 1 and 2 and refuses an unknown version with the old message', () => {
  const v1 = { schemaVersion: 1, complete: true, counts: {}, initiatives: [], openTasks: [], decisions: [], drafts: [], archived: [] }
  assert.equal(api.validatePlan(v1), null, 'version 1 must stay readable')
  const v2 = fixture(4)
  assert.equal(api.validatePlan(v2), null, 'version 2 must load')
  assert.equal(api.validatePlan({ ...v2, items: [{ ...v2.items[0], requirements: 'not-an-array' }] }), 'A plan item PLAN-0001 has no requirements')
  assert.equal(api.validatePlan({ ...v2, schemaVersion: 3 }), 'unsupported plan schemaVersion 3; this panel reads version 1')
})

test('the window keeps up to 8 items around the anchor and reports earlier and later counts', () => {
  const value = fixture(50)
  const view = api.planWindow(value, { selectedId: 'PLAN-0025' })
  assert.ok(view.items.length <= 8)
  assert.equal(view.items[0].id, 'PLAN-0023', 'two items before the selected item')
  assert.equal(view.items[2].id, 'PLAN-0025', 'the selected item is the third visible row')
  assert.equal(view.earlier, 22)
  assert.equal(view.later, 20)
  const fromAnchor = api.planWindow(value, {})
  assert.ok(fromAnchor.items.some((item) => item.id === 'PLAN-0050'), 'the anchor is inside the window')
  assert.ok(view.items.every((item) => item.status !== 'rejected'))
})

test('one requirement linked by two visible items is one node with two edges', () => {
  const value = fixture(6)
  const view = api.planWindow(value, { selectedId: 'PLAN-0001' })
  const shared = view.requirements.filter((req) => req.id === 'R-SHARED')
  assert.equal(shared.length, 1, 'the shared requirement is drawn once')
  assert.ok(shared[0].itemIds.length >= 2, 'the shared node names both items')
  const edges = view.edges.filter((edge) => edge.to === 'R-SHARED')
  assert.equal(edges.length, shared[0].itemIds.length, 'one edge per (item, requirement)')
  assert.ok(view.edges.length <= 80)
  assert.ok(view.requirements.length <= 12)
})

test('2000-item fixture: budgets are kept and the computation is under 16 ms', () => {
  const value = fixture(2000)
  const started = performance.now()
  let view
  for (let index = 0; index < 20; index += 1) view = api.planWindow(value, { selectedId: 'PLAN-1000' })
  const elapsed = (performance.now() - started) / 20
  console.log('planWindow 2000 items: ' + elapsed.toFixed(3) + ' ms; items ' + view.items.length + ', requirements ' + view.requirements.length + ', edges ' + view.edges.length)
  assert.ok(view.items.length <= 8)
  assert.ok(view.requirements.length <= 12)
  assert.ok(view.edges.length <= 80)
  assert.ok(elapsed < 16, 'window computation took ' + elapsed.toFixed(3) + ' ms')
})

test('titles clamp to two lines of at most 52 characters', () => {
  const lines = api.clampTitle('x'.repeat(120))
  assert.equal(lines.length, 2)
  assert.ok(lines.join('').length <= 52)
  assert.ok(lines.join('').endsWith('…'))
})

test('the chronology screen draws cards grouped by batch and the narrow screen is a list', () => {
  const value = fixture(12)
  const wide = api.PlanChronology({ value, narrow: false, onOpenRequirement: () => {}, onOpenMode: () => {} })
  assert.equal(find(wide, (node) => node.type === 'svg').length, 1, 'the wide screen draws the SVG')
  const text = textOf(wide)
  assert.ok(text.includes('batch-a'), 'the batch header is missing')
  assert.ok(text.includes('No batch'), 'the unbatched group is missing')
  const narrow = api.PlanChronology({ value, narrow: true })
  assert.equal(find(narrow, (node) => node.type === 'svg').length, 0, 'the narrow screen must not draw an SVG')
  assert.equal(find(narrow, (node) => node.props?.['aria-label'] === 'Plan chronology as a list').length, 1, 'the narrow list label is missing')
})
