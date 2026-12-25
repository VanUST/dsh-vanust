/*
PURPOSE   R-H42 on the public delegate_task path: before dependent work the orchestrator records
          the premise review (location, owner, code, defects, boundary conflict, next-change cost),
          refuses a false premise back to the same architect and allows the corrected one.
INPUTS    Temporary taskboard/analysis harness and delegate_task with a premises group.
OUTPUTS   exit 0 with ok true; exit 1 at the first missing premise-review behaviour.
*/
import assert from 'node:assert/strict'
import * as plugin from '../../../plugins/orchestrator/orchestrator.mjs'

function harness() {
  const calls = { create: [], start: [] }
  const taskboard = {
    create: (cwd, input) => { calls.create.push(input); return { id: 'task-r42-' + calls.create.length, revision: 1, title: input.title, role: input.role, status: 'open', scope: [], nonScope: [], acceptance: [] } },
    agents: () => [], list: () => [], get: () => undefined,
    update: (cwd, input) => ({ ok: true, task: { id: input.id, revision: 2 } }), note: () => ({ ok: true }),
    registerAgent: () => ({ ok: true }), linkChild: () => ({ ok: true }),
  }
  const analysis = {
    gate: (cwd, input) => ({ ok: true, class: input.changeClass ?? 'L1', analysisRequired: true, initiative: String(input.initiative ?? 'r42'), rev: 1, requirements: (input.requirementIds ?? []).map((id) => ({ id, status: 'planned' })) }),
    read: () => ({ ok: true, exists: true, initiative: 'r42', record: { id: 'r42', rev: 1, decisions: [{ id: 'ARCH-1', decision: 'existing', requirementIds: ['R1'] }] } }),
    linkTask: () => ({ ok: true, rev: 2 }),
  }
  const services = new Map([['taskboard', taskboard], ['analysis', analysis]])
  const created = []
  const tools = new Map()
  const ctx = {
    logger: { warn() {}, info() {} }, provide() {}, effect(fn) { fn(); return () => {} },
    on(event, handler) { if (event === 'agent/created') created.push(handler) },
    get(name) { return services.get(name) }, systemPrompt: { getSectionOrder: () => undefined, section() {} },
    tools: { register() {}, guard() {} },
    subagents: {
      getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }),
      async startActivation() { const childId = 'r42-child-' + calls.start.length; calls.start.push(childId); return { childId } },
      async sendMessage() {}, interrupt() {},
    },
  }
  plugin.apply(ctx, {})
  const agent = { id: 'root-r42', session: { header: { id: 'root-r42', cwd: process.cwd(), agentPreset: 'orchestrator', delegationDepth: 0 } }, ctx: { on() {}, systemPrompt: { getSectionOrder: () => 100, section() {} }, tools: { register: (definition) => tools.set(definition.name, definition), guard() {} } } }
  for (const handler of created) handler({ agent })
  return { calls, delegate: (args) => tools.get('delegate_task').execute({ ...args }, { agent, signal: new AbortController().signal }) }
}

const premise = (over = {}) => ({
  claim: 'the rule exists in the current code', location: 'plugins/orchestrator/orchestrator.mjs:1',
  owner: 'orchestrator', code: 'delegate_task', defects: [], conflict: 'no boundary conflict', cost: 'one local change', ...over,
})
const base = (over = {}) => ({ title: 'premise-checked change', role: 'BACKEND', objective: 'apply the rule', analysisId: 'r42', requirementIds: ['R1'], acceptance: ['measured'], ...over })

let failed = null
let step = 'start'
try {
  const { calls, delegate } = harness()

  step = 'ac1-record-six-items'
  const allowed = await delegate(base({ premises: [premise()] }))
  assert.equal(allowed.ok, true, 'a valid delegation is allowed: ' + JSON.stringify(allowed))
  assert.ok(allowed.premiseReview !== undefined && allowed.premiseReview !== null, 'the delegation returns the recorded premise review')
  for (const key of ['location', 'owner', 'code', 'defects', 'conflict', 'cost']) assert.ok(String(allowed.premiseReview[key] ?? '') !== '', 'premise review records ' + key)
  assert.equal(calls.create.length, 1, 'the task is created only after the premise review is recorded')

  step = 'ac2-wrong-premise-refused-then-corrected-allowed'
  const wrong = premise({ claim: 'the rule lives in a non-existent module', location: 'plugins/orchestrator/does-not-exist.mjs:10' })
  const before = calls.create.length
  const refused = await delegate(base({ premises: [wrong] }))
  assert.equal(refused.ok, false, 'a false premise is caught before dependent work: ' + JSON.stringify(refused))
  assert.equal(refused.code, 'premise_refuted', 'the refusal names the false premise')
  assert.equal(calls.create.length, before, 'no dependent task is created on a false premise')
  const corrected = await delegate(base({ premises: [premise()] }))
  assert.equal(corrected.ok, true, 'the corrected premise is allowed')

  step = 'ac3-returned-to-architect-independent-continues'
  assert.equal(refused.returnTo, 'ARCHITECT', 'the false premise returns to the architect')
  const independent = await delegate(base({ title: 'independent urgent change', requirementIds: ['R2'], premises: [] }))
  assert.equal(independent.ok, true, 'independent urgent work continues while the premise is returned')
  const next = await delegate(base({ title: 'unrelated defect is recorded, not fixed', premises: [premise({ defects: ['unrelated data loss in another module'] })] }))
  assert.equal(next.ok, true, 'a premise with an unrelated defect is allowed')
  assert.ok(Array.isArray(next.premiseReview.unrelatedDefects) && next.premiseReview.unrelatedDefects.length === 1, 'unrelated defects are recorded separately')
  assert.equal(JSON.stringify(next.premiseReview).includes('fixed'), false, 'the unrelated defect is not fixed')
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: premise review is enabled')
  console.log(JSON.stringify({ ok: true, check: 'r42', premiseReview: allowed.premiseReview, refused: refused.code }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, premiseRecords: 1 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'r42', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) }))
}
if (failed !== null) process.exit(1)
