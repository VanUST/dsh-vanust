// Acceptance driver: the delegation surface is usable as the host sees it — one task_wait call
// returns a lossless JSON value with the child's result and evidence (and a timeout is a state,
// not an error), a task_note answer is a compact confirmation while the full row stays readable,
// and a long brief keeps every input and criterion (or names brief_too_long) while the reviewer's
// block names the base version and the command that opens the actual change.
//
// Oracle: docs/analysis/harness-review.json R-3/R3-AC-1, R3-AC-3 and R-4/R4-AC-1..3;
// HARNESS-REVIEW.md §4 ("родительская сессия одним вызовом получает пригодный... результат...
// по истечении времени — текущее состояние без ошибки формата"; "вернуть подтверждение, задачу и
// новую ревизию... полную историю... получать явно") and §3 ("ревьюер открывает фактические
// изменения").
// Public surface: the registered tools task_wait and task_note, and the exported brief/reviewer
// renderers the delegate_task tool uses. Mounted with the host context the deployment gives them.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mountOrchestrator, mountTaskboard, tempWorkspace, undefinedPaths, write } from './accept-harness.mjs'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const orchestrator = await import(pathToFileURL(join(ROOT, 'plugins/orchestrator/orchestrator.mjs')).href)
const taskboardModule = await import(pathToFileURL(join(ROOT, 'plugins/taskboard/taskboard.mjs')).href)

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const cwd = tempWorkspace('delegation')
const exec = { agent: { id: 'session-root', session: { header: { cwd, delegationDepth: 0 } } } }

// --- task_wait: the value the host receives, on a finished task and on a timeout -------------
const rows = new Map([
  ['TASK-DONE', {
    id: 'TASK-DONE', status: 'review', childSessionIds: ['child-a'], children: [{ sessionId: 'child-a', status: 'done' }],
    resultSummary: 'the change is in and the gate is green', resultEvidence: ['node scripts/check-documentation.mjs -> exit 0'],
  }],
  ['TASK-RUN', { id: 'TASK-RUN', status: 'active', childSessionIds: ['child-b'], children: [{ sessionId: 'child-b', status: 'active' }] }],
])
const board = { get: (_cwd, id) => rows.get(id) }
const { tools: orchestratorTools } = mountOrchestrator(orchestrator, { cwd, taskboard: board })
const waitTool = orchestratorTools.get('task_wait')
check('task_wait-tool-is-registered', waitTool !== undefined, JSON.stringify([...orchestratorTools.keys()]))

let done = null
let timedOut = null
if (waitTool !== undefined) {
  done = await waitTool.execute({ taskId: 'TASK-DONE', timeoutSeconds: 5 }, exec)
  timedOut = await waitTool.execute({ taskId: 'TASK-RUN', timeoutSeconds: 1 }, exec)
}
check('finished-task-returns-result-and-evidence-in-one-call', done?.state === 'done' && done?.timedOut === false && done?.result === 'the change is in and the gate is green' && Array.isArray(done?.evidence) && done.evidence.length === 1, JSON.stringify(done).slice(0, 700))
check('finished-answer-is-lossless-json', done !== null && undefinedPaths(done).length === 0 && JSON.stringify(JSON.parse(JSON.stringify(done))) === JSON.stringify(done), JSON.stringify(done !== null ? undefinedPaths(done) : null))
check('timeout-is-a-state-not-an-error', timedOut?.state === 'running' && timedOut?.timedOut === true && timedOut?.status === 'active', JSON.stringify(timedOut).slice(0, 700))
check('timeout-answer-is-lossless-json', timedOut !== null && undefinedPaths(timedOut).length === 0 && !('result' in timedOut) && JSON.stringify(JSON.parse(JSON.stringify(timedOut))) === JSON.stringify(timedOut), JSON.stringify(timedOut !== null ? undefinedPaths(timedOut) : null))

// --- task_note: a compact confirmation, while task_get still returns the whole row ------------
const timeline = Array.from({ length: 5000 }, (_, at) => ({ at: '2026-01-05T00:00:00.000Z', kind: 'edited', actor: 'orchestrator', text: `history entry ${at}` }))
const row = {
  id: 'TASK-1', revision: 7, title: 'long row', status: 'active', verification: 'proof', priority: 'normal',
  chatId: 'session-root', childSessionIds: [], createdAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z',
  timeline, baseline: { files: Array.from({ length: 200 }, (_, at) => ({ path: `src/f${at}.mjs`, hash: `h${at}` })) },
}
write(cwd, '.dsh/taskboard.json', `${JSON.stringify({ version: 1, revision: 1, tasks: [row] }, null, 2)}\n`)
const { tools: boardTools } = mountTaskboard(taskboardModule, { cwd })
const noteTool = boardTools.get('task_note')
const getTool = boardTools.get('task_get')
check('task_note-and-task_get-tools-are-registered', noteTool !== undefined && getTool !== undefined, JSON.stringify([...boardTools.keys()]))
let noted = null
let full = null
if (noteTool !== undefined && getTool !== undefined) {
  noted = await noteTool.execute({ id: 'TASK-1', text: 'delegating to BACKEND' }, exec)
  full = await getTool.execute({ id: 'TASK-1' }, exec)
}
const noteBytes = noted === null ? 0 : Buffer.byteLength(JSON.stringify(noted))
check('note-answer-is-compact', noted?.ok === true && noted?.revision === 8 && noted?.note === 'delegating to BACKEND' && noteBytes < 4096, JSON.stringify({ noteBytes, noted }).slice(0, 500))
check('note-answer-does-not-dump-the-task', noted !== null && !('task' in noted) && !('timeline' in noted) && !('baseline' in noted), JSON.stringify(Object.keys(noted ?? {})))
check('full-row-still-readable-with-the-note', full?.ok !== false && (full?.timeline?.length ?? 0) > 1 && full.timeline.at(-1)?.text === 'delegating to BACKEND' && full?.baseline?.files?.length === 200, JSON.stringify({ timeline: full?.timeline?.length, baseline: full?.baseline?.files?.length }).slice(0, 400))

// --- the brief: the contract is never silently cut, and the reviewer sees the change ---------
const longInputs = Array.from({ length: 120 }, (_, at) => `docs/input-${at}.md: материал для чтения номер ${at}, менять его нельзя`)
const criteria = Array.from({ length: 24 }, (_, at) => ({ id: `AC-${at + 1}`, text: `проверяемое условие номер ${at + 1}` }))
const task = {
  id: 'TASK-BRIEF', title: 'Длинный бриф', role: 'BACKEND', objective: 'Сохранить контракт брифа целиком.',
  scope: ['plugins/orchestrator/'], nonScope: ['docs/cases/ — только чтение'],
  acceptance: criteria.map((entry) => ({ text: entry.text })), criteria, verification: 'independent',
  constraints: ['не менять форму ответа'], baseCommit: 'dab9b364b4a9d8bbe06dccc07bfffc4bad69bc6d',
}
const input = { role: 'BACKEND', preset: 'backend', inputs: longInputs, timebox: '90 минут' }
const brief = orchestrator.renderBrief(task, input, 20000)
const missingInputs = longInputs.filter((entry) => !brief.includes(entry))
const missingCriteria = criteria.filter((entry) => !brief.includes(entry.id) || !brief.includes(entry.text))
check('long-brief-keeps-every-input', missingInputs.length === 0, JSON.stringify(missingInputs.slice(0, 3)))
check('long-brief-keeps-every-criterion', missingCriteria.length === 0, JSON.stringify(missingCriteria.slice(0, 3)))
const tooLong = typeof orchestrator.briefLimitRefusal === 'function' ? orchestrator.briefLimitRefusal(task, input, 2000) : null
check('contract-over-the-limit-is-a-named-refusal', tooLong?.ok === false && tooLong?.code === 'brief_too_long' && tooLong?.contractChars > 2000, JSON.stringify(tooLong).slice(0, 500))
const reviewer = orchestrator.reviewTargetBlock(task)
check('reviewer-block-names-the-base-version', reviewer.includes(task.baseCommit) && /git diff dab9b364/.test(reviewer), reviewer.slice(0, 700))
check('reviewer-block-opens-the-changed-paths', reviewer.includes('plugins/orchestrator/') && /git log --oneline dab9b364/.test(reviewer), reviewer.slice(0, 700))

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: ['R3-AC-1', 'R3-AC-3', 'R4-AC-1', 'R4-AC-2', 'R4-AC-3'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, cwd, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
