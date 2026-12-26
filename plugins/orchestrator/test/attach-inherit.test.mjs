/*
PROOF: an attach inherits the task row's analysis binding, and legacyAttach cannot bypass a classed row.
Behavior: delegate_task with taskId and no changeClass/analysisId/requirementIds reads the row and passes
  its changeClass and reqIds to the analysis gate with resolveRequirementRecord; the row changeClass
  wins, and an explicit lighter class is refused attach_class_refused before the gate. legacyAttach:true
  is refused legacy_attach_refused for a row with changeClass other than L0/ops or non-empty reqIds,
  naming the row fields, and still attaches a row with no class and no reqIds.
Fails when: an attach demands analysisId again, drops the row requirements, lets an explicit L0/ops skip
  the gate for an L1/L2 row, lets legacyAttach skip a classed task, or refuses a pre-contour row.
Production path: plugins/orchestrator/lib/orch-delegate-phase-b.mjs (attach binding), plugins/analysis/lib/analysis-service-gates.mjs (gate).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../orchestrator.mjs'
import { createDelegateTask } from '../lib/orch-delegate-schema.mjs'
import { CHANGE_CLASSES } from '../lib/orch-policy.mjs'

function harness(row, gateReply) {
  const calls = { create: [], startActivation: [], gate: [] }
  const taskboard = {
    create: (cwd, input) => {
      calls.create.push(input)
      return { id: 'task-proof-' + calls.create.length, revision: 1, title: input.title, role: input.role, status: 'open', scope: [], nonScope: [], acceptance: [] }
    },
    agents: () => [],
    list: () => [],
    findAgent: () => undefined,
    get: () => row,
    update: (cwd, input) => ({ ok: true, task: { ...row, id: input.id, revision: 2, status: 'active', role: input.patch?.role ?? row.role } }),
    note: () => ({ ok: true }),
    registerAgent: () => ({ ok: true }),
    linkChild: (cwd, input) => ({ ok: true, task: { id: input.id } }),
  }
  const analysis = {
    linkTask: () => ({ ok: true }),
    gate: (cwd, input) => {
      calls.gate.push(input)
      return gateReply !== undefined ? gateReply : { ok: true, class: input.changeClass ?? 'L1', analysisRequired: true, initiative: 'record', rev: 1, requirements: (input.requirementIds ?? []).map((id) => ({ id })) }
    },
  }
  const services = new Map([['taskboard', taskboard], ['analysis', analysis]])
  const created = []
  const ctx = {
    logger: { warn() {}, info() {} },
    provide() {},
    effect(fn) { fn(); return () => {} },
    on(event, handler) { if (event === 'agent/created') created.push(handler) },
    get: (name) => services.get(name),
    systemPrompt: { getSectionOrder: () => undefined, section() {} },
    tools: { register() {}, guard() {} },
    subagents: {
      getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }),
      async startActivation() {
        const childId = 'proof-child-' + calls.startActivation.length
        calls.startActivation.push(childId)
        return { childId }
      },
      async sendMessage() {},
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
  return { calls, delegate }
}

const row = (overrides = {}) => ({
  id: 'task-existing', revision: 1, title: 'attached row', role: 'BACKEND', status: 'open',
  scope: [], nonScope: [], acceptance: ['the result is measured'],
  ...overrides,
})
const base = (overrides = {}) => ({
  acceptance: ['the result is measured by a command'], title: 'proof attach', role: 'BACKEND',
  objective: 'continue the existing task', ...overrides,
})

test('an attach inherits the row changeClass and reqIds and lets the gate resolve the record', async () => {
  const { calls, delegate } = harness(row({ id: 'task-classed', changeClass: 'L1', reqIds: ['R-1'] }))
  const result = await delegate(base({ taskId: 'task-classed' }))
  assert.notEqual(result?.ok, false, JSON.stringify(result))
  assert.equal(calls.startActivation.length, 1)
  assert.equal(calls.gate.length, 1)
  assert.equal(calls.gate[0].changeClass, 'L1')
  assert.deepEqual(calls.gate[0].requirementIds, ['R-1'])
  assert.equal(calls.gate[0].initiative, '')
  assert.equal(calls.gate[0].resolveRequirementRecord, true)
})

test('the row changeClass wins over an explicit class on an attach', async () => {
  const { calls, delegate } = harness(row({ id: 'task-classed', changeClass: 'L1', reqIds: ['R-1'] }))
  const result = await delegate(base({ taskId: 'task-classed', changeClass: 'L2', requirementIds: ['R-EXPLICIT'] }))
  assert.notEqual(result?.ok, false, JSON.stringify(result))
  assert.equal(calls.gate[0].changeClass, 'L1')
  assert.deepEqual(calls.gate[0].requirementIds, ['R-EXPLICIT'])
})

test('an attach refuses an explicit lighter class and never lets L0 or ops skip the gate for an L2 row', async () => {
  for (const explicit of ['L0', 'ops']) {
    const { calls, delegate } = harness(row({ id: 'task-l2', changeClass: 'L2', reqIds: ['R-2'] }))
    const result = await delegate(base({ taskId: 'task-l2', changeClass: explicit }))
    assert.equal(result?.ok, false, explicit + ' must be refused: ' + JSON.stringify(result))
    assert.equal(result?.code, 'attach_class_refused')
    assert.match(String(result?.message), /changeClass L2/)
    assert.match(String(result?.message), new RegExp(explicit))
    assert.equal(calls.gate.length, 0, explicit + ' must not reach the gate')
    assert.equal(calls.startActivation.length, 0, explicit + ' starts no child')
  }
})

test('legacyAttach is refused for a classed or requirement-carrying row and names why', async () => {
  const classed = harness(row({ id: 'task-classed', changeClass: 'L1', reqIds: ['R-1'] }))
  const refused = await classed.delegate(base({ taskId: 'task-classed', legacyAttach: true }))
  assert.equal(refused?.ok, false)
  assert.equal(refused?.code, 'legacy_attach_refused')
  assert.match(String(refused?.message), /changeClass L1/)
  assert.match(String(refused?.message), /R-1/)
  assert.equal(classed.calls.gate.length, 0)
  assert.equal(classed.calls.startActivation.length, 0)
  const required = harness(row({ id: 'task-required', reqIds: ['R-2'] }))
  const reqRefused = await required.delegate(base({ taskId: 'task-required', legacyAttach: true }))
  assert.equal(reqRefused?.ok, false)
  assert.equal(reqRefused?.code, 'legacy_attach_refused')
  assert.match(String(reqRefused?.message), /R-2/)
})

test('delegate_task changeClass enum is CHANGE_CLASSES and includes ops', () => {
  const changeClass = createDelegateTask({}).parameters.properties.changeClass
  assert.deepEqual(changeClass.enum, [...CHANGE_CLASSES])
  assert.equal(changeClass.enum.includes('ops'), true)
  assert.match(changeClass.description, /ops/)
})

test('legacyAttach still attaches a row with no class and no reqIds, or an L0/ops row', async () => {
  for (const overrides of [{}, { changeClass: 'L0' }, { changeClass: 'ops' }]) {
    const { calls, delegate } = harness(row({ id: 'task-legacy', ...overrides }))
    const result = await delegate(base({ taskId: 'task-legacy', legacyAttach: true }))
    assert.notEqual(result?.ok, false, JSON.stringify(result))
    assert.equal(calls.startActivation.length, 1)
    assert.equal(calls.gate[0].legacyAttach, true)
  }
})
