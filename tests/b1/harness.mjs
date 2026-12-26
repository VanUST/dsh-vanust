/* PROOF: close a task using a measured case in an isolated workspace.
Behavior: the record, case and task services share the same workspace.
Fails when: a rejected run can close a task or the close loses its evidence.
Production path: scripts/ledger/{analysis/store,taskboard/service,test-cases/lib/acceptance}.mjs */
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../scripts/ledger/analysis/store.mjs'
import { runVerdictOf } from '../../scripts/ledger/test-cases/lib/acceptance.mjs'
import { bindBoard } from '../../scripts/ledger/taskboard/service.mjs'
import { gateForTask, verificationPlan } from '../../scripts/ledger/test-cases/lib/test-cases-gate.mjs'
import { readCase, writeCase } from '../../scripts/ledger/test-cases/lib/store.mjs'
import { checkRevision } from '../../scripts/ledger/test-cases/lib/test-cases-rules.mjs'
import { collectVerdicts } from '../../scripts/ledger/test-cases/lib/verdicts.mjs'
export const NOW = '2026-12-02T00:00:00.000Z'
export const RUN_AT = '2026-12-02T12:00:00.000Z'
export const RUN_COMMAND = 'node --test tests/b1/fixture-case.test.mjs'
export const CASE_TEST_PATH = 'tests/b1/fixture-case.test.mjs'
export const SURFACE_PATH = 'src/product.mjs'
export function verifyVerdict(cwd, id, revision, verdicts, command = 'node --test test.mjs') {
  const dir = join(cwd, 'docs/cases'), { record } = readCase(dir, id)
  checkRevision(record, revision)
  const args = { passed: true, verdicts, evidence: { command, output: 'ok', exitCode: 0, cwd } }
  const { status, evidence, lastVerified } = verificationPlan(record, args, cwd)
  const session = { id: 'sess-tester-1', header: { cwd, agentPreset: 'tester' } }
  const rows = collectVerdicts(record, args, { agent: { session } }, {})
  writeCase(dir, { ...record, status, evidence, lastVerified, revision: revision + 1, verdicts: [...(record.verdicts ?? []), ...rows] })
}
export const OWNER_DOC_PATH = 'docs/owner-decision.md'
export const OWNER_DOC_TEXT = '# Owner decision\n\n## Scope\n\nThe owner asked for one accepted run on the traced task.\n'
export const sha256 = (value) => createHash('sha256').update(value).digest('hex')
export const fileSha = (path) => sha256(readFileSync(path))
/** A temp workspace with the four directories a close reads and one surface file to hash. */
export function workspace(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'b1-case-'))
  for (const dir of ['.dsh', 'docs/analysis', 'docs/cases', 'tests/b1', 'src']) {
    mkdirSync(join(cwd, dir), { recursive: true })
  }
  writeFileSync(join(cwd, SURFACE_PATH), 'export const sentinel = true\n')
  writeFileSync(join(cwd, OWNER_DOC_PATH), OWNER_DOC_TEXT)
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  return cwd
}
export function createAnalysis() {
  // CT-INDEPENDENCE: the record asks the case library for the exact run it is handed. The close
  // passes the row's recorded implementer, so the fixture author/runner (tester) is compared with it.
  return createService({
    independence: (cwd, query) => runVerdictOf(cwd, query),
  }, { warn() {}, info() {} })
}
/** The minimum body a ready Analysis Record needs; tests override requirements and trace. */
export function analysisPatch(overrides = {}) {
  return {
    title: 'B1 acceptance fixture',
    status: 'ready',
    requestedSolution: 'close writes the run it accepted',
    businessOutcome: { problem: 'a close does not say what was checked', outcome: 'the record says which run proved it', successMetrics: [] },
    process: { current: [], target: [{ id: 'P-1', name: 'close a task', actors: ['orchestrator'] }] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'analysis record', responsibility: 'own the evidence', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one close path'] },
    requirements: [requirement()],
    trace: [traceRow()],
    ...overrides,
  }
}
export function requirement(overrides = {}) {
  return {
    id: 'FR1',
    kind: 'FR',
    text: 'a close writes the run it accepted',
    acceptance: ['the accepted run is recorded on the traced task'],
    capability: 'The owner can tell which run proved the requirement.',
    status: 'planned',
    source: {
      by: 'owner',
      quote: 'The owner asked for one accepted run on the traced task.',
      kind: 'document',
      message: { sessionId: 'session-owner', messageId: 'message-owner-1' },
      document: { path: OWNER_DOC_PATH, sha256: sha256(OWNER_DOC_TEXT), section: '## Scope' },
    },
    ...overrides,
  }
}
export function traceRow(overrides = {}) {
  return {
    requirementId: 'FR1',
    processId: 'P-1',
    componentId: 'C-1',
    contractIds: [],
    dataIds: [],
    status: 'planned',
    tasks: [{ taskId: 'task-1', role: 'BACKEND', at: NOW, evidence: [] }],
    ...overrides,
  }
}
export function seedRecord(analysis, cwd, { initiative = 'evidence', patch } = {}) {
  return analysis.upsert(cwd, { initiative, patch: patch ?? analysisPatch() })
}
/**
 * Write a case that the REAL library rule accepts: verified by a runner, run artifact present,
 * author/run presets independent of `backend`, wrong-product red saved, surface and test hashes
 * matching the temp workspace.
 *
 * `extraRuns` lets a scenario name a run that is NOT the accepted one (wrong exit code) while
 * the case itself stays acceptable - the close must judge the run it is handed, not the last
 * green one.
 */
export function acceptedCase(cwd, {
  id = 'case-a',
  linkedTaskId = 'task-1',
  reqId = 'FR1', criterionId = 'AC-1',
  runId = 'run-a',
  head = 'green-head',
  extraRuns = [],
  omitCriterion = false,
  omitRed = false,
} = {}) {
  writeFileSync(join(cwd, CASE_TEST_PATH), '// fixture case: the library record is the subject of these tests\n')
  const runBy = { preset: 'tester', sessionId: 'session-tester', taskId: linkedTaskId }
  const commandSha = sha256(RUN_COMMAND)
  const record = {
    id,
    title: `fixture ${id}`,
    requirement: 'a close writes the run it accepted',
    expected: 'the accepted run is recorded on the traced task',
    kind: 'regression',
    source: 'agent',
    status: 'verified',
    automated: true,
    purpose: 'acceptance',
    testPath: CASE_TEST_PATH,
    runCommand: RUN_COMMAND,
    testHash: fileSha(join(cwd, CASE_TEST_PATH)),
    surfaceFiles: [{ path: SURFACE_PATH, sha256: fileSha(join(cwd, SURFACE_PATH)) }],
    linkedTaskId,
    reqId,
    authorPreset: 'tester',
    authorRole: 'tester',
    lastVerified: { source: 'runner', runId, at: RUN_AT, runBy },
    runs: [
      { runId, at: RUN_AT, mode: 'green', passed: true, exitCode: 0, head, runBy, commandSha256: commandSha },
      ...extraRuns,
    ],
    ...(omitRed ? {} : { redFirst: { source: 'wrong-product', cwd: '/tmp/b1-wrong-product', head: 'wrong-head', runId: 'run-red', command: RUN_COMMAND, exitCode: 1 } }),
    failsWhen: 'a close writes a run that was not accepted for this task',
    trigger: 'task_close with a run reference',
    oracle: 'ARCH-EVIDENCE-1 and AC-1',
    realism: 'the confirmed evidence contract and the task close path',
    realismReviewedBy: 'orchestrator',
    realismReviewedAt: NOW,
    revision: 1,
    createdAt: NOW,
    updatedAt: NOW,
  }
  if (omitCriterion) delete record.criterionId
  else record.criterionId = criterionId
  writeFileSync(join(cwd, 'docs', 'cases', `${id}.json`), `${JSON.stringify(record, null, 2)}\n`)
  writeRun(cwd, { caseId: id, runId, runBy, exitCode: 0, passed: true, head })
  for (const run of extraRuns) {
    writeRun(cwd, { caseId: id, runId: run.runId, runBy, exitCode: run.exitCode ?? 1, passed: run.passed === true, head: run.head ?? head })
  }
  return record
}
export function writeRun(cwd, { caseId, runId, runBy, exitCode, passed, head }) {
  const dir = join(cwd, 'docs', 'cases', 'runs', caseId, runId)
  mkdirSync(dir, { recursive: true })
  const artifact = {
    runId,
    at: RUN_AT,
    mode: 'green',
    runBy,
    exitCode,
    passed,
    commandSha256: sha256(RUN_COMMAND),
    head,
    cwd,
    cwdRelative: '.',
    durationMs: 10,
  }
  writeFileSync(join(dir, 'run.json'), `${JSON.stringify(artifact, null, 2)}\n`)
  return artifact
}
/** One taskboard row; `overrides` sets the fields a scenario cares about. */
export function boardTask(overrides = {}) {
  return {
    id: 'task-1',
    revision: 1,
    title: 'B1 close',
    status: 'review',
    priority: 'normal',
    chatId: 'chat-1',
    role: 'BACKEND',
    preset: 'backend',
    reqIds: ['FR1'],
    caseIds: ['case-a'],
    criteria: [{ id: 'AC-1', text: 'the accepted run is recorded on the traced task' }],
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  }
}
export function writeBoard(cwd, tasks) {
  const path = join(cwd, 'taskboard.json')
  writeFileSync(path, `${JSON.stringify({ version: 1, revision: 3, tasks }, null, 2)}\n`)
  return path
}
/**
 * Bind the close service to a temp workspace. `analysis` is the analysis service of
 * this workspace (the one writer of the trace); `cases` is the real library gate.
 */
export function mountTaskboard(cwd, { analysis, tasks = [boardTask()] } = {}) {
  const boardPath = writeBoard(cwd, tasks)
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) {
      if (name === 'analysis') return analysis
      if (name === 'cases') return { gateForTask: (dir, taskId, context) => gateForTask(dir, taskId, { dir: 'docs/cases', ...context }) }
      return undefined
    },
  }
  bindBoard(ctx, { file: boardPath, linksFile: join(cwd, 'links.json'), lockWaitMs: 1000 })
  return registry.get('taskboard')
}
export const closeArgs = (overrides = {}) => ({
  chatId: 'chat-1',
  parentSessionId: 'root',
  result: { summary: 'accepted', evidence: ['node --test tests/b1'] },
  ...overrides,
})
/** The run reference a close carries: which case, which run, which criteria it covered. */
export const runRef = (overrides = {}) => ({
  caseId: 'case-a',
  runId: 'run-a',
  coveredCriterionIds: ['AC-1'],
  ...overrides,
})
