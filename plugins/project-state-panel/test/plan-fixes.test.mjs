/*
PROOF: the plan editor waits for the selected item, and the card shows its body and unresolved links
Behavior: changing the plan item select clears the form and refuses save/reject until that item
  is loaded; a late response for an earlier selection does not fill the form; the selected item
  card shows its body and "Link unresolved" for a link whose target is missing; when the
  projection carries initiatives instead of plan items, the editor offers no edit/reject form
  and the chronology names them initiatives.
Fails when: save is enabled with the previous item's draft, a slow load overwrites a newer
  selection, the body or unresolved link is hidden, or an initiative is offered as an editable
  plan item.
Production path: plugins/project-state-panel/src/plan.mjs (PlanItemCrud), src/plan-graph.mjs
  (PlanChronology), src/store/requirement-rows.mjs (loadEntity).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')

function hooks() {
  const slots = []
  let cursor = 0
  const effects = []
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props ?? {}), children } }),
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], (next) => { slots[i] = typeof next === 'function' ? next(slots[i]) : next }] },
    useEffect(fn) { cursor++; effects.push(fn) },
    useCallback(fn) { cursor++; return fn },
    useMemo(fn) { cursor++; return fn() },
    useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i] },
  }
  return { react, render: (component) => { cursor = 0; effects.length = 0; const tree = component(); effects.forEach((fn) => fn()); return tree } }
}

function loadPanel(react) {
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported.__test
}

const find = (node, pred, out = []) => {
  if (node === null || node === undefined || typeof node !== 'object') return out
  if (Array.isArray(node)) { for (const child of node) find(child, pred, out); return out }
  if (pred(node)) out.push(node)
  if (node.props !== undefined) find(node.props.children, pred, out)
  return out
}
const textOf = (node) => (node === null || node === undefined ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(textOf).join(' ') : typeof node.type === 'function' ? textOf(node.type(node.props)) : textOf(node.props?.children))

const planValue = (items) => ({ schemaVersion: 2, complete: true, counts: { approved: items.length, proposed: 0, rejected: 0 }, items, groups: [], anchor: null })
const planItem = (id, extra = {}) => ({ id, title: 'Item ' + id, source: 'plan', status: 'approved', planned: false, order: 1, batchId: '', requirements: [], cases: [], tasks: [], ...extra })
const entityText = (title, body, revision) => '---\nkind: plan\nid: PLAN-001\ntitle: ' + title + '\norder: 1\nstatus: approved\nrevision: ' + revision + '\n---\n' + body + '\n'

function deferredReads() {
  const reads = new Map()
  const queue = (id) => {
    let resolve
    const promise = new Promise((done) => { resolve = done })
    reads.set(id, { promise, resolve })
    return { resolve: (text) => resolve({ ok: true, value: { text, eof: true, offset: 1, lines: 1 } }) }
  }
  return {
    queue,
    remote: {
      workspaceFiles: { read: (sessionId, path) => {
        const id = String(path).split('/').pop().replace(/\.md$/, '')
        return reads.get(id)?.promise ?? Promise.resolve({ ok: false, error: { code: 'not-found' } })
      } },
      commands: { execute: async () => ({ ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, id: 'PLAN-001', revision: 1 }) } } }) },
    },
  }
}

const editForm = (tree) => find(tree, (node) => node.type === 'form' && node.props['aria-label'] === 'Edit plan item')[0]
const fieldInput = (form, label) => {
  const labels = find(form, (node) => node.type === 'label' && find(node, (child) => child.type === 'span' && textOf(child) === label).length > 0)
  return find(labels[0], (node) => node.type === 'input' || node.type === 'textarea')[0]
}
const buttonOf = (form, label) => find(form, (node) => node.type === 'button' && textOf(node).includes(label))[0]
const selectOf = (form) => find(form, (node) => node.type === 'select')[0]

test('the editor clears the form and refuses save until the selected item loads, ignoring a late load', async () => {
  const { react, render } = hooks()
  const api = loadPanel(react)
  const { queue, remote } = deferredReads()
  const value = planValue([planItem('PLAN-001'), planItem('PLAN-002')])
  const draw = () => render(() => api.PlanItemCrud({ value, remote, sessionId: 's1', busy: false }))
  let tree = draw()
  let form = editForm(tree)
  assert.ok(form, 'the edit form is offered when plan items exist')

  const readA = queue('PLAN-001')
  const loadA = selectOf(form).props.onChange({ target: { value: 'PLAN-001' } })
  tree = draw(); form = editForm(tree)
  assert.equal(fieldInput(form, 'Title').props.value, '', 'the form is cleared when the selection changes')
  assert.equal(buttonOf(form, 'Save changes').props.disabled, true, 'save is disabled until the item loads')
  form.props.onSubmit({ preventDefault() {} })
  tree = draw()
  assert.match(textOf(tree), /Wait for the plan item to load/)

  readA.resolve(entityText('Alpha', 'Alpha body', 3))
  await loadA
  tree = draw(); form = editForm(tree)
  assert.equal(fieldInput(form, 'Title').props.value, 'Alpha')
  assert.equal(fieldInput(form, 'Body').props.value, 'Alpha body')
  assert.equal(buttonOf(form, 'Save changes').props.disabled, false, 'save is enabled once the item is loaded')

  const readB = queue('PLAN-002')
  const loadB = selectOf(form).props.onChange({ target: { value: 'PLAN-002' } })
  tree = draw(); form = editForm(tree)
  assert.equal(fieldInput(form, 'Title').props.value, '', 'switching to another item clears the form again')
  assert.equal(buttonOf(form, 'Save changes').props.disabled, true)
  assert.equal(find(tree, (node) => node.type === 'button' && textOf(node).includes('Reject with reason'))[0].props.disabled, true)
  readB.resolve(entityText('Beta', 'Beta body', 7))
  await loadB
  tree = draw(); form = editForm(tree)
  assert.equal(fieldInput(form, 'Title').props.value, 'Beta')

  const readLate = queue('PLAN-001')
  const lateLoad = selectOf(form).props.onChange({ target: { value: 'PLAN-001' } })
  tree = draw(); form = editForm(tree)
  const readNext = queue('PLAN-002')
  const nextLoad = selectOf(form).props.onChange({ target: { value: 'PLAN-002' } })
  readNext.resolve(entityText('Beta two', 'Beta body two', 8))
  await nextLoad
  tree = draw(); form = editForm(tree)
  assert.equal(fieldInput(form, 'Title').props.value, 'Beta two')
  readLate.resolve(entityText('Alpha late', 'stale body', 4))
  await lateLoad
  tree = draw(); form = editForm(tree)
  assert.equal(fieldInput(form, 'Title').props.value, 'Beta two', 'a late load must not replace the selected item text')
})

test('with no plan items an initiative is not editable and is called an initiative', () => {
  const editorHooks = hooks()
  const editor = loadPanel(editorHooks.react)
  const value = planValue([{ id: 'init-1', title: 'Initiative one', source: 'initiative', status: 'ready', planned: false, order: 0, batchId: '', requirements: [], cases: [], tasks: [] }])
  const tree = editorHooks.render(() => editor.PlanItemCrud({ value, remote: { commands: { execute: async () => ({ ok: true }) } }, sessionId: 's1', busy: false }))
  assert.equal(find(tree, (node) => node.type === 'form' && /Edit plan item|Reject plan item/.test(node.props['aria-label'])).length, 0, 'an initiative is not offered in the plan item editor')
  assert.match(textOf(tree), /No plan items yet/, 'the editor says why it is empty')
  assert.equal(find(tree, (node) => node.type === 'form' && node.props['aria-label'] === 'Create plan item').length, 1, 'creating a plan item stays available')

  const chronoHooks = hooks()
  const chrono = loadPanel(chronoHooks.react)
  let drawn = chronoHooks.render(() => chrono.PlanChronology({ value, narrow: true }))
  assert.match(textOf(drawn), /initiative/)
  assert.match(textOf(drawn), /Initiative one/)
  const open = find(drawn, (node) => node.type === 'button' && String(node.props.className ?? '').includes('ps-graphlistitem'))[0]
  open.props.onClick()
  drawn = chronoHooks.render(() => chrono.PlanChronology({ value, narrow: true }))
  const kickers = find(drawn, (node) => node.type === 'p' && node.props.className === 'ps-kicker').map((node) => textOf(node))
  assert.deepEqual(kickers, ['Initiative'], 'the selected initiative is named as an initiative, not a plan item')
})

test('the selected item card shows its body and names a link whose target is missing', () => {
  const { react, render } = hooks()
  const api = loadPanel(react)
  const value = planValue([planItem('PLAN-001', { title: 'Card item', body: 'The item body', unresolvedLinks: [{ kind: 'req', id: 'REQ-404' }] })])
  const draw = () => render(() => api.PlanChronology({ value, narrow: true }))
  let tree = draw()
  const open = find(tree, (node) => node.type === 'button' && String(node.props.className ?? '').includes('ps-graphlistitem'))[0]
  open.props.onClick()
  tree = draw()
  const text = textOf(tree)
  assert.match(text, /The item body/)
  assert.match(text, /Link unresolved: req\/REQ-404/)
})
