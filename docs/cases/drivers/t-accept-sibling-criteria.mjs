// Acceptance driver for the close rule: a task traced to TWO requirements may close with one green
// run per requirement. The run of the neighbouring requirement names other criteria; that must be
// skipped, not fatal. Before the fix the close of such a task failed with case_criterion_required.
//
// Oracle: the evidence rule (ARCH-EVIDENCE-1 / CT-INDEPENDENCE): each requirement is proven by its
// own measured run; a run about a sibling requirement of the same task neither proves nor refuses
// this one. Task criteria SIB-1 (the frozen pre-fix store refuses) and SIB-2 (the fixed source
// proves both).
// The SAME fixture is run twice: the FROZEN pre-fix store (expected case_criterion_required) and
// the working source plugins/analysis/store.mjs (expected proven for R-1 and R-2). The wrong product
// is frozen under docs/cases/fixtures/pre-fix-sibling, so the installed profile is never read and
// nothing is installed or restarted.
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
// The wrong product is frozen under docs/cases/fixtures/pre-fix-analysis: the current store with
// the sibling-requirement skip removed from the close. The live installed profile is never read,
// and the fixture README records why the committed pre-fix store cannot serve.
const WRONG_PRODUCT = 'frozen-analysis-before-evidence-fixes'
const PRE_FIX_MODULES = ['store.mjs', 'mirror.mjs', 'run-fingerprint.mjs', 'language-rules.json']
const PRE_FIX_FIXTURE = join(ROOT, 'docs/cases/fixtures/pre-fix-sibling')
const TASK_ID = 'TASK-SIBLING'
const AT = '2026-12-06T14:40:00.000Z'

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

/** One fixture: two requirements on one task, one green case per requirement on a directory surface. */
function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), 'sibling-criteria-'))
  write(cwd, 'plugins/analysis/a.mjs', 'export const a = 1\n')
  write(cwd, 'plugins/analysis/b.mjs', 'export const b = 2\n')
  const treeHash = typeof schema?.fileHash === 'function' ? schema.fileHash(join(cwd, 'plugins/analysis/')) : null
  const ownerDoc = '# Owner decision\n\n## Scope\n\nThe owner approves these capabilities.\n'
  write(cwd, 'docs/owner-decision.md', ownerDoc)
  const testHash = sha256('// the fixture test\n')
  const runBy = { preset: 'tester', sessionId: 'session-tester', taskId: TASK_ID }
  const cases = [
    { caseId: 'case-r1', runId: 'run-r1', criterionId: 'R1-AC-1', covered: ['R1-AC-1', 'R1-AC-2'] },
    { caseId: 'case-r2', runId: 'run-r2', criterionId: 'R2-AC-1', covered: ['R2-AC-1', 'R2-AC-2'] },
  ]
  for (const entry of cases) {
    const record = {
      id: entry.caseId, status: 'verified', automated: true, purpose: 'acceptance',
      testPath: `tests/${entry.caseId}.test.mjs`, runCommand: `node --test tests/${entry.caseId}.test.mjs`,
      testHash, surfaceFiles: [{ path: 'plugins/analysis/', sha256: treeHash }],
      linkedTaskId: TASK_ID, criterionId: entry.criterionId, coveredCriterionIds: entry.covered,
      authorPreset: 'tester', authorRole: 'tester',
      lastVerified: { source: 'runner', runId: entry.runId, at: AT, runBy },
      runs: [{ runId: entry.runId, at: AT, mode: 'green', passed: true, exitCode: 0, head: 'green', runBy }],
      redFirst: { source: 'wrong-product', cwd: '/tmp/wrong-product', head: 'wrong', runId: 'red-1', exitCode: 1 },
      failsWhen: 'the capability is absent', trigger: 'the fixture command', oracle: 'the fixture assertion', realism: 'a close with one run per requirement',
    }
    write(cwd, `docs/cases/${entry.caseId}.json`, `${JSON.stringify(record, null, 2)}\n`)
    const artifact = {
      runId: entry.runId, at: AT, mode: 'green', runBy, exitCode: 0, passed: true,
      commandSha256: sha256(record.runCommand), head: 'green', cwd, cwdRelative: '.', durationMs: 1,
      testHash, surfaceFiles: [{ surface: 'plugins/analysis/', sha256: treeHash }].map((surf) => ({ path: surf.surface, sha256: surf.sha256 })),
    }
    write(cwd, `docs/cases/runs/${entry.caseId}/${entry.runId}/run.json`, `${JSON.stringify(artifact, null, 2)}\n`)
  }
  return { cwd, treeHash, ownerDoc, cases }
}

async function scenario(storePath) {
  const fx = fixture()
  if (fx.treeHash === null) return { ok: false, code: 'fixture_failed', message: 'the reference fileHash is unavailable' }
  let store
  try {
    store = await import(pathToFileURL(storePath).href)
  } catch (error) {
    return { ok: false, code: 'store_unavailable', message: error instanceof Error ? error.message : String(error) }
  }
  let service
  try {
    service = store.createService({ independence: () => ({ ok: true, independent: true }) }, { warn() {}, info() {} })
  } catch (error) {
    return { ok: false, code: 'service_failed', message: error instanceof Error ? error.message : String(error) }
  }
  const source = (text) => ({
    kind: 'document', by: 'owner', quote: 'The owner approves these capabilities.',
    message: { sessionId: 'session-owner', messageId: 'm-1' },
    document: { path: 'docs/owner-decision.md', sha256: sha256(fx.ownerDoc), section: '## Scope' },
  })
  const requirement = (id, text, prefix) => ({
    id, kind: 'FR', text, acceptance: ['the run is admitted'],
    criteria: [{ id: `${prefix}-AC-1`, text: `${id} first criterion` }, { id: `${prefix}-AC-2`, text: `${id} second criterion` }],
    capability: 'A measured run confirms the requirement.', status: 'planned', source: source(text),
  })
  const created = service.upsert(fx.cwd, {
    initiative: 'sibling', expectedRev: 0,
    patch: {
      title: 'Close with two requirements',
      requestedSolution: 'One green run per requirement closes the task.',
      businessOutcome: { problem: 'The close refuses the sibling run', outcome: 'Both requirements are proven', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'Close', actors: ['oracle'], steps: ['record evidence'] }], target: [] },
      architecture: { contractImpact: 'breaking', components: [{ id: 'C-ANALYSIS', name: 'Analysis record', responsibility: 'evidence', owner: 'analysis', owns: [], dependsOn: [] }] },
      data: [], contracts: [{ id: 'CT-1', name: 'Evidence', between: ['C-ANALYSIS'], change: 'additive', register: 'behaviour', description: 'one run per requirement' }], invariants: [],
      sizing: { class: 'L2', reasons: ['evidence rule'] },
      requirements: [
        requirement('R-1', 'The first requirement is proven by its own run', 'R1'),
        requirement('R-2', 'The second requirement is proven by its own run', 'R2'),
      ],
      trace: [
        { requirementId: 'R-1', processId: 'P-1', componentId: 'C-ANALYSIS', status: 'planned', tasks: [{ taskId: TASK_ID, evidence: [] }] },
        { requirementId: 'R-2', processId: 'P-1', componentId: 'C-ANALYSIS', status: 'planned', tasks: [{ taskId: TASK_ID, evidence: [] }] },
      ],
    },
  })
  if (created?.ok !== true) return { ok: false, code: 'fixture_failed', message: JSON.stringify(created).slice(0, 700) }
  let evidence
  try {
    evidence = service.recordEvidence(fx.cwd, {
      taskId: TASK_ID,
      runs: [{ caseId: 'case-r1', runId: 'run-r1' }, { caseId: 'case-r2', runId: 'run-r2' }],
      implementerPreset: 'backend',
    })
  } catch (error) {
    return { ok: false, code: 'threw', message: error instanceof Error ? error.message : String(error) }
  }
  let read = null
  try { read = service.read(fx.cwd, { initiative: 'sibling' }) } catch { read = null }
  const requirementOf = (id) => read?.record?.requirements?.find((entry) => entry.id === id)
  const evidenceRun = (id) => read?.record?.trace?.find((row) => row.requirementId === id)?.tasks?.find((task) => task.taskId === TASK_ID)?.evidence?.map((entry) => entry.runId) ?? []
  return {
    ok: true, evidence,
    r1: requirementOf('R-1')?.status ?? null, r2: requirementOf('R-2')?.status ?? null,
    r1Runs: evidenceRun('R-1'), r2Runs: evidenceRun('R-2'), treeHash: fx.treeHash,
  }
}

const frozen = frozenStore()
const preFix = frozen.ok ? await scenario(frozen.path) : { ok: false, code: 'frozen_store_unavailable', message: frozen.message }
const source = await scenario(join(ROOT, 'plugins/analysis/store.mjs'))

check('SIB-1 frozen pre-fix store refuses the close with case_criterion_required', preFix.ok === true && preFix.evidence?.ok === false && preFix.evidence?.code === 'case_criterion_required', JSON.stringify(preFix.evidence ?? preFix).slice(0, 700))
check('SIB-2 fixed source admits both runs, one per requirement', source.ok === true && source.evidence?.ok === true && (source.evidence?.proven ?? []).length === 2 && (source.evidence?.entries ?? []).length === 2, JSON.stringify(source.evidence ?? source).slice(0, 700))
check('SIB-2 both requirements are proven with their own runId', source.r1 === 'proven' && source.r2 === 'proven' && source.r1Runs?.includes('run-r1') && source.r2Runs?.includes('run-r2'), JSON.stringify({ r1: source.r1, r2: source.r2, r1Runs: source.r1Runs, r2Runs: source.r2Runs }))

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: ['SIB-1', 'SIB-2'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, wrongProduct: WRONG_PRODUCT, preFixStore: frozen.ok ? frozen.path : frozen.message, preFix: preFix.evidence ?? preFix, source: { evidence: source.evidence, r1: source.r1, r2: source.r2, r1Runs: source.r1Runs, r2Runs: source.r2Runs }, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
