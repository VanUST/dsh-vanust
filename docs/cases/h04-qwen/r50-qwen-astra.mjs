/*
CASE R-H50 (H04, ARCH-H-22): the architect falls back between qwen-plus/qwen4-max high and
openai-codex/gpt-6.3-astra xhigh, keeps one session, still switches orchestrator/architect,
and never presents an unavailable model as a successful answer.
Inputs: the public role-model plugin, orchestrator route/delegate_task, taskboard tools and the
panel switch helper; the LLM is an isolated fake route fixture (never the live :3080 bridge).
Oracle (REQ R-H50 AC-1..AC-4, ARCH-H-22):
  AC-1 Qwen unavailable -> Astra xhigh; Astra unavailable -> qwen4-max high;
  AC-2 model change keeps the same architect session, changes its model and architect row;
  AC-3 the orchestrator/architect switch and ask/reply still work after the change;
  AC-4 an unavailable model is refused, not reported as success, and the chosen model with
       the cause of the switch is visible to the owner.
Fails when: the router keeps a dead route, drops to deepseek instead of the counterpart, wakes
an old architect session without switching its model, loses the switch, or hides the fallback.
*/
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply as applyRoleModel } from '../../../plugins/role-model/role-model.mjs'
import { delegationRoute } from '../../../plugins/orchestrator/lib/orch-route.mjs'
import { apply as applyOrchestrator } from '../../../plugins/orchestrator/orchestrator.mjs'
import { apply as applyTaskboard } from '../../../plugins/taskboard/taskboard.mjs'

assert.equal(process.env.CASE_NEGATIVE_CONTROL ?? '', '', 'CASE_NEGATIVE_CONTROL: ' + (process.env.CASE_NEGATIVE_CONTROL ?? ''))

const QWEN = { provider: 'qwen-plus', model: 'qwen4-max', reasoningEffort: 'high' }
const ASTRA = { provider: 'openai-codex', model: 'gpt-6.3-astra', reasoningEffort: 'xhigh' }
const DEFAULTS = { provider: 'deepseek-official', model: 'deepseek-flash' }
const DEPLOYED = { architect: { ...QWEN, fallback: { ...ASTRA } } }
const SYMMETRIC = { architect: { ...ASTRA, fallback: { ...QWEN } } }

const okStream = () => (async function* () { yield { type: 'finish', reason: { kind: 'stop' } } })()
const failStream = (message) => (async function* () {
  yield { type: 'finish', reason: { kind: 'error', failure: { message } } }
})()

function fakeLlm(answers) {
  return {
    stream(options) {
      const key = `${options.provider}/${options.model}`
      const answer = answers[key] ?? 'ok'
      return answer === 'ok' ? okStream() : failStream(answer)
    },
  }
}

function mountRoleModel({ roles, credentials, llm }) {
  const services = new Map()
  const warnings = []
  const listeners = new Map()
  const ctx = {
    logger: { warn: (line) => warnings.push(String(line)), info() {} },
    provide(name, value) { services.set(name, value); return value },
    effect(fn) { fn(); return () => {} },
    on(event, handler) {
      if (!listeners.has(event)) listeners.set(event, [])
      listeners.get(event).push(handler)
      return () => {}
    },
    get(name) {
      if (name === 'credentials') return credentials
      if (name === 'llm') return llm
      return services.get(name)
    },
  }
  applyRoleModel(ctx, { roles })
  const emit = async (event, ...args) => {
    for (const handler of listeners.get(event) ?? []) await handler(...args)
  }
  return { ctx, services, warnings, emit, roleModel: services.get('roleModel') }
}

function makeAgent(sessionId, route) {
  let current = { ...route }
  const selections = []
  const agent = {
    id: sessionId,
    session: {
      id: sessionId,
      header: { cwd: process.cwd(), agentPreset: 'architect', parentSession: 'root-proof', origin: 'subagent' },
      // A sleeping architect already sent a request on its previous model.
      requestHeader: () => ({ config: { ...route } }),
    },
    model: {
      current: () => current,
      select: (next) => { selections.push({ ...next }); current = { ...next } },
    },
  }
  return { agent, selections, current: () => current }
}

// ---------- AC-1: header-auth Qwen is not "unavailable" for lack of a credential record ----------
{
  const mounted = mountRoleModel({
    roles: DEPLOYED,
    credentials: { describeRecord: async () => ({ configured: false }) },
  })
  const started = await mounted.roleModel.startRouteFor('architect')
  assert.equal(started.provider, 'qwen-plus', 'AC-1: Qwen stays the architect route although it uses the bridge header, not a credential record')
  assert.equal(started.model, 'qwen4-max', 'AC-1: the chosen Qwen model is qwen4-max')
  assert.equal(started.reasoningEffort, 'high', 'AC-1: the Qwen route carries effort high')
  assert.equal(started.source, 'role-rule', 'AC-1: the route is the rule, not a fallback')

  const sleeping = makeAgent('arch-288', ASTRA)
  await mounted.emit('agent/created', { agent: sleeping.agent })
  assert.deepEqual(sleeping.selections, [QWEN], 'AC-2: waking the same architect session selects qwen4-max high on that session')
  assert.equal(sleeping.agent.session.id, 'arch-288', 'AC-2: the session id is unchanged')
}

// ---------- AC-1 + AC-4: Qwen fails its probe -> Astra xhigh, cause visible ----------
{
  const mounted = mountRoleModel({
    roles: DEPLOYED,
    llm: fakeLlm({ 'qwen-plus/qwen4-max': '401 unauthorized: token expired', 'openai-codex/gpt-6.3-astra': 'ok' }),
  })
  const route = await delegationRoute(mounted.ctx, {}, DEFAULTS, 'architect')
  assert.equal(route.provider, 'openai-codex', 'AC-1: unavailable Qwen selects Astra')
  assert.equal(route.model, 'gpt-6.3-astra', 'AC-1: unavailable Qwen selects gpt-6.3-astra')
  assert.equal(route.reasoningEffort, 'xhigh', 'AC-1: the Astra fallback runs at effort xhigh')
  assert.equal(route.source, 'role-fallback', 'AC-4: the owner is told the route is a fallback')
  assert.equal(route.cause, 'provider-unavailable', 'AC-4: the switch names its cause')
  assert.deepEqual(route.from, { provider: 'qwen-plus', model: 'qwen4-max' }, 'AC-4: the owner sees which model was unavailable')
  assert.equal(mounted.warnings.some((line) => /qwen-plus\/qwen4-max failed its probe/.test(line) && /continues on openai-codex\/gpt-6\.3-astra/.test(line)), true, 'AC-4: the fallback and its reason are logged for the owner')

  // AC-2: a model change of the existing architect session keeps that session and changes its model.
  const slept = makeAgent('arch-288', ASTRA)
  await mounted.emit('agent/created', { agent: slept.agent })
  assert.deepEqual(slept.selections, [QWEN], 'AC-2: the existing session switches to the current owner route instead of staying on the old model')
}

// ---------- AC-1: Astra fails its probe -> qwen4-max high ----------
{
  const mounted = mountRoleModel({
    roles: SYMMETRIC,
    llm: fakeLlm({ 'openai-codex/gpt-6.3-astra': 'access denied', 'qwen-plus/qwen4-max': 'ok' }),
  })
  const route = await delegationRoute(mounted.ctx, {}, DEFAULTS, 'architect')
  assert.equal(route.provider, 'qwen-plus', 'AC-1: unavailable Astra selects Qwen')
  assert.equal(route.model, 'qwen4-max', 'AC-1: unavailable Astra selects qwen4-max')
  assert.equal(route.reasoningEffort, 'high', 'AC-1: the Qwen fallback runs at effort high')
  assert.equal(route.source, 'role-fallback', 'AC-4: the Qwen fallback is named as a fallback')
  assert.equal(route.cause, 'provider-unavailable', 'AC-4: the Qwen fallback names its cause')
  assert.deepEqual(route.from, { provider: 'openai-codex', model: 'gpt-6.3-astra' }, 'AC-4: the owner sees which model was unavailable')
  assert.notEqual(route.provider, 'deepseek-official', 'AC-1: the architect never falls back to deepseek-flash')
}

// ---------- AC-4: both models unavailable is refused, not reported as success ----------
{
  const mounted = mountRoleModel({
    roles: DEPLOYED,
    llm: fakeLlm({ 'qwen-plus/qwen4-max': '401 unauthorized', 'openai-codex/gpt-6.3-astra': '403 forbidden' }),
  })
  let caught
  try {
    caught = await delegationRoute(mounted.ctx, {}, DEFAULTS, 'architect')
  } catch (error) {
    caught = error
  }
  assert.ok(caught instanceof Error, 'AC-4: an unavailable architect route is refused, not returned as a working route')
  assert.equal(caught.code, 'architect_unavailable', 'AC-4: the refusal is named architect_unavailable')
  assert.match(caught.message, /no substitute model or child was started/i, 'AC-4: the refusal says no substitute was started')
  assert.equal(mounted.warnings.some((line) => /continues on/.test(line)), false, 'AC-4: no fallback success is logged when both routes failed')
}

// ---------- role-model request-error does not claim the failed turn succeeded ----------
{
  const mounted = mountRoleModel({ roles: DEPLOYED, llm: fakeLlm({}) })
  const agent = makeAgent('arch-288', QWEN)
  let nextCalled = false
  await mounted.emit('agent/request-error', {
    agent: agent.agent,
    provider: 'qwen-plus',
    failure: { code: 'PI_AI_ERROR', message: 'provider unavailable' },
  }, () => { nextCalled = true })
  assert.equal(nextCalled, true, 'AC-4: the failed turn ends with the provider error, it is not swallowed as success')
  assert.deepEqual(agent.selections, [ASTRA], 'AC-1: the next turn is selected on Astra xhigh')
  assert.equal(mounted.warnings.some((line) => /current turn fails with the provider's error/.test(line) && /provider-unavailable/.test(line)), true, 'AC-4: the switch and its cause are told to the owner')
}

// ---------- orchestrator delegate_task: same session, model changed, no new child ----------
function makeDelegateHarness({ roleModel }) {
  const calls = { select: [], startActivation: [], sendMessage: [], registerAgent: [], touchAgent: [], update: [] }
  const architectRow = {
    role: 'ARCHITECT', label: 'ARCHITECT', preset: 'architect', sessionId: 'arch-288',
    chatSessionId: 'root-proof', status: 'idle', currentTaskId: null,
    route: { ...ASTRA }, generation: 1, messages: [],
  }
  const task = {
    id: 'task-r50', revision: 1, title: 'Wake the existing Qwen architect', role: 'ARCHITECT',
    preset: 'architect', status: 'open', chatId: 'root-proof', parentSessionId: 'root-proof',
    objective: 'Continue an existing architect task', scope: [], nonScope: [],
    acceptance: ['the existing architect session runs qwen4-max high'], reqIds: [], criteria: [],
  }
  const taskboard = {
    create: () => { throw new Error('an attach must not create a second task') },
    agents: () => [architectRow],
    findAgent: (_cwd, role, chatId) => (String(role).toLowerCase() === 'architect' && chatId === 'root-proof' ? architectRow : undefined),
    list: () => [task],
    get: (_cwd, id) => (id === task.id ? task : undefined),
    update: (_cwd, input) => {
      calls.update.push(input)
      Object.assign(task, input.patch ?? {})
      task.revision += 1
      return { ok: true, task: { ...task } }
    },
    note: () => ({ ok: true }),
    registerAgent: (_cwd, input) => { calls.registerAgent.push(input); return { ok: true } },
    touchAgent: (_cwd, input) => { calls.touchAgent.push(input); return { ok: true } },
    linkChild: (_cwd, input) => { calls.linkChild = input; return { ok: true, task: { ...task } } },
  }
  const live = makeAgent('arch-288', ASTRA)
  const agents = new Map([['arch-288', live.agent]])
  const services = new Map([['taskboard', taskboard], ['roleModel', roleModel], ['agents', { get: (id) => agents.get(id) }]])
  const handlers = []
  const ctx = {
    logger: { warn() {}, info() {} },
    provide() {},
    effect(fn) { fn(); return () => {} },
    on(event, handler) { if (event === 'agent/created') handlers.push(handler) },
    get(name) { return services.get(name) },
    systemPrompt: { getSectionOrder: () => undefined, section() {} },
    tools: { register() {}, guard() {} },
    subagents: {
      getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }),
      async startActivation(spec) {
        calls.startActivation.push(spec)
        return { childId: 'new-child-' + calls.startActivation.length }
      },
      async sendMessage(parent, childId, content) { calls.sendMessage.push({ childId, content }) },
      interrupt() {},
    },
  }
  applyOrchestrator(ctx, {})
  const tools = new Map()
  const root = {
    id: 'root-proof',
    session: { header: { id: 'root-proof', cwd: process.cwd(), agentPreset: 'orchestrator', delegationDepth: 0 } },
    ctx: {
      on() {},
      systemPrompt: { getSectionOrder: () => 100, section() {} },
      tools: { register: (definition) => tools.set(definition.name, definition), guard() {} },
    },
  }
  for (const handler of handlers) handler({ agent: root })
  const delegate = (args) => tools.get('delegate_task').execute({ ...args, cwd: process.cwd() }, { agent: root, signal: new AbortController().signal })
  return { calls, delegate, live, taskboard, architectRow }
}

{
  const mounted = mountRoleModel({ roles: DEPLOYED, llm: fakeLlm({}) })
  const harness = makeDelegateHarness({ roleModel: mounted.roleModel })
  const result = await harness.delegate({
    taskId: 'task-r50',
    title: 'Wake the existing Qwen architect',
    role: 'ARCHITECT',
    preset: 'architect',
    objective: 'Continue the existing architect work on the current owner model',
  })
  assert.notEqual(result?.ok, false, 'AC-2: delegation to the existing architect succeeds: ' + JSON.stringify(result).slice(0, 300))
  assert.equal(result.childId, 'arch-288', 'AC-2: the same architect session id continues')
  assert.equal(result.reused, true, 'AC-2: the recorded architect session was reused')
  assert.equal(harness.calls.startActivation.length, 0, 'AC-2: no new session/child was created')
  assert.equal(harness.calls.sendMessage.length, 1, 'AC-2: the brief went to the existing session once')
  assert.equal(harness.calls.sendMessage[0].childId, 'arch-288', 'AC-2: the brief reached the existing session')
  assert.deepEqual(harness.live.selections, [QWEN], 'AC-2: the existing session selected qwen4-max high before the brief')
  assert.deepEqual(harness.live.current(), QWEN, 'AC-2: the session now runs qwen4-max high')
  assert.equal(harness.live.agent.session.id, 'arch-288', 'AC-2: the session id stayed the same')
  assert.equal(result.route.model, 'qwen4-max', 'AC-4: the delegation result names the chosen model')
  assert.equal(result.route.source, 'role-rule', 'AC-4: the delegation result names where the route came from')
}

// ---------- AC-3: orchestrator/architect switch and ask still work after the model change ----------
{
  const panel = await (async () => {
    class Component { constructor(props) { this.props = props } }
    const React = {
      createElement: () => null, useEffect() {}, useState: (value) => [typeof value === 'function' ? value() : value, () => {}],
      useMemo: (fn) => fn(), useRef: (value) => ({ current: value }), useCallback: (fn) => fn, Component,
    }
    globalThis.require = (id) => {
      if (id === 'react') return React
      throw new Error('missing module ' + id)
    }
    return await import('../../../plugins/project-state-panel/src/page.mjs')
  })()
  assert.equal(typeof panel.architectSwitchPair, 'function', 'AC-3: the panel exposes the orchestrator/architect switch')
  const rows = [{ role: 'ARCHITECT', preset: 'architect', sessionId: 'arch-288', chatSessionId: 'root-proof', route: QWEN }]
  const toArchitect = panel.architectSwitchPair('root-proof', rows)
  assert.equal(toArchitect?.target, 'arch-288', 'AC-3: from the orchestrator chat the switch opens the same architect session')
  const toOrchestrator = panel.architectSwitchPair('arch-288', rows)
  assert.equal(toOrchestrator?.target, 'root-proof', 'AC-3: from the architect session the switch returns to the orchestrator chat')
  assert.match(String(toArchitect?.label ?? ''), /архитектор/i, 'AC-3: the switch names the architect side for the owner')
  assert.match(String(toOrchestrator?.label ?? ''), /оркестратор/i, 'AC-3: the switch names the orchestrator side for the owner')

  const BRIEF = {
    question: 'Which option should the change take?', version: 'brief v1 / requirement version 2',
    options: ['keep the current contract', 'change the contract'], links: ['docs/ARCHITECTURE.md'],
    expectedResult: 'the owner accepted option A', boundaries: 'only the named file',
    doNotDuplicate: 'do not restate the plan section', negativeExample: 'a new architect session',
    check: 'node docs/cases/h04-qwen/r50-qwen-astra.mjs', returnConditions: 'return an answer',
  }
  const SNAPSHOT = { questionRev: 4, initiative: 'init-1', analysisRev: 7, planRevisions: [1, 2], workHash: 'work-1' }
  const dir = mkdtempSync(join(tmpdir(), 'r50-qwen-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const registry = new Map()
  const tools = new Map()
  const commands = new Map()
  const sent = []
  const owner = { id: 'root-proof', session: { id: 'root-proof', header: { cwd: dir, agentPreset: 'orchestrator', origin: 'root' } } }
  const architect = {
    id: 'arch-288',
    session: { id: 'arch-288', header: { cwd: dir, parentSession: 'root-proof', agentPreset: 'architect', origin: 'subagent' } },
    model: { current: () => ({ ...QWEN }) },
  }
  const agents = new Map([['root-proof', owner], ['arch-288', architect]])
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, value) { registry.set(name, value); return value },
    effect(fn) { fn(); return () => {} },
    on() { return () => {} },
    get(name) {
      if (name === 'agents') return { get: (id) => agents.get(id) }
      if (name === 'roleModel') return { primaryRouteFor: (preset) => (preset === 'architect' ? { ...QWEN } : null) }
      if (name === 'subagents') return { sendMessage: async (...args) => { sent.push(args); return { ok: true } } }
      if (name === 'credentials') return { describeRecord: async () => ({ configured: false }) }
      return undefined
    },
    tools: { register(tool) { if (typeof tool?.name === 'string') tools.set(tool.name, tool); return () => {} } },
    commands: { register(cmd) { if (typeof cmd?.name === 'string') commands.set(cmd.name, cmd); return () => {} } },
  }
  applyTaskboard(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'taskboard.links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  const added = service.registerAgent(dir, {
    role: 'ARCHITECT', label: 'ARCHITECT', sessionId: 'arch-288', preset: 'architect',
    chatSessionId: 'root-proof', generation: 1, messages: [], route: QWEN,
  })
  assert.notEqual(added?.ok, false, 'AC-3: the architect is assigned to the chat: ' + JSON.stringify(added))
  const ask = tools.get('ask')
  assert.ok(ask, 'AC-3: the ask tool is registered')
  const asked = await ask.execute({ messageId: 'm-r50', text: 'Продолжи работу после смены модели', brief: BRIEF, snapshot: SNAPSHOT }, {
    agent: owner,
    signal: new AbortController().signal,
  })
  assert.equal(asked?.ok, true, 'AC-3: after the model change the orchestrator still asks the same architect: ' + JSON.stringify(asked).slice(0, 300))
  assert.equal(sent.length, 1, 'AC-3: the question is delivered once')
  assert.equal(sent[0][1], 'arch-288', 'AC-3: the question goes to the same architect session')
  const row = service.findAgent(dir, 'ARCHITECT', 'root-proof')
  assert.equal(row?.sessionId, 'arch-288', 'AC-3: the architect row still points at the same session')
  assert.equal(row?.chatSessionId, 'root-proof', 'AC-3: the architect row still belongs to the same chat')
}

console.log(JSON.stringify({ ok: true, case: 'R-H50', covered: ['AC-1', 'AC-2', 'AC-3', 'AC-4'], qwen: QWEN, astra: ASTRA }))
if (process.env.CASE_SUMMARY) {
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({
    metrics: { passed: 1 },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4'],
    notes: 'R-H50: Qwen↔Astra fallback with effort high/xhigh, same session model switch, architect switch and ask still work, unavailable model refused with visible cause',
  }))
}
