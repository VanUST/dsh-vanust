/*
PROOF: invariant migrations need measured green cases and keep the contract registers honest
Behavior: change mode invariant refuses an empty green library with invariant_unproven, refuses a
  changed criterion with invariant_criteria_changed, and accepts the same criteria with a stored
  green run while reporting criteriaHash; upsert refuses a behaviour contract edit without mode
  change (contract_register_change_required) and an implementation edit without mode invariant
  (contract_register_migration_required).
Fails when: an invariant migration runs without a measured green case, a criterion/hash moves, or
  a contract register is edited silently.
Production path: plugins/analysis/store.mjs (change mode invariant, upsert register guard,
  normalizeContracts), plugins/orchestrator/orchestrator.mjs (invariant gate).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../plugins/analysis/store.mjs'
import { invariantScopeRefusal } from '../../plugins/orchestrator/orchestrator.mjs'
import { criteriaHashOf } from '../../plugins/analysis/mirror.mjs'

const service = () => createService({}, { warn() {}, info() {} })
const contract = (overrides = {}) => ({ id: 'K-1', name: 'API', between: ['C-1', 'C-2'], change: 'none', register: 'behaviour', description: 'the promise', ...overrides })

async function workspace({ green = true } = {}) {
  const cwd = await mkdtemp(join(tmpdir(), 'b19-'))
  const evidence = green ? [{ caseId: 'CASE-1', runId: 'RUN-1', exitCode: 0, coveredCriterionIds: ['AC-1'], finishedAt: '2026-12-03T10:00:00.000Z', build: { kind: 'tree', hash: 'abc' } }] : []
  const made = await service().upsert(cwd, {
    initiative: 'migration', patch: {
      title: 'Migration', requestedSolution: 'move storage', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
      process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'additive', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      contracts: [contract(), contract({ id: 'K-2', name: 'Store', register: 'implementation', change: 'none' })],
      invariants: [{ id: 'I-1', text: 'one' }],
      requirements: [{ id: 'FR1', kind: 'FR', text: 'A requirement.', acceptance: ['one'], criteria: [{ id: 'AC-1', text: 'one' }], capability: 'The owner can use it.', status: 'unverified' }],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence }] }],
      sizing: { class: 'L2', reasons: ['one'] }, status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  return { cwd, rev: service().read(cwd, { initiative: 'migration' }).record.rev }
}

test('an invariant migration needs a measured green case and keeps the criteria', async () => {
  const empty = await workspace({ green: false })
  const refused = service().change(empty.cwd, { initiative: 'migration', requirementId: 'FR1', expectedRev: empty.rev, ownerQuote: 'move it', mode: 'invariant' })
  assert.equal(refused.code, 'invariant_unproven', JSON.stringify(refused))

  const { cwd, rev } = await workspace()
  const changed = service().change(cwd, { initiative: 'migration', requirementId: 'FR1', expectedRev: rev, ownerQuote: 'move it', mode: 'invariant', criteria: [{ id: 'AC-1', text: 'two' }] })
  assert.equal(changed.code, 'invariant_criteria_changed', JSON.stringify(changed))
  const out = service().change(cwd, { initiative: 'migration', requirementId: 'FR1', expectedRev: rev, ownerQuote: 'move it', mode: 'invariant' })
  assert.equal(out.ok, true, JSON.stringify(out))
  assert.equal(out.mode, 'invariant')
  assert.equal(out.invariant.greenBefore, 1)
  const after = service().read(cwd, { initiative: 'migration' }).record
  assert.equal(criteriaHashOf(after.requirements[0].criteria.map((criterion) => criterion.text)), out.invariant.criteriaHash)
  assert.equal(out.impact.criteriaChanged, false)
})

test('a behaviour contract moves only by change; implementation only by invariant migration', async () => {
  const { cwd, rev } = await workspace()
  const silent = await service().upsert(cwd, { initiative: 'migration', expectedRev: rev, patch: { contracts: [contract({ description: 'silently changed' }), contract({ id: 'K-2', name: 'Store', register: 'implementation' })] } })
  assert.equal(silent.code, 'contract_register_change_required', JSON.stringify(silent))
  const viaChange = await service().upsert(cwd, { initiative: 'migration', expectedRev: rev, mode: 'change', patch: { contracts: [contract({ description: 'the owner agreed' }), contract({ id: 'K-2', name: 'Store', register: 'implementation' })] } })
  assert.equal(viaChange.ok, true, JSON.stringify(viaChange))
  const implRev = service().read(cwd, { initiative: 'migration' }).record.rev
  const implSilent = await service().upsert(cwd, { initiative: 'migration', expectedRev: implRev, patch: { contracts: [contract({ description: 'the owner agreed' }), contract({ id: 'K-2', name: 'Store v2', register: 'implementation' })] } })
  assert.equal(implSilent.code, 'contract_register_migration_required', JSON.stringify(implSilent))
  const implMigration = await service().upsert(cwd, { initiative: 'migration', expectedRev: implRev, mode: 'invariant', patch: { contracts: [contract({ description: 'the owner agreed' }), contract({ id: 'K-2', name: 'Store v2', register: 'implementation' })] } })
  assert.equal(implMigration.ok, true, JSON.stringify(implMigration))
})

test('an invariant diff may not edit docs/cases', () => {
  const refused = invariantScopeRefusal(['plugins/analysis/store.mjs', 'docs/cases/CASE-1.json'])
  assert.equal(refused.code, 'invariant_cases_edit', JSON.stringify(refused))
  assert.equal(invariantScopeRefusal(['plugins/analysis/store.mjs']), null)
})
