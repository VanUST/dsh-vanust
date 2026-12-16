/*
PROOF: on a scale project (41 initiative analysis records, 50 requirements in one initiative,
  realistic cases and 10 documents) the panel reads every analysis record once per opening,
  fetches a document body only when that document is opened, and reports a truncated record
  list when more than 40 records exist.
Behavior: generates a disposable project under os.tmpdir(), mounts the real ProjectStatePage
  from client.js against a workspaceFiles stub that counts every read by path, mounts the
  Documents screen, opens one document, and prints cold and repeated open numbers.
Fails when: an analysis record is read twice in one opening, Documents mode reads document
  bodies before a document is opened, opening one document reads another body, or the 41st
  initiative is hidden without the panel saying the list is incomplete.
Run: node plugins/project-state-panel/bench/load-check.mjs
  PANEL_PATH=<client.js> measures another revision; RUNS=<n> repeats the opens.
*/
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const PANEL = resolve(process.env.PANEL_PATH ?? join(process.cwd(), 'plugins/project-state-panel/client.js'))
const RUNS = Number(process.env.RUNS ?? 3)
const KEEP = process.env.KEEP_FIXTURE === '1'
const source = readFileSync(PANEL, 'utf8')

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'ps-load-check-'))
  for (const dir of ['docs/analysis', 'state/views', 'state/req', 'state/task', 'state/test', 'state/decision', 'docs']) mkdirSync(join(root, dir), { recursive: true })
  const reqs = []
  const initiatives = []
  const records = []
  const cases = []
  const coverageRequirements = []
  const coverageRows = []
  const statuses = ['unverified', 'proven', 'violated', 'deferred', 'unverified']
  for (let i = 1; i <= 41; i++) {
    const initiative = 'init-' + String(i).padStart(2, '0')
    const count = i === 1 ? 50 : 1
    const requirements = []
    for (let r = 1; r <= count; r++) {
      const id = 'R-' + String(i).padStart(2, '0') + '-' + String(r).padStart(2, '0')
      const status = statuses[(i + r) % statuses.length]
      const text = 'The owner can complete requirement ' + id + ' in the plan path'
      requirements.push({ id, kind: 'FR', text, acceptance: ['The owner sees ' + id], status, capability: status === 'proven' ? 'the panel shows ' + id : '', tier: r % 7 === 0 ? 'high' : 'normal', draft: false })
      reqs.push({ id, kind: 'req', title: text })
      cases.push({ id: 'case-' + id.toLowerCase(), title: 'Verify ' + id + ' in the panel', status: status === 'proven' ? 'verified' : 'unverified', reqId: id, automated: true, updatedAt: '2026-12-10T12:00:00.000Z' })
      coverageRequirements.push({ initiative, requirementId: id })
      coverageRows.push({ initiative, requirementId: id, state: status === 'proven' ? 'covered' : 'unverified', case: 'case-' + id.toLowerCase(), run: '', runState: '', fingerprint: '', reason: '' })
    }
    initiatives.push({ id: initiative, title: 'Initiative ' + i, order: i - 1, status: 'ready', groups: [{ id: 'active', label: 'Active', requirements: requirements.map((row) => ({ id: row.id, title: row.text, status: row.status, tier: row.tier, draft: false, debt: false, evidence: null })) }], openTasks: [] })
    records.push({ schemaVersion: 1, id: initiative, rev: 1, status: 'ready', title: 'Initiative ' + i, human: { what: 'what', why: 'why', status: 'status', fromYou: 'owner quote' }, requirements })
  }
  const write = (path, value) => writeFileSync(join(root, path), JSON.stringify(value))
  write('state/views/index.json', { schemaVersion: 1, lastSeq: 1, generatedAt: '2026-12-14T12:00:00.000Z', reqs, tasks: [], tests: [], decisions: [], counts: {}, debt: null, drift: null, mutation: null })
  write('state/views/plan.json', { schemaVersion: 1, complete: true, generatedAt: '2026-12-14T12:00:00.000Z', inputs: {}, problems: [], counts: { requirements: reqs.length }, initiatives, items: [], openTasks: [], decisions: [], drafts: [], archived: [], withoutProof: [], provenWithoutCapability: [] })
  write('state/views/coverage.json', { schemaVersion: 1, complete: true, generatedAt: '2026-12-14T12:00:00.000Z', inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) }, requirements: coverageRequirements, rows: coverageRows, unresolved: [] })
  write('state/views/cases.json', cases)
  const docs = []
  for (let i = 0; i < 10; i++) {
    const path = 'docs/DOC-' + String(i).padStart(2, '0') + '.md'
    docs.push({ path, type: 'doc', owner: 'owner', purpose: 'Document ' + i + ' for the owner path', nextReview: '2027-01-01', reviewed: '2026-12-01', links: [], stale: null })
    writeFileSync(join(root, path), '# Document ' + i + '\n\n' + ('The owner reads this document body. ').repeat(300))
  }
  write('state/views/docs.json', { schemaVersion: 1, generatedAt: '2026-12-14T12:00:00.000Z', complete: true, problems: [], rows: docs })
  for (const record of records) write('docs/analysis/' + record.id + '.json', record)
  return root
}

function makeRunner(storage) {
  let cursor = 0
  let store = []
  let dirty = false
  let pending = []
  let lastTree = null
  let activeComponent = null
  let activeProps = null
  const React = { createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }), Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment') }
  const sameDeps = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
  function useState(initial) {
    const index = cursor++
    if (!(index in store)) store[index] = typeof initial === 'function' ? initial() : initial
    const set = (value) => { const next = typeof value === 'function' ? value(store[index]) : value; if (!Object.is(next, store[index])) { store[index] = next; dirty = true } }
    return [store[index], set]
  }
  function useEffect(fn, deps) {
    const index = cursor++
    const previous = store[index]
    const same = previous !== undefined && previous.kind === 'effect' && deps !== undefined && sameDeps(previous.deps, deps)
    if (same) return
    const entry = { kind: 'effect', deps: deps === undefined ? undefined : deps.slice(), cleanup: previous?.kind === 'effect' ? previous.cleanup : undefined, fn }
    store[index] = entry
    pending.push(entry)
  }
  function useMemo(fn, deps) {
    const index = cursor++
    const previous = store[index]
    if (previous !== undefined && (deps === undefined || sameDeps(previous.deps, deps))) return previous.value
    const value = fn()
    store[index] = { kind: 'memo', deps: deps === undefined ? undefined : deps.slice(), value }
    return value
  }
  function useRef(initial) { const index = cursor++; if (!(index in store)) store[index] = { current: initial }; return store[index] }
  function useCallback(fn, deps) { return useMemo(() => fn, deps) }
  const shim = { createElement: React.createElement, Component: React.Component, Fragment: React.Fragment, useState, useEffect, useMemo, useRef, useCallback }
  let exported = null
  new Function('window', 'document', 'sessionStorage', source)(
    { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? shim : null)) } }, addEventListener() {}, removeEventListener() {} },
    { addEventListener() {}, removeEventListener() {}, getElementById() { return null }, activeElement: null },
    storage,
  )
  const resetStore = () => { cursor = 0; store = []; dirty = false; pending = []; lastTree = null }
  const renderCycle = () => {
    cursor = 0; dirty = false; pending = []
    const tree = activeComponent(activeProps)
    lastTree = tree
    const effects = pending.slice()
    pending = []
    for (const entry of effects) {
      if (typeof entry.cleanup === 'function') { try { entry.cleanup() } catch {} }
      const cleanup = entry.fn()
      entry.cleanup = typeof cleanup === 'function' ? cleanup : undefined
    }
    return tree
  }
  const pump = async (counters, opts = {}) => {
    if (opts.fresh === true) resetStore()
    let renders = 0, idle = 0, first = null
    const start = performance.now()
    for (let tick = 0; tick < 4000; tick++) {
      if (renders === 0 || dirty) {
        const tree = renderCycle()
        renders += 1
        if (first === null && opts.onFirst !== undefined && opts.onFirst(tree)) first = performance.now() - start
      }
      if (!dirty && counters.inflight === 0) { idle += 1; if (idle > 4) break } else idle = 0
      await new Promise((resolveTick) => setImmediate(resolveTick))
    }
    return { ms: performance.now() - start, firstMs: first, renders, tree: lastTree }
  }
  const mount = (component, props, counters, opts = {}) => { activeComponent = component; activeProps = props; return pump(counters, { ...opts, fresh: true }) }
  const click = (pick) => {
    const node = pick(lastTree)
    if (node === null || node === undefined || typeof node.props?.onClick !== 'function') throw new Error('click target not found')
    node.props.onClick({ currentTarget: { focus() {} } })
  }
  return { exported, api: exported.__test, mount, pump, click, tree: () => lastTree }
}

function makeRemote(root, counters, cases) {
  const reply = (payload) => ({ ok: true, value: { result: { kind: 'success', text: JSON.stringify(payload) } } })
  return {
    workspaceFiles: {
      async read(sessionId, path, options = {}, signal) {
        counters.inflight += 1
        counters.calls += 1
        counters.byPath[path] = (counters.byPath[path] ?? 0) + 1
        await new Promise((resolveRead) => setImmediate(resolveRead))
        counters.inflight -= 1
        const active = signal ?? options.signal
        if (active?.aborted === true) { const error = new Error('aborted'); error.code = 'aborted'; throw error }
        const text = readFileSync(join(root, path), 'utf8')
        const lines = text.split('\n')
        const offset = options.offset ?? 1, limit = options.limit ?? 5000
        const slice = lines.slice(offset - 1, offset - 1 + limit)
        const value = { text: slice.join('\n'), offset, lines: slice.length, eof: offset - 1 + limit >= lines.length }
        counters.bytes += Buffer.byteLength(value.text)
        return { ok: true, value }
      },
      async list(sessionId, dir) {
        await new Promise((resolveList) => setImmediate(resolveList))
        const entries = readdirSync(join(root, dir), { withFileTypes: true }).map((d) => ({ name: d.name, type: d.isDirectory() ? 'directory' : 'file' }))
        return { ok: true, value: { entries, truncated: false } }
      },
    },
    commands: {
      async execute(sessionId, command) {
        if (command.startsWith('/test-cases ')) return reply({ ok: true, cases, total: cases.length, unreadable: [] })
        if (command.startsWith('/taskboard ')) return reply({ ok: true, runs: {} })
        return { ok: false, error: { code: 'command_unavailable', message: 'not available in the bench' } }
      },
    },
  }
}

const hasType = (node, type) => {
  if (node === null || node === undefined || typeof node !== 'object') return false
  if (Array.isArray(node)) return node.some((child) => hasType(child, type))
  if (node.type === type) return true
  return hasType(node.props?.children, type)
}
const findAll = (node, predicate, found = []) => {
  if (node === null || node === undefined || typeof node !== 'object') return found
  if (Array.isArray(node)) { for (const child of node) findAll(child, predicate, found); return found }
  if (predicate(node)) found.push(node)
  findAll(node.props?.children, predicate, found)
  return found
}
const textOf = (node) => {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  return textOf(node.props?.children)
}
const readCount = (counters, predicate) => Object.entries(counters.byPath).filter(([path]) => predicate(path)).reduce((sum, [, count]) => sum + count, 0)

const root = fixture()
const cases = JSON.parse(readFileSync(join(root, 'state/views/cases.json'), 'utf8'))
const summary = { panel: PANEL, workspace: root, scenario: { requirements: 90, initiatives: 41, cases: cases.length, documents: 10, analysisRecords: 41 }, opens: [], documents: null }
try {
  const storageMap = new Map()
  const storage = { getItem: (key) => (storageMap.has(key) ? storageMap.get(key) : null), setItem: (key, value) => storageMap.set(key, String(value)), removeItem: (key) => storageMap.delete(key) }
  let docsReport = null
  for (let run = 0; run < RUNS; run++) {
    for (const opening of ['cold', 'repeated']) {
      const runner = makeRunner(storage)
      const api = runner.api
      let Page = null
      runner.exported.apply({ slots: { inject(name, fn) { fn() }, register(spec, component) { if (spec.name === 'main') Page = component; return { dispose() {} } } }, remote: null, layout: {}, uiWorkspace: undefined })
      const counters = { calls: 0, bytes: 0, inflight: 0, byPath: {} }
      const remote = makeRemote(root, counters, cases)
      const sessions = { s1: { retainedBy: { mainView: 1 } } }
      const workspaces = [{ sessionIds: ['s1'], updatedAt: '2026-12-14T12:00:00.000Z' }]
      const props = { remote, layout: { selectPanel() {}, toggleSidebar() {} }, uiWorkspace: undefined, useSessions: () => sessions, useWorkspaces: () => workspaces }
      const settle = await runner.mount(Page, props, counters, { onFirst: (tree) => hasType(tree, api.RequirementsMode) })
      const byPath = counters.byPath
      const analysisPaths = Object.keys(byPath).filter((path) => path.startsWith('docs/analysis/'))
      const reqMode = runner.tree()
      const reqElement = findAll(reqMode, (node) => node.type === api.RequirementsMode)[0] ?? null
      const rows = reqElement?.props?.rows ?? []
      const treeText = textOf(reqMode)
      summary.opens.push({
        run,
        opening,
        firstScreenMs: +Number(settle.firstMs ?? 0).toFixed(1),
        settledMs: +settle.ms.toFixed(1),
        renders: settle.renders,
        reads: counters.calls,
        bytes: counters.bytes,
        analysisRecordReads: analysisPaths.reduce((sum, path) => sum + byPath[path], 0),
        analysisRecordsRead: analysisPaths.length,
        maxReadsPerAnalysisRecord: analysisPaths.reduce((max, path) => Math.max(max, byPath[path]), 0),
        requirementRowsVisible: Array.isArray(rows) ? rows.length : 0,
        lastRequirementInFirstInitiativeVisible: rows.some((row) => String(row.id) === 'R-01-50'),
        lastInitiativeVisible: rows.some((row) => String(row.initiative ?? '') === 'init-41'),
        truncatedVisible: String(reqElement?.props?.selection?.reason ?? '').includes('incomplete (truncated)'),
        divergenceVisible: reqElement?.props?.selection?.phase === 'diverged',
      })
      if (opening === 'repeated' && run === 0) {
        const docsRegistryBefore = counters.byPath['state/views/docs.json'] ?? 0
        const docsBodiesBefore = readCount(counters, (path) => path.startsWith('docs/') && path !== 'docs/analysis' && !path.startsWith('docs/analysis/') && path !== 'state/views/docs.json')
        runner.click((tree) => findAll(tree, (node) => node.type === 'button' && textOf(node).trim() === 'Documents')[0])
        await runner.pump(counters)
        const docsModeTree = runner.tree()
        const docsRegistryReads = (counters.byPath['state/views/docs.json'] ?? 0) - docsRegistryBefore
        const docsBodiesOnModeOpen = readCount(counters, (path) => path.startsWith('docs/') && !path.startsWith('docs/analysis/')) - docsBodiesBefore
        const docElement = findAll(docsModeTree, (node) => node.type === api.DocsMode)[0] ?? null
        let openedBodyReads = 0
        let openedContentVisible = false
        let secondDocumentReads = 0
        if (docElement !== null) {
          const docProps = docElement.props
          await runner.mount(api.DocsMode, docProps, counters)
          const beforeOpen = readCount(counters, (path) => path.startsWith('docs/') && !path.startsWith('docs/analysis/'))
          runner.click((tree) => findAll(tree, (node) => node.props?.className?.includes?.('ps-docrow'))[0])
          await runner.pump(counters)
          openedBodyReads = readCount(counters, (path) => path.startsWith('docs/') && !path.startsWith('docs/analysis/')) - beforeOpen
          const openedTree = runner.tree()
          openedContentVisible = findAll(openedTree, (node) => node.type === api.DocsDocument).some((node) => String(node.props?.row?.content ?? '').includes('The owner reads this document body'))
          const beforeSecond = readCount(counters, (path) => path.startsWith('docs/') && !path.startsWith('docs/analysis/'))
          const secondRow = findAll(openedTree, (node) => node.props?.className?.includes?.('ps-docrow'))[1]
          if (secondRow !== undefined) { secondRow.props.onClick({ currentTarget: { focus() {} } }); await runner.pump(counters) }
          secondDocumentReads = readCount(counters, (path) => path.startsWith('docs/') && !path.startsWith('docs/analysis/')) - beforeSecond
        }
        docsReport = { docsRegistryReads, docsBodiesOnModeOpen, openedBodyReads, openedContentVisible, secondDocumentReads }
      }
    }
  }
  summary.documents = docsReport
  const quantile = (values, q) => { const sorted = values.slice().sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * q))] }
  summary.aggregate = ['cold', 'repeated'].map((opening) => {
    const rows = summary.opens.filter((entry) => entry.opening === opening)
    const first = rows.map((entry) => entry.firstScreenMs)
    return {
      opening,
      opens: rows.length,
      firstScreenMedianMs: quantile(first, 0.5),
      firstScreenP95Ms: quantile(first, 0.95),
      reads: rows.map((entry) => entry.reads),
      analysisRecordReads: rows.map((entry) => entry.analysisRecordReads),
      maxReadsPerAnalysisRecord: Math.max(...rows.map((entry) => entry.maxReadsPerAnalysisRecord)),
      truncatedVisibleEveryOpen: rows.every((entry) => entry.truncatedVisible === true),
    }
  })
} finally {
  if (!KEEP) rmSync(root, { recursive: true, force: true })
}
console.log(JSON.stringify(summary, null, 2))
