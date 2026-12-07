// Independent B19 (invariant class) driver.
// Drives the product the way a migration does: service.change mode invariant refuses an empty green
// library with invariant_unproven, refuses a moved criterion with invariant_criteria_changed, and
// accepts the same criteria with a stored green run while reporting greenBefore and criteriaHash.
// The contract registers guard edits: a behaviour contract without mode change is refused
// contract_register_change_required, an implementation contract without mode invariant is refused
// contract_register_migration_required. An invariant scope may not edit docs/cases.
// The named limit: a live delegate_task with class invariant was not run (the server is not
// restarted); the analysis store and the scope refusal were driven directly.
// Run: node docs/cases/drivers/t-live-b19.mjs
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../plugins/analysis/store.mjs'
import { invariantScopeRefusal } from '../../../plugins/orchestrator/orchestrator.mjs'
import { criteriaHashOf } from '../../../plugins/analysis/mirror.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}
const service = () => createService({}, { warn() {}, info() {} })
const contract = (overrides = {}) => ({ id: 'K-1', name: 'API', between: ['C-1', 'C-2'], change: 'none', register: 'behaviour', description: 'the promise', ...overrides })
async function workspace({ green = true } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'b19-driver-'))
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
  if (made?.ok !== true) throw new Error('workspace: ' + JSON.stringify(made))
  return { cwd, rev: service().read(cwd, { initiative: 'migration' }).record.rev }
}

// AC-1: the invariant class needs a measured green case and the same criteria.
const empty = await workspace({ green: false })
const refused = service().change(empty.cwd, { initiative: 'migration', requirementId: 'FR1', expectedRev: empty.rev, ownerQuote: 'move it', mode: 'invariant' })
check('an empty green library is refused invariant_unproven', refused?.code === 'invariant_unproven', JSON.stringify(refused))
const { cwd, rev } = await workspace()
const changed = service().change(cwd, { initiative: 'migration', requirementId: 'FR1', expectedRev: rev, ownerQuote: 'move it', mode: 'invariant', criteria: [{ id: 'AC-1', text: 'two' }] })
check('a moved criterion is refused invariant_criteria_changed', changed?.code === 'invariant_criteria_changed', JSON.stringify(changed))
const out = service().change(cwd, { initiative: 'migration', requirementId: 'FR1', expectedRev: rev, ownerQuote: 'move it', mode: 'invariant' })
check('the same criteria with a stored green run are accepted', out?.ok === true && out?.mode === 'invariant' && out?.invariant?.greenBefore === 1, JSON.stringify(out?.invariant))
const after = service().read(cwd, { initiative: 'migration' }).record
check('the accepted migration reports the criteria hash and no criterion change', typeof out?.invariant?.criteriaHash === 'string' && out.invariant.criteriaHash === criteriaHashOf(after.requirements[0].criteria.map((criterion) => criterion.text)) && out?.impact?.criteriaChanged === false, JSON.stringify(out?.invariant?.criteriaHash))

// AC-2: behaviour moves only by change; implementation only by invariant migration.
const w = await workspace()
const silent = await service().upsert(w.cwd, { initiative: 'migration', expectedRev: w.rev, patch: { contracts: [contract({ description: 'silently changed' }), contract({ id: 'K-2', name: 'Store', register: 'implementation' })] } })
check('a behaviour contract without mode change is refused contract_register_change_required', silent?.code === 'contract_register_change_required', JSON.stringify(silent))
const viaChange = await service().upsert(w.cwd, { initiative: 'migration', expectedRev: w.rev, mode: 'change', patch: { contracts: [contract({ description: 'the owner agreed' }), contract({ id: 'K-2', name: 'Store', register: 'implementation' })] } })
check('a behaviour contract moves by mode change', viaChange?.ok === true, JSON.stringify(viaChange))
const implRev = service().read(w.cwd, { initiative: 'migration' }).record.rev
const implSilent = await service().upsert(w.cwd, { initiative: 'migration', expectedRev: implRev, patch: { contracts: [contract({ description: 'the owner agreed' }), contract({ id: 'K-2', name: 'Store v2', register: 'implementation' })] } })
check('an implementation contract without mode invariant is refused contract_register_migration_required', implSilent?.code === 'contract_register_migration_required', JSON.stringify(implSilent))
const implMigration = await service().upsert(w.cwd, { initiative: 'migration', expectedRev: implRev, mode: 'invariant', patch: { contracts: [contract({ description: 'the owner agreed' }), contract({ id: 'K-2', name: 'Store v2', register: 'implementation' })] } })
check('an implementation contract moves by mode invariant', implMigration?.ok === true, JSON.stringify(implMigration))

// AC-3: the invariant scope may not edit docs/cases.
const refusedCases = invariantScopeRefusal(['plugins/analysis/store.mjs', 'docs/cases/CASE-1.json'])
check('docs/cases in an invariant scope is refused invariant_cases_edit', refusedCases?.code === 'invariant_cases_edit', JSON.stringify(refusedCases))
check('a scope without docs/cases passes', invariantScopeRefusal(['plugins/analysis/store.mjs']) === null, '')

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
