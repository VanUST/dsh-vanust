/*
PROOF: task_wait wakes on a change of ANY task on this chat's board (R-WAIT AC-1): a neighbour task
whose child settles while the wait is on another task makes the wait return at once, naming which
task changed and how; the named task still returns its result when it finishes, and a timeout returns
the current state without stopping a running child.
Behavior: mounts the real taskboard and orchestrator plugins in a temporary workspace, takes the
  task_wait tool the orchestrator registers on agent/created, starts a wait on a running named task,
  and settles a neighbour task's child while the wait polls; then closes the named task and waits on
  it, and finally waits on a slow task until the timeout fires.
Fails when: the wait ignores a neighbour task that changes on the board and only returns when the
  named task settles or the timeout fires, fails to name the changed task, loses the finished named
  task's result, or a timeout stops/errors instead of returning the current state.
Production path: task_wait in plugins/orchestrator/orchestrator.mjs (registered on agent/created) and
  plugins/orchestrator/lib/child-wait.mjs (waitForTask, waitValue); the taskboard service is the real
  plugins/taskboard/taskboard.mjs. Oracle: R-WAIT AC-1 (REQ-017) and the task statement that a named
  task still returns its result and a timeout returns the state without stopping a child.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply as applyTaskboard } from '../plugins/taskboard/taskboard.mjs'
import { apply as applyOrchestrator } from '../plugins/orchestrator/orchestrator.mjs'

const HUMAN = { what: 'проверка ожидания', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const CHAT = 'root-1'

function mount() {
  const workspace = mkdtempSync(join(tmpdir(), 'acceptance-task-wait-'))
  mkdirSync(join(workspace, '.dsh'), { recursive: true })
  const registry = new Map()
  const bus = new Map()
  const tools = new Map()
  const ctx = {
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    provide(name, value) { registry.set(name, value); return value },
    get(name) { return registry.get(name) },
    on(name, fn) { const list = bus.get(name) ?? []; list.push(fn); bus.set(name, list); return () => {} },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} } },
    commands: { register() { return () => {} } },
    systemPrompt: { section() { return () => {} }, getSectionOrder() { return 120 } },
  }
  ctx.root = ctx
  applyTaskboard(ctx, { file: '.dsh/taskboard.json', linksFile: join(workspace, 'links.json'), lockWaitMs: 2000, maxRows: 0 })
  applyOrchestrator(ctx, { promptSections: false })
  const service = registry.get('taskboard')
  const agent = {
    id: CHAT,
    session: { id: CHAT, header: { id: CHAT, cwd: workspace, agentPreset: 'orchestrator' } },
    ctx: {
      tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard() { return () => {} } },
      on() { return () => {} },
      systemPrompt: { section() { return () => {} } },
    },
  }
  for (const fn of bus.get('agent/created') ?? []) fn({ agent })
  const waitTool = tools.get('task_wait')
  return { workspace, service, agent, waitTool }
}

const flag = (value) => (value ? 1 : 0)

// --- the run: observe the wait through the registered task_wait tool -------------------------
const { workspace, service, agent, waitTool } = mount()
assert.equal(typeof waitTool?.execute, 'function', 'the orchestrator did not register task_wait')
const exec = { agent, signal: new AbortController().signal }

const named = service.create(workspace, { human: HUMAN, title: 'Named slow task', role: 'BACKEND', preset: 'backend', chatId: CHAT })
service.linkChild(workspace, { id: named.id, sessionId: 'child-named', label: 'BACKEND', role: 'BACKEND', chatId: CHAT })
const neighbour = service.create(workspace, { human: HUMAN, title: 'Neighbour task', role: 'BACKEND', preset: 'backend', chatId: CHAT })
service.linkChild(workspace, { id: neighbour.id, sessionId: 'child-neighbour', label: 'BACKEND', role: 'BACKEND', chatId: CHAT })

const wakeStartedAt = Date.now()
setTimeout(() => { service.childEnded('child-neighbour', { stopReason: 'completed', lastAssistantMessage: [{ type: 'text', text: 'done' }] }) }, 400)
const woke = await waitTool.execute({ taskId: named.id, timeoutSeconds: 5 }, exec)
const wakeElapsedMs = Date.now() - wakeStartedAt
const changed = Array.isArray(woke?.changed) ? woke.changed : []
const neighbourChange = changed.find((entry) => entry?.taskId === neighbour.id)

// --- the named task finishes with a result; the wait returns it ------------------------------
service.childEnded('child-named', { stopReason: 'completed', lastAssistantMessage: [{ type: 'text', text: 'done' }] })
const reviewRow = service.get(workspace, named.id)
const summary = 'the change is in and the gate is green'
const evidence = ['node --test tests/acceptance-task-wait.test.mjs -> exit 0']
const closed = service.close(workspace, {
  id: named.id,
  expectedRevision: reviewRow.revision,
  result: { summary, evidence },
  chatId: CHAT,
  parentSessionId: CHAT,
  actor: 'orchestrator',
})
const finished = await waitTool.execute({ taskId: named.id, timeoutSeconds: 3 }, exec)

// --- a timeout returns the state and does not stop the child ----------------------------------
const slow = service.create(workspace, { human: HUMAN, title: 'Slow task', role: 'BACKEND', preset: 'backend', chatId: CHAT })
service.linkChild(workspace, { id: slow.id, sessionId: 'child-slow', label: 'BACKEND', role: 'BACKEND', chatId: CHAT })
const timeoutStartedAt = Date.now()
const timedOut = await waitTool.execute({ taskId: slow.id, timeoutSeconds: 1 }, exec)
const timeoutElapsedMs = Date.now() - timeoutStartedAt
const slowAfter = service.get(workspace, slow.id)
const slowChild = (slowAfter?.children ?? []).find((entry) => entry?.sessionId === 'child-slow')

const metrics = {
  neighbour_woke_before_timeout: flag(woke?.timedOut === false && neighbourChange !== undefined),
  changed_names_neighbour: flag(neighbourChange?.taskId === neighbour.id && neighbourChange?.status === 'review' && neighbourChange?.statusFrom === 'active'),
  changed_count_includes_named: flag(changed.some((entry) => entry?.taskId === named.id)),
  wake_elapsed_ms: wakeElapsedMs,
  named_wait_state_done: flag(finished?.state === 'done'),
  named_wait_returns_result: flag(finished?.result === summary),
  named_wait_evidence_count: Array.isArray(finished?.evidence) ? finished.evidence.length : -1,
  named_close_ok: flag(closed?.ok === true),
  timeout_returns_state: flag(timedOut?.timedOut === true && timedOut?.state === 'running' && typeof timedOut?.note === 'string'),
  timeout_keeps_child_active: flag(slowChild?.status === 'active' && slowAfter?.status === 'active'),
  timeout_elapsed_ms: timeoutElapsedMs,
}

const summaryJson = {
  metrics,
  hashes: {},
  artifacts: [],
  coveredCriterionIds: ['AC-1'],
  notes: `changed=${JSON.stringify(changed)}; named result=${JSON.stringify(finished?.result)}; named evidence=${JSON.stringify(finished?.evidence)}`,
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summaryJson, null, 2)}\n`)

test('a finishing neighbour task wakes task_wait and is named in changed', () => {
  assert.equal(metrics.neighbour_woke_before_timeout, 1,
    `the wait did not return on the neighbour's change before its timeout: ${JSON.stringify(woke)}`)
  assert.equal(metrics.changed_names_neighbour, 1,
    `changed does not name the neighbour and its transition: ${JSON.stringify(changed)}`)
  assert.equal(metrics.changed_count_includes_named, 0, `the named task was reported as changed while it was still running: ${JSON.stringify(changed)}`)
  assert.ok(wakeElapsedMs < 4000, `the wait woke only near its 5 s timeout: ${wakeElapsedMs} ms`)
})

test('a finished named task returns its result', () => {
  assert.equal(metrics.named_close_ok, 1, `the taskboard refused the close: ${JSON.stringify(closed)}`)
  assert.equal(metrics.named_wait_state_done, 1, `the wait did not report the named task done: ${JSON.stringify(finished)}`)
  assert.equal(metrics.named_wait_returns_result, 1, `the wait did not return the task result: ${JSON.stringify(finished)}`)
})

test('a timeout returns the current state and does not stop the child', () => {
  assert.equal(metrics.timeout_returns_state, 1, `the timeout did not return the running state with its note: ${JSON.stringify(timedOut)}`)
  assert.equal(metrics.timeout_keeps_child_active, 1, `the child or task was stopped by the timeout: ${JSON.stringify(slowAfter?.children)} status=${slowAfter?.status}`)
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
