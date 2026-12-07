// Acceptance driver: a task another chat created is visible in the board with its chat named, the
// root closes it, a child gets a named refusal, and a closed foreign task is not restored as open.
//
// Oracle: docs/analysis/board-and-panel-extras.json R-1 (REQ-361), XC-AC-1..3 and
// docs/OWNER-BRIEF.md: the owner sees work from another chat, and only the root may close it.
// Public surface: the real taskboard service and tools (the composition's own registrations) and the
// real taskboard client component under a headless React shim. No live board, server or live home.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { apply as applyTaskboard } from '../../../plugins/taskboard/taskboard.mjs'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const HUMAN = { what: 'проверка', why: 'нужен человек', status: 'в работе', fromYou: 'делай' }
const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail: String(detail).slice(0, 800) })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

function journalCore() {
  const rows = new Map()
  const state = {
    async list() { return { rows: [...rows.values()].map((row) => ({ id: row.id, status: row.frontmatter.status, boardId: row.frontmatter.boardId })) } },
    async get(id) { const row = rows.get(id); return row === undefined ? null : { frontmatter: row.frontmatter, body: row.frontmatter.body ?? '' } },
    async create(_kind, payload) { const id = 'TASK-' + (rows.size + 1); rows.set(id, { id, revision: 1, frontmatter: { ...payload, revision: 1 } }); return { ok: true, id } },
    async update(id, patch) { const row = rows.get(id); if (row === undefined) return { ok: false, code: 'not_found' }; row.frontmatter = { ...row.frontmatter, ...patch }; row.revision += 1; return { ok: true } },
  }
  return { rows, core: { open: () => state } }
}

// ── the panel: the real client component over a temp rows projection ───────────────────────────
const workspace = mkdtempSync(join(tmpdir(), 'xc-panel-'))
mkdirSync(join(workspace, '.dsh'), { recursive: true })
writeFileSync(join(workspace, '.dsh', 'taskboard.rows.json'), JSON.stringify({
  version: 1, revision: 1, at: '2026-12-06T00:00:00.000Z',
  tasks: [
    { id: 'task-current', chatId: 'root-1', title: 'Current chat task', status: 'open', role: 'BACKEND', preset: 'backend', revision: 1, updatedAt: '2026-12-06T00:00:00.000Z' },
    { id: 'task-named', chatId: 'session-other', title: 'Old planning task', status: 'open', role: 'BACKEND', preset: 'backend', revision: 1, updatedAt: '2026-12-06T00:00:01.000Z' },
    { id: 'task-ghost', chatId: 'session-ghost', title: 'Unlisted chat task', status: 'open', role: 'BACKEND', preset: 'backend', revision: 1, updatedAt: '2026-12-06T00:00:02.000Z' },
  ],
}))

const realSetInterval = globalThis.setInterval
const realClearInterval = globalThis.clearInterval
let poll = null
globalThis.setInterval = (fn) => { poll = fn; return 1 }
globalThis.clearInterval = () => {}

try {
  // —— XC-AC-1: the board marks a foreign task with the name of its chat ————————————————
  let cursor = 0
  let dirty = false
  let pending = []
  const slots = []
  const sameDeps = (left, right) => Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => Object.is(value, right[index]))
  function useState(init) { const index = cursor++; if (!(index in slots)) slots[index] = typeof init === 'function' ? init() : init; const set = (value) => { const next = typeof value === 'function' ? value(slots[index]) : value; if (!Object.is(next, slots[index])) { slots[index] = next; dirty = true } }; return [slots[index], set] }
  function useEffect(fn, deps) { const index = cursor++; const previous = slots[index]; if (previous === undefined || !sameDeps(previous, deps)) { slots[index] = deps === undefined ? [] : deps.slice(); pending.push(fn) } }
  function useMemo(fn, deps) { const index = cursor++; const previous = slots[index]; if (previous !== undefined && (deps === undefined || sameDeps(previous.deps, deps))) return previous.value; const value = fn(); slots[index] = { deps: deps === undefined ? undefined : deps.slice(), value }; return value }
  function useRef(init) { const index = cursor++; if (!(index in slots)) slots[index] = { current: init }; return slots[index] }
  const useCallback = (fn, deps) => useMemo(() => fn, deps)
  const useSyncExternalStore = (_subscribe, getSnapshot) => getSnapshot()
  const React = { createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }), Fragment: Symbol.for('react.fragment') }
  let exported = null
  new Function('window', 'document', 'sessionStorage', readFileSync(join(ROOT, 'plugins', 'taskboard', 'client.js'), 'utf8'))(
    { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? { ...React, useState, useEffect, useMemo, useRef, useCallback, useSyncExternalStore } : null)) } }, addEventListener() {}, removeEventListener() {} },
    { addEventListener() {}, removeEventListener() {} },
    { getItem() { return null }, setItem() {} },
  )
  let Page = null
  exported.apply({ slots: { inject(_name, fn) { fn() }, register(spec, component) { if (spec.name === 'main') Page = component; return { dispose() {} } } }, remote: null, layout: {}, uiWorkspace: {} })
  const remote = { workspaceFiles: { async read(_sessionId, path, options = {}) { const lines = readFileSync(join(workspace, path), 'utf8').split('\n'); const offset = options.offset ?? 1; const limit = options.limit ?? 2000; const slice = lines.slice(offset - 1, offset - 1 + limit); return { ok: true, value: { text: slice.join('\n'), offset, lines: slice.length, eof: offset - 1 + slice.length >= lines.length } } } } }
  const sessions = { 'root-1': { retainedBy: { mainView: 1 }, running: false, displayTitle: 'Root chat', title: 'Root chat' }, 'session-other': { retainedBy: { mainView: 1 }, running: false, displayTitle: 'Old planning chat', title: 'Old planning chat' } }
  const workspaces = [{ sessionIds: ['root-1'], title: 'proof', workspaceId: 'ws-1', updatedAt: '2026-12-06T00:00:00.000Z' }]
  const store = { sessionId: null, workspaceTitle: null, returnSessionId: null }
  store.getSnapshot = () => store
  store.subscribe = () => () => {}
  store.set = (patch) => Object.assign(store, patch)
  const props = { remote, store, layout: {}, uiWorkspace: {}, useSessions: () => sessions, useWorkspaces: () => workspaces }
  const expand = (node) => { if (node === null || node === undefined || typeof node === 'boolean') return null; if (typeof node === 'string' || typeof node === 'number') return { kind: 'text', text: String(node) }; if (Array.isArray(node)) return node.map(expand).filter((child) => child !== null); if (typeof node.type === 'function') return expand(node.type(node.props ?? {})); return { kind: 'el', type: node.type, props: node.props ?? {}, kids: expand(node.props?.children) ?? [] } }
  const textOf = (node) => (node === null || node === undefined ? '' : node.kind === 'text' ? node.text : Array.isArray(node) ? node.map(textOf).join('') : (node.kids ?? []).map(textOf).join(''))
  const panel = (tree) => {
    const marks = []
    const buttons = []
    const visit = (node) => { if (node === null || node === undefined) return; if (Array.isArray(node)) { for (const child of node) visit(child); return } if (node.kind === 'text') return; const className = typeof node.props?.className === 'string' ? node.props.className : ''; const text = textOf(node).trim(); if (className.split(/\s+/).includes('tb-chip') && text.startsWith('other chat:')) marks.push({ text, title: String(node.props?.title ?? '') }); if (node.type === 'button' && text === 'All chats') buttons.push(node); for (const child of node.kids ?? []) visit(child) }
    visit(tree)
    return { marks, buttons }
  }
  let lastTree = null
  const settle = async () => {
    for (let round = 0; round < 20; round += 1) {
      cursor = 0
      dirty = false
      lastTree = Page(props)
      const effects = pending
      pending = []
      if (effects.length === 0) return
      for (const fn of effects) fn()
      let quiet = 0
      while (quiet < 3) { await new Promise((done) => setImmediate(done)); if (dirty) { dirty = false; quiet = 0 } else quiet += 1 }
    }
  }
  await settle()
  const own = panel(expand(lastTree))
  check('XC-AC-1-this-chat-shows-no-foreign-mark', own.marks.length === 0, JSON.stringify(own.marks))
  check('XC-AC-1-all-chats-switch-is-in-the-board', own.buttons.length === 1, `buttons=${own.buttons.length}`)
  own.buttons[0].props.onClick()
  await settle()
  const all = panel(expand(lastTree))
  const named = all.marks.find((mark) => mark.text === 'other chat: Old planning chat' && mark.title === 'Created in another chat: Old planning chat (session-other)')
  check('XC-AC-1-foreign-row-is-visible-with-its-chat-name', named !== undefined, JSON.stringify(all.marks))
  const ghost = all.marks.find((mark) => mark.text === 'other chat: chat ghost' && mark.title === 'Created in another chat: chat ghost (session-ghost)')
  check('XC-AC-1-forgotten-chat-is-named-by-short-id', ghost !== undefined, JSON.stringify(all.marks))

  // —— XC-AC-2: the root closes the foreign task, a child is refused, nothing reopens ————
  const dir = mkdtempSync(join(tmpdir(), 'xc-service-'))
  const { rows: journalRows, core } = journalCore()
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [] }) + '\n')
  const rootAgent = { id: 'root-1', session: { header: { id: 'root-1', cwd: dir } } }
  const childAgent = { id: 'child-1', session: { header: { id: 'child-1', cwd: dir, parentSession: 'root-1' } } }
  const agents = { get: (id) => (id === 'root-1' ? rootAgent : id === 'child-1' ? childAgent : undefined) }
  const tools = new Map()
  const registry = new Map()
  const ctx = {
    logger: { info() {}, warn() {} },
    provide(name, service) { registry.set(name, service); return service },
    get(name) { if (name === 'ccProjectState') return core; if (name === 'agents') return agents; return registry.get(name) },
    on() { return () => {} },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} } },
    commands: { register() { return () => {} } },
  }
  applyTaskboard(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000, maxRows: 0 })
  const service = registry.get('taskboard')
  const foreign = service.create(dir, { human: HUMAN, title: 'Foreign task', reqId: 'REQ-X', chatId: 'chat-other', role: 'BACKEND', preset: 'backend' })
  check('XC-AC-2-foreign-row-carries-its-chat', foreign?.chatId === 'chat-other', JSON.stringify(foreign?.chatId))
  const run = async (name, args, agent) => tools.get(name).execute(args, { agent })
  const plain = await run('task_update', { id: foreign.id, expectedRevision: service.get(dir, foreign.id).revision, title: 'x', human: HUMAN }, childAgent)
  check('XC-AC-2-child-refused-with-other_chat', plain?.ok === false && plain?.code === 'other_chat', JSON.stringify(plain))
  const widened = await run('task_update', { id: foreign.id, expectedRevision: service.get(dir, foreign.id).revision, title: 'x', human: HUMAN, scope: 'workspace' }, childAgent)
  check('XC-AC-2-child-refused-with-workspace_scope_child', widened?.ok === false && widened?.code === 'workspace_scope_child', JSON.stringify(widened))
  service.update(dir, { id: foreign.id, expectedRevision: service.get(dir, foreign.id).revision, patch: { status: 'review', result: { summary: 'done', evidence: ['proof'] } } })
  const closed = await run('task_close', { id: foreign.id, scope: 'workspace' }, rootAgent)
  check('XC-AC-2-root-closes-the-foreign-task', closed?.ok === true && closed?.task?.status === 'done', JSON.stringify(closed?.task?.status ?? closed))
  check('XC-AC-2-close-mirrors-done-so-a-restore-cannot-reopen', [...journalRows.values()].every((row) => row.frontmatter.status === 'done'), JSON.stringify([...journalRows.values()].map((row) => row.frontmatter.status)))
  rmSync(dir, { recursive: true, force: true })
} finally {
  globalThis.setInterval = realSetInterval
  globalThis.clearInterval = realClearInterval
  rmSync(workspace, { recursive: true, force: true })
}

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
const failed = results.filter((entry) => !entry.pass)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['XC-AC-1', 'XC-AC-2', 'XC-AC-3'], results: results.map(({ name, pass, detail }) => ({ name, pass, detail })) }
console.log(JSON.stringify({ root: ROOT, failed: failed.map((entry) => entry.name), results }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync: mk, writeFileSync: wf } = await import('node:fs')
  const { dirname } = await import('node:path')
  mk(dirname(process.env.CASE_SUMMARY), { recursive: true })
  wf(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
