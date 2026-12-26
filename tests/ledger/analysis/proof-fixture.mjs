/*
PROOF: one independent measured run and one owner document a test can hand to the Analysis Record
Behavior: writes docs/cases/<case>.json and runs/<case>/<run>/run.json the way the runner records
  them (author and runner preset `tester`, the wrong-product control, the surface and test hashes),
  and an owner document a requirement's basis points at with its sha256 and section. The service
  carries the real case library verdict (scripts/ledger/test-cases/lib/acceptance.mjs) as its
  independence seam, so a fixture cannot claim provenance the library would refuse.
Fails when: a test claiming a proof has no measured run behind it, the record cannot check the
  basis, or a self/unknown run would pass the seam.
Production path: scripts/ledger/analysis/store.mjs (admitCloseRuns, authorityOf, createService) and
  scripts/ledger/test-cases/lib/acceptance.mjs (runVerdictOf).
*/
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'
import { requirementVerdictOf, runVerdictOf } from '../../../scripts/ledger/test-cases/lib/acceptance.mjs'
export const OWNER_DECISION = '# Owner decision\n\n## Scope\n\nThe owner approves this capability for the record.\n'
export const FIXTURE_AT = '2026-12-03T10:00:00.000Z'
export const sha256 = (value) => createHash('sha256').update(value).digest('hex')

/** The basis a requirement carries: an owner message that named a section of a versioned file. */
export function ownerDocument(cwd, overrides = {}) {
  const path = 'docs/owner-decision.md'
  mkdirSync(join(cwd, 'docs'), { recursive: true })
  writeFileSync(join(cwd, path), OWNER_DECISION)
  return {
    by: 'owner',
    quote: 'The owner approves this capability.',
    kind: 'document',
    message: { sessionId: 'session-owner', messageId: 'message-owner-1' },
    document: { path, sha256: sha256(OWNER_DECISION), section: '## Scope' },
    ...overrides,
  }
}

/** The analysis service with the real case library verdict, the implementer being `backend`. */
export function independentService() {
  return createService({
    independence: (cwd, query) => runVerdictOf(cwd, { ...query, implementerPreset: 'backend' }),
    verdict: (cwd, query) => requirementVerdictOf(cwd, query),
  }, { warn() {}, info() {} })
}

/**
 * One acceptable case record and its green run artifact; returns the proofRun reference.
 * @param criteria - the criteria the case says it measured; the first is its primary criterionId.
 */
export function independentRun(cwd, { caseId = 'CASE-1', runId = 'RUN-1', taskId = 'TASK-1', criteria = ['AC-1'], analysisRecord = '', requirementId = '' } = {}) {
  const command = 'node --test tests/fixture.test.mjs'
  const testPath = 'test.mjs'
  const surfacePath = 'src/a.js'
  const testText = '// fixture: the library record is the subject\n'
  const surfaceText = 'export const a = 1\n'
  mkdirSync(join(cwd, 'src'), { recursive: true })
  mkdirSync(join(cwd, 'docs', 'cases', 'runs', caseId, runId), { recursive: true })
  writeFileSync(join(cwd, testPath), testText)
  writeFileSync(join(cwd, surfacePath), surfaceText)
  const runBy = { preset: 'tester', sessionId: 'session-tester', taskId }
  const record = {
    id: caseId,
    status: 'verified',
    automated: true,
    purpose: 'acceptance',
    testPath,
    runCommand: command,
    testHash: sha256(testText),
    surfaceFiles: [{ path: surfacePath, sha256: sha256(surfaceText) }],
    linkedTaskId: taskId,
    criterionId: criteria[0],
    coveredCriterionIds: [...criteria],
    authorPreset: 'tester',
    authorRole: 'tester',
    lastVerified: { source: 'runner', runId, at: FIXTURE_AT, runBy },
    runs: [{ runId, at: FIXTURE_AT, mode: 'green', passed: true, exitCode: 0, head: 'green-head', runBy }],
    redFirst: { source: 'wrong-product', cwd: '/tmp/wrong-product-fixture', head: 'wrong-head', runId: 'run-red', command, exitCode: 1 },
    failsWhen: 'the capability is absent',
    trigger: 'the fixture command',
    oracle: 'the fixture assertion',
    realism: 'a measured run of the real library layout',
    revision: 1,
    createdAt: FIXTURE_AT,
    updatedAt: FIXTURE_AT,
    ...(analysisRecord !== '' && requirementId !== '' ? { verdicts: [{ analysisRecord, requirementId, taskId, caseId, runId, passed: true, role: 'tester', sessionId: 'session-tester', at: FIXTURE_AT, source: 'case_verify' }] } : {}),
  }
  writeFileSync(join(cwd, 'docs', 'cases', `${caseId}.json`), `${JSON.stringify(record, null, 2)}\n`)
  const artifact = {
    runId, at: FIXTURE_AT, mode: 'green', runBy, exitCode: 0, passed: true,
    commandSha256: sha256(command), head: 'green-head', cwd, cwdRelative: '.', durationMs: 1,
  }
  writeFileSync(join(cwd, 'docs', 'cases', 'runs', caseId, runId, 'run.json'), `${JSON.stringify(artifact, null, 2)}\n`)
  return { requirementId: '', taskId, caseId, runId }
}
