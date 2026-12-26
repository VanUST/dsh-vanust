/*
CASE R-H53 (ARCH-H-23): the child result is saved before completion, an interrupted wait returns it,
and losing the wait does not erase it.
Inputs: child-wait waitForTask with a save callback, and the taskboard service persisted to a temp workspace.
Oracle (REQ-109 AC-1..AC-3): the result/state is persisted while the child still runs; an aborted wait
answers with the last saved result; a fresh reader after the wait is gone still sees the saved result.
Fails when: save is ignored, nothing is persisted before completion, the interrupted answer loses the
result, or the result exists only in memory of the wait.
*/
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { waitForTask } from '../../../plugins/orchestrator/lib/child-wait.mjs'
import { createService } from '../../../plugins/taskboard/taskboard.mjs'

const HUMAN = { what: 'проверка сохранения результата', why: 'нужен результат до завершения', status: 'открыто', fromYou: 'ничего' }

// Part A: the wait saves the running state before the child completes, and an interrupted wait carries it.
{
  const controller = new AbortController()
  const row = {
    id: 'TASK-R53-A',
    status: 'active',
    resultSummary: 'частичный результат ребёнка',
    childSessionIds: ['S-CHILD'],
    children: [{ sessionId: 'S-CHILD', status: 'active' }],
  }
  const saved = []
  setTimeout(() => controller.abort(), 20)
  const outcome = await waitForTask({
    get: () => row,
    taskId: 'TASK-R53-A',
    timeoutMs: 5000,
    pollMs: 1000,
    signal: controller.signal,
    save: async (value) => { saved.push(value) },
  })
  assert.ok(saved.length >= 1, 'AC-1: the wait calls save while the child is still running')
  assert.equal(saved[0].status, 'active', 'AC-1: the saved state is taken before completion')
  assert.equal(saved[0].result, 'частичный результат ребёнка', 'AC-1: the saved state carries the child result')
  assert.equal(outcome.interrupted, true, 'AC-2: the aborted wait is marked interrupted')
  assert.equal(outcome.result, 'частичный результат ребёнка', 'AC-2: the interrupted wait returns the last result')
}

// Part B: the taskboard persists the saved outcome, and it survives losing the wait (fresh service).
{
  const cwd = mkdtempSync(join(tmpdir(), 'h13-r53-'))
  const logger = { warn() {}, info() {}, error() {} }
  const service = createService({ file: '.dsh/taskboard.json' }, logger, { rootOf: () => 'chat-1' })
  assert.equal(typeof service.saveOutcome, 'function', 'AC-1: the taskboard service offers saveOutcome')
  const created = service.create(cwd, { human: HUMAN, title: 'Результат ребёнка', role: 'BACKEND', reqId: 'REQ-1', chatId: 'chat-1' })
  const id = created.id
  assert.equal(service.linkChild(cwd, { id, sessionId: 'S-CHILD', label: 'BACKEND', role: 'BACKEND', chatId: 'chat-1' })?.ok, true)

  const controller = new AbortController()
  let injected = false
  const save = async (value) => {
    const result = typeof value?.result === 'string' ? value.result : ''
    if (result === '') return
    service.saveOutcome(cwd, { id: value.taskId, resultSummary: result, status: value.status, children: value.children })
  }
  const pending = waitForTask({
    get: () => service.get(cwd, id),
    taskId: id,
    timeoutMs: 5000,
    pollMs: 20,
    signal: controller.signal,
    save,
  })
  setTimeout(() => {
    injected = true
    service.saveOutcome(cwd, { id, resultSummary: 'сохранённый промежуточный результат', status: 'active' })
  }, 30)
  setTimeout(() => controller.abort(), 120)
  const outcome = await pending
  assert.equal(injected, true, 'the child wrote its intermediate result during the wait')
  assert.equal(outcome.interrupted, true, 'AC-2: the live wait was interrupted')
  assert.equal(outcome.result, 'сохранённый промежуточный результат', 'AC-2: the interrupted wait returns the saved result')

  // AC-1 and AC-3: the result is on the task before completion and survives losing the wait.
  const during = service.get(cwd, id)
  assert.equal(during.status, 'active', 'AC-1: the task is still active while the result is saved')
  assert.equal(during.result?.summary, 'сохранённый промежуточный результат', 'AC-1: the result is persisted before completion')

  const fresh = createService({ file: '.dsh/taskboard.json' }, logger, { rootOf: () => 'chat-1' })
  const afterLoss = fresh.get(cwd, id)
  assert.equal(afterLoss.result?.summary, 'сохранённый промежуточный результат', 'AC-3: losing the wait keeps the already saved result')
  assert.equal(afterLoss.status, 'active', 'AC-3: the task status is unchanged by losing the wait')
}

assert.ok(!process.env.CASE_NEGATIVE_CONTROL, 'CASE_NEGATIVE_CONTROL: ' + process.env.CASE_NEGATIVE_CONTROL)
console.log(JSON.stringify({ ok: true, case: 'R-H53', saved: true, interrupted: true, survivedFreshRead: true }))
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({
    metrics: { passed: 1 },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    notes: 'R-H53: save persisted the intermediate result, interrupted wait returned it, fresh reader kept it',
  }))
}
