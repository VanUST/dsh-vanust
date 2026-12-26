/*
PURPOSE   REQ-006: only the architect role may record the plan fields (title, requestedSolution,
          businessOutcome, process, architecture, sizing, decisions); backend and orchestrator
          agents still get owner_only_field; requirement text, basis and approvals stay owner.
INPUTS    Real analysis createService on a temporary record in /tmp, and the three roles.
OUTPUTS   exit 0 with ok true and coveredCriterionIds; exit 1 names the failed step.
*/
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../plugins/analysis/store.mjs'
const HUMAN = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const INITIATIVE = 'req006'
const service = createService({}, { warn() {}, info() {} })
const requirement = (overrides = {}) => ({ id: 'FR1', kind: 'FR', text: 'The owner sees the panel evidence in one card.', acceptance: ['the card names the case and its run'], capability: 'The owner can read the proof without opening the record.', status: 'unverified', tier: 'normal', source: { by: 'owner', quote: 'owner said so' }, ...overrides })
const plan = {
  title: 'Architect plan', requestedSolution: 'record the plan',
  businessOutcome: { problem: 'the plan is hidden', outcome: 'the plan is recorded', successMetrics: [] },
  process: { current: [{ id: 'P-1', name: 'read', actors: ['owner'], steps: ['open'] }], target: [{ id: 'P-2', name: 'architect records', actors: ['architect'], steps: ['write'] }] },
  architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'card', responsibility: 'show proof', owner: 'BACKEND', owns: [], dependsOn: [] }, { id: 'C-2', name: 'analysis', responsibility: 'record', owner: 'BACKEND', owns: [], dependsOn: [] }] },
  sizing: { class: 'L2', reasons: ['the plan changes the record'] },
  decisions: [{ id: 'ARCH-PLAN-1', decision: 'The architect records the plan; the owner approves it.', rationale: 'The role needs to record prepared fields.', alternatives: ['owner only'], requirementIds: ['FR1'] }],
}
let failed = null; let step = 'start'; const dir = mkdtempSync(join(tmpdir(), 'h32-req006-'))
try {
  const made = await service.upsert(dir, { human: HUMAN, initiative: INITIATIVE, patch: { status: 'ready', ...plan, requirements: [requirement()], trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }] } })
  assert.equal(made.ok, true, 'fixture ready: ' + JSON.stringify(made))
  const draft = await service.upsert(dir, { human: HUMAN, initiative: INITIATIVE, expectedRev: made.rev, by: 'human', patch: { status: 'draft' } })
  assert.equal(draft.ok, true, 'fixture draft: ' + JSON.stringify(draft))
  let current = JSON.parse(readFileSync(join(dir, 'docs', 'analysis', INITIATIVE + '.json'), 'utf8'))

  step = 'non-architect-roles-refused'
  for (const role of ['backend', 'orchestrator']) {
    for (const field of ['title', 'requestedSolution', 'businessOutcome', 'process', 'architecture', 'sizing', 'decisions']) {
      const value = field === 'decisions' ? [{ ...plan.decisions[0], decision: role + ' tries to change the owner decision' }] : plan[field]
      const refused = await service.upsert(dir, { human: HUMAN, initiative: INITIATIVE, expectedRev: current.rev, by: 'agent', role, patch: { [field]: value } })
      assert.equal(refused.code, 'owner_only_field', role + ' must be refused ' + field + ': ' + JSON.stringify(refused))
    }
  }

  step = 'architect-plan-allowed'
  const allowed = await service.upsert(dir, { human: HUMAN, initiative: INITIATIVE, expectedRev: current.rev, by: 'agent', role: 'architect', patch: { ...plan, title: 'Architect plan 2', requestedSolution: 'record the plan 2' } })
  assert.equal(allowed.ok, true, 'architect plan write: ' + JSON.stringify(allowed))
  current = JSON.parse(readFileSync(join(dir, 'docs', 'analysis', INITIATIVE + '.json'), 'utf8'))
  assert.equal(current.title, 'Architect plan 2')
  assert.equal(current.requestedSolution, 'record the plan 2')
  assert.equal(current.businessOutcome.problem, 'the plan is hidden')
  assert.equal(current.process.target[0].id, 'P-2')
  assert.equal(current.architecture.components.length, 2)
  assert.equal(current.sizing.class, 'L2')
  assert.equal(current.decisions[0].id, 'ARCH-PLAN-1')
  assert.equal(current.status, 'draft', 'owner still approves the new snapshot')

  step = 'owner-fields-stay-owner'
  const text = await service.upsert(dir, { human: HUMAN, initiative: INITIATIVE, expectedRev: current.rev, by: 'agent', role: 'architect', patch: { requirements: [{ id: 'FR1', text: 'The architect may not rewrite the owner requirement.' }] } })
  assert.equal(text.code, 'owner_only_field', 'architect cannot rewrite requirement text: ' + JSON.stringify(text))
  current = JSON.parse(readFileSync(join(dir, 'docs', 'analysis', INITIATIVE + '.json'), 'utf8'))
  const source = await service.upsert(dir, { human: HUMAN, initiative: INITIATIVE, expectedRev: current.rev, by: 'agent', role: 'architect', patch: { requirements: [{ id: 'FR1', source: { by: 'owner', quote: 'architect cannot set owner basis' } }] } })
  assert.equal(source.code, 'owner_only_field', 'architect cannot replace the owner basis: ' + JSON.stringify(source))
  current = JSON.parse(readFileSync(join(dir, 'docs', 'analysis', INITIATIVE + '.json'), 'utf8'))
  const approvals = await service.upsert(dir, { human: HUMAN, initiative: INITIATIVE, expectedRev: current.rev, by: 'agent', role: 'architect', patch: { approvals: [{ id: 'AP-1', by: 'owner', quote: 'architect cannot approve' }] } })
  assert.equal(approvals.code, 'owner_only_field', 'architect cannot write approvals: ' + JSON.stringify(approvals))
  console.log(JSON.stringify({ ok: true, check: 'h32-req006', rolesRefused: ['backend', 'orchestrator'], fields: ['title', 'requestedSolution', 'businessOutcome', 'process', 'architecture', 'sizing', 'decisions'], architect: true, ownerText: true, ownerBasis: true, approvals: true }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h32-req006', failedAt: step, message: e instanceof Error ? e.message.slice(0, 1000) : String(e) })) } finally { rmSync(dir, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
