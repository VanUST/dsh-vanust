/*
PURPOSE
  H03 new-rules acceptance: requirement version starts at 1 and grows when its content changes;
  an owner acceptance names the current requirement version, the measured in-sync build
  (sha256 of {profileHash, plugins} from drift.running), the current decision hashes and plan
  revisions; a stale name is refused without writing. A dependent task starts only after the
  owner approves the architecture decision bound to its current hash. expectedRev is mandatory,
  a changed document hash is refused, and an operationId repeats safely.
INPUTS
  a disposable Analysis Record (owner requirements, a linked decision, a plan item in the state
  ledger, drift.running in-sync) written through the public service.
OUTPUTS
  exit 0 with an ok line when every rule holds, exit 1 at the first failed expectation.
KEYWORDS  H03, requirement version, buildHash, decisionVersions, planRevisions, gate, documentHash, operationId
*/
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeFixture, HUMAN, acceptance, readRecord } from './fixture.mjs'
import { decisionHashOf } from '../../../plugins/analysis/lib/analysis-basis.mjs'
import { createStateService } from '../../../plugins/project-state/lib/core.mjs'

const sha = (v) => 'sha256:' + createHash('sha256').update(v).digest('hex')
const stable = (v) => Array.isArray(v) ? v.map(stable) : (v !== null && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, stable(v[k])])) : v)
const RUNNING = { profileHash: 'profile-hash-h03', plugins: { '@cc/dsh-analysis': '0.1.95' } }
const BUILD_HASH = sha(JSON.stringify(stable(RUNNING)))

const { cwd, initiative, service } = await makeFixture()
const now = () => readRecord(cwd, initiative)
const owner = (patch, expectedRev, operationId) => service.upsert(cwd, { initiative, expectedRev, patch, by: 'human', human: HUMAN, ...(operationId ? { operationId } : {}) })

// Fixture: an architecture decision that names R-OWN, a plan item in the state ledger and the
// measured running build from drift.
const addedDecision = await owner({ decisions: [{ id: 'D-1', decision: 'Журнал — единственный источник.', rationale: 'Сохранность истории.', alternatives: ['Новая база'], requirementIds: ['R-OWN', 'R-OWN2'] }] }, now().rev)
assert.notEqual(addedDecision?.ok, false, `the fixture decision was refused: ${JSON.stringify(addedDecision)}`)
const core = createStateService({ cwd })
const plan = await core.create('plan', { title: 'H03 rules plan item', recordId: initiative, itemId: 'H03-RULES', origin: 'human' })
assert.ok(plan?.id && /^PLAN-\d+$/.test(plan.id), `the fixture plan item exists: ${JSON.stringify(plan)}`)
const planRevision = plan.revision ?? 1
const withPlan = await owner({ planRevisions: [{ planId: plan.id, revision: planRevision }] }, now().rev)
assert.notEqual(withPlan?.ok, false, `the fixture planRevisions were refused: ${JSON.stringify(withPlan)}`)
const resolved = await service.upsert(cwd, { initiative, expectedRev: now().rev, patch: {}, resolveImpacts: 'all', by: 'human', human: HUMAN })
assert.notEqual(resolved?.ok, false, `the fixture impacts were resolved: ${JSON.stringify(resolved)}`)
mkdirSync(join(cwd, 'state', 'views'), { recursive: true })
const indexFile = join(cwd, 'state', 'views', 'index.json')
writeFileSync(indexFile, JSON.stringify({ drift: { status: 'in-sync', running: RUNNING } }))
const record1 = now()
const decision = record1.decisions.find((d) => d.id === 'D-1')
const decisionHash = decisionHashOf(decision)

function consent(id, extra = {}) {
  return acceptance(id, 'R-OWN', BUILD_HASH, {
    scope: [{ requirementId: 'R-OWN', version: 1 }],
    decisionVersions: [{ decisionId: 'D-1', hash: decisionHash }],
    planRevisions: [{ planId: plan.id, revision: planRevision }],
    ...extra,
  })
}
const hasId = (id) => (now().productAcceptances ?? []).some((entry) => entry.id === id)

// 1. A new requirement starts at version 1; changing its content grows the version.
const r1 = now().requirements.find((r) => r.id === 'R-OWN')
assert.equal(r1.version, 1, 'a new requirement starts at version 1')
const changed = { ...r1, text: 'Requirement R-OWN changed by the owner' }
const bump = await owner({ requirements: [changed] }, now().rev)
assert.notEqual(bump?.ok, false, `the owner could change the requirement text: ${JSON.stringify(bump)}`)
assert.equal(now().requirements.find((r) => r.id === 'R-OWN').version, 2, 'changing text grows the requirement version to 2')

// 2. An acceptance naming the old requirement version is refused; the current version is accepted.
const staleScope = await owner({ productAcceptances: [consent('PA-V1-STALE', { scope: [{ requirementId: 'R-OWN', version: 1 }] })] }, now().rev, 'op-v1-stale')
assert.equal(staleScope?.ok, false, 'an acceptance naming requirement version 1 after the change is refused')
assert.equal(staleScope.code, 'acceptance_scope_version_mismatch', 'the stale requirement version is named')
assert.equal(hasId('PA-V1-STALE'), false, 'the stale acceptance was not stored')
const first = await owner({ productAcceptances: [consent('PA-V2', { scope: [{ requirementId: 'R-OWN', version: 2 }] })] }, now().rev, 'op-v2')
assert.notEqual(first?.ok, false, `the owner acceptance with the current version/build/decisions/plans was refused: ${JSON.stringify(first)}`)
assert.ok(hasId('PA-V2'), 'the acceptance bound to the current version, build, decision hash and plan revision is stored')
assert.equal(now().productAcceptances.find((e) => e.id === 'PA-V2').buildHash, BUILD_HASH, 'the acceptance keeps the measured build hash')

// 3. Build mismatch, not in-sync and unknown measurement are refused.
const badBuild = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-BAD-BUILD', { buildHash: 'sha256:deadbeef', scope: [{ requirementId: 'R-OWN', version: 2 }] })] }, now().rev, 'op-bad-build')
assert.equal(badBuild?.ok, false, 'an acceptance naming another build is refused')
assert.equal(badBuild.code, 'build_hash_mismatch', 'the build mismatch is named')
writeFileSync(indexFile, JSON.stringify({ drift: { status: 'behind', running: RUNNING } }))
const behind = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-BEHIND', { scope: [{ requirementId: 'R-OWN', version: 2 }] })] }, now().rev, 'op-behind')
assert.equal(behind?.ok, false, 'an acceptance against a build that is not in-sync is refused')
assert.equal(behind.code, 'build_not_in_sync', 'the not-in-sync build is named')
writeFileSync(indexFile, JSON.stringify({ drift: { status: 'in-sync', running: { profileHash: RUNNING.profileHash } } }))
const unknown = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-UNKNOWN', { scope: [{ requirementId: 'R-OWN', version: 2 }] })] }, now().rev, 'op-unknown')
assert.equal(unknown?.ok, false, 'an acceptance against an unmeasured build is refused')
assert.equal(unknown.code, 'build_measurement_unknown', 'the unknown build measurement is named')
writeFileSync(indexFile, JSON.stringify({ drift: { status: 'in-sync', running: RUNNING } }))

// 3b. No measurement file or no drift is refused, not treated as "no check".
rmSync(indexFile, { force: true })
const noMeasure = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-NOMEASURE', { scope: [{ requirementId: 'R-OWN2', version: 1 }] })] }, now().rev, 'op-nomeasure')
assert.equal(noMeasure?.ok, false, 'an acceptance without a measurement file is refused')
assert.equal(noMeasure.code, 'build_measurement_unknown', 'the missing measurement is named')
assert.equal(hasId('PA-NOMEASURE'), false, 'the acceptance without a measurement was not stored')
writeFileSync(indexFile, JSON.stringify({ drift: { status: 'in-sync', running: RUNNING } }))
writeFileSync(indexFile, JSON.stringify({}))
const noDrift = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-NODRIFT', { scope: [{ requirementId: 'R-OWN2', version: 1 }] })] }, now().rev, 'op-nodrift')
assert.equal(noDrift?.ok, false, 'an acceptance without drift in the index is refused')
assert.equal(noDrift.code, 'build_measurement_unknown', 'the missing drift is named')
writeFileSync(indexFile, JSON.stringify({ drift: { status: 'in-sync', running: RUNNING } }))
// 3c. Without the whole state/ directory there is no measurement either.
const stateDir = join(cwd, 'state')
renameSync(stateDir, join(cwd, '.state-away'))
const noStateDir = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-NOSTATE-DIR', { scope: [{ requirementId: 'R-OWN2', version: 1 }] })] }, now().rev, 'op-nostate-dir')
renameSync(join(cwd, '.state-away'), stateDir)
assert.equal(noStateDir?.ok, false, 'an acceptance without the state directory is refused')
assert.equal(noStateDir.code, 'build_measurement_unknown', 'the missing state directory is named as an unknown measurement')

// 4. A changed decision hash or plan revision without consent is refused.
const badDecision = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-BAD-DECISION', { decisionVersions: [{ decisionId: 'D-1', hash: 'sha256:deadbeef' }], scope: [{ requirementId: 'R-OWN2', version: 1 }] })] }, now().rev, 'op-bad-decision')
assert.equal(badDecision?.ok, false, 'an acceptance naming another decision hash is refused')
assert.equal(badDecision.code, 'acceptance_decision_version_mismatch', 'the decision version mismatch is named')
const badPlan = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-BAD-PLAN', { planRevisions: [{ planId: plan.id, revision: planRevision + 99 }], scope: [{ requirementId: 'R-OWN2', version: 1 }] })] }, now().rev, 'op-bad-plan')
assert.equal(badPlan?.ok, false, 'an acceptance naming another plan revision is refused')
assert.equal(badPlan.code, 'acceptance_plan_revision_mismatch', 'the plan revision mismatch is named')
// 4b. The plan item really changes in the disposable state/plan; the old snapshot is not enough.
const planFile = join(cwd, 'state', 'plan', plan.id + '.md')
const planText = readFileSync(planFile, 'utf8')
const liveRevision = planRevision + 1
writeFileSync(planFile, planText.replace(/^(revision:\s*)\d+/m, '$1' + liveRevision))
const oldSnapshot = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-PLAN-OLD', { scope: [{ requirementId: 'R-OWN2', version: 1 }] })] }, now().rev, 'op-plan-old')
assert.equal(oldSnapshot?.ok, false, 'an acceptance naming the old plan revision after the real plan change is refused')
assert.equal(oldSnapshot.code, 'acceptance_plan_revision_mismatch', 'the live plan revision is compared')
const missedPlan = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-PLAN-MISSED', { planRevisions: [], scope: [{ requirementId: 'R-OWN2', version: 1 }] })] }, now().rev, 'op-plan-missed')
assert.equal(missedPlan?.ok, false, 'an acceptance that omits the affected plan item is refused')
assert.equal(missedPlan.code, 'acceptance_plan_revision_mismatch', 'the omitted plan item is named')
const livePlan = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-PLAN-LIVE', { planRevisions: [{ planId: plan.id, revision: liveRevision }], scope: [{ requirementId: 'R-OWN2', version: 1 }] })] }, now().rev, 'op-plan-live')
assert.notEqual(livePlan?.ok, false, `the acceptance naming the live plan revision was refused: ${JSON.stringify(livePlan)}`)
assert.ok(hasId('PA-PLAN-LIVE'), 'the acceptance naming the live plan revision is stored')
// 4c. Old acceptances are history: a later requirement change keeps them and does not recheck them.
const r2 = now().requirements.find((r) => r.id === 'R-OWN')
const bumpedAgain = await owner({ requirements: [{ ...r2, text: 'Requirement R-OWN changed a second time' }] }, now().rev)
assert.notEqual(bumpedAgain?.ok, false, `the requirement could grow again after an acceptance: ${JSON.stringify(bumpedAgain)}`)
assert.equal(now().requirements.find((r) => r.id === 'R-OWN').version, 3, 'the requirement version grows to 3')
assert.equal((now().productAcceptances ?? []).find((e) => e.id === 'PA-V2')?.scope?.[0]?.version, 2, 'the old acceptance keeps the version it accepted')
const staleAgain = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-STALE-V2', { planRevisions: [{ planId: plan.id, revision: liveRevision }], scope: [{ requirementId: 'R-OWN', version: 2 }] })] }, now().rev, 'op-stale-v2')
assert.equal(staleAgain?.ok, false, 'a new acceptance naming the old requirement version is refused')
assert.ok(['acceptance_scope_version_mismatch', 'stale_consent'].includes(staleAgain.code), 'the old version is refused as a stale scope')
const third = await owner({ productAcceptances: [...(now().productAcceptances ?? []), consent('PA-V3', { planRevisions: [{ planId: plan.id, revision: liveRevision }], scope: [{ requirementId: 'R-OWN', version: 3 }] })] }, now().rev, 'op-v3')
assert.notEqual(third?.ok, false, `the acceptance of the new requirement version was refused: ${JSON.stringify(third)}`)
assert.ok(hasId('PA-V3'), 'the acceptance of the new version is stored beside the old history')

// 5. A dependent task is refused until the owner approves the architecture decision with its hash.
const reReady = await service.upsert(cwd, { initiative, expectedRev: now().rev, patch: { status: 'ready' }, resolveImpacts: 'all', by: 'human', human: HUMAN })
assert.notEqual(reReady?.ok, false, `the fixture record returned to ready: ${JSON.stringify(reReady)}`)
const requirementIds = ['R-OWN']
const gateBefore = await service.gate(cwd, { initiative, requirementIds, changeClass: 'L1' })
assert.equal(gateBefore?.ok, false, 'a dependent task does not start without the owner architecture approval')
assert.equal(gateBefore.code, 'analysis_decision_required', 'the missing architecture approval is named')
const approval = { id: 'AP-D1', kind: 'architecture', decision: 'approved', by: 'owner', decisionId: 'D-1', hash: decisionHash, at: '2026-12-18T00:00:00.000Z' }
const approved = await owner({ approvals: [approval] }, now().rev, 'op-approve')
assert.notEqual(approved?.ok, false, `the owner could approve the decision: ${JSON.stringify(approved)}`)
const gateAfter = await service.gate(cwd, { initiative, requirementIds, changeClass: 'L1' })
assert.equal(gateAfter?.ok, true, `the dependent task starts after the owner approval: ${JSON.stringify(gateAfter)}`)

// 6. expectedRev is mandatory, the document hash is checked and operationId repeats safely.
const noRev = await service.upsert(cwd, { initiative, patch: { productAcceptances: [...(now().productAcceptances ?? []), consent('PA-NOREV', { scope: [{ requirementId: 'R-OWN', version: 2 }] })] }, by: 'human', human: HUMAN, operationId: 'op-norev' })
assert.equal(noRev?.ok, false, 'an acceptance edit without expectedRev is refused')
assert.equal(noRev.code, 'needs_revision', 'the missing expectedRev is named')
const DOC = '# H03 document\n\nText for the document hash check.\n'
const preview = await service.documentIntake(cwd, { action: 'preview', text: DOC })
assert.equal(preview?.ok, true, `the document preview succeeded: ${JSON.stringify(preview)}`)
const wrongDoc = await service.documentIntake(cwd, { action: 'commit', text: DOC, expectedRev: preview.rev, documentHash: 'sha256:deadbeef', by: 'human' })
assert.equal(wrongDoc?.ok, false, 'a commit with another document hash is refused')
assert.equal(wrongDoc.code, 'document_changed', 'the changed document hash is named')
const docNoHash = await service.documentIntake(cwd, { action: 'commit', text: DOC, expectedRev: preview.rev, by: 'human' })
assert.equal(docNoHash?.ok, false, 'a document commit without documentHash is refused')
assert.equal(docNoHash.code, 'document_hash_required', 'the missing documentHash is named')
const docNoRev = await service.documentIntake(cwd, { action: 'commit', text: DOC, by: 'human' })
assert.equal(docNoRev?.ok, false, 'a commit without expectedRev is refused')
assert.equal(docNoRev.code, 'revision_required', 'the missing expectedRev is named')
const beforeRepeat = JSON.stringify(now())
const repeat = await owner({ productAcceptances: [consent('PA-V2', { scope: [{ requirementId: 'R-OWN', version: 2 }] })] }, now().rev, 'op-v2')
assert.notEqual(repeat?.ok, false, 'the stored operationId repeats safely')
assert.equal(JSON.stringify(now()), beforeRepeat, 'the repeated operationId changed nothing')

// 7. A document intake whose case write is refused leaves the requirement unconfirmed; the
// repeat with the same operationId after restoring the case directory stores one record.
const DOC2 = `# Plan
**Initiative:** h03-consent

### Requirement: Intake capability
id: R-DOC
capability: The owner confirms the intake.
acceptance: AC-1: the requirement is confirmed

### Case: Intake case
id: case-doc
requirement: Intake case requirement
expected: The intake case is stored
reason: documented case
`
const caseDir = join(cwd, 'docs', 'cases')
mkdirSync(caseDir, { recursive: true })
const preview2 = await service.documentIntake(cwd, { action: 'preview', text: DOC2 })
assert.equal(preview2?.ok, true, `the second document preview succeeded: ${JSON.stringify(preview2)}`)
chmodSync(caseDir, 0o555)
let intakeFailed
try {
  intakeFailed = await service.documentIntake(cwd, { action: 'commit', text: DOC2, expectedRev: preview2.rev, documentHash: preview2.documentHash, operationId: 'op-intake', by: 'human' })
} catch (error) {
  intakeFailed = { ok: false, code: 'write_failed', message: error instanceof Error ? error.message : String(error) }
}
chmodSync(caseDir, 0o755)
assert.ok(intakeFailed?.ok !== false || (intakeFailed?.committed?.cases?.refused ?? []).length > 0, 'the refused case write is visible')
assert.ok((intakeFailed?.committed?.cases?.refused ?? []).length > 0, 'the case write was refused')
const unconfirmed = now().requirements.find((r) => r.id === 'R-DOC')
assert.equal(unconfirmed?.draft, true, 'a refused case keeps the intake requirement unconfirmed (draft)')
assert.equal((now().consentOperations ?? []).some((op) => op.id === 'op-intake'), false, 'no operationId completion is recorded for an incomplete intake')
const preview3 = await service.documentIntake(cwd, { action: 'preview', text: DOC2 })
const retriedIntake = await service.documentIntake(cwd, { action: 'commit', text: DOC2, expectedRev: preview3.rev, documentHash: preview3.documentHash, operationId: 'op-intake', by: 'human' })
assert.notEqual(retriedIntake?.ok, false, `the repeat after restoring the case directory was refused: ${JSON.stringify(retriedIntake)}`)
assert.equal(existsSync(join(caseDir, 'case-doc.json')), true, 'the case exists once after the repeat')
assert.equal(now().requirements.filter((r) => r.id === 'R-DOC').length, 1, 'the requirement exists once after the repeat')
assert.equal(now().requirements.find((r) => r.id === 'R-DOC')?.draft, false, 'the requirement is confirmed after the successful repeat')

// 8. A previously confirmed requirement changed by a document: the refused case write leaves it
// a draft; the same operationId confirms it once after recovery and the record is ready again.
const DOC3 = `# Plan
**Initiative:** h03-consent

### Requirement: Changed capability
id: R-OWN2
capability: The owner accepts the changed capability.
acceptance: AC-1: the changed requirement is confirmed

### Case: Changed case
id: case-changed
requirement: Changed case requirement
expected: The changed case is stored
reason: documented case
`
const previewChanged = await service.documentIntake(cwd, { action: 'preview', text: DOC3 })
assert.equal(previewChanged?.ok, true, `the changed-requirement preview succeeded: ${JSON.stringify(previewChanged)}`)
chmodSync(caseDir, 0o555)
let changedFailed
try {
  changedFailed = await service.documentIntake(cwd, { action: 'commit', text: DOC3, expectedRev: previewChanged.rev, documentHash: previewChanged.documentHash, operationId: 'op-changed', by: 'human' })
} catch (error) {
  changedFailed = { ok: false, code: 'write_failed', message: error instanceof Error ? error.message : String(error) }
}
chmodSync(caseDir, 0o755)
assert.ok((changedFailed?.committed?.cases?.refused ?? []).length > 0, 'the changed case write was refused')
assert.equal(now().requirements.find((r) => r.id === 'R-OWN2')?.draft, true, 'the changed confirmed requirement stays a draft after the refused case')
assert.equal((now().consentOperations ?? []).some((op) => op.id === 'op-changed'), false, 'no completed operation for the changed requirement after refusal')
const previewChangedRetry = await service.documentIntake(cwd, { action: 'preview', text: DOC3 })
const changedRetry = await service.documentIntake(cwd, { action: 'commit', text: DOC3, expectedRev: previewChangedRetry.rev, documentHash: previewChangedRetry.documentHash, operationId: 'op-changed', by: 'human' })
assert.notEqual(changedRetry?.ok, false, `the repeat of the changed requirement was refused: ${JSON.stringify(changedRetry)}`)
assert.equal(now().requirements.find((r) => r.id === 'R-OWN2')?.draft, false, 'the repeat confirms the changed requirement once')
assert.equal(now().requirements.filter((r) => r.id === 'R-OWN2').length, 1, 'the changed requirement exists once')
assert.equal(now().status, 'ready', 'the record is ready again after the confirmed repeat')
assert.equal((now().consentOperations ?? []).filter((op) => op.id === 'op-changed').length, 1, 'the operation is recorded once')
assert.equal(existsSync(join(caseDir, 'case-changed.json')), true, 'the changed case exists once')

// 9. A changed section in the document is not confirmed against the old draft section.
const DOC4 = `# Plan
**Initiative:** h03-consent

### Requirement: Another capability
id: R-OWN2
capability: The owner accepts another changed capability.
acceptance: AC-1: the another changed requirement is confirmed

### Case: Section case
id: case-section
requirement: Section case requirement
expected: The section case is stored
reason: documented case
`
const preview4 = await service.documentIntake(cwd, { action: 'preview', text: DOC4 })
chmodSync(caseDir, 0o555)
let sectionFailed
try {
  sectionFailed = await service.documentIntake(cwd, { action: 'commit', text: DOC4, expectedRev: preview4.rev, documentHash: preview4.documentHash, operationId: 'op-section', by: 'human' })
} catch (error) {
  sectionFailed = { ok: false, code: 'write_failed', message: error instanceof Error ? error.message : String(error) }
}
chmodSync(caseDir, 0o755)
assert.equal(now().requirements.find((r) => r.id === 'R-OWN2')?.draft, true, 'the changed requirement is a draft before the section change check')
const DOC5 = DOC4.replace('### Requirement: Another capability', '### Requirement: Another capability (moved)')
const preview5 = await service.documentIntake(cwd, { action: 'preview', text: DOC5 })
const sectionCommit = await service.documentIntake(cwd, { action: 'commit', text: DOC5, expectedRev: preview5.rev, documentHash: preview5.documentHash, operationId: 'op-section', by: 'human' })
assert.equal(now().requirements.find((r) => r.id === 'R-OWN2')?.draft, true, 'a changed document section is not confirmed against the old draft section')
assert.ok((now().pendingImpacts ?? []).some((impact) => impact.requirementId === 'R-OWN2'), 'the open change of the draft stays in pendingImpacts after the section change')
assert.equal((now().consentOperations ?? []).some((op) => op.id === 'op-section'), false, 'the operation is not recorded as completed for the unconfirmed section change')

// 10. A requirement refused by parsing is not stored or confirmed.
const DOC6 = `# Plan
**Initiative:** h03-consent

### Requirement: Broken capability
id: R-BROKEN
title: Missing capability and acceptance
`
const preview6 = await service.documentIntake(cwd, { action: 'preview', text: DOC6 })
const broken = await service.documentIntake(cwd, { action: 'commit', text: DOC6, expectedRev: preview6.rev, documentHash: preview6.documentHash, operationId: 'op-broken', by: 'human' })
assert.ok((broken?.committed?.requirements?.refused ?? []).some((row) => row.id === 'R-BROKEN'), 'a requirement refused by parsing is named as refused')
assert.equal(now().requirements.some((r) => r.id === 'R-BROKEN'), false, 'a requirement refused by parsing is not stored')
assert.equal((now().consentOperations ?? []).some((op) => op.id === 'op-broken'), false, 'the operation is not completed when the only parsed requirement is refused')

// 11. A refused first write of the requirement data leaves no draft and no completed operation.
const DOC7 = `# Plan
**Initiative:** h03-consent

### Requirement: Data capability
id: R-DATA
capability: The owner accepts data that cannot be written.
acceptance: AC-1: the data requirement is stored
`
const preview7 = await service.documentIntake(cwd, { action: 'preview', text: DOC7 })
const analysisDir = join(cwd, 'docs', 'analysis')
chmodSync(analysisDir, 0o555)
let dataFailed
try {
  dataFailed = await service.documentIntake(cwd, { action: 'commit', text: DOC7, expectedRev: preview7.rev, documentHash: preview7.documentHash, operationId: 'op-data', by: 'human' })
} catch (error) {
  dataFailed = { ok: false, code: 'write_failed', message: error instanceof Error ? error.message : String(error) }
}
chmodSync(analysisDir, 0o755)
assert.equal(now().requirements.some((r) => r.id === 'R-DATA'), false, 'a requirement whose first write failed is not stored')
assert.equal((now().consentOperations ?? []).some((op) => op.id === 'op-data'), false, 'the operation is not completed when the first requirement write fails')
assert.ok((dataFailed?.committed?.requirements?.refused ?? []).some((row) => row.id === 'R-DATA') || dataFailed?.ok === false, 'the failed first write is reported')

// 12. Another document with the same requirement id changes the heading or criterion: the old
// draft is not replaced, nothing is substituted, the operationId is not claimed, and the original
// document can still confirm the original requirement after recovery.
const DOC8 = `# Plan
**Initiative:** h03-consent

### Requirement: Original changed capability
id: R-OWN3
capability: The owner accepts the original changed capability.
acceptance: AC-1: the original changed requirement is confirmed

### Case: Original draft case
id: case-draft-x
requirement: Original draft requirement
expected: The original draft case is stored
reason: documented case
`
const preview8 = await service.documentIntake(cwd, { action: 'preview', text: DOC8 })
chmodSync(caseDir, 0o555)
let originalFailed
try {
  originalFailed = await service.documentIntake(cwd, { action: 'commit', text: DOC8, expectedRev: preview8.rev, documentHash: preview8.documentHash, operationId: 'op-draft-x', by: 'human' })
} catch (error) {
  originalFailed = { ok: false, code: 'write_failed', message: error instanceof Error ? error.message : String(error) }
}
chmodSync(caseDir, 0o755)
assert.equal(now().requirements.find((r) => r.id === 'R-OWN3')?.draft, true, 'the changed requirement is a draft after the refused case write')
const draftSnapshot = JSON.stringify(now().requirements.find((r) => r.id === 'R-OWN3'))
const DOC9 = `# Plan
**Initiative:** h03-consent

### Requirement: Another heading for the same id
id: R-OWN3
capability: The owner accepts another capability.
acceptance: AC-1: another criterion for the same requirement
`
const preview9 = await service.documentIntake(cwd, { action: 'preview', text: DOC9 })
const otherCommit = await service.documentIntake(cwd, { action: 'commit', text: DOC9, expectedRev: preview9.rev, documentHash: preview9.documentHash, operationId: 'op-draft-x', by: 'human' })
const otherKept = JSON.stringify(now().requirements.find((r) => r.id === 'R-OWN3')) === draftSnapshot
assert.equal(otherKept, true, 'another document does not replace the draft section, hash or fields')
assert.equal(now().requirements.find((r) => r.id === 'R-OWN3')?.source?.document?.sha256, preview8.documentHash.replace(/^sha256:/, ''), 'the draft keeps the hash of the original document')
assert.equal((now().consentOperations ?? []).some((op) => op.id === 'op-draft-x'), false, 'the other document does not claim the operationId')
const preview8b = await service.documentIntake(cwd, { action: 'preview', text: DOC8 })
const originalRetry = await service.documentIntake(cwd, { action: 'commit', text: DOC8, expectedRev: preview8b.rev, documentHash: preview8b.documentHash, operationId: 'op-draft-x', by: 'human' })
assert.notEqual(originalRetry?.ok, false, `the repeat of the original document was refused: ${JSON.stringify(originalRetry)}`)
assert.notEqual(originalRetry?.code, 'operation_id_conflict', 'the original repeat is not an operation_id_conflict')
assert.equal(now().requirements.find((r) => r.id === 'R-OWN3')?.draft, false, 'the original document confirms the original changed requirement')
assert.equal(now().requirements.find((r) => r.id === 'R-OWN3')?.capability, 'The owner accepts the original changed capability.', 'the original requirement text is kept')
assert.equal(existsSync(join(caseDir, 'case-draft-x.json')), true, 'the original case exists once after the repeat')
assert.equal((now().consentOperations ?? []).filter((op) => op.id === 'op-draft-x').length, 1, 'the operation is recorded once after the original repeat')

console.log(JSON.stringify({ ok: true, check: 'h03-rules', copied: cwd, buildHash: BUILD_HASH, requirementVersion: now().requirements.find((r) => r.id === 'R-OWN').version, decisionHash: decisionHash.slice(0, 18), planRevision, gateBefore: gateBefore.code, gateAfter: gateAfter.ok, requirementVersionNow: now().requirements.find((r) => r.id === 'R-OWN').version, livePlanRevision: liveRevision, noMeasurement: noMeasure.code, documentHashRequired: docNoHash.code, oldAcceptance: 'PA-V2@2', acceptance: 'PA-V3', noStateDir: noStateDir.code, missedPlan: missedPlan.code, intakeCaseRefused: (intakeFailed?.committed?.cases?.refused ?? []).length, intakeRepeat: retriedIntake?.ok, changedRetry: changedRetry?.ok, sectionChanged: sectionCommit?.ok, brokenRefused: (broken?.committed?.requirements?.refused ?? []).map((row) => row.id).join(','), sectionPending: (now().pendingImpacts ?? []).length, dataFailed: dataFailed?.ok === false || (dataFailed?.committed?.requirements?.refused ?? []).length > 0, otherDraftKept: otherKept, originalRepeat: originalRetry?.ok, originalCode: originalRetry?.code }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
