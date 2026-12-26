/*
PURPOSE   R-H58 independent acceptance: SessionQueryEngine/SessionCorpus reads one stored
          session by persistence.stat without a full persistence.list; listSessions caches the
          corpus listing and invalidates it on session/created and session/event; a new session
          is visible immediately; call counts and durations are measured.
INPUTS    the installed @deepseek-ai/dsh-session-query package (or target-package.txt next to
          this driver pointing at a copy with the real previous implementation), a temporary
          in-memory corpus and a fake persistence that records calls and delays list.
OUTPUTS   exit 0 with ok true and CASE_SUMMARY metrics ok 1, call counts and durations,
          coveredCriterionIds AC-1..AC-3; exit 1 at the first failed expectation.
KEYWORDS  H16, R-H58, SessionQueryEngine, SessionCorpus, stat, list, cache, invalidation, AC-1, AC-2, AC-3
*/
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Context } from '@deepseek-ai/cordis'

const defaultPackageDir = '/home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-session-query'
const targetFile = fileURLToPath(new URL('./target-package.txt', import.meta.url))
const packageDir = existsSync(targetFile) ? readFileSync(targetFile, 'utf8').trim() : defaultPackageDir
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const mod = await import(pathToFileURL(join(packageDir, 'lib', 'index.js')).href)
const SessionQueryEngine = mod.default

const header = (id, createdAt) => ({ id, version: 4, createdAt, cwd: '/tmp', isSeeded: false })
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function harness() {
  const ctx = new Context()
  const snapshots = [{ header: header('sess-1', 1), revision: 'r1' }]
  const calls = { list: 0, stat: 0, open: 0 }
  const listDelayMs = 100
  const persistence = {
    async list() {
      calls.list += 1
      await delay(listDelayMs)
      return snapshots
    },
    async stat(id) {
      calls.stat += 1
      return snapshots.find((snapshot) => snapshot.header.id === id)
    },
    async open(id) {
      calls.open += 1
      return {
        header: header(id, 1),
        inheritedEventCount: 0,
        async read() { return { events: [], eventState: {} } },
        async close() {},
      }
    },
  }
  ctx.provide('sessions', { list: () => [], get: () => undefined })
  ctx.provide('sessionPersistence', persistence)
  class Engine extends SessionQueryEngine {}
  const engine = new Engine(ctx, {})
  return { ctx, engine, snapshots, calls, listDelayMs }
}

const ids = (records) => records.map((record) => record.header.id)

// AC-1: one session load calls stat, never the full list, and does not wait for a slow list.
const loadEnv = harness()
await delay(0)
const loadStart = performance.now()
const read = await loadEnv.engine.readSession('sess-1')
const loadMs = performance.now() - loadStart
assert.equal(loadEnv.calls.stat, 1, 'load reads the one session header through persistence.stat')
assert.equal(loadEnv.calls.list, 0, 'load does not call the full persistence.list')
assert.equal(loadEnv.calls.open, 1, 'load opens only the requested session log')
assert.equal(read.session.id, 'sess-1', 'load returns the requested session header')
assert.ok(loadMs < 50, `load does not wait for the slow full listing (loadMs=${loadMs.toFixed(1)}, listDelay=${loadEnv.listDelayMs})`)

// AC-1: listSessions caches the listing and reuses it until a lifecycle event.
const listEnv = harness()
await delay(0)
const firstStart = performance.now()
const first = await listEnv.engine.listSessions()
const firstListMs = performance.now() - firstStart
assert.equal(listEnv.calls.list, 1, 'first listSessions calls persistence.list once')
assert.deepEqual(ids(first), ['sess-1'], 'first listing returns the stored session')
const cachedStart = performance.now()
const cached = await listEnv.engine.listSessions()
const cachedListMs = performance.now() - cachedStart
assert.equal(listEnv.calls.list, 1, 'second listSessions reuses the cached listing')
assert.deepEqual(ids(cached), ['sess-1'], 'cached listing returns the same session')
assert.ok(cachedListMs < firstListMs / 2, `cached listing is faster than the slow first listing (first=${firstListMs.toFixed(1)}ms, cached=${cachedListMs.toFixed(1)}ms)`)

// AC-1/AC-3: session/created invalidates the cache and a new session is visible immediately.
listEnv.snapshots.push({ header: header('sess-2', 2), revision: 'r2' })
listEnv.ctx.emit('session/created', { id: 'sess-2' })
const afterCreated = await listEnv.engine.listSessions()
assert.equal(listEnv.calls.list, 2, 'session/created invalidated the listing cache')
assert.deepEqual(ids(afterCreated), ['sess-2', 'sess-1'], 'a new session is visible immediately after session/created')
const afterCreatedCached = await listEnv.engine.listSessions()
assert.equal(listEnv.calls.list, 2, 'the refreshed listing is cached again')

// AC-1/AC-3: session/event invalidates the cache too and a new session is visible on the next listing.
listEnv.snapshots.push({ header: header('sess-3', 3), revision: 'r3' })
listEnv.ctx.emit('session/event', {}, {})
const afterEvent = await listEnv.engine.listSessions()
assert.equal(listEnv.calls.list, 3, 'session/event invalidated the listing cache')
assert.deepEqual(ids(afterEvent), ['sess-3', 'sess-2', 'sess-1'], 'a session written through session/event is visible immediately')
assert.deepEqual(ids(afterCreatedCached), ['sess-2', 'sess-1'], 'the cached listing before session/event stayed stable')
const afterEventCached = await listEnv.engine.listSessions()
assert.equal(listEnv.calls.list, 3, 'the post-event listing is cached again')
assert.deepEqual(ids(afterEventCached), ['sess-3', 'sess-2', 'sess-1'], 'post-event cached listing keeps all sessions')

if (control !== '') throw new Error('unexpected negative control for the H16 live case: ' + control)
const metrics = {
  ok: 1,
  loadStat: loadEnv.calls.stat,
  loadList: loadEnv.calls.list,
  loadMs: Math.round(loadMs * 100) / 100,
  listFirstMs: Math.round(firstListMs * 100) / 100,
  listCachedMs: Math.round(cachedListMs * 100) / 100,
  listCalls: listEnv.calls.list,
}
console.log(JSON.stringify({
  ok: true,
  check: 'h16-session-corpus',
  packageDir,
  load: { stat: loadEnv.calls.stat, list: loadEnv.calls.list, open: loadEnv.calls.open, loadMs: metrics.loadMs },
  listing: { calls: listEnv.calls.list, firstListMs: metrics.listFirstMs, cachedListMs: metrics.listCachedMs, afterCreated: ids(afterCreated), afterEvent: ids(afterEvent) },
}))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
