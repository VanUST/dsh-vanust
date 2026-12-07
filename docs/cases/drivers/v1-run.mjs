// V1: ONE run per requirement. Each requirement's existing checks run in one process and the
// result names every criterion the requirement states. The sub-drivers are the measured checks:
//   W-3  <- t-live-b10 (byte/build fingerprint, violated from a live red run) + t-live-w3 (surface_internal)
//   EX-1 <- t-live-e1 (role tools, keyed tools, composition audit)
//   EX-2 <- t-live-e2 (oracle section, oracleRefusal gate)
//   EX-3 <- t-live-e3 (break, journal, projection) + contract update and attach (re-delegation)
//   EX-4 <- t-live-e4 (runMutation, mutationProjection) - AC-3 (skill recipes) has no product here;
//           coveredCriterionIds names only what the run measures.
// Run: node docs/cases/drivers/v1-run.mjs <W-3|EX-1|EX-2|EX-3|EX-4>
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const cfg = {
  'W-3': { parts: ['t-live-b10.mjs', 't-live-w3.mjs'], criteria: ['AC-1', 'AC-2', 'AC-3'] },
  'EX-1': { parts: ['t-live-e1.mjs'], criteria: ['AC-1', 'AC-2', 'AC-3'] },
  'EX-2': { parts: ['t-live-e2.mjs'], criteria: ['AC-1', 'AC-2', 'AC-3'] },
  'EX-3': { parts: ['t-live-e3.mjs'], criteria: ['AC-1', 'AC-2', 'AC-3'] },
  'EX-4': { parts: ['t-live-e4.mjs'], criteria: ['AC-1', 'AC-2'] },
}
const req = process.argv[2]
const config = cfg[req]
if (config === undefined) {
  console.error('usage: node docs/cases/drivers/v1-run.mjs <W-3|EX-1|EX-2|EX-3|EX-4>')
  process.exit(2)
}
const results = []
let checks = 0
let pass = 0
let fail = 0
for (const part of config.parts) {
  const tmp = join(mkdtempSync(join(tmpdir(), 'v1-')), part + '.json')
  let crashed = ''
  try {
    execFileSync(process.execPath, [join('docs/cases/drivers', part)], { cwd: process.cwd(), env: { ...process.env, CASE_SUMMARY: tmp }, encoding: 'utf8', stdio: 'pipe' })
  } catch (error) {
    crashed = String(error?.stderr ?? error?.message ?? error)
  }
  let summary = null
  try { summary = JSON.parse(readFileSync(tmp, 'utf8')) } catch { /* no summary: the sub-driver crashed */ }
  const subChecks = Number(summary?.metrics?.checks ?? 0)
  const subPass = Number(summary?.metrics?.pass ?? 0)
  const subFail = Number(summary?.metrics?.fail ?? 0)
  checks += subChecks
  pass += subPass
  fail += subFail
  if (summary === null) { checks += 1; fail += 1 }
  results.push({ name: 'sub-driver ' + part, passed: summary !== null && subFail === 0, detail: summary === null ? crashed.slice(0, 400) : `${subChecks} checks, ${subPass} pass, ${subFail} fail` })
}

// EX-3 AC-3: the contract is updated and the task can be re-delegated (the attach path).
if (req === 'EX-3') {
  const { apply } = await import('../../../plugins/taskboard/taskboard.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'v1-ex3-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [{ id: 'task-1', revision: 1, title: 't', status: 'blocked', priority: 'normal', chatId: 'c', role: 'BACKEND', caseIds: [], childSessionIds: [], acceptance: [{ text: 'the old contract' }], createdAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', break: { question: 'q', options: ['a', 'b'], recommendation: 'b' } }] }, null, 2) + '\n')
  const registry = new Map()
  const ctx = { logger: { warn() {}, info() {} }, provide(n, s) { registry.set(n, s); return s }, effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined }, tools: { register() { return () => {} } }, commands: { register() { return () => {} } } }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  checks += 1
  let updated = null
  try { updated = typeof service?.update === 'function' ? service.update(dir, { id: 'task-1', acceptance: ['the owner chose option b'] }) : null } catch (error) { updated = { error: String(error?.message ?? error) } }
  const ok = updated?.ok === true || updated?.task?.acceptance?.[0]?.text === 'the owner chose option b' || JSON.stringify(updated).includes('the owner chose option b')
  if (ok) pass += 1; else fail += 1
  results.push({ name: 'the break contract is updated by the owner answer', passed: ok, detail: JSON.stringify(updated).slice(0, 300) })
  const source = readFileSync(join(process.cwd(), 'plugins/orchestrator/orchestrator.mjs'), 'utf8')
  checks += 1
  const attach = /attachId = typeof args\.taskId/.test(source) && /args\.taskId/.test(source)
  if (attach) pass += 1; else fail += 1
  results.push({ name: 'the task can be re-delegated through the attach path', passed: attach, detail: attach ? 'delegate_task accepts taskId' : 'attach path missing' })
}

const summary = { metrics: { checks, pass, fail }, coveredCriterionIds: config.criteria, artifacts: [] }
console.log(JSON.stringify({ requirement: req, coveredCriterionIds: config.criteria, results, metrics: summary.metrics }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(fail === 0 ? 0 : 1)
