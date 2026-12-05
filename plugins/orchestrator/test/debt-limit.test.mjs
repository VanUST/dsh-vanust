/*
PROOF: evidence debt refuses a new L1/L2 delegation before any row or child exists
Behavior: delegate_task reads debt(cwd) from the analysis service while the Analysis Record's
  count is over its threshold and the latest traced closure proved none, and refuses a NEW L1/L2
  task with debt_limit naming the three oldest requirements and the two exits (prove, or defer
  with a reason). An attach (taskId), TESTER, CRITIC and the read-only presets (research,
  reviewer, critic, gatherer) pass. An explicit debtWaiver {reason, by:"human"} removes the
  refusal and appends the waiver to the state journal; a waiver without a reason or from an agent
  is refused as debt_waiver_invalid and starts nothing. A composition without the analysis
  service skips the gate.
Fails when: a refused delegation creates a row or starts a child, the list is not the three
  oldest, the gate requires a literal 10 instead of the answer's threshold, a checker or an
  attach is blocked, or a waiver is accepted without the journal entry.
Production path: plugins/orchestrator/orchestrator.mjs (delegate_task, the debt_limit gate) over
  plugins/analysis/store.mjs (debt) and the ccProjectState waiver journal.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../orchestrator.mjs'

const BASE_DEBT = {
  ok: true,
  count: 11,
  threshold: 10,
  items: [
    { initiative: 'alpha', requirementId: 'FR1', text: 'oldest one', createdAt: '2026-01-01T00:00:00.000Z' },
    { initiative: 'alpha', requirementId: 'FR2', text: 'second one', createdAt: '2026-01-02T00:00:00.000Z' },
    { initiative: 'beta', requirementId: 'FR1', text: 'third one', createdAt: '2026-01-03T00:00:00.000Z' },
    { initiative: 'beta', requirementId: 'FR2', text: 'fourth one', createdAt: '2026-01-04T00:00:00.000Z' },
  ],
  lastTracedClosure: { taskId: 'TASK-CLOSED', initiative: 'alpha', requirementId: 'FR9', at: '2026-03-01T00:00:00.000Z', proved: false },
}

function harness({ debt = BASE_DEBT, withAnalysis = true, withState = true, rows = [] } = {}) {
  const calls = { create: [], startActivation: [], journal: [] }
  const taskboard = {
    create: (cwd, input) => {
      calls.create.push(input)
      return { id: 'task-new-' + calls.create.length, revision: 1, title: input.title, role: input.role, status: 'open', scope: [], nonScope: [], acceptance: [] }
    },
    agents: () => [],
    findAgent: () => undefined,
    list: () => rows,
    get: (cwd, id) => ({ id, revision: 1, title: 'attached row', role: 'BACKEND', preset: 'backend', status: 'open', scope: [], nonScope: [], acceptance: ['the result is measured'] }),
    update: (cwd, input) => ({ ok: true, task: { id: input.id, revision: 2, title: 'attached row', role: 'BACKEND', preset: 'backend', status: 'active', scope: [], nonScope: [], acceptance: [] } }),
    note: () => ({ ok: true }),
    registerAgent: () => ({ ok: true }),
    linkChild: (cwd, input) => ({ ok: true, task: { id: input.id } }),
  }
  const state = {
    journal: async (cwd, event) => {
      calls.journal.push({ cwd, event })
      return { ok: true, seq: 1 }
    },
  }
  const analysis = {
    gate: () => ({ ok: true, class: 'L1', analysisRequired: false }),
    debt: () => debt,
  }
  const services = new Map([['taskboard', taskboard]])
  if (withState) services.set('ccProjectState', state)
  if (withAnalysis) services.set('analysis', analysis)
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

const base = (overrides = {}) => ({
  acceptance: ['the result is measured by a command'],
  title: 'next change',
  role: 'BACKEND',
  objective: 'make the next change and prove it with the product',
  changeClass: 'L1',
  ...overrides,
})

test('an L1 delegation over the debt is refused with debt_limit and creates nothing', async () => {
  const { calls, delegate } = harness()
  await assert.rejects(
    () => delegate(base()),
    (error) => {
      const message = String(error.message)
      assert.match(message, /debt_limit/)
      assert.match(message, /11 requirements are still planned/)
      assert.match(message, /threshold of 10/)
      assert.match(message, /alpha\/FR1: oldest one/)
      assert.match(message, /beta\/FR1: third one/)
      assert.doesNotMatch(message, /fourth one/, 'the refusal names only the three oldest')
      assert.match(message, /prove one with its evidence/)
      assert.match(message, /defer it with a reason/)
      assert.match(message, /TESTER, CRITIC and the read-only presets pass/)
      return true
    },
  )
  assert.equal(calls.create.length, 0, 'a refused delegation creates no task row')
  assert.equal(calls.startActivation.length, 0, 'a refused delegation starts no child')
})

test('attach, TESTER, CRITIC and the read-only presets always pass the debt gate', async () => {
  for (const role of ['TESTER', 'CRITIC', 'RESEARCH', 'REVIEWER', 'GATHERER']) {
    const { calls, delegate } = harness()
    const result = await delegate(base({ role }))
    assert.notEqual(result?.ok, false, role + ' must pass the debt gate')
    assert.equal(calls.startActivation.length, 1, role + ' starts its child')
  }
  const attach = harness()
  const attached = await attach.delegate(base({ taskId: 'TASK-OPEN' }))
  assert.notEqual(attached?.ok, false, 'an attach adds no new work and is allowed')
  assert.equal(attach.calls.create.length, 0, 'an attach creates no task row')
  assert.equal(attach.calls.startActivation.length, 1)
})

test('L0, debt at the threshold and a proved latest closure pass; no analysis service skips the gate', async () => {
  assert.notEqual((await harness().delegate(base({ changeClass: 'L0' })))?.ok, false, 'L0 is not a new L1/L2 task')
  const atThreshold = harness({ debt: { ...BASE_DEBT, count: 10, items: [] } })
  assert.notEqual((await atThreshold.delegate(base()))?.ok, false, '10 is not MORE than the threshold')
  const proved = harness({ debt: { ...BASE_DEBT, lastTracedClosure: { ...BASE_DEBT.lastTracedClosure, proved: true } } })
  assert.notEqual((await proved.delegate(base()))?.ok, false, 'a proved latest closure lifts the refusal')
  const noAnalysis = harness({ withAnalysis: false })
  assert.notEqual((await noAnalysis.delegate(base()))?.ok, false, 'a composition without the analysis service has no debt gate')
})

test('the owner waiver removes the refusal and is written to the journal as a human decision', async () => {
  const { calls, delegate } = harness()
  const result = await delegate(base({ debtWaiver: { reason: 'ship the release first', by: 'human' } }))
  assert.notEqual(result?.ok, false, 'the waiver lets the task through')
  assert.equal(calls.create.length, 1)
  assert.equal(calls.startActivation.length, 1)
  assert.equal(calls.journal.length, 1, 'the waiver is one journal entry')
  assert.equal(calls.journal[0].event.code, 'debt_limit')
  assert.equal(calls.journal[0].event.reason, 'ship the release first')
  assert.equal(calls.journal[0].event.by, 'human')
  assert.equal(calls.journal[0].event.count, 11)
  assert.equal(calls.journal[0].event.threshold, 10)
})

test('a malformed waiver is refused before a row exists; a waiver without the state journal writes nothing', async () => {
  const emptyReason = harness()
  const refused = await emptyReason.delegate(base({ debtWaiver: { reason: '   ', by: 'human' } }))
  assert.equal(refused?.ok, false)
  assert.equal(refused?.code, 'debt_waiver_invalid')
  assert.equal(emptyReason.calls.create.length, 0)

  const noJournal = harness({ withState: false })
  const unrecorded = await noJournal.delegate(base({ debtWaiver: { reason: 'ship it', by: 'human' } }))
  assert.equal(unrecorded?.ok, false)
  assert.equal(unrecorded?.code, 'debt_waiver_unrecorded')
  assert.equal(noJournal.calls.create.length, 0, 'a waiver that cannot be recorded does not start work')
})
