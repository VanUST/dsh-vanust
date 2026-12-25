/*
CASE R-H53 live task_wait (REQ-109 AC-1..AC-3): the task_wait TOOL itself saves the child's result
and last state before completion, an interrupted wait returns the saved result, and a fresh reader
after the wait is gone still sees it.
Inputs: the real taskboard and orchestrator plugins mounted in a temporary workspace; an active task
with a linked running child and an intermediate result written through the taskboard service.
Oracle (REQ-109 AC-1..AC-3): while the child is still running, task_wait persists the result and the
observed active state (outcome_saved in the task timeline, lastState.status active); aborting the
call returns interrupted with the saved result; a new service instance still reads the result.
Fails when: task_wait ignores/omits the save callback (nothing persisted while the child runs), the
interrupted call loses the result, or the result exists only in the wait's memory.
*/
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply as applyTaskboard } from '../../../plugins/taskboard/taskboard.mjs'
import { apply as applyOrchestrator } from '../../../plugins/orchestrator/orchestrator.mjs'

const HUMAN = { what: 'проверка живого ожидания', why: 'нужен результат до завершения', status: 'открыто', fromYou: 'ничего' }
const CHAT = 'root-live-wait'
const INTERMEDIATE = 'промежуточный результат во время task_wait'

function mount() {
  const workspace = mkdtempSync(join(tmpdir(), 'h13-r53-live-'))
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
  return { workspace, service, agent, waitTool: tools.get('task_wait') }
}

const { workspace, service, agent, waitTool } = mount()
assert.equal(typeof waitTool?.execute, 'function', 'the orchestrator registered the task_wait tool')

const created = service.create(workspace, { human: HUMAN, title: 'Живое ожидание результата', role: 'BACKEND', preset: 'backend', chatId: CHAT })
assert.equal(created?.ok !== false && typeof created?.id === 'string', true, 'the task was created: ' + JSON.stringify(created).slice(0, 300))
const id = created.id
assert.equal(service.linkChild(workspace, { id, sessionId: 'child-live', label: 'BACKEND', role: 'BACKEND', chatId: CHAT })?.ok, true, 'the running child is linked')

// The child's intermediate result is on the active row before completion.
const before = service.get(workspace, id)
assert.equal(before?.status, 'active', 'the task is active while the child runs')
const written = service.update(workspace, { id, expectedRevision: before.revision, patch: { result: { summary: INTERMEDIATE } } })
assert.ok(written?.ok !== false, 'the intermediate result was written to the active row: ' + JSON.stringify(written).slice(0, 300))
const beforeWait = service.get(workspace, id)
const outcomeSavesBefore = (beforeWait?.timeline ?? []).filter((entry) => entry?.kind === 'outcome_saved').length
assert.equal(beforeWait?.lastState, undefined, 'no lastState was saved before the wait started')

// The live wait is interrupted while the child is still working.
const controller = new AbortController()
const pending = waitTool.execute({ taskId: id, timeoutSeconds: 5 }, { agent, signal: controller.signal })
setTimeout(() => controller.abort(), 60)
const outcome = await pending

// AC-2: the interrupted wait returns the last saved result and stays labelled interrupted.
assert.equal(outcome?.interrupted, true, 'AC-2: the interrupted task_wait is marked interrupted: ' + JSON.stringify(outcome))
assert.equal(outcome?.state, 'running', 'AC-2: the task was still running when the wait was interrupted')
assert.equal(outcome?.result, INTERMEDIATE, 'AC-2: the interrupted wait returns the saved result')

// AC-1: task_wait itself persisted the outcome while the child was still running.
const during = service.get(workspace, id)
assert.equal(during?.status, 'active', 'AC-1: the task is still active while the result is saved')
assert.equal(during?.result?.summary, INTERMEDIATE, 'AC-1: the result is on the task before completion')
const outcomeSavesAfter = (during?.timeline ?? []).filter((entry) => entry?.kind === 'outcome_saved').length
assert.ok(outcomeSavesAfter > outcomeSavesBefore, 'AC-1: the live task_wait wrote an outcome_saved event before completion')
assert.equal(during?.lastState?.status, 'active', 'AC-1: the live task_wait saved the last observed active state')

// AC-3: a fresh board reader after the wait is lost still reads the saved result and state.
{
  const registry = new Map()
  const ctx = {
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    provide(name, value) { registry.set(name, value); return value },
    get(name) { return registry.get(name) },
    on() { return () => {} },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
    systemPrompt: { section() { return () => {} }, getSectionOrder() { return 120 } },
  }
  ctx.root = ctx
  applyTaskboard(ctx, { file: '.dsh/taskboard.json', linksFile: join(workspace, 'links.json'), lockWaitMs: 2000, maxRows: 0 })
  const reader = registry.get('taskboard')
  const afterLoss = reader.get(workspace, id)
  assert.equal(afterLoss?.result?.summary, INTERMEDIATE, 'AC-3: losing the wait keeps the saved result')
  assert.equal(afterLoss?.status, 'active', 'AC-3: the task status is unchanged by losing the wait')
  assert.equal(afterLoss?.lastState?.status, 'active', 'AC-3: losing the wait keeps the saved last state')
}

assert.ok(!process.env.CASE_NEGATIVE_CONTROL, 'CASE_NEGATIVE_CONTROL: ' + process.env.CASE_NEGATIVE_CONTROL)
console.log(JSON.stringify({ ok: true, case: 'R-H53-live-task-wait', savedBeforeCompletion: true, interruptedKeptResult: true, survivedFreshRead: true }))
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({
    metrics: { passed: 1 },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    notes: 'R-H53 live task_wait: handler save persisted the intermediate result and lastState, interrupted wait returned it, fresh reader kept it',
  }))
}
