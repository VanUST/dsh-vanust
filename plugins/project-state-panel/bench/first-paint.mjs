/*
PROOF: the first requirement screen waits for two sequential workspace-read rounds, not one per
  analysis record, and reads no entity file at all.
Behavior: mounts the real ProjectStatePage (captured through the plugin's apply(ctx)) with the
  real effects over the working-tree projections; the workspaceFiles API is a stub over the same
  files that counts reads, bytes, entity-file reads and sequential read rounds. It reports the
  median time from mount to the first render that carries RequirementsMode.
Fails when: the analysis records are read one after another after the index (sequential rounds
  15), an entity file under state/{req,task,test,decision} is read on the first screen, or the
  first requirement screen stops being drawn.
Production path: plugins/project-state-panel/client.js — loadWorkspace, loadAnalysis,
  withLoadedEntities and the analysis effect in ProjectStatePage.
Run: node plugins/project-state-panel/bench/first-paint.mjs
  PANEL_PATH=<other client.js> measures another revision; WORKSPACE_ROOT=<dir> measures another
  projection; RUNS=<n> sets the median sample count.
*/

import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const ROOT = resolve(process.env.WORKSPACE_ROOT ?? process.cwd())
const PANEL = resolve(process.env.PANEL_PATH ?? join(process.cwd(), 'plugins/project-state-panel/client.js'))
const RUNS = Number(process.env.RUNS ?? 7)
const source = readFileSync(PANEL, 'utf8')

let cursor = 0, store = [], dirty = false, pending = []
const React = { createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }), Component: class { constructor(p) { this.props = p } }, Fragment: Symbol.for('react.fragment') }
function useState(init) {
  const i = cursor++
  if (!(i in store)) store[i] = typeof init === 'function' ? init() : init
  const set = (v) => { const next = typeof v === 'function' ? v(store[i]) : v; if (!Object.is(next, store[i])) { store[i] = next; dirty = true } }
  return [store[i], set]
}
const sameDeps = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
function useEffect(fn, deps) { const i = cursor++; const prev = store[i]; if (prev === undefined || !sameDeps(prev, deps)) { store[i] = deps === undefined ? [] : deps.slice(); pending.push(fn) } }
function useMemo(fn, deps) { const i = cursor++; const prev = store[i]; if (prev !== undefined && (deps === undefined || sameDeps(prev.deps, deps))) return prev.value; const value = fn(); store[i] = { deps: deps === undefined ? undefined : deps.slice(), value }; return value }
function useRef(init) { const i = cursor++; if (!(i in store)) store[i] = { current: init }; return store[i] }
function useCallback(fn, deps) { return useMemo(() => fn, deps) }
const shim = { createElement: React.createElement, Component: React.Component, Fragment: React.Fragment, useState, useEffect, useMemo, useRef, useCallback }
let exported = null
new Function('window', 'document', 'sessionStorage', source)(
  { __ModuleLoader__: { load: ({ factory }) => { exported = factory((n) => n === 'react' ? shim : null) } }, addEventListener() {}, removeEventListener() {} },
  { addEventListener() {}, removeEventListener() {}, getElementById() { return null }, activeElement: null },
  { getItem() { return null }, setItem() {} },
)
const api = exported.__test
let Page = null
exported.apply({ slots: { inject(name, fn) { fn() }, register(spec, component) { if (spec.name === 'main') Page = component; return { dispose() {} } } }, remote: null, layout: {}, uiWorkspace: undefined })

const ENTITY = /^state\/(req|task|test|decision)\//
function makeRemote(counters) {
  return {
    workspaceFiles: {
      async read(sessionId, path, opts = {}) {
        const start = performance.now()
        counters.inflight += 1
        await new Promise((r) => setImmediate(r))
        const text = readFileSync(join(ROOT, path), 'utf8')
        const lines = text.split('\n')
        const offset = opts.offset ?? 1, limit = opts.limit ?? 5000
        const slice = lines.slice(offset - 1, offset - 1 + limit)
        const value = { text: slice.join('\n'), offset, lines: slice.length, eof: offset - 1 + limit >= lines.length }
        counters.inflight -= 1
        counters.calls += 1
        counters.bytes += Buffer.byteLength(value.text)
        if (ENTITY.test(path)) counters.entityCalls += 1
        counters.intervals.push([start, performance.now()])
        return { ok: true, value }
      },
      async list(sessionId, dir) {
        counters.inflight += 1
        await new Promise((r) => setImmediate(r))
        const entries = readdirSync(join(ROOT, dir), { withFileTypes: true }).map((d) => ({ name: d.name, type: d.isDirectory() ? 'directory' : 'file' }))
        counters.inflight -= 1
        return { ok: true, value: { entries, truncated: false } }
      },
    },
  }
}
function roundsOf(intervals) {
  let rounds = 0, end = -Infinity
  for (const [start, finish] of intervals.slice().sort((a, b) => a[0] - b[0])) { if (start >= end) { rounds += 1; end = finish } else end = Math.max(end, finish) }
  return rounds
}
const hasType = (node, type) => {
  if (node === null || node === undefined || typeof node !== 'object') return false
  if (Array.isArray(node)) return node.some((n) => hasType(n, type))
  if (node.type === type) return true
  return hasType(node.props?.children, type)
}
async function runOnce() {
  store = []; cursor = 0; dirty = false; pending = []
  const counters = { calls: 0, bytes: 0, entityCalls: 0, inflight: 0, intervals: [] }
  const remote = makeRemote(counters)
  const sessions = { s1: { retainedBy: { mainView: 1 } } }
  const workspaces = [{ sessionIds: ['s1'], updatedAt: new Date().toISOString() }]
  const props = { remote, layout: { selectPanel() {}, toggleSidebar() {} }, uiWorkspace: undefined, useSessions: () => sessions, useWorkspaces: () => workspaces }
  const start = performance.now()
  let first = null, renders = 0
  for (let round = 0; round < 40; round++) {
    cursor = 0; dirty = false; pending = []
    const tree = Page(props)
    renders += 1
    if (first === null && hasType(tree, api.RequirementsMode)) { first = performance.now() - start; counters.atFirst = { calls: counters.calls, bytes: counters.bytes, entityCalls: counters.entityCalls, rounds: roundsOf(counters.intervals) } }
    const ran = pending.length
    for (const fn of pending) fn()
    let quiet = 0
    for (let spin = 0; spin < 20000; spin++) {
      await new Promise((r) => setImmediate(r))
      if (dirty || counters.inflight > 0) quiet = 0
      else { quiet += 1; if (quiet > 2) break }
    }
    if (!dirty && ran === 0 && counters.inflight === 0) break
  }
  return { first, renders, counters, total: performance.now() - start }
}
const results = []
for (let i = 0; i < RUNS; i++) results.push(await runOnce())
const median = (values) => { const s = values.slice().sort((a, b) => a - b); return +s[Math.floor(s.length / 2)].toFixed(1) }
console.log(JSON.stringify({
  panel: PANEL,
  workspace: ROOT,
  runs: RUNS,
  tasks: JSON.parse(readFileSync(join(ROOT, 'state/views/index.json'), 'utf8')).tasks.length,
  indexBytes: readFileSync(join(ROOT, 'state/views/index.json')).length,
  firstContentMs: median(results.map((r) => r.first)),
  totalMs: median(results.map((r) => r.total)),
  renders: median(results.map((r) => r.renders)),
  atFirstContent: {
    reads: median(results.map((r) => r.counters.atFirst.calls)),
    bytes: median(results.map((r) => r.counters.atFirst.bytes)),
    entityReads: median(results.map((r) => r.counters.atFirst.entityCalls)),
    sequentialRounds: median(results.map((r) => r.counters.atFirst.rounds)),
  },
  allReads: results.map((r) => ({ reads: r.counters.calls, bytes: r.counters.bytes, entityReads: r.counters.entityCalls })),
}, null, 2))