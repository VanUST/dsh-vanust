/*
PROOF: a re-delegated task resumes its specialist session instead of starting a second child
Behavior: a role row is busy only while it is active AND working ANOTHER task. When its
  currentTaskId is the task being delegated, the recorded session is reused: delegate_task sends
  the brief to that childId and starts no new child. A role row busy with a DIFFERENT task, a row
  created under another preset, and a row without a sessionId are all refused for reuse, so the
  fork those cases need stays. A caller that names no task (the scripts' own probes) keeps the
  old reading: an active row with a currentTaskId is busy.
  An attach also WRITES the contract of the call onto the row: the brief is rendered from the row,
  so an attach that wrote only status/role sent the previous brief and the child answered the
  previous work. Title, objective, acceptance, scope, non-scope and constraints of the call land
  in the row when the call states them, the board's criteria rule keeps the done flag of an
  unchanged criterion, and the child receives the call's text.
Fails when: a child that died without an ending event (measured 2026-12-02: BACKEND 65173473
  after a restart) leaves the row active with currentTaskId and the retried delegation starts a
  second child instead of continuing the first, or the busy-with-another-task fork disappears; or
  a delegate_task that names a taskId sends the row's old title/objective to the child.
Production path: plugins/orchestrator/orchestrator.mjs (canReuseAgent, reuseNoteFor, the childId
  decision in delegate_task, and the patch of the attach branch).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply, canReuseAgent, reuseNoteFor } from '../orchestrator.mjs'

const PRESET = 'backend'
const SAME_TASK = 'TASK-SAME'
const OTHER_TASK = 'TASK-OTHER'

const row = (overrides = {}) => ({
  role: 'BACKEND',
  label: 'BACKEND',
  preset: PRESET,
  sessionId: 'child-backend-1',
  status: 'active',
  currentTaskId: SAME_TASK,
  ...overrides,
})

test('a role working the same task reuses its recorded session; another task, another preset or no session does not', () => {
  assert.equal(canReuseAgent(row(), PRESET, SAME_TASK), true, 'the same task is a continuation of the same work')
  assert.equal(canReuseAgent(row({ currentTaskId: OTHER_TASK }), PRESET, SAME_TASK), false, 'another task keeps the socket for itself')
  assert.equal(canReuseAgent(row(), PRESET), false, 'a caller that names no task cannot prove it is the same one')
  assert.equal(canReuseAgent(row({ status: 'idle', currentTaskId: null }), PRESET, SAME_TASK), true, 'an idle row is free')
  assert.equal(canReuseAgent(row({ currentTaskId: null }), PRESET, SAME_TASK), true, 'an active row that names no task is free, as before')
  assert.equal(canReuseAgent(row({ sessionId: '' }), PRESET, SAME_TASK), false, 'a row with no session has nothing to reuse')
  assert.equal(canReuseAgent(row({ preset: 'research' }), PRESET, SAME_TASK), false, 'a session keeps the composition it was created with')
  assert.equal(canReuseAgent(undefined, PRESET, SAME_TASK), false, 'an unknown role has no session')
})

test('the reuse note is silent for the same task and names the other task it is running', () => {
  assert.equal(reuseNoteFor(row(), 'BACKEND', PRESET, SAME_TASK), undefined, 'a continuation needs no note')
  const note = reuseNoteFor(row({ currentTaskId: OTHER_TASK }), 'BACKEND', PRESET, SAME_TASK)
  assert.equal(typeof note, 'string')
  assert.match(note, new RegExp(OTHER_TASK), 'the note names the task the session is still running')
  assert.match(reuseNoteFor(row({ preset: 'research' }), 'BACKEND', PRESET, SAME_TASK) ?? '', /research composition/)
})

function harness({ agentRow, acceptance } = {}) {
  const calls = { create: [], startActivation: [], sendMessage: [], registerAgent: [], touchAgent: [], update: [] }
  const attached = {
    id: SAME_TASK,
    revision: 1,
    title: 'interrupted work',
    role: 'BACKEND',
    preset: PRESET,
    status: 'active',
    scope: [],
    nonScope: [],
    acceptance: acceptance ?? ['the result is measured'],
  }
  const taskboard = {
    create: (cwd, input) => {
      calls.create.push(input)
      return { id: 'task-new-' + calls.create.length, revision: 1, title: input.title, role: input.role, status: 'open', scope: [], nonScope: [], acceptance: [] }
    },
    agents: () => [],
    findAgent: () => agentRow,
    list: () => [attached],
    get: (cwd, id) => (id === SAME_TASK ? attached : undefined),
    update: (cwd, input) => {
      calls.update.push(input)
      const patch = input?.patch ?? {}
      const previous = (Array.isArray(attached.acceptance) ? attached.acceptance : [])
        .map((entry) => [typeof entry === 'string' ? entry : entry?.text, entry?.done === true])
      Object.assign(attached, patch)
      // The board's own criteria rule (plugins/taskboard/taskboard.mjs, acceptance()): a criterion
      // named by its text keeps the done flag it already had; a new text starts open.
      if (Array.isArray(patch.acceptance)) {
        const done = new Map(previous)
        attached.acceptance = patch.acceptance.map((entry) => ({
          text: typeof entry === 'string' ? entry : entry.text,
          done: typeof entry === 'string' ? done.get(entry) === true : entry.done === true,
        }))
      }
      attached.revision = 2
      return { ok: true, task: { ...attached } }
    },
    note: () => ({ ok: true }),
    registerAgent: (cwd, input) => {
      calls.registerAgent.push(input)
      return { ok: true }
    },
    touchAgent: (cwd, input) => {
      calls.touchAgent.push(input)
      return { ok: true }
    },
    linkChild: (cwd, input) => ({ ok: true, task: { id: input.id } }),
  }
  const services = new Map([['taskboard', taskboard]])
  const created = []
  const ctx = {
    logger: { warn() {}, info() {} },
    provide() {},
    effect(fn) { fn(); return () => {} },
    on(event, handler) { if (event === 'agent/created') created.push(handler) },
    get(name) { return services.get(name) },
    systemPrompt: { getSectionOrder: () => undefined, section() {} },
    tools: { register() {}, guard() {} },
    subagents: {
      getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }),
      async startActivation(spec) {
        calls.startActivation.push(spec)
        return { childId: 'proof-child-' + calls.startActivation.length }
      },
      async sendMessage(parent, childId, content) {
        calls.sendMessage.push({ childId, content })
      },
      interrupt() {},
    },
  }
  apply(ctx, {})
  const tools = new Map()
  const agent = {
    id: 'root-proof',
    session: { header: { id: 'root-proof', cwd: process.cwd(), agentPreset: 'orchestrator', delegationDepth: 0 } },
    ctx: {
      on() {},
      systemPrompt: { getSectionOrder: () => 100, section() {} },
      tools: { register: (definition) => tools.set(definition.name, definition), guard() {} },
    },
  }
  for (const handler of created) handler({ agent })
  const delegate = (args) => tools.get('delegate_task').execute({ ...args, cwd: process.cwd() }, { agent, signal: new AbortController().signal })
  return { calls, delegate, taskboard }
}

const attach = (overrides = {}) => ({
  taskId: SAME_TASK,
  title: 'interrupted work',
  role: 'BACKEND',
  objective: 'finish the interrupted work and prove it with the product',
  ...overrides,
})

test('re-delegating the interrupted task sends the brief to the recorded child and starts no second child', async () => {
  const { calls, delegate } = harness({ agentRow: row() })
  const result = await delegate(attach())
  assert.equal(result.reused, true, 'the recorded session carried the brief: ' + JSON.stringify(result).slice(0, 300))
  assert.equal(result.childId, 'child-backend-1', 'the child id is the one the row recorded')
  assert.equal(calls.startActivation.length, 0, 'no second child was started')
  assert.equal(calls.sendMessage.length, 1, 'exactly one brief went to the recorded session')
  assert.equal(calls.sendMessage[0].childId, 'child-backend-1')
  assert.match(String(calls.sendMessage[0].content?.[0]?.text ?? ''), /Task TASK-SAME: interrupted work/, 'the brief reached the child')
  assert.equal(calls.registerAgent.length, 0, 'a reused session is not registered again')
  assert.equal(calls.touchAgent.length, 1, 'the row is stamped with the task it now works')
  assert.equal(calls.touchAgent[0].taskId, SAME_TASK)
})

test('an attach writes the call\'s contract onto the row and briefs the child with it', async () => {
  const acceptance = [
    { text: 'the interrupted result is measured', done: true },
    { text: 'the old second check', done: false },
  ]
  const { calls, delegate, taskboard } = harness({ agentRow: row(), acceptance })
  const result = await delegate(attach({
    title: 'the new contract',
    objective: 'measure the new contract, not the interrupted work',
    acceptance: ['the interrupted result is measured', 'a new check on the new contract'],
  }))
  assert.equal(result.reused, true, 'the recorded session carried the brief: ' + JSON.stringify(result).slice(0, 300))

  const patch = calls.update[0]?.patch ?? {}
  assert.equal(patch.title, 'the new contract', 'the call title is written to the row')
  assert.equal(patch.objective, 'measure the new contract, not the interrupted work', 'the call objective is written to the row')
  assert.deepEqual(patch.acceptance, ['the interrupted result is measured', 'a new check on the new contract'], 'the call criteria are written to the row')

  const stored = taskboard.get(process.cwd(), SAME_TASK)
  assert.deepEqual(stored.acceptance, [
    { text: 'the interrupted result is measured', done: true },
    { text: 'a new check on the new contract', done: false },
  ], 'the done flag of the unchanged criterion survives the update')

  const brief = String(calls.sendMessage[0]?.content?.[0]?.text ?? '')
  assert.match(brief, /Task TASK-SAME: the new contract/, 'the child is briefed with the call title')
  assert.match(brief, /measure the new contract, not the interrupted work/, 'the child is briefed with the call objective')
  assert.doesNotMatch(brief, /finish the interrupted work/, 'the previous objective is not sent again')
  assert.match(brief, /- the interrupted result is measured/, 'the unchanged criterion is still in the brief')
  assert.match(brief, /- a new check on the new contract/, 'the new criterion is in the brief')
})

test('a role busy with another task still forks a new child and says why', async () => {
  const { calls, delegate } = harness({ agentRow: row({ currentTaskId: OTHER_TASK }) })
  const result = await delegate(attach())
  assert.equal(result.reused, false, 'the busy socket did not take the brief')
  assert.equal(result.childId, 'proof-child-1', 'a fresh child was started')
  assert.equal(calls.startActivation.length, 1)
  assert.equal(calls.sendMessage.length, 0, 'nothing was queued into the busy session')
  assert.equal(result.roleRecreated, true)
  assert.match(String(result.roleNote ?? ''), new RegExp(OTHER_TASK), 'the note names the task the old session is running')
})
