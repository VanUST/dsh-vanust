// PR-2: task_close with a requirement needs an accepted run; the evidence reaches the record.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const KIT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const { apply } = await import(join(KIT, 'plugins', 'taskboard', 'taskboard.mjs'))
const results = []
const check = (name, ok, detail) => results.push({ name, passed: ok === true, detail: String(detail ?? '') })
const AT = '2026-01-05T00:00:00.000Z'
const RUN = { caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1'] }
const row = (id, overrides = {}) => ({ id, revision: 1, title: id, status: 'review', verification: 'proof', priority: 'normal', chatId: 'chat-1', parentSessionId: 'sess-1', result: { summary: 'the work is done', evidence: ['node --test'] }, caseIds: [], childSessionIds: [], createdAt: AT, updatedAt: AT, ...overrides })
function harness(rows, analysis) {
  const dir = mkdtempSync(join(tmpdir(), 'pr2-close-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardFile = join(dir, '.dsh', 'taskboard.json')
  writeFileSync(boardFile, JSON.stringify({ version: 1, revision: 1, tasks: rows }, null, 2) + '\n')
  const registry = new Map(); const tools = new Map()
  if (analysis !== undefined) registry.set('analysis', analysis)
  const ctx = { logger: { warn() {}, info() {} }, provide(name, service) { registry.set(name, service); return service }, effect(fn) { fn(); return () => {} }, on() {}, get(name) { return registry.get(name) }, tools: { register(tool) { tools.set(tool.name, tool); return () => {} } }, commands: { register() { return () => {} } } }
  apply(ctx, { file: boardFile, linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  for (const entry of rows) service.get(dir, entry.id)
  return { dir, service, close: tools.get('task_close'), boardFile, exec: { agent: { id: 'chat-1', session: { header: { cwd: dir } } } } }
}
const noRun = harness([row('task-req', { reqIds: ['REQ-365'] })])
const before = readFileSync(noRun.boardFile, 'utf8')
const refused = await noRun.close.execute({ id: 'task-req' }, noRun.exec)
check('a requirement task without a run is refused needs_run and writes nothing', refused.ok === false && refused.code === 'needs_run' && noRun.service.get(noRun.dir, 'task-req').status === 'review' && readFileSync(noRun.boardFile, 'utf8') === before, JSON.stringify({ ok: refused.ok, code: refused.code, status: noRun.service.get(noRun.dir, 'task-req').status }))
const calls = []
const accepted = harness([row('task-req', { reqIds: ['REQ-365'] })], { recordEvidence(cwd, input) { calls.push({ ...input }); return { ok: true, dryRun: input.dryRun === true, written: 1, entries: [] } } })
const closed = await accepted.close.execute({ id: 'task-req', resultRuns: [RUN] }, accepted.exec)
check('an accepted run closes and is written to the record', closed.ok === true && closed.task.status === 'done' && JSON.stringify(accepted.service.get(accepted.dir, 'task-req').result.runs) === JSON.stringify([RUN]) && calls.length === 2 && calls[0].dryRun === true && calls[1].dryRun === undefined, JSON.stringify({ ok: closed.ok, calls: calls.length, firstDry: calls[0]?.dryRun }))
const refusedRun = harness([row('task-req', { reqIds: ['REQ-365'] })], { recordEvidence() { return { ok: false, code: 'case_criterion_required', message: 'case "CASE-1" names no current criterion of requirement "REQ-365"' } } })
const runBefore = readFileSync(refusedRun.boardFile, 'utf8')
const refusedEvidence = await refusedRun.close.execute({ id: 'task-req', resultRuns: [RUN] }, refusedRun.exec)
check('a run the record refuses stops the close before the row changes', refusedEvidence.ok === false && refusedEvidence.code === 'case_criterion_required' && refusedRun.service.get(refusedRun.dir, 'task-req').status === 'review' && readFileSync(refusedRun.boardFile, 'utf8') === runBefore, JSON.stringify({ ok: refusedEvidence.ok, code: refusedEvidence.code }))
const plain = harness([row('task-plain')])
const plainClosed = await plain.close.execute({ id: 'task-plain' }, plain.exec)
check('a task without a requirement closes as before', plainClosed.ok === true && plainClosed.task.status === 'done', JSON.stringify({ ok: plainClosed.ok, status: plainClosed.task?.status }))
const failed = results.filter((r) => r.passed !== true)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
if (process.env.CASE_SUMMARY) { const { writeFileSync } = await import('node:fs'); writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary)) }
console.log(JSON.stringify({ results, failed }, null, 2))
process.exit(failed.length === 0 ? 0 : 1)
