/*
PROOF: an inherited requirement binding resolves the Analysis Record that holds it and legacyAttach cannot bypass a class.
Behavior: gate() with resolveRequirementRecord:true and requirementIds but no initiative finds the unique
  ready record holding those requirements; zero holders and more than one holder are refused with
  analysis_required naming the reason; legacyAttach:true with an explicit class or requirements is
  refused legacy_attach_refused; a bare legacyAttach with no class and no requirements still passes.
Fails when: the gate still demands analysisId on an inherited attach, picks the first of several
  records instead of refusing as ambiguous, or returns the legacy escape for a classed call.
Production path: scripts/ledger/analysis/lib/analysis-service-gates.mjs (gate).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'

const HUMAN = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const requirement = (id) => ({
  id, kind: 'FR', text: 'capability ' + id, acceptance: ['it works'], capability: 'capability ' + id,
  status: 'planned', criteria: [{ id: 'AC-' + id, text: 'it works' }],
})
async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'attach-inherit-gate-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  const service = createService({}, { warn() {}, info() {} })
  return { cwd, service }
}
async function readyRecord(service, cwd, initiative, requirementIds) {
  const made = await service.upsert(cwd, {
    human: HUMAN, initiative,
    patch: {
      title: 'Record ' + initiative,
      requestedSolution: 'resolve by requirement',
      businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'delegate', actors: ['root'], steps: ['delegate'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'gate', responsibility: 'guard', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      sizing: { class: 'L1', reasons: ['one gate'] },
      requirements: requirementIds.map(requirement),
      trace: requirementIds.map((id) => ({ requirementId: id, processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] })),
      status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
}

test('a unique record holding the requirement is resolved without analysisId', async () => {
  const { cwd, service } = await workspace()
  await readyRecord(service, cwd, 'unique-record', ['R-1'])
  const gated = service.gate(cwd, { changeClass: 'L1', requirementIds: ['R-1'], resolveRequirementRecord: true, role: 'BACKEND', preset: 'backend' })
  assert.equal(gated.ok, true, JSON.stringify(gated))
  assert.equal(gated.initiative, 'unique-record')
  assert.deepEqual(gated.requirements.map((entry) => entry.id), ['R-1'])
})

test('no record or several records holding the requirements are refused with the reason', async () => {
  const { cwd, service } = await workspace()
  const missing = service.gate(cwd, { changeClass: 'L1', requirementIds: ['R-NONE'], resolveRequirementRecord: true, role: 'BACKEND', preset: 'backend' })
  assert.equal(missing.ok, false)
  assert.equal(missing.code, 'analysis_required')
  assert.match(String(missing.message), /no Analysis Record .* holds requirement R-NONE/)
  await readyRecord(service, cwd, 'first-record', ['R-1'])
  await readyRecord(service, cwd, 'second-record', ['R-1'])
  const ambiguous = service.gate(cwd, { changeClass: 'L1', requirementIds: ['R-1'], resolveRequirementRecord: true, role: 'BACKEND', preset: 'backend' })
  assert.equal(ambiguous.ok, false)
  assert.equal(ambiguous.code, 'analysis_required')
  assert.match(String(ambiguous.message), /more than one Analysis Record/)
  assert.match(String(ambiguous.message), /first-record/)
  assert.match(String(ambiguous.message), /second-record/)
})

test('legacyAttach cannot bypass a class or requirements but still passes bare', () => {
  const service = createService({}, { warn() {}, info() {} })
  const cwd = '/tmp/attach-inherit-unused'
  const classed = service.gate(cwd, { legacyAttach: true, changeClass: 'L1' })
  assert.equal(classed.ok, false)
  assert.equal(classed.code, 'legacy_attach_refused')
  assert.match(String(classed.message), /legacyAttach cannot bypass/)
  const required = service.gate(cwd, { legacyAttach: true, requirementIds: ['R-1'] })
  assert.equal(required.ok, false)
  assert.equal(required.code, 'legacy_attach_refused')
  const bare = service.gate(cwd, { legacyAttach: true })
  assert.equal(bare.ok, true)
  assert.equal(bare.legacy, true)
})
