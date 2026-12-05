/*
 * B2 live acceptance: the last start event is the measured launch, and the projection is in-sync.
 * Reads the live state read-only. CASE_NEGATIVE_CONTROL=b2-plugins-null breaks the event in memory
 * and must make this driver fail; a copy of the previous state (seq 333) is the wrong-product red.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const cwd = process.cwd()
const fail = (reason) => { console.error(`FAIL: ${reason}`); process.exit(1) }
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

const eventsPath = join(cwd, 'state', 'events.jsonl')
const index = readJson(join(cwd, 'state', 'views', 'index.json'))
const starts = readFileSync(eventsPath, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)).filter((event) => event.op === 'start' && event.kind === 'start')
if (starts.length === 0) fail('state/events.jsonl has no start event')
const last = starts[starts.length - 1]
const control = process.env.CASE_NEGATIVE_CONTROL
if (control === 'b2-plugins-null') {
  last.plugins = null
  last.pluginsSource = null
  console.error('NEGATIVE CONTROL b2-plugins-null: forcing the last start event to an unmeasured composition')
}

const pluginCount = last.plugins !== null && typeof last.plugins === 'object' && !Array.isArray(last.plugins) ? Object.keys(last.plugins).length : 0
if (pluginCount === 0) fail(`the last start event seq ${last.seq} carries plugins=${JSON.stringify(last.plugins)} and pluginsSource=${JSON.stringify(last.pluginsSource)}; the launcher did not measure the composition`)
if (last.pluginsSource !== 'launcher') fail(`the last start event seq ${last.seq} has pluginsSource=${JSON.stringify(last.pluginsSource)}, not "launcher"`)
if (typeof last.profileHash !== 'string' || last.profileHash.length === 0) fail(`the last start event seq ${last.seq} has no profileHash`)
if (typeof last.startedAt !== 'string' || last.startedAt.length === 0) fail(`the last start event seq ${last.seq} has no startedAt`)
if (!Number.isInteger(last.pid)) fail(`the last start event seq ${last.seq} has no pid`)

const drift = index.drift
if (drift === null || typeof drift !== 'object') fail('state/views/index.json has no drift object')
if (drift.status !== 'in-sync') fail(`drift.status=${JSON.stringify(drift.status)}, count=${JSON.stringify(drift.count)}; expected in-sync 0`)
if (drift.count !== 0) fail(`drift.count=${JSON.stringify(drift.count)}; expected 0`)
if (Array.isArray(drift.unmeasured) && drift.unmeasured.length > 0) fail(`drift.unmeasured=${JSON.stringify(drift.unmeasured)}; expected []`)
const running = drift.running ?? {}
const installed = drift.installed ?? {}
if (running.runId !== last.id) fail(`drift.running.runId=${JSON.stringify(running.runId)} does not match the last start event id ${last.id}`)
if (running.profileHash !== last.profileHash) fail(`drift.running.profileHash=${JSON.stringify(running.profileHash)} does not match the start event ${last.profileHash}`)
const runningPlugins = running.plugins !== null && typeof running.plugins === 'object' ? Object.keys(running.plugins).length : 0
if (runningPlugins !== pluginCount) fail(`drift.running.plugins has ${runningPlugins} entries, the start event has ${pluginCount}`)
if (installed.profileHash !== running.profileHash) fail(`drift.installed.profileHash=${JSON.stringify(installed.profileHash)} does not match the running ${running.profileHash}`)
const installedPlugins = installed.plugins !== null && typeof installed.plugins === 'object' ? Object.keys(installed.plugins).length : 0
if (installedPlugins !== runningPlugins) fail(`drift.installed.plugins has ${installedPlugins} entries, the running projection has ${runningPlugins}`)
const snapshot = readFileSync(join(cwd, 'state', 'views', 'snapshot.md'), 'utf8')
if (!snapshot.includes('- DRIFT: in-sync (0 changes)')) fail('state/views/snapshot.md has no line "- DRIFT: in-sync (0 changes)"')

const summary = { plugins: pluginCount, inSync: 1, count: drift.count, seq: last.seq, profileHash: last.profileHash }
console.log(`PASS: start seq ${last.seq}, ${pluginCount} plugins from ${last.pluginsSource}, drift in-sync 0`)
console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: summary, artifacts: [] }))
process.exit(0)
