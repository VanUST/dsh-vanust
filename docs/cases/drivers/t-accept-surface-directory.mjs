// Acceptance driver for the evidence-drift defect: the Analysis Record must hash a case surface
// that is a DIRECTORY as a tree, so a fresh green run whose surface is `plugins/analysis/` is not
// declared stale by the close.
//
// Oracle: the rule in docs/ARCHITECTURE.md / CT-EVIDENCE and the task contract DRIFT-1/DRIFT-2 —
// a surface is a file or a tree; the hash algorithm is plugins/test-cases/lib/schema.mjs fileHash
// (relative path + sha256 of bytes, sorted, no time). A fresh run measured against that tree cannot
// be "bytes that changed before this close".
// The SAME fixture is run twice: once against the FROZEN pre-fix store (expected evidence_drift)
// and once against the working source plugins/analysis/store.mjs (expected proven with the runId
// in the trace). The wrong product is frozen under docs/cases/fixtures/pre-fix-analysis, so the
// installed profile is never read and nothing is installed or restarted.
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
// The wrong product is frozen under docs/cases/fixtures/pre-fix-analysis: the current store with
// the directory-surface tree hash reverted to reading the path as a file. The live installed
// profile is never read, and the fixture README records why the committed pre-fix store cannot
// serve (it predates the `source.kind` schema the fixture carries).
const WRONG_PRODUCT = 'frozen-analysis-before-evidence-fixes'
const PRE_FIX_MODULES = ['store.mjs', 'mirror.mjs', 'run-fingerprint.mjs', 'language-rules.json']
const PRE_FIX_FIXTURE = join(ROOT, 'docs/cases/fixtures/pre-fix-analysis')

/** Copy the frozen pre-fix store and its two local imports into a temporary directory. */
function frozenStore() {
  try {
    const dir = mkdtempSync(join(tmpdir(), 'pre-fix-analysis-'))
    for (const file of PRE_FIX_MODULES) copyFileSync(join(PRE_FIX_FIXTURE, file), join(dir, file))
    return { ok: true, path: join(dir, 'store.mjs') }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) }
  }
}
let schema = null
try {
  schema = await import(pathToFileURL(join(ROOT, 'plugins/test-cases/lib/schema.mjs')).href)
} catch {
  schema = null
}

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const write = (cwd, path, text) => {
  mkdirSync(dirname(join(cwd, path)), { recursive: true })
  writeFileSync(join(cwd, path), text)
}

const AT = '2026-12-06T12:30:00.000Z'
const CASE_ID = 'surface-directory-case'
const RUN_ID = 'surface-run-1'
const TASK_ID = 'TASK-SURFACE'

/** One fixture in its own temporary workspace: the same bytes for both stores. */
function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), 'surface-directory-'))
  // The surface is a directory with two files: the algorithm must hash the tree.
  write(cwd, 'plugins/analysis/a.mjs', 'export const a = 1\n')
  write(cwd, 'plugins/analysis/b.mjs', 'export const b = 2\n')
  const treeHash = typeof schema?.fileHash === 'function' ? schema.fileHash(join(cwd, 'plugins/analysis/')) : null
  const ownerDoc = '# Owner decision\n\n## Scope\n\nThe owner approves this capability.\n'
  write(cwd, 'docs/owner-decision.md', ownerDoc)
  const testHash = sha256('// the fixture test\n')
  const runBy = { preset: 'tester', sessionId: 'session-tester', taskId: TASK_ID }
  const caseRecord = {
    id: CASE_ID, status: 'verified', automated: true, purpose: 'acceptance',
    testPath: 'tests/surface.test.mjs', runCommand: 'node --test tests/surface.test.mjs',
    testHash, surfaceFiles: [{ path: 'plugins/analysis/', sha256: treeHash }],
    linkedTaskId: TASK_ID, criterionId: 'AC-1', coveredCriterionIds: ['AC-1'],
    authorPreset: 'tester', authorRole: 'tester',
    lastVerified: { source: 'runner', runId: RUN_ID, at: AT, runBy },
    runs: [{ runId: RUN_ID, at: AT, mode: 'green', passed: true, exitCode: 0, head: 'green', runBy }],
    redFirst: { source: 'wrong-product', cwd: '/tmp/wrong-product', head: 'wrong', runId: 'red-1', exitCode: 1 },
    failsWhen: 'the capability is absent', trigger: 'the fixture command', oracle: 'the fixture assertion', realism: 'a fresh measured run against a directory surface',
  }
  write(cwd, `docs/cases/${CASE_ID}.json`, `${JSON.stringify(caseRecord, null, 2)}\n`)
  const artifact = {
    runId: RUN_ID, at: AT, mode: 'green', runBy, exitCode: 0, passed: true,
    commandSha256: sha256(caseRecord.runCommand), head: 'green', cwd, cwdRelative: '.', durationMs: 1,
    testHash, surfaceFiles: [{ path: 'plugins/analysis/', sha256: treeHash }],
  }
  write(cwd, `docs/cases/runs/${CASE_ID}/${RUN_ID}/run.json`, `${JSON.stringify(artifact, null, 2)}\n`)
  return { cwd, treeHash, ownerDoc, testHash }
}

/** Run the close's recordEvidence against one store implementation on a fresh copy of the fixture. */
async function scenario(storePath) {
  const fx = fixture()
  if (fx.treeHash === null) return { ok: false, code: 'fixture_failed', message: 'the reference fileHash is unavailable', fixture: fx }
  let store
  try {
    store = await import(pathToFileURL(storePath).href)
  } catch (error) {
    return { ok: false, code: 'store_unavailable', message: error instanceof Error ? error.message : String(error), fixture: fx }
  }
  let service
  try {
    service = store.createService({ independence: () => ({ ok: true, independent: true, code: undefined }) }, { warn() {}, info() {} })
  } catch (error) {
    return { ok: false, code: 'service_failed', message: error instanceof Error ? error.message : String(error), fixture: fx }
  }
  const ownerDoc = fx.ownerDoc
  const created = service.upsert(fx.cwd, {
    initiative: 'drift',
    expectedRev: 0,
    patch: {
      title: 'Directory surface', requestedSolution: 'A fresh run over a directory surface is not stale.',
      businessOutcome: { problem: 'The close cannot admit a fresh run', outcome: 'The close admits it', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'Close', actors: ['oracle'], steps: ['record evidence'] }], target: [] },
      architecture: { contractImpact: 'breaking', components: [{ id: 'C-ANALYSIS', name: 'Analysis record', responsibility: 'evidence', owner: 'analysis', owns: [], dependsOn: [] }] },
      data: [], contracts: [{ id: 'CT-1', name: 'Evidence', between: ['C-ANALYSIS'], change: 'additive', register: 'behaviour', description: 'a run is admitted once' }], invariants: [],
      sizing: { class: 'L2', reasons: ['evidence contract'] },
      requirements: [{
        id: 'R-1', kind: 'FR', text: 'A fresh run over a directory surface confirms the requirement',
        acceptance: ['the run is admitted'], criteria: [{ id: 'AC-1', text: 'the run is admitted' }],
        capability: 'A measured run confirms the requirement after a repack.',
        status: 'planned',
        source: { kind: 'document', by: 'owner', quote: 'The owner approves this capability.', message: { sessionId: 'session-owner', messageId: 'm-1' }, document: { path: 'docs/owner-decision.md', sha256: sha256(ownerDoc), section: '## Scope' } },
      }],
      trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-ANALYSIS', status: 'planned', tasks: [{ taskId: TASK_ID, evidence: [] }] }],
    },
  })
  if (created?.ok !== true) return { ok: false, code: 'fixture_failed', message: JSON.stringify(created).slice(0, 700), fixture: fx }
  let evidence
  try {
    evidence = service.recordEvidence(fx.cwd, { taskId: TASK_ID, runs: [{ caseId: CASE_ID, runId: RUN_ID }] })
  } catch (error) {
    return { ok: false, code: 'threw', message: error instanceof Error ? error.message : String(error), fixture: fx }
  }
  let read = null
  try {
    read = service.read(fx.cwd, { initiative: 'drift' })
  } catch {
    read = null
  }
  const requirement = read?.record?.requirements?.find((entry) => entry.id === 'R-1')
  const traceTask = read?.record?.trace?.find((row) => row.requirementId === 'R-1')?.tasks?.find((task) => task.taskId === TASK_ID)
  return {
    ok: true, fixture: fx, evidence,
    requirementStatus: requirement?.status ?? null,
    runIds: (traceTask?.evidence ?? []).map((entry) => entry.runId),
  }
}

const frozen = frozenStore()
const preFix = frozen.ok ? await scenario(frozen.path) : { ok: false, code: 'frozen_store_unavailable', message: frozen.message }
const source = await scenario(join(ROOT, 'plugins/analysis/store.mjs'))
const sameTree = preFix.fixture?.treeHash !== null && preFix.fixture?.treeHash === source.fixture?.treeHash

// DRIFT-1: the frozen pre-fix store reads the directory as a file, so a fresh run looks changed.
check('DRIFT-1 frozen pre-fix store rejects the fresh run with evidence_drift', preFix.ok === true && preFix.evidence?.ok === false && preFix.evidence?.code === 'evidence_drift', JSON.stringify(preFix.evidence ?? preFix).slice(0, 700))
// DRIFT-2: the fixed source hashes the directory as a tree, so the same run is admitted and named.
check('DRIFT-2 fixed source proves the requirement and writes the runId', source.ok === true && source.evidence?.ok === true && (source.evidence?.proven ?? []).length === 1 && source.runIds?.includes(RUN_ID) && source.requirementStatus === 'proven', JSON.stringify({ evidence: source.evidence, runIds: source.runIds, status: source.requirementStatus }).slice(0, 800))
// The two runs used the same fixture bytes and therefore the same tree hash.
check('both scenarios used the same fixture tree hash', sameTree === true, JSON.stringify({ preFix: preFix.fixture?.treeHash, source: source.fixture?.treeHash }))

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: ['DRIFT-1', 'DRIFT-2'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, wrongProduct: WRONG_PRODUCT, preFixStore: frozen.ok ? frozen.path : frozen.message, preFixTreeHash: preFix.fixture?.treeHash, sourceTreeHash: source.fixture?.treeHash, preFix: preFix.evidence ?? preFix, source: { evidence: source.evidence, runIds: source.runIds, status: source.requirementStatus }, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
