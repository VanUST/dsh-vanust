/*
PROOF: evidence is bound to the measured bytes, surface drift refuses, and a live red makes violated
Behavior: run.json records testHash and surfaceFiles at run time; analysis evidence builds its
  fingerprint from those; recordEvidence refuses with evidence_drift when a surface byte changed
  before the close; a green-mode run that FAILED writes evidence and sets the requirement violated.
Fails when: evidence only names case/run, a changed surface still proves, or a failed live run is
  silently skipped or marked proven.
Production path: plugins/test-cases/lib/runner.mjs (run.json testHash/surfaceFiles),
  plugins/analysis/store.mjs (treeBuildOf, admitCloseRuns, recordEvidence) and
  plugins/test-cases/lib/acceptance.mjs (runVerdictOf - the provenance seam the fixture wires;
  a self-run or an unknown run proves nothing).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../plugins/analysis/store.mjs'
import { requirementVerdictOf, runVerdictOf } from '../../plugins/test-cases/lib/acceptance.mjs'
import { createTools } from '../../plugins/test-cases/test-cases.mjs'
const verifyVerdict = (cwd, id, revision, verdicts, command = 'node --test test.mjs') => createTools({ dir: 'docs/cases' }).case_verify.execute({ id, expectedRevision: revision, passed: true, evidence: { command, output: 'ok', exitCode: 0, cwd }, verdicts }, { agent: { session: { id: 'sess-tester-1', header: { cwd, agentPreset: 'tester' } } } }).then((result) => assert.equal(result.ok, true, JSON.stringify(result)))
const hash = (text) => createHash('sha256').update(text).digest('hex')
const logger = { warn() {}, info() {} }
// THE PROVENANCE SEAM (ARCH-HARNESS-1), the same shape tests/b1/harness.mjs wires: the record asks
// the case library for the verdict on THIS task, case and run, and never reads `runBy` itself.
// The production caller is the taskboard, which passes the row's recorded implementer; this
// fixture has no board, so it names the implementer the close would pass ('backend').
const service = () => createService({
  independence: (cwd, query) => runVerdictOf(cwd, { implementerPreset: 'backend', ...query }),
  verdict: (cwd, query) => requirementVerdictOf(cwd, query),
}, logger)

async function workspace({ exitCode = 0, passed = true } = {}) {
  const cwd = await mkdtemp(join(tmpdir(), 'b10-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases', 'runs', 'case-1', 'RUN-1'), { recursive: true })
  await mkdir(join(cwd, 'src'), { recursive: true })
  await mkdir(join(cwd, 'docs'), { recursive: true })
  const code = 'export const a = 1\n'
  const testCode = 'test\n'
  await writeFile(join(cwd, 'src', 'a.js'), code)
  await writeFile(join(cwd, 'test.mjs'), testCode)
  // THE BASIS THE RECORD CAN ACT ON (ARCH-HARNESS-1): the owner's message that named one section
  // of a versioned document. A proof needs an approved basis as well as an independent run.
  const ownerDoc = '# Owner decision\n\n## Scope\n\nThe owner asked for the measured bytes.\n'
  await writeFile(join(cwd, 'docs', 'owner-decision.md'), ownerDoc)
  // A CASE THE LIBRARY CAN ACCEPT: an independent author and runner ('tester', not the
  // implementer), the measured control refusal on another product, and the surface hashes the run
  // measured. Without them the record admits no proof at all - which is what the seam is for.
  const at = '2026-12-03T10:00:00.000Z'
  const runCommand = 'node --test test.mjs'
  const runBy = { preset: 'tester', sessionId: 'session-tester', taskId: 'TASK-1' }
  await writeFile(join(cwd, 'docs', 'cases', 'case-1.json'), JSON.stringify({
    id: 'case-1', revision: 1, status: 'verified', automated: true, purpose: 'acceptance', testPath: 'test.mjs',
    runCommand, testHash: hash(testCode),
    surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }], criterionId: 'AC-1', coveredCriterionIds: ['AC-1'],
    linkedTaskId: 'TASK-1', authorPreset: 'tester', authorRole: 'tester',
    lastVerified: { source: 'runner', runId: 'RUN-1', at, runBy },
    redFirst: { source: 'wrong-product', cwd: '/tmp/b10-wrong-product', head: 'wrong-head', runId: 'run-red', command: runCommand, exitCode: 1 },
    failsWhen: 'the measured fingerprint is lost or a changed surface still proves',
    trigger: 'recordEvidence with a run of this case',
    oracle: 'the evidence build hash and the evidence_drift refusal',
    realism: 'a measured run of the real case library layout',
    runs: [{ runId: 'RUN-1', at, mode: 'green', passed, exitCode, head: 'green-head', runBy, commandSha256: hash(runCommand) }],
  }) + '\n')
  await writeFile(join(cwd, 'docs', 'cases', 'runs', 'case-1', 'RUN-1', 'run.json'), JSON.stringify({
    runId: 'RUN-1', at, mode: 'green', runBy, exitCode, passed, commandSha256: hash(runCommand), head: 'green-head',
    testHash: hash(testCode), surfaceFiles: [{ path: 'src/a.js', sha256: hash(code) }],
  }) + '\n')
  const made = await service().upsert(cwd, {
    initiative: 'bytes', patch: {
      title: 'Bytes', requestedSolution: 'Bind proof to bytes.', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
      process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      invariants: [{ id: 'I-1', text: 'one' }],
      requirements: [{
        id: 'FR1', kind: 'FR', text: 'A requirement.', acceptance: ['one'], capability: 'The owner can use it.', status: 'unverified',
        source: {
          by: 'owner', kind: 'document', quote: 'The owner asked for the measured bytes.',
          message: { sessionId: 'session-owner', messageId: 'message-owner-1' },
          document: { path: 'docs/owner-decision.md', sha256: hash(ownerDoc), section: '## Scope' },
        },
      }],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  if (exitCode === 0 && passed) await verifyVerdict(cwd, 'case-1', 1, [{ analysisRecord: 'bytes', requirementId: 'FR1', taskId: 'TASK-1', runId: 'RUN-1' }])
  return { cwd, made }
}
const run = { caseId: 'case-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1'] }
test('evidence carries the measured fingerprint and a changed surface refuses the close', async () => {
  const { cwd } = await workspace()
  const ok = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [run] })
  assert.equal(ok.ok, true, JSON.stringify(ok))
  assert.deepEqual(ok.proven, ['bytes/FR1'])
  const read = service().read(cwd, { initiative: 'bytes' }).record
  const evidence = read.trace[0].tasks[0].evidence[0]
  assert.match(evidence.build.hash, /^[0-9a-f]{64}$/)
  await writeFile(join(cwd, 'src', 'a.js'), 'export const a = 2\n')
  const drift = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [run] })
  assert.equal(drift.code, 'evidence_drift', JSON.stringify(drift))
})
test('a live green-mode failure makes the requirement violated', async () => {
  const { cwd } = await workspace({ exitCode: 1, passed: false })
  const result = service().recordEvidence(cwd, { taskId: 'TASK-1', runs: [run] })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(result.violated, ['bytes/FR1'])
  const read = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'bytes.json'), 'utf8'))
  assert.equal(read.requirements[0].status, 'violated')
  assert.equal(read.trace[0].tasks[0].evidence[0].exitCode, 1)
})
