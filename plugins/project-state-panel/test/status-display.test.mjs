/*
PROOF: the owner's status choice is visible before the round trip, and a refusal puts it back
Behavior: applyTaskStatus patches index and entity; changeStatus patches before the command, restores on refusal, keeps the value on success and tells the header; Refresh drops pins and re-reads once; a reload keeps live data over the cache; the header has no listener.
Fails when: a refusal leaves a lie, Refresh keeps pins, or the header re-reads on a status write.
Production path: plugins/project-state-panel/src/page/helpers.mjs, page-status-actions.mjs, page-state.mjs, page.mjs.
*/
import { test } from 'node:test'; import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'; import { join } from 'node:path'
const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')
let slots = []; let cursor = 0; let effects = []
const react = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }), Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'),
  useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], (next) => { slots[i] = typeof next === 'function' ? next(slots[i]) : next }] }, useEffect(fn) { cursor++; effects.push(fn) }, useCallback(fn) { cursor++; return fn }, useMemo(fn) { cursor++; return fn() }, useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i] },
}
globalThis.require = (name) => (name === 'react' ? react : null)
const listeners = []; const dispatched = []; const store = new Map()
globalThis.window = { addEventListener: (...args) => listeners.push(args), removeEventListener: (...args) => listeners.push(args), dispatchEvent: (event) => dispatched.push(event.type) }; globalThis.document = { addEventListener: (...args) => listeners.push(args), removeEventListener: (...args) => listeners.push(args) }
globalThis.sessionStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) }
const { usePageStatusActions } = await import('../src/page/page-status-actions.mjs'); const { usePageState } = await import('../src/page/page-state.mjs'); const { PanelTrigger } = await import('../src/page.mjs')
function loadPanel() {
  let exported = null; const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported }
const api = loadPanel().__test
const dataOf = (rows, frontmatter = null) => ({ phase: 'ready', index: { schemaVersion: 1, lastSeq: 1, counts: {}, reqs: [], tests: [], decisions: [], tasks: rows }, entities: new Map(frontmatter === null ? [] : [['TASK-333', { frontmatter }]]) })
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))
const reply = (text) => ({ ok: true, value: { result: { kind: 'success', text } } }); const fail = (text) => ({ ok: true, value: { result: { kind: 'error', text } } })
const entityText = '---\nid: TASK-333\nboardId: BOARD-1\nstatus: active\n---\n'
const taskRemote = (log, accepted) => ({
  workspaceFiles: { read: async () => ({ ok: true, value: { text: entityText, eof: true, offset: 1, lines: 1 } }) },
  commands: { execute: async (sessionId, text) => { log.push(text); if (text.startsWith('/taskboard {"op":"get"')) return reply(JSON.stringify({ ok: true, task: { id: 'BOARD-1', revision: 1 } })); if (text.startsWith('/taskboard {"op":"owner-status"')) return accepted ? reply(JSON.stringify({ ok: true, task: { id: 'BOARD-1', status: 'review', revision: 2 } })) : fail('taskboard: stale_revision; board moved'); return fail('state: nope; no') } },
})
function propsFor(remote, log) {
  const p = { data: dataOf([{ id: 'TASK-333', status: 'active' }]), dataRef: { current: null }, docs: { phase: 'unavailable' }, drawer: null, filter: null, mode: 'board', plan: { phase: 'unavailable' }, props: {}, remote, selection: null, sessionId: 's', reloads: 0, sheet: null }
  p.current = p.data; p.dataRef.current = p.current
  p.setData = (updater) => { log.push('setData'); p.current = typeof updater === 'function' ? updater(p.current) : updater; p.data = p.current; p.dataRef.current = p.current }
  p.setMode = () => {}; p.setReloadToken = (updater) => { log.push('reloadToken'); p.reloads += typeof updater === 'function' ? updater(0) : updater }
  return p
}
function guardKeepsReady() {
  slots.length = 0; effects.length = 0; cursor = 0
  const old = dataOf([{ id: 'TASK-333', status: 'active' }]).index
  store.set('dsh:project-state-panel:session', 's'); store.set('dsh:project-state-panel:index:s', JSON.stringify(old))
  const props = { remote: { workspaceFiles: { read: () => new Promise(() => {}) } }, useSessions: (selector) => selector({ byId: { s: { retainedBy: { mainView: 1 } } } }), useWorkspaces: () => [] }
  cursor = 0; effects = []; usePageState({ props })
  const i = slots.findIndex((slot) => slot && slot.phase === 'loading')
  slots[i] = { ...dataOf([{ id: 'TASK-333', status: 'review' }]), analysisLoaded: true, analysisSession: 's' }
  cursor = 0; effects = []; usePageState({ props }); effects[0]()
  return slots[i].phase === 'refreshing' && slots[i].index.tasks[0].status === 'review'
}
test('negative control expect-pre-fix keeps the post-command-only patch', () => {
  if (control !== 'expect-pre-fix') return
  assert.equal(typeof api.applyTaskStatus, 'undefined', 'the pre-fix build has no optimistic helper')
  assert.equal(guardKeepsReady(), false, 'the pre-fix reload repaints the cached index')
})
test('the optimistic patch moves the index row and the loaded entity, and leaves the rest', () => {
  const panel = loadPanel()
  assert.ok(panel !== null && panel.__test !== undefined, 'the panel did not load')
  const { applyTaskStatus } = panel.__test
  assert.equal(typeof applyTaskStatus, 'function', 'applyTaskStatus is not exported')
  const before = dataOf([{ id: 'TASK-333', status: 'active' }, { id: 'TASK-222', status: 'open' }], { id: 'TASK-333', status: 'active', title: 'x' })
  const after = applyTaskStatus(before, 'TASK-333', 'review')
  assert.equal(after.index.tasks.find((row) => row.id === 'TASK-333').status, 'review')
  assert.equal(after.index.tasks.find((row) => row.id === 'TASK-222').status, 'open')
  assert.equal(after.entities.get('TASK-333').frontmatter.status, 'review')
  assert.equal(after.entities.get('TASK-333').frontmatter.title, 'x')
  assert.equal(before.index.tasks.find((row) => row.id === 'TASK-333').status, 'active', 'the helper mutated its input')
  assert.equal(applyTaskStatus({ phase: 'loading' }, 'TASK-333', 'review').phase, 'loading')
})
test('the badge patches before the command and restores on a refusal', async () => {
  slots.length = 0; effects.length = 0; cursor = 0; dispatched.length = 0
  const log = []; const p = propsFor(taskRemote(log, true), log)
  const result = usePageStatusActions(p)
  result.changeStatus('TASK-333', 'review')
  assert.equal(log[0], 'setData', 'the command is sent before the optimistic patch')
  assert.equal(p.current.index.tasks.find((row) => row.id === 'TASK-333').status, 'review')
  await tick()
  assert.ok(log.some((entry) => entry.startsWith('/taskboard {"op":"owner-status"')), 'the command was not sent after the patch')
  assert.equal(p.current.index.tasks.find((row) => row.id === 'TASK-333').status, 'review')
  assert.equal(p.reloads, 0, 'a successful write re-read the projections')
  assert.ok(dispatched.includes(api.STATE_CHANGED_EVENT), 'the header is not told about the write')
  slots.length = 0; effects.length = 0; cursor = 0
  const refusedLog = []; const refused = propsFor(taskRemote(refusedLog, false), refusedLog)
  usePageStatusActions(refused).changeStatus('TASK-333', 'review')
  await tick()
  assert.equal(refused.current.index.tasks.find((row) => row.id === 'TASK-333').status, 'active', 'a refusal leaves the optimistic value')
  assert.ok(slots.some((slot) => slot && slot.code === 'stale_revision'), 'a refusal does not name its code')
})
test('Refresh drops the pinned rows, re-reads once, and the header does not listen', async () => {
  assert.equal(guardKeepsReady(), true, 'a refresh repainted the cached index over live data')
  slots.length = 0; effects.length = 0; cursor = 0; dispatched.length = 0
  const log = []; const remote = { commands: { execute: async (sessionId, text) => { log.push(text); return reply(JSON.stringify({ ok: true, fresh: false, files: ['a', 'b'], lag: 2, generatedAt: 'now' })) } } }
  const p = propsFor(remote, log)
  const result = usePageStatusActions(p)
  result.pinRow('TASK-333')
  assert.ok(slots.some((slot) => slot instanceof Set && slot.has('TASK-333')), 'pinRow did not pin the row')
  result.refreshViews()
  await tick()
  assert.equal(slots.filter((slot) => slot instanceof Set).length, 0, 'Refresh does not drop the pinned rows')
  assert.equal(p.reloads, 1, 'Refresh does not re-read the views once')
  listeners.length = 0; slots.length = 0; effects.length = 0; cursor = 0
  PanelTrigger({ layout: { selectPanel() {} }, sessionId: 's', remote: { workspaceFiles: { read: () => new Promise(() => {}) } } })
  effects.forEach((fn) => fn())
  assert.equal(listeners.some((args) => args[0] === api.STATE_CHANGED_EVENT), false, 'the header still re-reads on a status write')
})
