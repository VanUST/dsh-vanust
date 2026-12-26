/*
PROOF: task_wait returns on a change of ANY task on this chat's board, and it can be interrupted and carry a message.
Behavior: waitForTask ends on an AbortSignal with the current 'running' state labelled interrupted and
  leaves the child untouched; it also returns when a NEIGHBOUR task on the board changes (a status
  transition or a result appearing), naming the task and what changed, while the named task is still
  running and keeps its state/result/evidence shape. deliverWaitMessage sends the trimmed message to the child the ledger
  says is working and records it through the same note the taskboard writes, while an empty message
  and a task with no working child are named refusals that send nothing. On top of the earlier
  behaviour: one read returns the finished task with its result and evidence, a timeout is a state
  and not an error, and a run of board polls that bring nothing new is refused.
Fails when: an aborted wait hangs until its timeout, a neighbour change is missed until the named task
  settles or the timeout fires, an interruption is reported as a finished or
  stopped task, a message reaches no child or a different text, or a refused message still sends.
Production path: plugins/orchestrator/lib/child-wait.mjs (waitForTask, waitValue, deliverWaitMessage),
  the task_wait tool in plugins/orchestrator/orchestrator.mjs (exec.signal, args.message), and the
  delegation rule in ROOT_POLICY.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { deliverWaitMessage, waitForTask, taskOutcome, pollSeriesRefusal } from '../lib/child-wait.mjs'
import { ROOT_POLICY, WAIT_TOOL_NAME } from '../orchestrator.mjs'

const SOURCE = readFileSync(join(process.cwd(), 'plugins/orchestrator/orchestrator.mjs'), 'utf8')
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

const settled = {
  id: 'TASK-1',
  status: 'done',
  childSessionIds: ['child-a'],
  children: [{ sessionId: 'child-a', status: 'done' }],
  resultSummary: 'the change is in and the gate is green',
  resultEvidence: ['node scripts/check-documentation.mjs -> exit 0'],
}

const running = {
  id: 'TASK-2',
  status: 'active',
  childSessionIds: ['child-b'],
  children: [{ sessionId: 'child-b', status: 'active' }],
}

test('one call returns the finished task with the child result and evidence', async () => {
  let reads = 0
  const outcome = await waitForTask({ get: () => { reads += 1; return settled }, taskId: 'TASK-1', timeoutMs: 5000 })
  assert.equal(outcome.state, 'done')
  assert.equal(outcome.timedOut, false)
  assert.equal(outcome.result, 'the change is in and the gate is green')
  assert.deepEqual(outcome.evidence, ['node scripts/check-documentation.mjs -> exit 0'])
  assert.equal(outcome.polls, 1)
  assert.equal(reads, 1)
})

test('a timeout returns the current state instead of throwing', async () => {
  let clock = 0
  let reads = 0
  const outcome = await waitForTask({
    get: () => { reads += 1; return running },
    taskId: 'TASK-2',
    timeoutMs: 3000,
    pollMs: 1000,
    now: () => clock,
    sleep: async (ms) => { clock += ms },
  })
  assert.equal(outcome.state, 'running')
  assert.equal(outcome.timedOut, true)
  assert.equal(outcome.status, 'active')
  assert.equal(outcome.result, undefined)
  assert.ok(outcome.polls >= 2 && outcome.polls <= 4, 'the wait ticks, it does not spin: ' + outcome.polls)
  assert.ok(reads === outcome.polls)
})

/**
 * CW-AC-1/CW-AC-2 (REQ-355 R-1): the caller ends ITS wait; the child keeps working. The signal is
 * aborted ~100 ms into a wait whose timeout is 60 s - the call must return long before either the
 * poll or the timeout, and the task row must come back exactly as it went in.
 */
test('an interrupted wait returns the current state at once and leaves the child working', async () => {
  const controller = new AbortController()
  const startedAt = Date.now()
  const pending = waitForTask({ get: () => running, taskId: 'TASK-2', timeoutMs: 5000, pollMs: 1000, signal: controller.signal })
  setTimeout(() => controller.abort(), 100)
  const outcome = await pending
  const elapsedMs = Date.now() - startedAt
  assert.equal(outcome.state, 'running')
  assert.equal(outcome.timedOut, false)
  assert.equal(outcome.interrupted, true)
  assert.equal(outcome.status, 'active')
  assert.ok(elapsedMs < 1000, 'the wait ends on the signal, not on the poll or the timeout: ' + elapsedMs + ' ms')
  // THE CHILD IS NOT STOPPED BY THE WAIT: the same row comes back, its child still working.
  assert.equal(outcome.task, running)
  assert.deepEqual(outcome.children.running.map((entry) => entry.sessionId), ['child-b'])
})

test('a wait saves the last outcome and an interrupted wait returns the saved result', async () => {
  const controller = new AbortController()
  const withResult = { ...running, resultSummary: 'partial result already saved' }
  const saved = []
  const pending = waitForTask({ get: () => withResult, taskId: 'TASK-2', timeoutMs: 5000, pollMs: 1000, signal: controller.signal, save: async (value) => saved.push(value) })
  setTimeout(() => controller.abort(), 50)
  const outcome = await pending
  assert.equal(outcome.interrupted, true)
  assert.equal(outcome.result, 'partial result already saved')
  assert.equal(saved[0].result, 'partial result already saved')
  assert.equal(saved[0].status, 'active')
})

test('a wait whose signal is already aborted answers without sleeping, and the answer is lossless', async () => {
  const { waitValue } = await import('../lib/child-wait.mjs')
  const controller = new AbortController()
  controller.abort()
  let slept = 0
  let clock = 0
  const outcome = await waitForTask({
    get: () => running, taskId: 'TASK-2', timeoutMs: 5000, pollMs: 1000,
    signal: controller.signal, now: () => clock, sleep: async (ms) => { slept += 1; clock += ms },
  })
  assert.equal(slept, 0)
  assert.equal(outcome.interrupted, true)
  assert.equal(outcome.timedOut, false)
  const value = waitValue(outcome)
  assertLossless(value, 'interrupted')
  assert.equal(value.interrupted, true)
  assert.equal(value.state, 'running')
  assert.equal('result' in value, false, 'an interrupted wait has no result property')
})

/**
 * THE HARNESS TAKES THE TOOL RESULT AS LOSSLESS JSON: an `undefined` property makes the call fail
 * with "returned invalid output: value is not lossless JSON" (observed twice, seq 1898-1900 and
 * 2029-2030). The answer below is what task_wait hands the harness, so a property with no value
 * must be ABSENT, not present-and-undefined, at every level.
 */
const undefinedPaths = (value, path = '') => {
  if (value === undefined) return [path === '' ? '(root)' : path]
  if (value === null || typeof value !== 'object') return []
  const found = []
  for (const [key, entry] of Object.entries(value)) found.push(...undefinedPaths(entry, path === '' ? key : path + '.' + key))
  return found
}
const assertLossless = (value, label) => {
  assert.deepEqual(undefinedPaths(value), [], label + ': undefined at ' + undefinedPaths(value).join(', '))
  assert.deepEqual(JSON.parse(JSON.stringify(value)), value, label + ': the answer does not survive a JSON round-trip')
}

test('the wait answer is lossless JSON on a finished task and on a timeout', async () => {
  const { waitValue } = await import('../lib/child-wait.mjs')
  // THE PRE-FIX FORM ITSELF: the running outcome carried `result: undefined`, which is exactly the
  // property the harness rejects. This assertion fails on that shape and passes on the fix.
  let rawClock = 0
  const rawTimeout = await waitForTask({ get: () => running, taskId: 'TASK-2', timeoutMs: 3000, pollMs: 1000, now: () => rawClock, sleep: async (ms) => { rawClock += ms } })
  assertLossless(rawTimeout, 'raw timeout')
  const done = waitValue(await waitForTask({ get: () => settled, taskId: 'TASK-1', timeoutMs: 5000 }))
  assertLossless(done, 'done')
  assert.equal(done.result, 'the change is in and the gate is green')
  assert.deepEqual(done.evidence, ['node scripts/check-documentation.mjs -> exit 0'])
  let clock = 0
  const timedOut = waitValue(await waitForTask({
    get: () => running, taskId: 'TASK-2', timeoutMs: 3000, pollMs: 1000,
    now: () => clock, sleep: async (ms) => { clock += ms },
  }))
  assertLossless(timedOut, 'timeout')
  assert.equal(timedOut.timedOut, true)
  assert.equal(timedOut.state, 'running')
  assert.match(timedOut.note, /still running/)
  assert.equal('result' in timedOut, false, 'a running task has no result property at all')
})

test('the wait answer for a missing task is lossless too', async () => {
  const { waitValue } = await import('../lib/child-wait.mjs')
  assertLossless(waitValue(taskOutcome(undefined)), 'missing')
})

/**
 * CW-AC-3 (REQ-356 R-2): the message reaches the child the ledger says is working, with the text the
 * caller gave, and the same fact goes into the task history through the note the taskboard writes.
 */
test('a message is delivered to the working child and noted in the task history', async () => {
  const sent = []
  const noted = []
  // THE FIRST CHILD IS FINISHED: the message must follow the one that is working, not the first id.
  const mixed = {
    ...running,
    childSessionIds: ['child-a', 'child-b'],
    children: [{ sessionId: 'child-a', status: 'done' }, { sessionId: 'child-b', status: 'active' }],
  }
  const delivered = await deliverWaitMessage({
    task: mixed,
    message: 'add the failing case before the fix',
    send: async (sessionId, text) => { sent.push({ sessionId, text }) },
    note: async (sessionId, text) => { noted.push({ sessionId, text }); return { ok: true } },
  })
  assert.equal(delivered.ok, true)
  assert.equal(delivered.sessionId, 'child-b')
  assert.deepEqual(sent, [{ sessionId: 'child-b', text: 'add the failing case before the fix' }])
  assert.deepEqual(noted, [{ sessionId: 'child-b', text: 'add the failing case before the fix' }])
})

/**
 * CW-AC-4 (REQ-356 R-2): a refusal is named and does nothing - no send, no history write, no start.
 */
test('an empty message and a task without a working child are named refusals that send nothing', async () => {
  const sent = []
  const noted = []
  const send = async (sessionId, text) => { sent.push({ sessionId, text }) }
  const note = async (...args) => { noted.push(args); return { ok: true } }
  const empty = await deliverWaitMessage({ task: running, message: '   ', send, note })
  assert.deepEqual({ ok: empty.ok, code: empty.code }, { ok: false, code: 'message_required' })
  // The settled row's child is done, so nobody is working it.
  const noChild = await deliverWaitMessage({ task: settled, message: 'hello', send, note })
  assert.deepEqual({ ok: noChild.ok, code: noChild.code }, { ok: false, code: 'no_running_child' })
  assert.deepEqual(sent, [], 'a refused message is never sent')
  assert.deepEqual(noted, [], 'a refused message writes no history')
})

test('a finished row whose children settled but which is not closed still reads done', () => {
  const outcome = taskOutcome({ ...settled, status: 'active' })
  assert.equal(outcome.state, 'done')
  assert.equal(outcome.result, 'the change is in and the gate is green')
})

test('a run of board reads without a new result is refused (the ~20 polls of REQ-344)', () => {
  const observed = Array.from({ length: 20 }, () => ({ tool: 'task_list', newResult: false }))
  const refusal = pollSeriesRefusal(observed, 2)
  assert.notEqual(refusal, null)
  assert.match(refusal, /poll_series: 20 board read/)
  assert.match(refusal, /task_wait/)
})

test('the wait path is accepted: delegate, wait, done', () => {
  const steps = [{ tool: 'delegate_task' }, { tool: 'task_wait', newResult: true }]
  assert.equal(pollSeriesRefusal(steps, 2), null)
})

test('negative control expect-pre-fix accepts the poll series the change refuses', () => {
  if (control !== 'expect-pre-fix') return
  const observed = Array.from({ length: 20 }, () => ({ tool: 'task_list', newResult: false }))
  assert.equal(pollSeriesRefusal(observed, Number.POSITIVE_INFINITY), null)
})

test('the task_wait handler wires the save callback to taskboard.saveOutcome', async () => {
  const { readFileSync: read } = await import('node:fs')
  const source = read('plugins/orchestrator/lib/orch-apply-handlers.mjs', 'utf8')
  assert.match(source, /waitForTask\(\{[^}]*\bsave\b/s)
  assert.match(source, /taskboard\.saveOutcome\(cwd/)
})

test('the tool and the rule are in the orchestrator', () => {
  assert.equal(WAIT_TOOL_NAME, 'task_wait')
  assert.match(ROOT_POLICY, /do not poll the board/)
  assert.match(String(WAIT_TOOL_NAME), /task_wait/)
})

const neighbourActive = {
  id: 'TASK-3',
  status: 'active',
  childSessionIds: ['child-c'],
  children: [{ sessionId: 'child-c', status: 'active' }],
}
const neighbourDone = {
  ...neighbourActive,
  status: 'done',
  children: [{ sessionId: 'child-c', status: 'done' }],
  resultSummary: 'the neighbour finished',
  resultEvidence: ['node neighbour.mjs -> exit 0'],
}

test('a neighbour task finishing wakes the wait on another task and is named', async () => {
  let clock = 0
  let ticks = 0
  const outcome = await waitForTask({
    get: (id) => (id === 'TASK-2' ? running : id === 'TASK-3' ? (ticks >= 2 ? neighbourDone : neighbourActive) : undefined),
    list: () => { ticks += 1; return [running, ticks >= 2 ? neighbourDone : neighbourActive] },
    taskId: 'TASK-2',
    timeoutMs: 60000,
    pollMs: 1000,
    now: () => clock,
    sleep: async (ms) => { clock += ms },
  })
  assert.equal(outcome.state, 'running', 'the named task is still running')
  assert.equal(outcome.timedOut, false)
  assert.ok(Array.isArray(outcome.changed), 'the answer names the board change')
  assert.equal(outcome.changed.length, 1)
  assert.equal(outcome.changed[0].taskId, 'TASK-3')
  assert.equal(outcome.changed[0].statusFrom, 'active')
  assert.equal(outcome.changed[0].status, 'done')
  assert.equal(outcome.changed[0].resultAppeared, true)
  assert.ok(outcome.polls <= 3, 'the wait returns on the change, it does not run to the timeout: ' + outcome.polls)
})

test('a result appearing on a neighbour wakes the wait without a status change', async () => {
  let clock = 0
  let ticks = 0
  const withResult = { ...neighbourActive, resultSummary: 'partial result landed' }
  const outcome = await waitForTask({
    get: (id) => (id === 'TASK-2' ? running : id === 'TASK-3' ? (ticks >= 2 ? withResult : neighbourActive) : undefined),
    list: () => { ticks += 1; return [running, ticks >= 2 ? withResult : neighbourActive] },
    taskId: 'TASK-2',
    timeoutMs: 60000,
    pollMs: 1000,
    now: () => clock,
    sleep: async (ms) => { clock += ms },
  })
  assert.equal(outcome.state, 'running')
  assert.equal(outcome.timedOut, false)
  assert.equal(outcome.changed.length, 1)
  assert.equal(outcome.changed[0].taskId, 'TASK-3')
  assert.equal(outcome.changed[0].status, 'active')
  assert.equal(outcome.changed[0].resultAppeared, true)
})

test('a timeout with a quiet board returns the current state and no change', async () => {
  let clock = 0
  const outcome = await waitForTask({
    get: () => running,
    list: () => [running, neighbourActive],
    taskId: 'TASK-2',
    timeoutMs: 3000,
    pollMs: 1000,
    now: () => clock,
    sleep: async (ms) => { clock += ms },
  })
  assert.equal(outcome.state, 'running')
  assert.equal(outcome.timedOut, true)
  assert.equal(outcome.changed, undefined)
})
