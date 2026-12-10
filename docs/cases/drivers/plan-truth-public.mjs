// PR-1: the plan, counters and trace read one state through the public projections.
import { countersProjection, renderPlanJson, renderPlan } from '../../../plugins/project-state/lib/views.mjs'
import { traceStatusForRequirement } from '../../../plugins/analysis/store.mjs'
const results = []
const check = (name, ok, detail) => results.push({ name, passed: ok === true, detail: String(detail ?? '') })
const CLOCK = '2026-12-08T00:00:00.000Z'
const OPTIONS = { complete: true, generatedAt: CLOCK, inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) }, problems: [] }
const req = (id, status, extra = {}) => ({ id, kind: 'FR', text: 'The owner sees ' + id + '.', acceptance: ['one state'], status, tier: 'must', ...extra })
const tasks = ['task-board-1', 'task-board-2', 'task-board-3']
const model = { tasks: tasks.map((boardId, i) => ({ id: 'TASK-' + (i + 1), boardId, title: 'work ' + (i + 1), status: 'active', reqId: 'R-1' })), reqs: [] }
const initiative = (requirements, traceStatus = 'planned') => ({ id: 'init-truth', title: 'One truth', status: 'ready', requirements, trace: [{ requirementId: 'R-1', status: traceStatus, tasks: tasks.map((taskId) => ({ taskId, role: 'BACKEND' })) }] })
const planOf = (requirements, traceStatus) => JSON.parse(renderPlanJson([initiative(requirements, traceStatus)], model, [], OPTIONS))
const planned = planOf([req('R-1', 'planned')])
check('the plan links all three open journal tasks by boardId', planned.openTasks.length === 3 && planned.openTasks.every((task) => /^TASK-/.test(task.id)), JSON.stringify(planned.openTasks))
const counters = countersProjection({ generatedAt: CLOCK, lastSeq: 1, tasks: [], reqs: [{ id: 'REQ-1', status: 'planned' }], debt: null, drift: null })
const drawn = planned.initiatives[0].groups.flatMap((g) => g.requirements).find((r) => r.id === 'R-1')
check('planned reads as unverified in both counters and plan', counters.requirements.unverified === 1 && drawn?.status === 'unverified', JSON.stringify({ counters: counters.requirements, status: drawn?.status }))
const deferred = planOf([req('R-1', 'deferred', { reason: 'wait for the owner' })], 'deferred')
const remaining = deferred.initiatives[0].groups.find((g) => g.id === 'remaining')
const text = renderPlan([initiative([req('R-1', 'deferred', { reason: 'wait' })], 'deferred')], model, [])
check('deferred is not in the remaining group', remaining.requirements.length === 0 && !/с несделанными требованиями: [1-9]/.test(text), JSON.stringify({ remaining: remaining.requirements.length, line: text.split('\n').find((l) => l.includes('с несделанными')) }))
check('trace status follows the requirement status', traceStatusForRequirement('proven') === 'proven' && traceStatusForRequirement('deferred') === 'deferred' && traceStatusForRequirement('planned') === 'planned', JSON.stringify({ proven: traceStatusForRequirement('proven'), deferred: traceStatusForRequirement('deferred'), planned: traceStatusForRequirement('planned') }))
const failed = results.filter((r) => r.passed !== true)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4'], artifacts: [] }
if (process.env.CASE_SUMMARY) { const { writeFileSync } = await import('node:fs'); writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary)) }
console.log(JSON.stringify({ results, failed }, null, 2))
process.exit(failed.length === 0 ? 0 : 1)
