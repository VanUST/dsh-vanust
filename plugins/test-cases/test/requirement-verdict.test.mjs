/*
PROOF: case_verify records per-requirement verdicts on the observation record next to the exact run.
Behavior: one case_verify with two verdicts names both requirements, task, case and run, stamps
  role and session from the calling harness, and keeps the verdict distinct from the measurement.
Fails when: the verdict loses a requirement, stores a caller-supplied role/session, or names a run
  the case did not measure.
Production path: plugins/test-cases/lib/test-cases-tools-run.mjs (case_verify verdicts),
  plugins/test-cases/lib/acceptance.mjs (requirementVerdictOf).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createTools } from '../test-cases.mjs'
import { requirementVerdictOf } from '../lib/acceptance.mjs'

const COMMAND = 'node -e "console.log(1)"'
const exec = (cwd) => ({ agent: { session: { id: 'sess-tester-1', header: { cwd, agentPreset: 'tester' } } } })

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), 'verdict-case-'))
  const dir = join(cwd, 'docs', 'cases')
  mkdirSync(join(cwd, 'test'), { recursive: true })
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(cwd, 'test', 't.test.mjs'), '// fixture\n')
  const record = {
    schemaVersion: 1, id: 'one-case-two-requirements', title: 'One case covers two requirements',
    requirement: 'The case records a verdict per requirement', expected: 'both verdicts are stored',
    kind: 'regression', source: 'agent', automated: true, testPath: 'test/t.test.mjs', runCommand: COMMAND,
    status: 'unverified', reqId: 'R-1', authorPreset: 'tester', purpose: 'acceptance',
    surfaceFiles: [{ path: 'test/t.test.mjs', sha256: 'x' }], revision: 1, history: [], evidence: {},
    runs: [{ runId: 'RUN-1', at: '2026-12-14T10:00:00.000Z', mode: 'green', passed: true, exitCode: 0 }],
  }
  writeFileSync(join(dir, record.id + '.json'), JSON.stringify(record, null, 2) + '\n')
  return { cwd, dir, record }
}

test('one case_verify stores a verdict per requirement, stamped by the harness', async () => {
  const { cwd, dir } = fixture()
  const tools = createTools({ dir: 'docs/cases' })
  const result = await tools.case_verify.execute({
    id: 'one-case-two-requirements', expectedRevision: 1, passed: true,
    evidence: { command: COMMAND, output: '1', exitCode: 0, cwd },
    verdicts: [
      { analysisRecord: 'init-a', requirementId: 'R-1', taskId: 'TASK-1', runId: 'RUN-1', checked: 'path closed' },
      { analysisRecord: 'init-a', requirementId: 'R-2', taskId: 'TASK-2', runId: 'RUN-1', untested: 'neighbour path' },
    ],
  }, exec(cwd))
  assert.equal(result.ok, true, JSON.stringify(result))
  const record = JSON.parse(readFileSync(join(dir, 'one-case-two-requirements.json'), 'utf8'))
  assert.equal(record.verdicts.length, 2)
  for (const verdict of record.verdicts) {
    assert.equal(verdict.caseId, 'one-case-two-requirements')
    assert.equal(verdict.role, 'tester')
    assert.equal(verdict.sessionId, 'sess-tester-1')
    assert.equal(verdict.runId, 'RUN-1')
  }
  const found = requirementVerdictOf(cwd, { analysisRecord: 'init-a', requirementId: 'R-2', taskId: 'TASK-2', caseId: 'one-case-two-requirements', runId: 'RUN-1' })
  assert.equal(found.ok, true, JSON.stringify(found))
  const neighbour = requirementVerdictOf(cwd, { analysisRecord: 'init-a', requirementId: 'R-3', taskId: 'TASK-2', caseId: 'one-case-two-requirements', runId: 'RUN-1' })
  assert.equal(neighbour.code, 'verdict_required', JSON.stringify(neighbour))
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
