/**
 * PURPOSE
 *   Prove, by running the real panel component, that a task another chat created is visible in the
 *   board's All-chats view with a mark that NAMES its chat (and falls back to a short id for a chat
 *   the host no longer lists), while the This-chat view keeps showing only its own rows.
 *
 * INPUTS
 *   A temporary rows projection with three tasks: one in the current chat, one from a chat the
 *   session catalog names, one from a chat the catalog has forgotten. The real client.js is
 *   rendered by a headless React shim; the real readBoard path is stubbed over the file.
 * OUTPUTS
 *   One line per check, then `cross-chat panel proof: PASS|FAIL (n checks)`; exit 0 only on PASS.
 * KEYWORDS
 *   taskboard, cross-chat, foreign row, chat mark, panel, proof
 * ACCEPTS: NONE
 * PROOF: node plugins/taskboard/proof/cross-chat-panel.mjs
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const workspace = mkdtempSync(join(tmpdir(), 'cross-chat-panel-'))
const rowsPath = join(workspace, '.dsh', 'taskboard.rows.json')
mkdirSync(join(workspace, '.dsh'), { recursive: true })
writeFileSync(rowsPath, JSON.stringify({
  version: 1,
  revision: 1,
  at: '2026-12-06T00:00:00.000Z',
  tasks: [
    { id: 'task-current', chatId: 'root-1', title: 'Current chat task', status: 'open', role: 'BACKEND', preset: 'backend', revision: 1, updatedAt: '2026-12-06T00:00:00.000Z' },
    { id: 'task-named', chatId: 'session-other', title: 'Old planning task', status: 'open', role: 'BACKEND', preset: 'backend', revision: 1, updatedAt: '2026-12-06T00:00:01.000Z' },
    { id: 'task-ghost', chatId: 'session-ghost', title: 'Unlisted chat task', status: 'open', role: 'BACKEND', preset: 'backend', revision: 1, updatedAt: '2026-12-06T00:00:02.000Z' },
  ],
}))

const rows = []
let failed = false
const check = (scenario, ok, detail) => {
  rows.push({ scenario, ok, detail })
  if (!ok) failed = true
}

let poll = null
const realSetInterval = globalThis.setInterval
const realClearInterval = globalThis.clearInterval
globalThis.setInterval = (fn) => { poll = fn; return 1 }
globalThis.clearInterval = () => {}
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
const React = { createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }), Fragment: Symbol.for('react.fragment') }
let exported = null
new Function('window', 'document', 'sessionStorage', readFileSync(join(import.meta.dirname, '..', 'client.js'), 'utf8'))(
  { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? { ...React, useState, useEffect, useMemo, useRef, useCallback, useSyncExternalStore } : null)) } }, addEventListener() {}, removeEventListener() {} },
  { addEventListener() {}, removeEventListener() {} },
  { getItem() { return null }, setItem() {} },
)
let Page = null
exported.apply({
  slots: { inject(_name, fn) { fn() }, register(spec, component) { if (spec.name === 'main') Page = component; return { dispose() {} } } },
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
const sessions = {
  'root-1': { retainedBy: { mainView: 1 }, running: false, displayTitle: 'Root chat', title: 'Root chat' },
  'session-other': { retainedBy: { mainView: 1 }, running: false, displayTitle: 'Old planning chat', title: 'Old planning chat' },
}
const workspaces = [{ sessionIds: ['root-1'], title: 'proof', workspaceId: 'ws-1', updatedAt: '2026-12-06T00:00:00.000Z' }]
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
function panel(tree) {
  const marks = []
  const buttons = []
  const visit = (node) => {
    if (node === null || node === undefined) return
    if (Array.isArray(node)) { for (const child of node) visit(child); return }
    if (node.kind === 'text') return
    const className = typeof node.props?.className === 'string' ? node.props.className : ''
    const text = textOf(node).trim()
    if (className.split(/\s+/).includes('tb-chip') && text.startsWith('other chat:')) marks.push({ text, title: String(node.props?.title ?? '') })
    if (node.type === 'button' && text === 'All chats') buttons.push(node)
    for (const child of node.kids ?? []) visit(child)
  }
  visit(tree)
  return { marks, buttons }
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

try {
  await settle()
  const own = panel(expand(lastTree))
  check('This chat shows no foreign mark', own.marks.length === 0, JSON.stringify(own.marks))
  check('the All chats switch is in the board', own.buttons.length === 1, `buttons=${own.buttons.length}`)
  own.buttons[0].props.onClick()
  await settle()
  const all = panel(expand(lastTree))
  const named = all.marks.find((mark) => mark.text === 'other chat: Old planning chat' && mark.title === 'Created in another chat: Old planning chat (session-other)')
  const ghost = all.marks.find((mark) => mark.text === 'other chat: chat ghost' && mark.title === 'Created in another chat: chat ghost (session-ghost)')
  check('a foreign row is visible with its chat name', named !== undefined, JSON.stringify(all.marks))
  check('a chat the catalog lost is named by its short id', ghost !== undefined, JSON.stringify(all.marks))
  check('the mark keeps the full chat id in its title', all.marks.every((mark) => mark.title.includes('session-')), JSON.stringify(all.marks))
} finally {
  globalThis.setInterval = realSetInterval
  globalThis.clearInterval = realClearInterval
  rmSync(workspace, { recursive: true, force: true })
}

const width = rows.reduce((max, row) => Math.max(max, row.scenario.length), 'scenario'.length)
console.log('cross-chat panel proof — real client.js, real rows projection\n')
for (const row of rows) console.log(`${row.scenario.padEnd(width)}  ${row.ok ? 'PASS' : 'FAIL'} ${row.detail}`)
console.log('')
console.log(failed ? `cross-chat panel proof: FAIL (${rows.length} checks)` : `cross-chat panel proof: PASS (${rows.length} checks)`)
process.exitCode = failed ? 1 : 0
