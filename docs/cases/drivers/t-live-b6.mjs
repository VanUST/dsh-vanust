// Independent B6 (preemption with checkpoint and resume) driver.
// Drives the product a user/producer would: an incident row appears while another row is active;
// preemptActiveWork pauses the active row through the taskboard; the row carries a checkpoint; a
// resume continues from it; the pause reaches the bound child only through the existing path.
// Fails when a pause has no checkpoint, resume loses steps/results, the incident itself or a review
// row is paused, or the path invents a session pause / a new activation shape.
// Run: node docs/cases/drivers/t-live-b6.mjs
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../../plugins/taskboard/taskboard.mjs'
import { preemptActiveWork } from '../../../plugins/orchestrator/orchestrator.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}
function board(rows) {
  const dir = mkdtempSync(join(tmpdir(), 'b6-driver-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 5, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register() { return () => {} } }, commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard') }
}
const row = (id, overrides = {}) => ({
  id, revision: 1, title: id, status: 'active', priority: 'normal', chatId: 'chat-1', role: 'BACKEND',
  caseIds: [], childSessionIds: [], children: [], steps: ['one', 'two', 'three'], stepsDone: 2,
  result: { summary: 'two steps done', evidence: ['run'] },
  createdAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z', ...overrides,
})

const { dir, service } = board([row('task-active'), row('task-incident', { class: 'incident' }), row('task-review', { status: 'review' })])
const outcomes = preemptActiveWork(service, dir, { chatId: 'chat-1', parentSessionId: 'sess-1', incidentId: 'task-incident' })
const rows = service.list(dir)
const active = rows.find((entry) => entry.id === 'task-active')
const incident = rows.find((entry) => entry.id === 'task-incident')
const review = rows.find((entry) => entry.id === 'task-review')
check('the incident preempts only the active row', outcomes.length === 1 && outcomes[0].id === 'task-active', JSON.stringify(outcomes))
check('the preempted row is paused', active?.status === 'paused', JSON.stringify(active?.status))
check('the checkpoint carries step, total, done, remaining', active?.checkpoint?.step === 2 && active?.checkpoint?.total === 3 && JSON.stringify(active?.checkpoint?.done) === JSON.stringify(['one', 'two']) && JSON.stringify(active?.checkpoint?.remaining) === JSON.stringify(['three']), JSON.stringify(active?.checkpoint))
check('the checkpoint carries the result and the time', active?.checkpoint?.result?.summary === 'two steps done' && typeof active?.checkpoint?.at === 'string', JSON.stringify(active?.checkpoint?.result))
check('the incident itself is not paused', incident?.status === 'active', JSON.stringify(incident?.status))
check('a review row is not paused', review?.status === 'review', JSON.stringify(review?.status))

const resumed = service.resume(dir, { id: 'task-active' })
check('the resume is accepted', resumed?.ok === true && resumed.task.status === 'active', JSON.stringify(resumed?.task?.status))
check('the resume keeps the steps', resumed?.task?.steps?.length === 3 && resumed.task.stepsDone === 2, JSON.stringify({ steps: resumed?.task?.steps, stepsDone: resumed?.task?.stepsDone }))
check('the resume keeps the result', JSON.stringify(resumed?.task?.result) === JSON.stringify({ summary: 'two steps done', evidence: ['run'] }), JSON.stringify(resumed?.task?.result))
check('the checkpoint survives the resume', resumed?.task?.checkpoint?.step === 2, JSON.stringify(resumed?.task?.checkpoint?.step))
const listed = service.list(dir).find((entry) => entry.id === 'task-active')
check('the projection carries the checkpoint', listed?.checkpoint?.step === 2, JSON.stringify(listed?.checkpoint?.step))

const orchestrator = readFileSync(join(process.cwd(), 'plugins/orchestrator/orchestrator.mjs'), 'utf8')
check('the incident branch preempts through the taskboard pause', /preemptActiveWork\(taskboard, taskCwd, \{ chatId, parentSessionId: parent\.id, incidentId: task\.id \}\)/.test(orchestrator), '')
check('no new session pause API', !/pauseSession|pauseActivation|resumeSession/.test(orchestrator), '')
const taskboard = readFileSync(join(process.cwd(), 'plugins/taskboard/taskboard.mjs'), 'utf8')
check('the pause writes the checkpoint', /task\.checkpoint = checkpointOf\(task\)/.test(taskboard), '')
check('the pause interrupts through the existing child path', /interruptChildren\(task, requestedParent, board\)/.test(taskboard), '')
let seamDiff = ''
try {
  seamDiff = execFileSync('git', ['diff', '--stat', 'b462f00..HEAD', '--', 'plugins/orchestrator/harness-seam.mjs'], { cwd: process.cwd(), encoding: 'utf8' }).trim()
} catch (error) {
  seamDiff = 'git failed: ' + error.message
}
check('the harness seam is unchanged by this change', seamDiff === '', seamDiff)

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
