// Independent E3 (structured break protocol) driver.
// Drives the product the way an ambiguity does: service.break writes {question, options,
// recommendation, rationale, at}, moves the row to blocked with the question as reason and puts the
// break event in the timeline; an incomplete break is refused break_incomplete and writes nothing;
// the rows projection carries break and the panel shows "waits for the owner".
// The named limit: the live panel was not observed (a restart is needed); the row model and the
// panel tests were checked instead.
// Run: node docs/cases/drivers/t-live-e3.mjs
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../../plugins/taskboard/taskboard.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}
const row = (id) => ({ id, revision: 1, title: id, status: 'active', priority: 'normal', chatId: 'chat-1', role: 'BACKEND', caseIds: [], childSessionIds: [], createdAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z' })
function board(rows) {
  const dir = mkdtempSync(join(tmpdir(), 'e3-driver-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 5, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} }, provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register() { return () => {} } }, commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard') }
}

// AC-1: an ambiguity stops the row with a structured break instead of guessing.
const a = board([row('task-1')])
const broken = a.service.break(a.dir, {
  id: 'task-1',
  question: 'Which storage should the export use?',
  options: ['SQLite', 'JSON files'],
  recommendation: 'JSON files',
  rationale: 'the workspace already reads JSON projections',
})
check('the break is accepted and names the question', broken?.ok === true && broken?.task?.break?.question === 'Which storage should the export use?', JSON.stringify(broken?.task?.break))
check('the row is blocked with the question as reason', broken?.task?.status === 'blocked' && broken?.task?.reason === 'Which storage should the export use?', JSON.stringify({ status: broken?.task?.status, reason: broken?.task?.reason }))
check('the break carries options and the recommendation', JSON.stringify(broken?.task?.break?.options) === JSON.stringify(['SQLite', 'JSON files']) && broken?.task?.break?.recommendation === 'JSON files' && typeof broken?.task?.break?.at === 'string', JSON.stringify(broken?.task?.break))
check('the timeline carries the break event', Array.isArray(broken?.task?.timeline) && broken.task.timeline.some((entry) => entry.kind === 'break' && /Waits for the owner/i.test(entry.text)), JSON.stringify(broken?.task?.timeline?.slice(-1)))

// AC-2: an incomplete break is refused and writes nothing.
const b = board([row('task-1')])
const before = b.service.get(b.dir, 'task-1')
const noOptions = b.service.break(b.dir, { id: 'task-1', question: 'q', options: [], recommendation: 'r' })
check('a break without options is refused break_incomplete', noOptions?.code === 'break_incomplete', JSON.stringify(noOptions))
const noRecommendation = b.service.break(b.dir, { id: 'task-1', question: 'q', options: ['a'], recommendation: ' ' })
check('a break without a recommendation is refused break_incomplete', noRecommendation?.code === 'break_incomplete', JSON.stringify(noRecommendation))
const after = b.service.get(b.dir, 'task-1')
check('the refused break writes nothing and the row stays active', after?.status === 'active' && after?.break === undefined && after?.revision === before?.revision && JSON.stringify(after?.timeline) === JSON.stringify(before?.timeline), JSON.stringify({ status: after?.status, revision: after?.revision }))

// AC-3: the projection and the panel show the owner signal.
const listed = a.service.list(a.dir).find((entry) => entry.id === 'task-1')
check('the rows projection carries break and the blocked status', listed?.status === 'blocked' && listed?.break?.recommendation === 'JSON files', JSON.stringify({ status: listed?.status, break: listed?.break }))
const taskboard = readFileSync(join(process.cwd(), 'plugins/taskboard/taskboard.mjs'), 'utf8')
check('the row fields and the rows text include break', /ROW_FIELDS = \[[^\]]*'break'/.test(taskboard) && /rowsText/.test(taskboard), '')
const panel = readFileSync(join(process.cwd(), 'plugins/project-state-panel/client.js'), 'utf8')
check('the panel shows "waits for the owner" in the chip and the list row', (panel.match(/waits for the owner/g) ?? []).length >= 2 && /task\.break !== undefined/.test(panel) && /row\.break !== undefined/.test(panel), '')
const profile = readFileSync(join(process.cwd(), 'profile', 'cordis.patch.yml'), 'utf8')
check('the profile allows task_break', /task_break/.test(profile), '')

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
