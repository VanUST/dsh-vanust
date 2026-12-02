#!/usr/bin/env node
/*
PROOF: an interrupted task resumes the specialist session it was already running in, and a role
busy with ANOTHER task still gets a new child.
Behavior: a role row that is `active` with `currentTaskId` equal to the task being delegated is
  free for that task, so re-delegating the interrupted task sends the brief to the recorded child
  session and starts no second child; the row is stamped with that task. A role row that is
  `active` with a different `currentTaskId` keeps its socket: the delegation forks a new child,
  queues nothing into the busy session and the re-creation note names the other task. The public
  `canReuseAgent` answers the same two ways for the same task and for another task.
Fails when: the row's own task is treated as busy (the pre-fix reading: any active row with a
  currentTaskId is busy) so the interrupted task starts a second child instead of continuing its
  session, or the busy-with-another-task fork disappears (the second brief would land inside the
  first task's turn).
Oracle: REQ-340 (FR1) and DEC-OWNER-REUSE in docs/analysis/agent-session-reuse.json, sourced
  from the owner's words in its requestedSolution: after a restart a re-delegated interrupted
  task must continue its old session, not get a new subagent. The expected answers come from the
  requirement, not from the implementation.
Production path: plugins/orchestrator/orchestrator.mjs (delegate_task, canReuseAgent /
  busyTaskOf) driven through the registered delegate_task tool and the taskboard/subagent host
  services; the plugin's public exports canReuseAgent and apply are the only import surface.
Usage: node docs/cases/drivers/session-reuse-acceptance.mjs   (CASE_NEGATIVE_CONTROL flips one
  expectation so the driver must fail: the self-check of the check).
*/
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply, canReuseAgent } from '../../../plugins/orchestrator/orchestrator.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''
const PRESET = 'backend'
const SAME_TASK = 'TASK-SAME'
const OTHER_TASK = 'TASK-OTHER'

let failures = 0
const check = (ok, message) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + message)
  if (!ok) failures += 1
}

/** A role row as the taskboard keeps it; the same task is a continuation, another task is busy. */
const row = (currentTaskId) => ({
  role: 'BACKEND',
  label: 'BACKEND',
  preset: PRESET,
  sessionId: 'child-backend-1',
  status: 'active',
  currentTaskId,
})

/** One host over one workspace: the orchestrator on a taskboard/subagent stub, tools captured. */
function host(cwd, agentRow) {
  const calls = { create: [], startActivation: [], sendMessage: [], registerAgent: [], touchAgent: [] }
  const attached = {
    id: SAME_TASK,
    revision: 1,
    title: 'interrupted work',
    role: 'BACKEND',
    preset: PRESET,
    status: 'active',
    scope: [],
    nonScope: [],
    acceptance: [],
  }
  const taskboard = {
    create: (workspace, input) => {
      calls.create.push(input)
      return { id: `task-new-${calls.create.length}`, revision: 1, title: input.title, role: input.role, status: 'open', scope: [], nonScope: [], acceptance: [] }
    },
    agents: () => [],
    findAgent: () => agentRow,
    list: () => [attached],
    get: (workspace, id) => (id === SAME_TASK ? attached : undefined),
    update: (workspace, input) => ({ ok: true, task: { ...attached, ...input.patch, revision: 2 } }),
    note: () => ({ ok: true }),
    registerAgent: (workspace, input) => { calls.registerAgent.push(input); return { ok: true } },
    touchAgent: (workspace, input) => { calls.touchAgent.push(input); return { ok: true } },
    linkChild: (workspace, input) => ({ ok: true, task: { id: input.id } }),
  }
  const services = new Map([['taskboard', taskboard]])
  const created = []
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { services.set(name, service); return () => {} },
    effect(fn) { fn(); return () => {} },
    on(event, handler) { if (event === 'agent/created') created.push(handler) },
    get(name) { return services.get(name) },
    systemPrompt: { getSectionOrder: () => undefined, section() {} },
    tools: { register() {}, guard() {} },
    subagents: {
      getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }),
      async startActivation(spec) { calls.startActivation.push(spec); return { childId: `new-child-${calls.startActivation.length}` } },
      async sendMessage(parent, childId, content) { calls.sendMessage.push({ childId, content }) },
      interrupt() {},
    },
  }
  apply(ctx, {})
  const tools = new Map()
  const agent = {
    id: 'root-session-reuse-acceptance',
    session: { header: { id: 'root-session-reuse-acceptance', cwd, agentPreset: 'orchestrator', delegationDepth: 0 } },
    ctx: {
      on() {},
      systemPrompt: { getSectionOrder: () => 100, section() {} },
      tools: { register: (definition) => tools.set(definition.name, definition), guard() {} },
    },
  }
  for (const handler of created) handler({ agent })
  const delegate = async (args) => {
    const tool = tools.get('delegate_task')
    if (tool === undefined) return { ok: false, code: 'no_tool', message: 'delegate_task is not registered' }
    try {
      return await tool.execute({ ...args }, { agent, signal: new AbortController().signal })
    } catch (error) {
      return { ok: false, code: error?.code, message: error instanceof Error ? error.message : String(error) }
    }
  }
  return { calls, delegate }
}

const attach = (overrides = {}) => ({
  taskId: SAME_TASK,
  title: 'interrupted work',
  role: 'BACKEND',
  objective: 'finish the interrupted work and prove it with the product',
  ...overrides,
})

async function main() {
  const cwd = mkdtempSync(join(tmpdir(), 'session-reuse-acceptance-'))

  // ── FR1 criteria 1-2: the row's own task is free, another task is busy ─────
  const sameTaskFree = canReuseAgent(row(SAME_TASK), PRESET, SAME_TASK) === true
  check(sameTaskFree, 'canReuseAgent: an active row working the SAME task is reusable')
  const otherTaskBusy = canReuseAgent(row(OTHER_TASK), PRESET, SAME_TASK) === false
  check(otherTaskBusy, 'canReuseAgent: an active row working ANOTHER task is not reusable')

  // ── FR1 criterion 3: the interrupted task starts no second child ──────────
  const resumed = host(cwd, row(SAME_TASK))
  const resumedResult = await resumed.delegate(attach())
  const briefText = String(resumedResult?.childId === undefined ? '' : (resumed.calls.sendMessage[0]?.content?.[0]?.text ?? ''))
  check(resumedResult?.reused === true, `re-delegating the interrupted task reports the recorded session as reused (${String(resumedResult?.reused)})`)
  check(resumedResult?.childId === 'child-backend-1', `the brief goes to the child the row recorded (${String(resumedResult?.childId)})`)
  check(resumed.calls.startActivation.length === 0, `no second child is started (${resumed.calls.startActivation.length})`)
  check(resumed.calls.sendMessage.length === 1 && resumed.calls.sendMessage[0]?.childId === 'child-backend-1', `exactly one brief reaches the recorded session (${resumed.calls.sendMessage.length})`)
  check(new RegExp(`Task ${SAME_TASK}: interrupted work`).test(briefText), 'the brief that reached the session names the task')
  check(resumed.calls.registerAgent.length === 0, 'a reused session is not registered as a new child')
  check(resumed.calls.touchAgent.length === 1 && resumed.calls.touchAgent[0]?.taskId === SAME_TASK, `the row is stamped with the task it now works (${resumed.calls.touchAgent.length}/${String(resumed.calls.touchAgent[0]?.taskId)})`)

  // ── The busy-with-another-task fork stays ─────────────────────────────────
  const forked = host(cwd, row(OTHER_TASK))
  const forkedResult = await forked.delegate(attach())
  check(forkedResult?.reused === false, `a role busy with ANOTHER task does not take the brief (${String(forkedResult?.reused)})`)
  check(forked.calls.startActivation.length === 1, `a busy role gets a new child (${forked.calls.startActivation.length})`)
  check(forked.calls.sendMessage.length === 0, `nothing is queued into the busy session (${forked.calls.sendMessage.length})`)
  check(forkedResult?.roleRecreated === true, 'the result says the role was re-created')
  check(new RegExp(OTHER_TASK).test(String(forkedResult?.roleNote ?? '')), 'the re-creation note names the task the old session is working')

  // The driver's own control: with CASE_NEGATIVE_CONTROL set one expectation is deliberately
  // wrong, so the driver must fail. It proves the assertions above can fail at all.
  if (CONTROL !== '') check(resumed.calls.startActivation.length === 1, `negative control "${CONTROL}": a second child is expected (false on purpose)`)

  const summary = process.env.CASE_SUMMARY
  if (typeof summary === 'string' && summary !== '') {
    writeFileSync(summary, `${JSON.stringify({
      metrics: {
        sameTaskReusable: sameTaskFree ? 1 : 0,
        otherTaskBusy: otherTaskBusy ? 1 : 0,
        interruptedTaskReused: resumedResult?.reused === true ? 1 : 0,
        recordedChildUsed: resumedResult?.childId === 'child-backend-1' ? 1 : 0,
        secondChild: resumed.calls.startActivation.length,
        messagesToRecordedChild: resumed.calls.sendMessage.filter((entry) => entry.childId === 'child-backend-1').length,
        busyRoleNewChild: forked.calls.startActivation.length,
        busyRoleMessages: forked.calls.sendMessage.length,
        busyRoleNote: new RegExp(OTHER_TASK).test(String(forkedResult?.roleNote ?? '')) ? 1 : 0,
      },
      notes: `resumed child ${String(resumedResult?.childId)}; forked child ${String(forkedResult?.childId)}`,
    }, null, 2)}\n`)
  }

  console.log('')
  console.log(failures === 0 ? 'session reuse acceptance: PASS' : `session reuse acceptance: ${failures} check(s) failed`)
  process.exit(failures === 0 ? 0 : 1)
}

await main()
