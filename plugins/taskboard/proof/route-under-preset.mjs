/**
 * PURPOSE
 *   Prove, by running the real plugins and the real panel component, that a task row shows the
 *   route its child's REQUEST actually ran: the orchestrator writes provider, model and reasoning
 *   budget from the child session's `request/header` onto the linked task; the taskboard carries
 *   it in `.dsh/taskboard.rows.json`; the panel draws "model · budget" under the preset with the
 *   provider in the title; a row with no recorded header reads "not measured"; and a route change
 *   reaches the already-mounted panel through its own poll, with no reload.
 *
 * INPUTS
 *   A temporary workspace, a real taskboard service, a real orchestrator `session/event`
 *   listener and the real `client.js` component rendered by a headless React shim. No real
 *   board, session or browser is read or written.
 * OUTPUTS
 *   One line per check, then `route-under-preset proof: PASS|FAIL (n checks)`.
 *   Exit code 0 only when every check passed.
 * KEYWORDS
 *   taskboard, orchestrator, request/header, model route, reasoning effort, rows projection, proof
 * ACCEPTS: R-MODEL
 * PROOF: node plugins/taskboard/proof/route-under-preset.mjs
 */

import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { apply as applyTaskboard } from '../taskboard.mjs'
import { apply as applyOrchestrator } from '../../orchestrator/orchestrator.mjs'

const HUMAN = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const CHAT = 'root-1'
const workspace = mkdtempSync(join(tmpdir(), 'route-under-preset-'))
const rowsPath = join(workspace, '.dsh', 'taskboard.rows.json')
mkdirSync(join(workspace, '.dsh'), { recursive: true })

// One ctx, the composition's own order: the taskboard first, the orchestrator on top of it.
const registry = new Map()
const bus = new Map()
const parentAgent = { id: CHAT, session: { header: { id: CHAT, cwd: workspace, agentPreset: 'orchestrator' } } }
const ctx = {
  logger: { info() {}, warn() {}, error() {}, debug() {} },
  provide(name, value) { registry.set(name, value); return value },
  get(name) {
    if (name === 'agents') return { get: (id) => (id === parentAgent.id ? parentAgent : undefined) }
    return registry.get(name)
  },
  on(name, fn) {
    const list = bus.get(name) ?? []
    list.push(fn)
    bus.set(name, list)
    return () => {}
  },
  effect(fn) {
    const out = fn()
    return typeof out === 'function' ? out : () => {}
  },
  tools: { register() { return () => {} } },
  commands: { register() { return () => {} } },
  systemPrompt: { section() { return () => {} }, getSectionOrder() { return 120 } },
}
ctx.root = ctx

applyTaskboard(ctx, { file: '.dsh/taskboard.json', linksFile: join(workspace, 'links.json'), lockWaitMs: 2000, maxRows: 0 })
applyOrchestrator(ctx, {})
const service = registry.get('taskboard')

const rows = []
let failed = false
function check(scenario, ok, detail) {
  rows.push({ scenario, ok, detail })
  if (!ok) failed = true
}

const readRows = () => JSON.parse(readFileSync(rowsPath, 'utf8')).tasks
const rowOf = (id) => readRows().find((task) => task.id === id)
const emit = (session, event) => {
  for (const fn of bus.get('session/event') ?? []) fn(session, event)
}
const headerEvent = (config, adapterDefaults = {}) => ({ type: 'request/header', data: { header: { config, adapterDefaults } } })
const child = { id: 'child-1', header: { id: 'child-1', parentSession: CHAT, origin: 'subagent', cwd: workspace, agentPreset: 'backend' } }

// The panel's poll is captured, never waited on: the proof calls it like a 2.5 s tick would.
const realSetInterval = globalThis.setInterval
const realClearInterval = globalThis.clearInterval
let poll = null
globalThis.setInterval = (fn) => { poll = fn; return 1 }
globalThis.clearInterval = () => {}

try {
  // --- the board the panel reads ------------------------------------------------------------
  const routed = service.create(workspace, { human: HUMAN, title: 'Route row', role: 'BACKEND', preset: 'backend', chatId: CHAT })
  assert.equal(typeof routed.id, 'string', JSON.stringify(routed))
  assert.equal(service.linkChild(workspace, { id: routed.id, sessionId: child.id, label: 'BACKEND', role: 'BACKEND', chatId: CHAT })?.ok, true)
  const old = service.create(workspace, { human: HUMAN, title: 'Old row', role: 'BACKEND', preset: 'backend', chatId: CHAT })
  assert.equal(service.linkChild(workspace, { id: old.id, sessionId: 'child-old', label: 'BACKEND', role: 'BACKEND', chatId: CHAT })?.ok, true)
  for (let index = 0; index < 9; index += 1) {
    service.create(workspace, { human: HUMAN, title: `Filler ${index}`, role: 'BACKEND', preset: 'backend', chatId: CHAT })
  }
  check('eleven rows are in the panel projection', readRows().length === 11, `rows=${readRows().length}`)
  check('a fresh row carries no route', rowOf(routed.id).route === undefined, JSON.stringify(rowOf(routed.id).route))

  // --- the child's recorded request is the measurement --------------------------------------
  const revisionBefore = rowOf(routed.id).revision
  emit(child, headerEvent({ provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' }))
  const measured = rowOf(routed.id)
  check('the request header writes provider, model and budget onto the linked row',
    measured.route?.provider === 'deepseek-official' && measured.route?.model === 'deepseek-flash' && measured.route?.reasoningEffort === 'high',
    JSON.stringify(measured.route))
  check('the write is one confirmed revision', measured.revision === revisionBefore + 1, `before=${revisionBefore} after=${measured.revision}`)
  check('a row whose child has no header stays without a route', rowOf(old.id).route === undefined, JSON.stringify(rowOf(old.id).route))
  check('the unused child is not credited to a task', rowOf(routed.id).childSessionIds.join(',') === 'child-1', JSON.stringify(rowOf(routed.id).childSessionIds))

  // A route is a measurement, not an edit: the tool shape and the command shape both refuse to
  // write one, so the row still names the route the child's request reached.
  const beforeForge = rowOf(routed.id).revision
  service.update(workspace, { id: routed.id, expectedRevision: beforeForge, patch: { route: { provider: 'forged', model: 'forged-model', reasoningEffort: 'max' } } })
  check('a tool-shaped update cannot write a route', rowOf(routed.id).route?.model === 'deepseek-flash' && rowOf(routed.id).revision === beforeForge, JSON.stringify(rowOf(routed.id).route))
  service.applyOp(workspace, { op: 'update', id: routed.id, expectedRevision: beforeForge, patch: { route: { provider: 'forged', model: 'forged-model' } } }, 'human', CHAT)
  check('a command-shaped update cannot write a route', rowOf(routed.id).route?.provider === 'deepseek-official' && rowOf(routed.id).revision === beforeForge, JSON.stringify(rowOf(routed.id).route))

  const again = rowOf(routed.id).revision
  emit(child, headerEvent({ provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' }))
  check('the same header writes nothing twice', rowOf(routed.id).revision === again, `revision=${rowOf(routed.id).revision}`)

  emit({ id: 'child-unlinked', header: { id: 'child-unlinked', parentSession: CHAT, origin: 'subagent', cwd: workspace } }, headerEvent({ provider: 'kimi-coding', model: 'k3.1-pro', reasoningEffort: 'max' }))
  check('a header from a child with no task writes no row', rowOf(routed.id).route.model === 'deepseek-flash', JSON.stringify(rowOf(routed.id).route))

  // --- the panel component, mounted once, reading the panel projection ----------------------
  const source = readFileSync(join(import.meta.dirname, '..', 'client.js'), 'utf8')
  let exported = null

  let cursor = 0
  let dirty = false
  let pending = []
  const slots = []
  const sameDeps = (left, right) => Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => Object.is(value, right[index]))
  function useState(init) {
    const index = cursor++
    if (!(index in slots)) slots[index] = typeof init === 'function' ? init() : init
    const set = (value) => {
      const next = typeof value === 'function' ? value(slots[index]) : value
      if (!Object.is(next, slots[index])) { slots[index] = next; dirty = true }
    }
    return [slots[index], set]
  }
  function useEffect(fn, deps) {
    const index = cursor++
    const previous = slots[index]
    if (previous === undefined || !sameDeps(previous, deps)) {
      slots[index] = deps === undefined ? [] : deps.slice()
      pending.push(fn)
    }
  }
  function useMemo(fn, deps) {
    const index = cursor++
    const previous = slots[index]
    if (previous !== undefined && (deps === undefined || sameDeps(previous.deps, deps))) return previous.value
    const value = fn()
    slots[index] = { deps: deps === undefined ? undefined : deps.slice(), value }
    return value
  }
  function useRef(init) {
    const index = cursor++
    if (!(index in slots)) slots[index] = { current: init }
    return slots[index]
  }
  function useCallback(fn, deps) { return useMemo(() => fn, deps) }
  function useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot() }
  const React = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Fragment: Symbol.for('react.fragment'),
  }
  const shim = { createElement: React.createElement, Fragment: React.Fragment, useState, useEffect, useMemo, useRef, useCallback, useSyncExternalStore }
  new Function('window', 'document', 'sessionStorage', source)(
    { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? shim : null)) } }, addEventListener() {}, removeEventListener() {} },
    { addEventListener() {}, removeEventListener() {}, getElementById() { return null }, activeElement: null },
    { getItem() { return null }, setItem() {} },
  )

  let Page = null
  exported.apply({
    slots: {
      inject(_name, fn) { fn() },
      register(spec, component) { if (spec.name === 'main') Page = component; return { dispose() {} } },
    },
    remote: null,
    layout: {},
    uiWorkspace: {},
  })
  const remote = {
    workspaceFiles: {
      async read(_sessionId, path, options = {}) {
        const text = readFileSync(join(workspace, path), 'utf8')
        const lines = text.split('\n')
        const offset = options.offset ?? 1
        const limit = options.limit ?? 2000
        const slice = lines.slice(offset - 1, offset - 1 + limit)
        return { ok: true, value: { text: slice.join('\n'), offset, lines: slice.length, eof: offset - 1 + slice.length >= lines.length } }
      },
    },
  }
  const sessions = { [CHAT]: { retainedBy: { mainView: 1 }, running: false }, 'child-1': { retainedBy: { mainView: 1 }, running: true, parentId: CHAT } }
  const workspaces = [{ sessionIds: [CHAT], title: 'proof', workspaceId: 'ws-1', updatedAt: '2026-12-06T00:00:00.000Z' }]
  const store = { sessionId: null, workspaceTitle: null, returnSessionId: null }
  store.getSnapshot = () => store
  store.subscribe = () => () => {}
  store.set = (patch) => { Object.assign(store, patch) }
  const props = { remote, store, layout: {}, uiWorkspace: {}, useSessions: () => sessions, useWorkspaces: () => workspaces }

  function render() {
    cursor = 0
    dirty = false
    const tree = Page(props)
    const effects = pending
    pending = []
    return { tree, effects }
  }
  function expand(node) {
    if (node === null || node === undefined || typeof node === 'boolean') return null
    if (typeof node === 'string' || typeof node === 'number') return { kind: 'text', text: String(node) }
    if (Array.isArray(node)) return node.map(expand).filter((child) => child !== null)
    if (typeof node.type === 'function') return expand(node.type(node.props ?? {}))
    return { kind: 'el', type: node.type, props: node.props ?? {}, kids: expand(node.props?.children) ?? [] }
  }
  const textOf = (node) => (node === null || node === undefined ? '' : node.kind === 'text' ? node.text : Array.isArray(node) ? node.map(textOf).join('') : (node.kids ?? []).map(textOf).join(''))
  function routeRows(tree) {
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
  async function settle() {
    for (let round = 0; round < 20; round += 1) {
      const out = render()
      lastTree = out.tree
      if (out.effects.length === 0) return lastTree
      for (const fn of out.effects) fn()
      let quiet = 0
      while (quiet < 3) {
        await new Promise((done) => setImmediate(done))
        if (dirty) { dirty = false; quiet = 0 } else quiet += 1
      }
    }
    return lastTree
  }

  await settle()
  let view = routeRows(expand(lastTree))
  const routedRow = view.found.find((entry) => entry.text === 'deepseek-flash · high')
  const unmeasured = view.found.filter((entry) => entry.unmeasured)
  check('the panel draws model · budget under the preset', routedRow !== undefined, JSON.stringify(view.found.map((entry) => entry.text)))
  check('the provider and the budget are in the row tooltip', routedRow !== undefined && routedRow.title === 'Provider deepseek-official · reasoning budget high', routedRow?.title ?? 'no tooltip')
  check('a task without a route reads not measured', unmeasured.length === 10, `rows=${unmeasured.length}`)
  check('the row label carries the route to a screen reader',
    view.labels.some((label) => label.includes('deepseek-flash with high reasoning on deepseek-official'))
    && view.labels.some((label) => label.includes('route not measured')),
    JSON.stringify(view.labels.slice(0, 3)))

  // --- a route change reaches the mounted panel through its own poll, no reload -------------
  emit(child, headerEvent({ provider: 'kimi-coding', model: 'k3.1-pro', reasoningEffort: 'max' }))
  check('the changed header lands in the panel projection', rowOf(routed.id).route?.model === 'k3.1-pro' && rowOf(routed.id).route?.reasoningEffort === 'max', JSON.stringify(rowOf(routed.id).route))
  if (typeof poll !== 'function') throw new Error('the panel did not register its poll')
  await poll()
  await settle()
  view = routeRows(expand(lastTree))
  const changedRow = view.found.find((entry) => entry.text === 'k3.1-pro · max')
  check('the same mounted panel shows the new route after one poll', changedRow !== undefined && changedRow.title === 'Provider kimi-coding · reasoning budget max', JSON.stringify(view.found.map((entry) => entry.text)))

  // --- an adapter-defaulted effort is not a budget the machine chose -------------------------
  emit(child, headerEvent({ provider: 'kimi-coding', model: 'k3.1-pro' }, { reasoningEffort: true }))
  check('an adapter-defaulted budget is left unmeasured', rowOf(routed.id).route?.model === 'k3.1-pro' && rowOf(routed.id).route?.reasoningEffort === undefined, JSON.stringify(rowOf(routed.id).route))
} finally {
  globalThis.setInterval = realSetInterval
  globalThis.clearInterval = realClearInterval
  rmSync(workspace, { recursive: true, force: true })
}

const width = rows.reduce((max, row) => Math.max(max, row.scenario.length), 'scenario'.length)
console.log('route under the preset proof — real taskboard, real orchestrator listener, real panel component\n')
for (const row of rows) console.log(`${row.scenario.padEnd(width)}  ${row.ok ? 'PASS' : 'FAIL'} ${row.detail}`)
console.log('')
console.log(failed ? `route-under-preset proof: FAIL (${rows.length} checks)` : `route-under-preset proof: PASS (${rows.length} checks)`)
process.exitCode = failed ? 1 : 0
