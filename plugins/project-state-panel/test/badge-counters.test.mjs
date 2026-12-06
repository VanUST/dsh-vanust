/*
PROOF: the session header's State badge polls state/views/counters.json, not index.json
Behavior: PanelTrigger reads state/views/counters.json every five seconds and draws its three
  numbers (unfinished tasks, active tasks, the evidence debt) from it. When counters.json is absent
  - a workspace written by an older build - the badge reads index.json ONCE, keeps those numbers
  and keeps looking for counters.json on later ticks: the index is never read again, and the same
  numbers are drawn. A counters.json from another schema is "Counts unavailable" with its reason,
  never a zero and never a crash.
Fails when: the tick reads index.json on every poll, the fallback repeats after the first read, a
  broken counters file is drawn as zeros, or the badge stops naming the file it counted from.
Production path: plugins/project-state-panel/client.js (PanelTrigger, validateCounters,
  badgeCountsOfCounters, badgeCountsOfIndex) over state/views/counters.json written by
  plugins/project-state/lib/views.mjs (countersProjection).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')

/** The window the module sees: the badge's change listener is captured here and fired by hand. */
const listeners = new Map()
const windowStub = {
  __ModuleLoader__: {
    load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) },
  },
  addEventListener(name, fn) { listeners.set(name, fn) },
  removeEventListener(name) { listeners.delete(name) },
}
let exported = null

let store = []
let cursor = 0
let dirty = false
let pending = []
const react = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props ?? {}), children } }),
  Component: class { constructor(props) { this.props = props } },
  Fragment: Symbol.for('react.fragment'),
  useState(init) {
    const at = cursor++
    if (!(at in store)) store[at] = typeof init === 'function' ? init() : init
    const set = (value) => {
      const next = typeof value === 'function' ? value(store[at]) : value
      if (!Object.is(next, store[at])) { store[at] = next; dirty = true }
    }
    return [store[at], set]
  },
  useEffect(fn, deps) {
    const at = cursor++
    const previous = store[at]
    const same = Array.isArray(previous) && Array.isArray(deps) && previous.length === deps.length && previous.every((value, index) => Object.is(value, deps[index]))
    if (!same) { store[at] = deps === undefined ? [] : deps.slice(); pending.push(fn) }
  },
  useCallback: (fn) => fn,
  useMemo: (fn) => fn(),
  useRef: () => ({ current: null }),
}

new Function('window', 'document', 'sessionStorage', SOURCE)(
  windowStub,
  { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null },
  { getItem: () => null, setItem: () => {} },
)
const api = exported.__test

const COUNTERS = {
  schemaVersion: 1,
  generatedAt: '2026-12-06T00:00:00.000Z',
  lastSeq: 42,
  tasks: { unfinished: 4, active: 2 },
  requirements: { unverified: 6, proven: 27, violated: 0, deferred: 4 },
  debt: { count: 5, oldest: '2026-11-01T00:00:00.000Z' },
  drift: { status: 'behind', count: 3 },
}

const INDEX = {
  schemaVersion: 1,
  lastSeq: 42,
  generatedAt: '2026-12-06T00:00:00.000Z',
  reqs: [{ id: 'REQ-001', status: 'unverified' }],
  tasks: [
    { id: 'TASK-1', status: 'open' },
    { id: 'TASK-2', status: 'active' },
    { id: 'TASK-3', status: 'active' },
    { id: 'TASK-4', status: 'done' },
  ],
  tests: [],
  decisions: [],
  debt: { count: 7, threshold: 10, nextExpiry: null, items: [] },
}

/** A workspace that serves the named files and reports everything else as not found. */
function workspace(files) {
  const reads = []
  const remote = {
    workspaceFiles: {
      async read(sessionId, path) {
        reads.push(path)
        const body = files[path]
        if (body === undefined) return { ok: false, error: { code: 'ENOENT', message: 'no entry at ' + path } }
        const text = typeof body === 'string' ? body : JSON.stringify(body)
        return { ok: true, value: { text, offset: 1, lines: text.split('\n').length, eof: true } }
      },
    },
  }
  return { remote, reads }
}

async function drain() {
  for (let spin = 0; spin < 200; spin += 1) await new Promise((resolve) => setImmediate(resolve))
}

/** Mount the badge, run its effect once and let every read settle. */
async function mount(remote) {
  store = []; cursor = 0; dirty = false; pending = []
  const props = { layout: { selectPanel() {} }, sessionId: 's1', remote, useSessions: () => ({}) }
  const cleanups = []
  let tree = api.PanelTrigger(props)
  for (const effect of pending) cleanups.push(effect())
  await drain()
  cursor = 0; pending = []
  tree = api.PanelTrigger(props)
  return {
    button: tree,
    rerender: () => { cursor = 0; pending = []; return api.PanelTrigger(props) },
    // THE BADGE OWNS A FIVE-SECOND INTERVAL: a test that leaves it running never ends.
    stop: () => { for (const cleanup of cleanups) if (typeof cleanup === 'function') cleanup() },
  }
}

test('the badge reads counters.json once and never index.json', async () => {
  const { remote, reads } = workspace({ 'state/views/counters.json': COUNTERS })
  const { button, stop } = await mount(remote)
  try {
  assert.deepEqual(reads, ['state/views/counters.json'], 'the badge read something else: ' + JSON.stringify(reads))
  assert.equal(button.props['aria-label'],
    'Requirements that owe proof: 5. Unfinished tasks in this workspace: 4. Active tasks in this workspace: 2. Active subagents in this chat: 0.')
  assert.match(String(button.props.title), /state\/views\/counters\.json/, 'the badge does not name the file it counted from')
  } finally { stop() }
})

test('without counters.json the badge reads index.json once and stops polling it', async () => {
  const { remote, reads } = workspace({ 'state/views/index.json': INDEX })
  const { button, rerender, stop } = await mount(remote)
  try {
  assert.deepEqual(reads, ['state/views/counters.json', 'state/views/index.json'], 'the fallback did not read the index once: ' + JSON.stringify(reads))
  assert.equal(button.props['aria-label'],
    'Requirements that owe proof: 7. Unfinished tasks in this workspace: 3. Active tasks in this workspace: 2. Active subagents in this chat: 0.')
  assert.match(String(button.props.title), /one read of state\/views\/index\.json/, 'the fallback is not named on hover')

  // TWO MORE TICKS, the way the five-second timer and a status write call them.
  const onChanged = listeners.get('dsh:project-state-changed')
  assert.equal(typeof onChanged, 'function', 'the badge listens for a status write')
  onChanged()
  await drain()
  onChanged()
  await drain()
  const indexReads = reads.filter((path) => path === 'state/views/index.json')
  assert.equal(indexReads.length, 1, 'index.json was read again: ' + JSON.stringify(reads))
  assert.equal(reads.filter((path) => path === 'state/views/counters.json').length, 3, 'later ticks stopped looking for counters.json: ' + JSON.stringify(reads))
  // The numbers stay on screen while the file is still missing.
  const after = rerender()
  assert.equal(after.props['aria-label'],
    'Requirements that owe proof: 7. Unfinished tasks in this workspace: 3. Active tasks in this workspace: 2. Active subagents in this chat: 0.')
  } finally { stop() }
})

test('a counters.json from another schema is not measured, not zero', async () => {
  const { remote, reads } = workspace({ 'state/views/counters.json': { ...COUNTERS, schemaVersion: 2 } })
  const { button, stop } = await mount(remote)
  try {
  assert.match(String(button.props['aria-label']), /^Counts unavailable: unsupported counters schemaVersion 2/)
  assert.equal(String(button.props['aria-label']).includes('0'), false, 'a broken file was drawn as a zero')
  assert.deepEqual(reads, ['state/views/counters.json'], 'a broken counters file fell back to the index: ' + JSON.stringify(reads))
  } finally { stop() }
})

test('the badge source polls the counters file and reads the index at most once', () => {
  const badge = SOURCE.slice(SOURCE.indexOf('function PanelTrigger'), SOURCE.indexOf("apply(ctx)"))
  assert.match(badge, /readJson\(remote, sessionId, COUNTERS_PATH/, 'the badge does not poll counters.json')
  assert.equal((badge.match(/readJson\(remote, sessionId, INDEX_PATH/g) ?? []).length, 1, 'the badge reads index.json more than once in its own source')
  assert.match(badge, /legacyAttempted/, 'the one-time fallback is not guarded')
  assert.match(badge, /5000/, 'the five-second timer is gone')
})
