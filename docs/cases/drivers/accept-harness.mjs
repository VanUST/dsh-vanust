// Shared mounting helpers for the independent acceptance drivers of the harness review.
// A driver mounts the REAL plugin module with a minimal host context and calls the TOOL handlers
// the host would call, or the exported function the tool returns. No product assertion lives here:
// the expected results are written in the driver, from docs/analysis/harness-review.json.
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

export const sha256 = (value) => createHash('sha256').update(value).digest('hex')
export const HUMAN = { what: 'проверка поведения', why: 'нужен независимый кейс', status: 'проверено', fromYou: 'ничего' }
export const tempWorkspace = (prefix) => mkdtempSync(join(tmpdir(), `accept-${prefix}-`))
/** The record sections the completeness check names; enough for a L2 record that is `ready`. */
export const recordSections = () => ({
  requestedSolution: 'Проверить поведение на публичной поверхности.',
  businessOutcome: { problem: 'Поведение нельзя было проверить', outcome: 'Поведение измерено', successMetrics: [] },
  process: { current: [{ id: 'P-1', name: 'Текущий порядок', actors: ['оркестратор'], steps: ['шаг'] }], target: [] },
  architecture: {
    contractImpact: 'breaking',
    components: [{ id: 'C-ANALYSIS', name: 'Запись анализа', responsibility: 'хранит требование', owner: 'запись анализа', owns: [], dependsOn: [] }],
  },
  data: [],
  contracts: [{ id: 'CT-1', name: 'Контракт поведения', between: ['C-ANALYSIS'], change: 'additive', register: 'behaviour', description: 'поведение измеряется прогоном' }],
  invariants: [],
  sizing: { class: 'L2', reasons: ['the behaviour changes a contract'] },
})
export const write = (cwd, path, text) => {
  mkdirSync(dirname(join(cwd, path)), { recursive: true })
  writeFileSync(join(cwd, path), text)
}

/** Mount plugins/analysis/analysis.mjs and capture the tools it registers on a root agent. */
export function mountAnalysis(rootModule, { cwd, cases, core, config = {} } = {}) {
  const tools = new Map()
  const handlers = []
  const provided = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    effect(fn) { fn(); return () => {} },
    provide(name, service) { provided.set(name, service); return () => {} },
    get(name) {
      if (name === 'cases') return cases
      if (name === 'ccProjectState') return core
      return undefined
    },
    on(event, handler) { handlers.push({ event, handler }) },
    commands: { register() {} },
  }
  ctx.root = ctx
  rootModule.apply(ctx, config)
  const agent = {
    session: { id: 'session-accept', header: { cwd, delegationDepth: 0 } },
    ctx: {
      tools: { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) }, guard() {} },
      systemPrompt: { getSectionOrder() { return 0 }, section() {} },
    },
  }
  for (const { event, handler } of handlers) if (event === 'agent/created') handler({ agent })
  return { tools, agent, service: provided.get('analysis'), ctx }
}

/** Mount plugins/taskboard/taskboard.mjs with a board file and capture every tool. */
export function mountTaskboard(rootModule, { cwd }) {
  const tools = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    effect(fn) { fn(); return () => {} },
    provide() { return () => {} },
    get(name) {
      if (name === 'agents') return { get: () => undefined }
      return undefined
    },
    on() {},
    commands: { register() {} },
    tools: { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) } },
  }
  ctx.root = ctx
  rootModule.apply(ctx, {
    file: join(cwd, '.dsh', 'taskboard.json'),
    linksFile: join(cwd, '.dsh', 'links.json'),
    lockWaitMs: 1000,
  })
  return { tools, ctx }
}

/** Mount plugins/orchestrator/orchestrator.mjs and capture the root-only task_wait tool. */
export function mountOrchestrator(rootModule, { cwd, taskboard }) {
  const tools = new Map()
  const handlers = []
  const ctx = {
    logger: { warn() {}, info() {} },
    effect(fn) { fn(); return () => {} },
    provide() { return () => {} },
    get(name) {
      if (name === 'taskboard') return taskboard
      return undefined
    },
    on(event, handler) { handlers.push({ event, handler }) },
    commands: { register() {} },
  }
  ctx.root = ctx
  rootModule.apply(ctx, { promptSections: false })
  const agent = {
    id: 'session-accept-root',
    session: { id: 'session-accept-root', header: { cwd, delegationDepth: 0, id: 'session-accept-root' } },
    ctx: {
      tools: { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) }, guard() {} },
      systemPrompt: { getSectionOrder() { return 0 }, section() {} },
      on() {},
    },
  }
  for (const { event, handler } of handlers) if (event === 'agent/created') handler({ agent })
  return { tools, agent, ctx }
}

/**
 * One case record plus its green run artifact in the layout the case library writes.
 * Every fact the library checks is real here: the test file and the surface hash are measured
 * from the bytes this fixture writes, and the artifact carries the command hash the runner writes.
 */
export function writeCaseFixture(cwd, {
  caseId, runId, taskId, criterionId, coveredCriterionIds,
  authorPreset = 'tester', runPreset = 'tester', sessionId = 'session-run',
  exitCode = 0, passed = exitCode === 0, mode = 'green', writeArtifact = true,
  linkedTaskId = taskId,
}) {
  const command = `node --test tests/${caseId}.test.mjs`
  const testPath = `tests/${caseId}.test.mjs`
  const surfacePath = `src/${caseId}.js`
  const testText = `// ${caseId}\n`
  const surfaceText = `export const ${caseId.replace(/[^A-Za-z0-9]/g, '_')} = 1\n`
  write(cwd, testPath, testText)
  write(cwd, surfacePath, surfaceText)
  const runBy = { preset: runPreset, sessionId, taskId }
  const at = '2026-12-06T10:00:00.000Z'
  const record = {
    id: caseId, status: 'verified', automated: true, purpose: 'acceptance',
    testPath, runCommand: command, testHash: sha256(testText),
    surfaceFiles: [{ path: surfacePath, sha256: sha256(surfaceText) }],
    linkedTaskId, criterionId, coveredCriterionIds: coveredCriterionIds ?? [criterionId],
    authorPreset, authorRole: authorPreset,
    lastVerified: { source: 'runner', runId, at, runBy },
    runs: [{ runId, at, mode, passed, exitCode, head: 'green-head', runBy }],
    redFirst: { source: 'wrong-product', cwd: '/tmp/wrong-product-fixture', head: 'wrong-head', runId: 'run-red', command, exitCode: 1 },
    failsWhen: 'the capability is absent', trigger: 'the fixture command',
    oracle: 'the fixture assertion', realism: 'a measured run of the real library layout',
    revision: 1, createdAt: at, updatedAt: at,
  }
  write(cwd, `docs/cases/${caseId}.json`, `${JSON.stringify(record, null, 2)}\n`)
  if (writeArtifact) {
    const artifact = {
      runId, at, mode, runBy, exitCode, passed,
      commandSha256: sha256(command), head: 'green-head', cwd, cwdRelative: '.', durationMs: 1,
    }
    write(cwd, `docs/cases/runs/${caseId}/${runId}/run.json`, `${JSON.stringify(artifact, null, 2)}\n`)
  }
  return { caseId, runId, taskId }
}

/** Every path at which a value carries `undefined`, at any depth; [] means lossless JSON. */
export function undefinedPaths(value, path = '') {
  if (value === undefined) return [path === '' ? '(root)' : path]
  if (value === null || typeof value !== 'object') return []
  const found = []
  for (const [key, entry] of Object.entries(value)) found.push(...undefinedPaths(entry, path === '' ? key : `${path}.${key}`))
  return found
}
