/*
PROOF: R-CLOSE verdicts gate both confirming paths and completion checks stale registry + architect verdict.
Behavior: a close or direct proofRun without a verdict naming the exact requirement is refused
  verdict_required; a neighbour verdict does not count; an objection returns the requirement to
  work (verdict_objection); completion refuses a stale registered document and a missing or stale
  architect verdict with path, reason and fix, and passes on a fresh current registry.
Fails when: a confirming path bypasses the verdict, a neighbour verdict counts, completion trusts
  the stored projection instead of the core staleness calculation, or a fresh registry fails.
Production path: scripts/ledger/analysis/lib/analysis-service-evidence.mjs, analysis-check.mjs,
  analysis-completion-context.mjs; scripts/ledger/project-state/lib/docs-registry.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'
import { requirementVerdictOf, runVerdictOf } from '../../../scripts/ledger/test-cases/lib/acceptance.mjs'
import { independentRun, ownerDocument } from './proof-fixture.mjs'
import { completionContext } from '../../../scripts/ledger/project-state/lib/completion-context.mjs'

const HUMAN = { what: 'проверка вердикта', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const INIT = 'r-close'
const service = () => createService({
  independence: (cwd, query) => runVerdictOf(cwd, { ...query, implementerPreset: 'backend' }),
  verdict: (cwd, query) => requirementVerdictOf(cwd, query),
  completionContext: (cwd, now) => completionContext(cwd, now),
}, { warn() {}, info() {} })

async function record(cwd) {
  const made = await service().upsert(cwd, { initiative: INIT, human: HUMAN, patch: {
    title: 'Verdict gate', requestedSolution: 'close only on a named verdict',
    businessOutcome: { problem: 'no gate', outcome: 'named verdict', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'close', actors: ['root'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'store', responsibility: 'gate', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one gate'] },
    requirements: [
      { id: 'R-1', kind: 'FR', text: 'One closes on a verdict.', acceptance: ['AC-1'], capability: 'The owner sees one closed.', status: 'unverified', source: ownerDocument(cwd), criteria: [{ id: 'AC-1', text: 'one' }] },
      { id: 'R-2', kind: 'FR', text: 'Two is the neighbour.', acceptance: ['AC-2'], capability: 'The owner sees two closed.', status: 'unverified', source: ownerDocument(cwd), criteria: [{ id: 'AC-2', text: 'two' }] },
    ],
    trace: [
      { requirementId: 'R-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] },
      { requirementId: 'R-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-2', evidence: [] }] },
    ],
    status: 'ready',
  } })
  assert.equal(made.ok, true, JSON.stringify(made))
  return made.rev
}

async function caseWithVerdict(cwd, { analysisRecord, requirementId, taskId, criteria, passed = true }) {
  independentRun(cwd, { taskId, criteria, ...(analysisRecord === undefined ? {} : { analysisRecord, requirementId }) })
  if (passed === false) {
    const path = join(cwd, 'docs', 'cases', 'CASE-1.json')
    const record = JSON.parse(await readFile(path, 'utf8'))
    record.verdicts = record.verdicts.map((verdict) => ({ ...verdict, passed: false, failure: 'the criterion fails on the live tree' }))
    await writeFile(path, JSON.stringify(record, null, 2) + '\n')
  }
}

test('close and direct confirmation without a verdict are both refused verdict_required', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'r-close-'))
  const rev = await record(cwd)
  await caseWithVerdict(cwd, { requirementId: 'R-TRUE', criteria: ['AC-1'], taskId: 'TASK-1' })
  // a case with no verdict at all: remove the verdict written by the helper for another requirement
  const path = join(cwd, 'docs', 'cases', 'CASE-1.json')
  const raw = JSON.parse(await readFile(path, 'utf8'))
  delete raw.verdicts
  await writeFile(path, JSON.stringify(raw, null, 2) + '\n')
  const close = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [{ caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(close.ok, false)
  assert.equal(close.code, 'verdict_required', JSON.stringify(close))
  const direct = await service().upsert(cwd, { initiative: INIT, expectedRev: rev, patch: {}, proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(direct.ok, false)
  assert.equal(direct.code, 'verdict_required', JSON.stringify(direct))
})

async function setVerdictRole(cwd, role) {
  const path = join(cwd, 'docs', 'cases', 'CASE-1.json')
  const record = JSON.parse(await readFile(path, 'utf8'))
  record.verdicts = record.verdicts.map((verdict) => ({ ...verdict, role }))
  await writeFile(path, JSON.stringify(record, null, 2) + '\n')
}

test('a verdict from another role is refused on both confirming paths, and the tester verdict is accepted', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'r-close-role-'))
  const rev = await record(cwd)
  await caseWithVerdict(cwd, { analysisRecord: INIT, requirementId: 'R-1', criteria: ['AC-1'], taskId: 'TASK-1' })
  await setVerdictRole(cwd, 'backend')
  const close = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [{ caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(close.ok, false)
  assert.equal(close.code, 'verdict_role_required', JSON.stringify(close))
  const direct = await service().upsert(cwd, { initiative: INIT, expectedRev: rev, patch: {}, proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(direct.ok, false)
  assert.equal(direct.code, 'verdict_role_required', JSON.stringify(direct))
  await setVerdictRole(cwd, 'tester')
  const accepted = await service().upsert(cwd, { initiative: INIT, expectedRev: rev, patch: {}, proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', INIT + '.json'), 'utf8'))
  assert.equal(after.requirements.find((row) => row.id === 'R-1').status, 'proven')
  const closeCwd = await mkdtemp(join(tmpdir(), 'r-close-role-close-'))
  await record(closeCwd)
  await caseWithVerdict(closeCwd, { analysisRecord: INIT, requirementId: 'R-1', criteria: ['AC-1'], taskId: 'TASK-1' })
  const closed = service().recordEvidence(closeCwd, { taskId: 'TASK-1', runs: [{ caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.deepEqual(closed.proven, [INIT + '/R-1'])
})

test('authority is checked before an objection on both confirming paths', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'r-close-objection-role-'))
  const rev = await record(cwd)
  await caseWithVerdict(cwd, { analysisRecord: INIT, requirementId: 'R-1', criteria: ['AC-1'], taskId: 'TASK-1', passed: false })
  await setVerdictRole(cwd, 'backend')
  const close = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [{ caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(close.ok, false)
  assert.equal(close.code, 'verdict_role_required', JSON.stringify(close))
  const direct = await service().upsert(cwd, { initiative: INIT, expectedRev: rev, patch: {}, proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(direct.ok, false)
  assert.equal(direct.code, 'verdict_role_required', JSON.stringify(direct))
  await setVerdictRole(cwd, 'tester')
  const closeObjection = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [{ caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(closeObjection.ok, false)
  assert.equal(closeObjection.code, 'verdict_objection', JSON.stringify(closeObjection))
  const directObjection = await service().upsert(cwd, { initiative: INIT, expectedRev: rev, patch: {}, proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(directObjection.ok, false)
  assert.equal(directObjection.code, 'verdict_objection', JSON.stringify(directObjection))
})

test('a neighbour requirement verdict does not count', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'r-close-neighbour-'))
  const rev = await record(cwd)
  await caseWithVerdict(cwd, { analysisRecord: INIT, requirementId: 'R-2', criteria: ['AC-1'], taskId: 'TASK-1' })
  const direct = await service().upsert(cwd, { initiative: INIT, expectedRev: rev, patch: {}, proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(direct.ok, false)
  assert.equal(direct.code, 'verdict_required', JSON.stringify(direct))
  assert.match(String(direct.message), /R-1/)
})

test('an objection returns the requirement to work and does not prove it', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'r-close-objection-'))
  const rev = await record(cwd)
  await caseWithVerdict(cwd, { analysisRecord: INIT, requirementId: 'R-1', criteria: ['AC-1'], taskId: 'TASK-1', passed: false })
  const direct = await service().upsert(cwd, { initiative: INIT, expectedRev: rev, patch: {}, proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(direct.ok, false)
  assert.equal(direct.code, 'verdict_objection', JSON.stringify(direct))
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', INIT + '.json'), 'utf8'))
  assert.equal(after.requirements.find((row) => row.id === 'R-1').status, 'unverified')
})

const REGISTRY_HEADER = '# Registry\n\n| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |\n|---|---|---|---|---|---|---|\n'
async function completionWorkspace(stale) {
  const cwd = await mkdtemp(join(tmpdir(), 'r-close-complete-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await writeFile(join(cwd, 'docs', 'GUIDE.md'), '# Guide\n')
  await writeFile(join(cwd, 'PLAN.md'), '# Plan\n')
  await writeFile(join(cwd, 'UX-PLAN.md'), '# UX Plan\n')
  const reviewed = stale ? '2020-01-01' : '2026-12-14'
  const next = stale ? '2020-01-02' : '2099-01-01'
  await writeFile(join(cwd, 'docs', 'INDEX.md'), REGISTRY_HEADER + '| docs/GUIDE.md | справочник | owner | guide | ' + next + ' | ' + reviewed + ' | |\n')
  const made = await service().upsert(cwd, { initiative: INIT, human: HUMAN, patch: {
    title: 'Plan completion', requestedSolution: 'complete on verdict', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'complete', actors: ['root'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'core', responsibility: 'complete', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one'] },
    requirements: [{ id: 'R-1', kind: 'FR', text: 'Parked.', acceptance: ['a'], capability: 'The owner can revisit.', status: 'deferred', reason: 'next revision', expiresAt: '2027-01-01T00:00:00.000Z', ownerQuote: 'park it', source: ownerDocument(cwd), criteria: [{ id: 'AC-1', text: 'a' }] }],
    trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-1', status: 'deferred', tasks: [] }],
    status: 'ready',
  } })
  assert.equal(made.ok, true, JSON.stringify(made))
  return { cwd, rev: made.rev }
}

test('completion refuses a stale registered document through the core calculation with path, reason and fix', async () => {
  const { cwd, rev } = await completionWorkspace(true)
  const ctx = completionContext(cwd)
  const withVerdict = await service().upsert(cwd, { initiative: INIT, expectedRev: rev, patch: {
    architectVerdict: { verdict: 'approved', planFingerprint: ctx.plan.fingerprint, registryFingerprint: ctx.registry.fingerprint, at: '2026-12-14T12:00:00.000Z', role: 'architect' },
  } })
  assert.equal(withVerdict.ok, true, JSON.stringify(withVerdict))
  const blocked = await service().upsert(cwd, { initiative: INIT, expectedRev: withVerdict.rev, patch: { status: 'completed' } })
  assert.equal(blocked.ok, false)
  assert.equal(blocked.code, 'completion_blocked', JSON.stringify(blocked))
  assert.match(String(blocked.message), /docs\/GUIDE\.md/)
  assert.match(String(blocked.message), /document_review_overdue/)
  assert.match(String(blocked.message), /fix:/)
})

test('completion refuses a plan verdict from another role and accepts the architect verdict with current fingerprints', async () => {
  const { cwd, rev } = await completionWorkspace(false)
  const ctx = completionContext(cwd)
  const wrong = await service().upsert(cwd, { initiative: INIT, expectedRev: rev, patch: {
    architectVerdict: { verdict: 'approved', planFingerprint: ctx.plan.fingerprint, registryFingerprint: ctx.registry.fingerprint, at: '2026-12-14T12:00:00.000Z', role: 'backend' },
  } })
  assert.equal(wrong.ok, true, JSON.stringify(wrong))
  const blocked = await service().upsert(cwd, { initiative: INIT, expectedRev: wrong.rev, patch: { status: 'completed' } })
  assert.equal(blocked.ok, false)
  assert.equal(blocked.code, 'completion_blocked', JSON.stringify(blocked))
  assert.equal(blocked.findings.some((finding) => finding.code === 'architect_verdict_role_required'), true, JSON.stringify(blocked.findings))
  const fresh = await service().upsert(cwd, { initiative: INIT, expectedRev: wrong.rev, patch: {
    architectVerdict: { verdict: 'approved', planFingerprint: ctx.plan.fingerprint, registryFingerprint: ctx.registry.fingerprint, at: '2026-12-14T12:00:00.000Z', role: 'architect' },
  } })
  assert.equal(fresh.ok, true, JSON.stringify(fresh))
  const completed = await service().upsert(cwd, { initiative: INIT, expectedRev: fresh.rev, patch: { status: 'completed' } })
  assert.equal(completed.ok, true, JSON.stringify(completed))
  assert.equal(completed.completion.ok, true)
})

test('completion refuses a missing or stale architect verdict and passes on a fresh registry', async () => {
  const missing = await completionWorkspace(false)
  const noVerdict = await service().upsert(missing.cwd, { initiative: INIT, expectedRev: missing.rev, patch: { status: 'completed' } })
  assert.equal(noVerdict.ok, false)
  assert.equal(noVerdict.code, 'completion_blocked')
  assert.match(String(noVerdict.message), /architect plan-completion verdict/)
  const ctx = completionContext(missing.cwd)
  const wrong = await service().upsert(missing.cwd, { initiative: INIT, expectedRev: missing.rev, patch: {
    architectVerdict: { verdict: 'approved', planFingerprint: 'old-plan', registryFingerprint: 'old-registry', at: '2026-12-14T12:00:00.000Z', role: 'architect' },
  } })
  assert.equal(wrong.ok, true, JSON.stringify(wrong))
  const staleVerdict = await service().upsert(missing.cwd, { initiative: INIT, expectedRev: wrong.rev, patch: { status: 'completed' } })
  assert.equal(staleVerdict.ok, false)
  assert.equal(staleVerdict.code, 'completion_blocked')
  assert.match(String(staleVerdict.message), /plan fingerprint|registry/)
  const fresh = await service().upsert(missing.cwd, { initiative: INIT, expectedRev: wrong.rev, patch: {
    architectVerdict: { verdict: 'approved', planFingerprint: ctx.plan.fingerprint, registryFingerprint: ctx.registry.fingerprint, at: '2026-12-14T12:00:00.000Z', role: 'architect' },
  } })
  assert.equal(fresh.ok, true, JSON.stringify(fresh))
  const completed = await service().upsert(missing.cwd, { initiative: INIT, expectedRev: fresh.rev, patch: { status: 'completed' } })
  assert.equal(completed.ok, true, JSON.stringify(completed))
  assert.equal(completed.completion.ok, true)
  assert.equal(completed.completion.registry.current, true)
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
