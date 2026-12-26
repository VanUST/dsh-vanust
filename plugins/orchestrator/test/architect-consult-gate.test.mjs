/*
PROOF: a delegation that changes architecture, data or a contract does not start without the
  architect's decision in the Analysis Record - the declared flag or a scope-derived L2 signal
Behavior: delegate_task refuses with `architect_consult_required` and a message naming what to
  record (an ARCH- entry in decisions[], with components, invariants, checks and rollback) when
  architectureImpact is true OR the scope touches a contract/data/architecture path, whether
  changeClass is L2, L1 or omitted; the same delegation passes when the decision is there; a
  single local file (L0) without flag or derived signal delegates; the root policy states the rule.
Fails when: the gate lets an unconsulted architectural change through - declared or derived - the
  refusal loses the code or the message that says what to write, a legal local edit is blocked,
  or the policy says nothing about the rule.
Production path: plugins/orchestrator/orchestrator.mjs - architectConsultation and the check in
  the delegate_task execute body after the analysis gate; the root policy bullet (DEC-002).
Control: CASE_NEGATIVE_CONTROL=expect-pre-fix asserts the pre-fix source has no such gate.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import * as plugin from '../orchestrator.mjs'

const { apply } = plugin
const architectConsultation = plugin.architectConsultation
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

test('negative control expect-pre-fix has no architect gate', () => {
  if (control !== 'expect-pre-fix') return
  assert.equal(plugin.architectConsultation, undefined)
})

/**
 * A harness with the two services delegate_task reads: the board (records the create and the
 * child activation) and the analysis service. `gate` answers the way the real one does for the
 * classes this test uses; `read` returns the record this case sets up.
 */
function harness({ decisions = [] } = {}) {
  const calls = { create: [], startActivation: [] }
  const taskboard = {
    create: (cwd, input) => {
      calls.create.push(input)
      return { id: `task-gate-${calls.create.length}`, revision: 1, title: input.title, role: input.role, status: 'open', scope: [], nonScope: [], acceptance: [] }
    },
    agents: () => [],
    list: () => [],
    get: () => undefined,
    update: (cwd, input) => ({ ok: true, task: { id: input.id, revision: 2 } }),
    note: () => ({ ok: true }),
    registerAgent: () => ({ ok: true }),
    linkChild: () => ({ ok: true }),
  }
  const analysis = {
    gate: (cwd, input) => {
      if (input.changeClass === 'L0') return { ok: true, class: 'L0', analysisRequired: false }
      // The real gate answers "L1" when changeClass is omitted (plugins/analysis/store.mjs, effective).
      const klass = input.changeClass ?? 'L1'
      if (klass !== 'L1' && klass !== 'L2') return { ok: false, code: 'analysis_required', message: 'changeClass must be L0, L1 or L2' }
      if (String(input.initiative ?? '') === '') return { ok: false, code: 'analysis_required', message: `an ${klass} delegation needs analysisId` }
      return {
        ok: true,
        class: klass,
        analysisRequired: true,
        initiative: String(input.initiative),
        rev: 3,
        requirements: (input.requirementIds ?? []).map((id) => ({ id, status: 'planned' })),
      }
    },
    read: (cwd, input) => ({ ok: true, exists: true, initiative: input.initiative, record: { id: input.initiative, rev: 3, decisions } }),
    linkTask: () => ({ ok: true, rev: 4 }),
  }
  const services = new Map([['taskboard', taskboard], ['analysis', analysis]])
  const created = []
  const ctx = {
    logger: { warn() {}, info() {} },
    provide() {},
    effect(fn) {
      fn()
      return () => {}
    },
    on(event, handler) {
      if (event === 'agent/created') created.push(handler)
    },
    get(name) {
      return services.get(name)
    },
    systemPrompt: { getSectionOrder: () => undefined, section() {} },
    tools: { register() {}, guard() {} },
    subagents: {
      getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }),
      async startActivation() {
        const childId = `gate-child-${calls.startActivation.length}`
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
    id: 'root-gate',
    session: { header: { id: 'root-gate', cwd: process.cwd(), agentPreset: 'orchestrator', delegationDepth: 0 } },
    ctx: {
      on() {},
      systemPrompt: { getSectionOrder: () => 100, section() {} },
      tools: { register: (definition) => tools.set(definition.name, definition), guard() {} },
    },
  }
  for (const handler of created) handler({ agent })
  const delegate = (args) => tools.get('delegate_task').execute({ ...args }, { agent, signal: new AbortController().signal })
  return { calls, delegate, tools }
}

const base = (overrides = {}) => ({
  acceptance: ['the result is measured by a command'],
  title: 'architectural change',
  role: 'BACKEND',
  objective: 'change the contract',
  analysisId: 'architect-gate-and-plan-view',
  requirementIds: ['R1'],
  ...overrides,
})

test('architectConsultation is exported and finds an ARCH- decision', () => {
  assert.equal(typeof architectConsultation, 'function', 'architectConsultation is exported')
  const service = { read: () => ({ ok: true, exists: true, record: { decisions: [{ id: 'D-1' }, { id: 'arch-2', decision: 'x', requirementIds: ['R1'] }] } }) }
  assert.deepEqual(architectConsultation(service, '.', 'any', ['R1']), { ok: true, decisionId: 'arch-2' })
  // THE PREFIX IS NOT THE LINK: an ARCH- decision for another requirement settles other work.
  const foreign = architectConsultation(service, '.', 'any', ['R2'])
  assert.equal(foreign.ok, false)
  assert.equal(foreign.code, 'architect_consult_required')
  assert.match(String(foreign.message), /R2/)
})

test('an L2 change with architectureImpact and no ARCH- decision is refused before a task exists', async () => {
  const { calls, delegate } = harness({ decisions: [{ id: 'D-1', decision: 'a local choice', rationale: 'cheap' }] })
  const result = await delegate(base({ changeClass: 'L2', architectureImpact: true }))
  assert.equal(result?.ok, false)
  assert.equal(result?.code, 'architect_consult_required')
  assert.match(String(result.message), /ARCH-/)
  assert.match(String(result.message), /decisions\[\]/)
  assert.match(String(result.message), /components and invariants/)
  assert.match(String(result.message), /rollback/)
  assert.equal(calls.create.length, 0, 'no task row is written for a refused delegation')
  assert.equal(calls.startActivation.length, 0, 'no child is started for a refused delegation')
})

test('the same L2 change passes when the record carries the architect decision', async () => {
  const { calls, delegate } = harness({ decisions: [{ id: 'ARCH-1', decision: 'one seam, no second store', rationale: 'the ledger is the source', alternatives: ['a second store'], requirementIds: ['R1'] }] })
  const result = await delegate(base({ changeClass: 'L2', architectureImpact: true }))
  assert.notEqual(result?.ok, false, JSON.stringify(result))
  assert.equal(calls.create.length, 1)
  assert.equal(calls.startActivation.length, 1)
})

test('a scope touching a contract/data/architecture path consults without the flag; a local edit does not', async () => {
  const derived = harness({ decisions: [] })
  const refused = await derived.delegate(base({ changeClass: 'L2', scope: ['docs/ARCHITECTURE.md'] }))
  assert.equal(refused?.ok, false, 'a derived architectural scope was not refused')
  assert.equal(refused?.code, 'architect_consult_required')
  assert.equal(derived.calls.create.length, 0)
  const local = harness({ decisions: [] })
  assert.notEqual((await local.delegate(base({ changeClass: 'L0', scope: ['plugins/orchestrator/lib/orch-policy.mjs'] })))?.ok, false, 'a local edit without flag or derived signal consults')
  const plain = harness({ decisions: [] })
  assert.notEqual((await plain.delegate(base({ changeClass: 'L2', scope: ['plugins/orchestrator/lib/orch-policy.mjs'] })))?.ok, false, 'a non-architectural scope needs no architect decision')
})

test('the declared flag still consults: an omitted or low changeClass with architectureImpact is refused', async () => {
  // G1 keeps the declared flag as a trigger beside the scope-derived signal (the old flag-only rule
  // was replaced, not dropped).
  const unclassified = harness({ decisions: [] })
  const noClass = await unclassified.delegate(base({ architectureImpact: true }))
  assert.equal(noClass?.ok, false, 'a flagged delegation without changeClass was not refused')
  assert.equal(noClass?.code, 'architect_consult_required')
  assert.equal(unclassified.calls.create.length, 0, 'no task row is written for a refused delegation')
  assert.equal(unclassified.calls.startActivation.length, 0, 'no child is started for a refused delegation')

  const impactL1 = harness({ decisions: [] })
  const l1 = await impactL1.delegate(base({ changeClass: 'L1', architectureImpact: true }))
  assert.equal(l1?.ok, false, 'a flagged L1 delegation was not refused')
  assert.equal(l1?.code, 'architect_consult_required')

  // The same flag with the decision recorded passes, whatever the class says.
  const consulted = harness({ decisions: [{ id: 'ARCH-7', decision: 'keep the seam', rationale: 'measured', requirementIds: ['R1'] }] })
  const passed = await consulted.delegate(base({ architectureImpact: true }))
  assert.notEqual(passed?.ok, false, JSON.stringify(passed))
  assert.equal(consulted.calls.create.length, 1)
  assert.equal(consulted.calls.startActivation.length, 1)
})

test('the root policy states the rule before any refusal', () => {
  assert.match(plugin.ROOT_POLICY, /architect_consult_required/)
  assert.match(plugin.ROOT_POLICY, /An architecture change is consulted before it starts/)
})

test('a real Analysis Record read by the real store refuses without an ARCH- decision and passes with one', async () => {
  const { createService } = await import(pathToFileURL(join(process.cwd(), 'plugins', 'analysis', 'store.mjs')).href)
  const cwd = mkdtempSync(join(tmpdir(), 'architect-gate-'))
  try {
    const service = createService({}, { warn() {} })
    const initiative = 'architect-gate-and-plan-view'
    const human = { what: 'fixture record', why: 'the gate needs a ready record', status: 'in progress', fromYou: 'none' }
    const requirement = (id) => ({ id, kind: 'FR', text: 'The change keeps the seam.', acceptance: ['a measured check'], capability: 'The owner can delegate the change.', status: 'unverified', criteria: [{ id: 'AC-' + id, text: 'checked' }] })
    const made = service.upsert(cwd, { initiative, human, patch: {
      title: 'Architect gate', requestedSolution: 'one gate', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'delegate', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'seam', responsibility: 'gate', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      sizing: { class: 'L2', reasons: ['one seam'] }, requirements: [requirement('R1'), requirement('R2')],
      trace: [{ requirementId: 'R1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }, { requirementId: 'R2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
      status: 'ready',
    } })
    assert.equal(made.ok, true, JSON.stringify(made))
    assert.equal(service.gate(cwd, { changeClass: 'L2', initiative, requirementIds: ['R1'], architectureImpact: true, role: 'BACKEND', preset: 'backend' }).ok, true, 'the temp record must be ready')
    const refused = architectConsultation(service, cwd, initiative, ['R1'])
    assert.equal(refused.ok, false)
    assert.equal(refused.code, 'architect_consult_required')
    // An ARCH- decision that names ANOTHER requirement of the same record is not this delegation's.
    const foreign = await service.upsert(cwd, { initiative, expectedRev: made.rev, human, patch: { decisions: [{ id: 'ARCH-1', decision: 'another requirement', rationale: 'other work', requirementIds: ['R2'] }] } })
    assert.equal(foreign.ok, true, JSON.stringify(foreign))
    assert.equal(architectConsultation(service, cwd, initiative, ['R1']).ok, false, 'an ARCH- decision for another requirement passed this delegation')
    const passed = await service.upsert(cwd, { initiative, expectedRev: foreign.rev, human, patch: { decisions: [{ id: 'ARCH-1', decision: 'the gate reads the record it already gates', rationale: 'one place, no new field', alternatives: ['a second config file'], requirementIds: ['R1'] }] } })
    assert.equal(passed.ok, true, JSON.stringify(passed))
    assert.deepEqual(architectConsultation(service, cwd, initiative, ['R1']), { ok: true, decisionId: 'ARCH-1' })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

