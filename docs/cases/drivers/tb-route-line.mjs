// Acceptance driver: a task row shows the model and budget its child's own request ran, an old row
// without a recorded header reads "not measured", and a changed header reaches the panel that is
// already mounted, without a reload.
//
// Oracle: docs/analysis/task-route.json R-4 (REQ-358), TB-AC-1..3 and docs/OWNER-BRIEF.md: the
// owner reads the route the child actually ran, not a chosen preset; a row that never recorded one
// must not look routed.
// Public surface: the panel components register into the composition - the real taskboard service,
// the real orchestrator session/event listener and the real taskboard client component, driven by a
// headless React shim. No live board, no server, no live home.
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { apply as applyTaskboard } from '../../../plugins/taskboard/taskboard.mjs'
import { apply as applyOrchestrator } from '../../../plugins/orchestrator/orchestrator.mjs'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const HUMAN = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const CHAT = 'root-1'
const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail: String(detail).slice(0, 800) })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

const workspace = mkdtempSync(join(tmpdir(), 'tb-route-'))
mkdirSync(join(workspace, '.dsh'), { recursive: true })
const rowsPath = join(workspace, '.dsh', 'taskboard.rows.json')
const registry = new Map()
const bus = new Map()
const parentAgent = { id: CHAT, session: { header: { id: CHAT, cwd: workspace, agentPreset: 'orchestrator' } } }
const ctx = {
  logger: { info() {}, warn() {}, error() {}, debug() {} },
  provide(name, value) { registry.set(name, value); return value },
  get(name) { if (name === 'agents') return { get: (id) => (id === parentAgent.id ? parentAgent : undefined) }; return registry.get(name) },
  on(name, fn) { const list = bus.get(name) ?? []; list.push(fn); bus.set(name, list); return () => {} },
  effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} },
  tools: { register() { return () => {} } },
  commands: { register() { return () => {} } },
  systemPrompt: { section() { return () => {} }, getSectionOrder() { return 120 } },
}
ctx.root = ctx

const realSetInterval = globalThis.setInterval
const realClearInterval = globalThis.clearInterval
let poll = null
globalThis.setInterval = (fn) => { poll = fn; return 1 }
globalThis.clearInterval = () => {}

try {
  applyTaskboard(ctx, { file: '.dsh/taskboard.json', linksFile: join(workspace, 'links.json'), lockWaitMs: 2000, maxRows: 0 })
  applyOrchestrator(ctx, {})
  const service = registry.get('taskboard')
  const readRows = () => JSON.parse(readFileSync(rowsPath, 'utf8')).tasks
  const rowOf = (id) => readRows().find((task) => task.id === id)
  const emit = (session, event) => { for (const fn of bus.get('session/event') ?? []) fn(session, event) }
  const headerEvent = (config, adapterDefaults = {}) => ({ type: 'request/header', data: { header: { config, adapterDefaults } } })

  const routed = service.create(workspace, { human: HUMAN, title: 'Route row', role: 'BACKEND', preset: 'backend', chatId: CHAT })
  service.linkChild(workspace, { id: routed.id, sessionId: 'child-1', label: 'BACKEND', role: 'BACKEND', chatId: CHAT })
  const old = service.create(workspace, { human: HUMAN, title: 'Old row', role: 'BACKEND', preset: 'backend', chatId: CHAT })
  service.linkChild(workspace, { id: old.id, sessionId: 'child-old', label: 'BACKEND', role: 'BACKEND', chatId: CHAT })
  for (let index = 0; index < 9; index += 1) service.create(workspace, { human: HUMAN, title: `Filler ${index}`, role: 'BACKEND', preset: 'backend', chatId: CHAT })
  const child = { id: 'child-1', header: { id: 'child-1', parentSession: CHAT, origin: 'subagent', cwd: workspace, agentPreset: 'backend' } }

  // The child's own request is the measurement.
  emit(child, headerEvent({ provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' }))

  // The real panel component, mounted once.
  const source = readFileSync(join(ROOT, 'plugins', 'taskboard', 'client.js'), 'utf8')
  let exported = null
  let cursor = 0
  let mounted = false
  const slots = []
  const sameDeps = (left, right) => Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => Object.is(value, right[index]))
  function useState(init) {
    const index = cursor++
    if (index >= slots.length || (mounted === false && index >= 0)) { if (!(index in slots)) slots[index] = typeof init === 'function' ? init() : init }
    return [slots[index], (value) => { slots[index] = typeof value === 'function' ? value(slots[index]) : value }]
  }
  function useEffect(fn, deps) {
    const index = cursor++
    const previous = slots['e' + index]
    if (previous === undefined || !sameDeps(previous, deps)) { slots['e' + index] = deps === undefined ? [] : deps.slice(); pending.push(fn) }
  }
  function useMemo(fn, deps) { const index = cursor++; const previous = slots['m' + index]; if (previous !== undefined && (deps === undefined || sameDeps(previous.deps, deps))) return previous.value; const value = fn(); slots['m' + index] = { deps: deps === undefined ? undefined : deps.slice(), value }; return value }
  function useRef(init) { const index = cursor++; if (!('r' + index in slots)) slots['r' + index] = { current: init }; return slots['r' + index] }
  const useCallback = (fn, deps) => useMemo(() => fn, deps)
  const useSyncExternalStore = (_subscribe, getSnapshot) => getSnapshot()
  let pending = []
  const React = { createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }), Fragment: Symbol.for('react.fragment'), useState, useEffect, useMemo, useRef, useCallback, useSyncExternalStore }
  new Function('window', 'document', 'sessionStorage', source)(
    { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? React : null)) } }, addEventListener() {}, removeEventListener() {} },
    { addEventListener() {}, removeEventListener() {}, getElementById() { return null }, activeElement: null },
    { getItem() { return null }, setItem() {} },
  )
  let Page = null
  exported.apply({ slots: { inject(_name, fn) { fn() }, register(spec, component) { if (spec.name === 'main') Page = component; return { dispose() {} } } }, remote: null, layout: {}, uiWorkspace: {} })
  const remote = { workspaceFiles: { async read(_sessionId, path, options = {}) {
    const lines = readFileSync(join(workspace, path), 'utf8').split('\n')
    const offset = options.offset ?? 1
    const limit = options.limit ?? 2000
    const slice = lines.slice(offset - 1, offset - 1 + limit)
    return { ok: true, value: { text: slice.join('\n'), offset, lines: slice.length, eof: offset - 1 + slice.length >= lines.length } }
  } } }
  const sessions = { [CHAT]: { retainedBy: { mainView: 1 }, running: false }, 'child-1': { retainedBy: { mainView: 1 }, running: true, parentId: CHAT } }
  const workspaces = [{ sessionIds: [CHAT], title: 'proof', workspaceId: 'ws-1', updatedAt: '2026-12-06T00:00:00.000Z' }]
  const store = { sessionId: null, workspaceTitle: null, returnSessionId: null }
  store.getSnapshot = () => store
  store.subscribe = () => () => {}
  store.set = (patch) => Object.assign(store, patch)
  const props = { remote, store, layout: {}, uiWorkspace: {}, useSessions: () => sessions, useWorkspaces: () => workspaces }
  const expand = (node) => {
    if (node === null || node === undefined || typeof node === 'boolean') return null
    if (typeof node === 'string' || typeof node === 'number') return { kind: 'text', text: String(node) }
    if (Array.isArray(node)) return node.map(expand).filter((entry) => entry !== null)
    if (typeof node.type === 'function') return expand(node.type(node.props ?? {}))
    return { kind: 'el', type: node.type, props: node.props ?? {}, kids: expand(node.props?.children) ?? [] }
  }
  const textOf = (node) => (node === null || node === undefined ? '' : node.kind === 'text' ? node.text : Array.isArray(node) ? node.map(textOf).join('') : (node.kids ?? []).map(textOf).join(''))
  const routeRows = (tree) => {
    const found = []
    const labels = []
    const visit = (node) => {
      if (node === null || node === undefined) return
      if (Array.isArray(node)) { for (const item of node) visit(item); return }
      if (node.kind === 'text') return
      const className = typeof node.props?.className === 'string' ? node.props.className : ''
      if (className.split(/\s+/).includes('tb-route')) found.push({ text: textOf(node).trim(), title: String(node.props?.title ?? ''), unmeasured: className.includes('unmeasured') })
      if (node.type === 'button' && typeof node.props?.['aria-label'] === 'string') labels.push(node.props['aria-label'])
      for (const item of node.kids ?? []) visit(item)
    }
    visit(tree)
    return { found, labels }
  }
  let lastTree = null
  let view = null
  const settle = async () => {
    for (let round = 0; round < 20; round += 1) {
      cursor = 0
      const tree = Page(props)
      lastTree = tree
      const effects = pending
      pending = []
      if (effects.length === 0) return
      for (const fn of effects) fn()
      let quiet = 0
      while (quiet < 3) { await new Promise((done) => setImmediate(done)); quiet += 1 }
    }
  }

  await settle()
  view = routeRows(expand(lastTree))
  const routedRow = view.found.find((entry) => entry.text === 'deepseek-flash · high')
  const unmeasured = view.found.filter((entry) => entry.unmeasured)
  check('TB-AC-1-row-shows-model-and-budget', routedRow !== undefined, JSON.stringify(view.found.map((entry) => entry.text)))
  check('TB-AC-1-row-tooltip-names-provider-and-budget', routedRow?.title === 'Provider deepseek-official · reasoning budget high', routedRow?.title ?? 'no tooltip')
  check('TB-AC-1-old-row-reads-not-measured', unmeasured.length === 10, `${unmeasured.length} unmeasured row(s)`)

  // A changed header on the same mounted panel, through its own poll.
  emit(child, headerEvent({ provider: 'kimi-coding', model: 'k3.1-pro', reasoningEffort: 'max' }))
  check('TB-AC-2-changed-header-lands-on-the-row', rowOf(routed.id).route?.model === 'k3.1-pro' && rowOf(routed.id).route?.reasoningEffort === 'max', JSON.stringify(rowOf(routed.id).route))
  if (typeof poll !== 'function') throw new Error('the panel did not register its poll')
  await poll()
  await settle()
  view = routeRows(expand(lastTree))
  const changed = view.found.find((entry) => entry.text === 'k3.1-pro · max')
  check('TB-AC-3-change-visible-without-reload', changed !== undefined && changed.title === 'Provider kimi-coding · reasoning budget max', JSON.stringify(view.found.map((entry) => entry.text)))
} finally {
  globalThis.setInterval = realSetInterval
  globalThis.clearInterval = realClearInterval
  rmSync(workspace, { recursive: true, force: true })
}

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
const failed = results.filter((entry) => !entry.pass)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['TB-AC-1', 'TB-AC-2', 'TB-AC-3'], results: results.map(({ name, pass, detail }) => ({ name, pass, detail })) }
console.log(JSON.stringify({ root: ROOT, failed: failed.map((entry) => entry.name), results }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync: mk, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mk(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
