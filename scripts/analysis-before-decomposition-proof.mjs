#!/usr/bin/env node
/**
 * PURPOSE
 *   Proof that analysis runs before decomposition: requirements are analysed before tasks are created.
 * INPUTS
 *   Working copies of the analysis and taskboard plugins and the recorded run evidence.
 * OUTPUTS
 *   Check rows with pass/fail results; exit 1 on a failed observation.
 * KEYWORDS
 *   analysis, decomposition, proof, refusals, observable checks
 *
 * BEHAVIOUR ON EDGE CASES
 *   - A missing analysis module is a recorded FAILURE of the checks, not a crash: the first
 *   red run of a new plugin must still print every other observation.
 *   - A thrown refusal is recorded as `{ok:false, code:'threw', message}` so one hard
 *   refusal cannot hide the remaining checks.
 *   - Module paths are imported through `pathToFileURL`, so the same script proves the
 *   working tree and a checkout of an earlier revision on either platform.
 *   - Cleanup is in a `finally`; --keep preserves the scratch tree for a failing run.
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { requirementVerdictOf } from '../plugins/test-cases/lib/requirement-verdict.mjs'
import { completionContext } from '../plugins/project-state/lib/completion-context.mjs'
import { runAnalysisProofSectionsOne } from './lib/proofs/analysis-before-decomposition-sections-1.mjs'
import { runAnalysisProofSectionsTwo } from './lib/proofs/analysis-before-decomposition-sections-2.mjs'
import { runAnalysisProofSectionsThree } from './lib/proofs/analysis-before-decomposition-sections-3.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const value = (name) => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : ''
}
const modulePath = (name, fallback) => (value(name) !== '' ? resolve(value(name)) : join(KIT, fallback))
const analysisModulePath = modulePath('--analysis', 'plugins/analysis/analysis.mjs')
const orchestratorModulePath = modulePath('--orchestrator', 'plugins/orchestrator/orchestrator.mjs')
const taskboardModulePath = modulePath('--taskboard', 'plugins/taskboard/taskboard.mjs')
const dir = value('--dir') !== '' ? resolve(value('--dir')) : mkdtempSync(join(tmpdir(), 'analysis-proof-'))
const keep = argv.includes('--keep')
mkdirSync(join(dir, 'docs'), { recursive: true })
writeFileSync(join(dir, 'docs', 'GUIDE.md'), '# Guide\n')
writeFileSync(join(dir, 'docs', 'INDEX.md'), '# Registry\n\n| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |\n|---|---|---|---|---|---|---|\n| docs/GUIDE.md | справочник | owner | guide | 2099-01-01 | 2026-12-14 | |\n')
writeFileSync(join(dir, 'PLAN.md'), '# Plan\n')
writeFileSync(join(dir, 'UX-PLAN.md'), '# UX Plan\n')

const results = []
const check = (name, ok, detail) => {
  results.push({ name, ok })
  const suffix = detail === undefined ? '' : `  ${JSON.stringify(detail)}`
  process.stdout.write(`${ok ? 'PASS' : 'FAIL'}  ${name}${suffix}\n`)
}

const boardPath = join(dir, 'taskboard.json')
const linksPath = join(dir, 'links.json')
writeFileSync(boardPath, `${JSON.stringify({ version: 1, revision: 1, tasks: [], agents: [] }, null, 2)}\n`)
const designPath = join(dir, 'design.excalidraw')
const writeDesign = (rev) => writeFileSync(designPath, `${JSON.stringify({
  type: 'excalidraw',
  version: 2,
  source: 'proof',
  elements: [],
  appState: {},
  files: {},
  designMap: { rev, updatedAt: '2026-11-13T00:00:00.000Z', updatedBy: 'human', title: 'proof map' },
}, null, 2)}\n`)
writeDesign(7)

const { createService: createTaskboard } = await import(pathToFileURL(taskboardModulePath).href)
const { apply: applyOrchestrator } = await import(pathToFileURL(orchestratorModulePath).href)
let analysisModule
let analysisImportError
try {
  analysisModule = await import(pathToFileURL(analysisModulePath).href)
} catch (error) {
  analysisImportError = error instanceof Error ? error.message : String(error)
}


// The store sits next to the analysis module under proof; the legacy-fingerprint fixtures need
// its real `fingerprintOf`, so the proof never re-implements the hashing it is testing.
let storeModule = {}
try {
  storeModule = await import(pathToFileURL(join(dirname(analysisModulePath), 'store.mjs')).href)
} catch {
  storeModule = {}
}
const fingerprintOf = storeModule.fingerprintOf

const logger = { warn() {}, info() {}, debug() {} }
let seq = 0

/**
 * THE HUMAN LAYER IS AN INPUT, NOT A PATCH KEY. A new or changed record must carry the
 * owner-facing mirror the store requires (human_required otherwise); this fixture supplies one
 * for every write below, so the proof measures analysis-before-decomposition, not that refusal.
 */
const HUMAN_FIXTURE = {
  what: 'the fixture writes an analysis record',
  why: 'the store needs a record it can accept',
  status: 'in progress',
  fromYou: 'nothing',
}
/**
 * THE MEASURABLE-GOAL RULE IS NOT THIS PROOF'S SUBJECT. A delegation must name an oracle or an
 * acceptance criterion; the fixture supplies a real command, so the analysis gate is what the
 * delegations below measure. A caller that names its own oracle keeps it.
 */
const FIXTURE_ORACLE = 'node --test plugins/analysis/test/*.test.mjs'
/**
 * DOES THIS PATCH WRITE AN OWNER FIELD? The store's CT-WRITE mask lets an agent write
 * requirements[].id/status and the trace; every other key, and every other requirement field, is
 * the owner's (store.mjs ownerFieldIn). The fixture is setup, so a patch that names an owner field
 * goes through the same human-origin door the panel uses; execution-state patches keep the tool.
 */
const AGENT_REQUIREMENT_KEYS = new Set(['id', 'status'])
function writesOwnerField(patch) {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return false
  for (const key of Object.keys(patch)) {
    if (key === 'trace') continue
    if (key !== 'requirements') return true
    for (const row of Array.isArray(patch.requirements) ? patch.requirements : []) {
      if (row === null || typeof row !== 'object' || Array.isArray(row)) continue
      for (const field of Object.keys(row)) {
        if (field === 'expectedRev') continue
        if (!AGENT_REQUIREMENT_KEYS.has(field)) return true
      }
    }
  }
  return false
}
/**
 * ONE ADMISSIBLE RUN the store can admit: the case record, its green run.json and the wrong-product
 * control refusal. The proof needs a proof the store accepts (CT-INDEPENDENCE), not a status alone;
 * the provenance verdict itself is stubbed on the harness, because this proof measures the analysis
 * gate, not the case library.
 */
const sha256Of = (value) => createHash('sha256').update(value).digest('hex')
function proofRunFixture(cwd, { caseId, runId, taskId, criteria }) {
  const command = 'node --test plugins/analysis/test/*.test.mjs'
  const testPath = 'test.mjs'
  const surfacePath = 'src/a.js'
  const testText = '// fixture: the analysis record is the subject\n'
  const surfaceText = 'export const a = 1\n'
  const at = '2026-12-03T10:00:00.000Z'
  mkdirSync(join(cwd, 'src'), { recursive: true })
  mkdirSync(join(cwd, 'docs', 'cases', 'runs', caseId, runId), { recursive: true })
  writeFileSync(join(cwd, testPath), testText)
  writeFileSync(join(cwd, surfacePath), surfaceText)
  const runBy = { preset: 'tester', sessionId: 'session-tester', taskId }
  // R-CLOSE: the case carries a verdict for every requirement in the live temporary records, the
  // way case_verify writes one observation naming the requirement next to this exact run.
  const verdicts = []
  const analysisDir = join(cwd, 'docs', 'analysis')
  if (existsSync(analysisDir)) for (const file of readdirSync(analysisDir)) {
    if (!file.endsWith('.json')) continue
    try {
      const stored = JSON.parse(readFileSync(join(analysisDir, file), 'utf8'))
      for (const requirement of Array.isArray(stored.requirements) ? stored.requirements : []) verdicts.push({ analysisRecord: stored.id, requirementId: requirement.id, taskId, caseId, runId, passed: true, role: 'tester', sessionId: 'session-tester', at, source: 'case_verify' })
    } catch { /* one unreadable sibling does not hide the fixture */ }
  }
  const record = {
    id: caseId,
    status: 'verified',
    automated: true,
    purpose: 'acceptance',
    testPath,
    runCommand: command,
    testHash: sha256Of(testText),
    surfaceFiles: [{ path: surfacePath, sha256: sha256Of(surfaceText) }],
    linkedTaskId: taskId,
    verdicts,
    criterionId: criteria[0],
    coveredCriterionIds: criteria,
    authorPreset: 'tester',
    authorRole: 'tester',
    lastVerified: { source: 'runner', runId, at, runBy },
    runs: [{ runId, at, mode: 'green', passed: true, exitCode: 0, head: 'green-head', runBy }],
    redFirst: { source: 'wrong-product', cwd: '/tmp/wrong-product-fixture', head: 'wrong-head', runId: 'run-red', command, exitCode: 1 },
    failsWhen: 'the capability is absent',
    trigger: 'the fixture command',
    oracle: 'the fixture assertion',
    realism: 'a measured run of the real library layout',
    revision: 1,
    createdAt: at,
    updatedAt: at,
  }
  writeFileSync(join(cwd, 'docs', 'cases', `${caseId}.json`), `${JSON.stringify(record, null, 2)}\n`)
  const artifact = {
    runId, at, mode: 'green', runBy, exitCode: 0, passed: true,
    commandSha256: sha256Of(command), head: 'green-head', cwd, cwdRelative: '.', durationMs: 1,
  }
  writeFileSync(join(cwd, 'docs', 'cases', 'runs', caseId, runId, 'run.json'), `${JSON.stringify(artifact, null, 2)}\n`)
  return { taskId, caseId, runId }
}
/**
 * One fake harness over one disposable directory: a real taskboard service, the real
 * orchestrator plugin and (when it exists) the real analysis plugin. The subagent provider
 * records instead of spawning; a fresh harness over the same directory is the "new chat /
 * restart" case.
 */
function harness(options = {}) {
  const calls = { startActivation: [], sendMessage: [], interrupt: [], waivers: [] }
  const services = new Map()
  const created = []
  const taskboard = createTaskboard({ file: boardPath, linksFile: linksPath, maxTasks: 0, maxRows: 1000 }, logger, { interrupt: () => {} })
  services.set('taskboard', taskboard)
  // The evidence-debt gate is newer than this proof and its fixtures deliberately keep many
  // requirements planned; the proof measures the analysis gate, not that debt. The owner's
  // explicit waiver is the product's own way to start this run, and this journal is visible to
  // delegate_task ONLY (see delegate below), so the analysis mirror keeps its no-core path.
  let debtJournal = null
  const provider = { capabilities: { agentPreset: true, agentOptions: true } }
  const subagents = {
    getProvider: () => provider,
    async startActivation(spec) {
      const parentId = spec?.request?.parent?.id ?? spec?.parent?.id
      const childId = `proof-child-${++seq}`
      calls.startActivation.push({ childId, parentId, preset: spec?.request?.agentPreset ?? spec?.agentPreset })
      return { childId }
    },
    async sendMessage(parent, childId) {
      calls.sendMessage.push({ from: parent?.id, to: childId })
    },
    interrupt: (childId) => calls.interrupt.push(childId),
  }
  const ctx = {
    logger,
    provide(name, service) {
      services.set(name, service)
      return service
    },
    effect(fn) {
      fn()
      return () => {}
    },
    on(event, handler) {
      if (event === 'agent/created') created.push(handler)
    },
    get(name) {
      if (name === 'ccProjectState' && debtJournal !== null) return debtJournal
      return services.get(name)
    },
    systemPrompt: { getSectionOrder: () => undefined, section: () => {} },
    tools: { register: () => {}, guard: () => {} },
    subagents,
  }
  // CT-INDEPENDENCE: the record asks the case library for a provenance verdict. This proof is
  // about the analysis gate, not the library's verdict, so the stub answers that one contract
  // (the case and run artifacts below are real); the store's own admission still runs.
  services.set('cases', options.cases ?? { runVerdict: () => ({ ok: true, independent: true }), requirementVerdict: (cwd, query) => requirementVerdictOf(cwd, query) })
  services.set('ccProjectState', { completionContext: (cwd, now) => completionContext(cwd, now) })
  services.set('toolFamilies', {
    presetFor: (session) => session?.header?.agentPreset,
    allows: (agent, name) => {
      if (!name.startsWith('analysis_') && name !== 'clarity_signal') return true
      return agent?.session?.header?.agentPreset === 'orchestrator'
    },
  })
  if (analysisModule !== undefined && options.analysis !== false) {
    analysisModule.apply(ctx, options.analysisConfig ?? { dir: 'docs/analysis' })
  }
  if (options.orchestrator !== false) applyOrchestrator(ctx, {})
  /**
   * Emit `agent/created` for one root/child and return the tools and sections it received.
   * The same event is what the installed harness fires, so registration scoping is proved
   * rather than inferred.
   */
  const agentFor = (id, header = {}) => {
    const tools = new Map()
    const guards = []
    const sections = []
    const agent = {
      id,
      session: { header: { id, cwd: dir, agentPreset: 'orchestrator', ...header } },
      ctx: {
        on: () => {},
        systemPrompt: { getSectionOrder: () => 100, section: (entry) => sections.push(entry) },
        tools: { register: (definition) => tools.set(definition.name, definition), guard: (definition) => guards.push(definition) },
      },
    }
    for (const handler of created) handler({ agent })
    return { agent, tools, guards, sections }
  }
  const call = async (tools, name, args, agent) => {
    const definition = tools.get(name)
    if (definition === undefined) return { missing: true, name }
    // The fixture's human layer rides every analysis upsert, including the ones that only update
    // a record: the store requires it on a change too. A caller that names its own human wins.
    let input = name === 'analysis_upsert' && args !== null && typeof args === 'object' && args.human === undefined
      ? { ...args, human: HUMAN_FIXTURE }
      : args
    if (name === 'analysis_upsert' && input?.patch?.status === 'completed' && input.patch.architectVerdict === undefined) {
      const context = completionContext(dir)
      input = { ...input, patch: { ...input.patch, architectVerdict: { verdict: 'approved', planFingerprint: context.plan.fingerprint, registryFingerprint: context.registry.fingerprint, at: new Date().toISOString(), role: 'architect' } } }
    }
    // The same for the measurable-goal rule on a delegation: this proof measures the analysis
    // gate, so its delegations carry a real command unless the caller gives its own goal.
    if (name === 'delegate_task' && input !== null && typeof input === 'object'
      && input.oracle === undefined && input.acceptance === undefined && input.criteria === undefined) {
      input = { ...input, oracle: FIXTURE_ORACLE }
    }
    // THE FIXTURE'S OWNER WRITES USE THE PANEL'S DOOR. The mask rightly refuses an agent write of
    // an owner field on an existing record; the panel reaches the same store method with
    // by:'human'. A patch that names an owner field takes that door here, so the fixture sets up
    // the record without the mask being relaxed. Execution-state patches keep the tool.
    if (name === 'analysis_upsert' && writesOwnerField(input?.patch)) {
      const analysis = services.get('analysis')
      if (analysis !== undefined && typeof analysis.upsert === 'function') {
        try {
          return analysis.upsert(dir, {
            initiative: input.initiative,
            expectedRev: input.expectedRev,
            patch: input.patch,
            proofRuns: input.proofRuns,
            acceptHandEdit: input.acceptHandEdit === true,
            resolveImpacts: input.resolveImpacts,
            mode: input.mode,
            human: HUMAN_FIXTURE,
            by: 'human',
          })
        } catch (error) {
          return { ok: false, code: error?.code ?? 'threw', message: error instanceof Error ? error.message : String(error) }
        }
      }
    }
    try {
      const result = await definition.execute(input, { agent, signal: new AbortController().signal })
      if (name === 'analysis_upsert' && result?.ok === true && result.record === undefined) {
        const analysis = services.get('analysis')
        const read = analysis?.read?.(dir, { initiative: input.initiative })
        if (read?.ok === true && read.record !== undefined) return { ...result, record: read.record }
      }
      return result
    } catch (error) {
      return { ok: false, code: error?.code ?? 'threw', message: error instanceof Error ? error.message : String(error) }
    }
  }
  /** Run the monotonic guards the plugins registered, then the tool body. */
  const guarded = async (tools, guards, name, args, agent) => {
    for (const guard of guards) {
      let denial
      try {
        denial = await guard({ name, arguments: args, agent, signal: new AbortController().signal })
      } catch (error) {
        return { ok: false, code: error?.code ?? 'guard_threw', message: error instanceof Error ? error.message : String(error) }
      }
      if (typeof denial === 'string' && denial !== '') return { ok: false, code: 'guard_denied', message: denial }
      if (denial !== null && typeof denial === 'object' && typeof denial.reason === 'string') return { ok: false, code: denial.info?.code ?? 'guard_denied', message: denial.reason }
    }
    return call(tools, name, args, agent)
  }
  // THE EVIDENCE-DEBT WAIVER BELONGS TO THE OWNER. This proof is about analysis-before-
  // decomposition, and its fixtures keep more planned requirements than the debt threshold;
  // the human's waiver is passed explicitly so the measured gate is the analysis one.
  const delegate = async (tools, agent, args) => {
    debtJournal = {
      journal: async (_cwd, event) => {
        calls.waivers.push(event)
        return { ok: true, seq: ++seq }
      },
    }
    try {
      return await call(tools, 'delegate_task', {
        ...args,
        debtWaiver: args.debtWaiver ?? { reason: 'proof fixture: this run measures the analysis gate, not the evidence debt', by: 'human' },
      }, agent)
    } finally {
      debtJournal = null
    }
  }
  return { ctx, taskboard, calls, agentFor, call, guarded, delegate, analysis: services.get('analysis') }
}
const rows = () => JSON.parse(readFileSync(boardPath, 'utf8')).tasks
const recordPath = (initiative) => join(dir, 'docs', 'analysis', `${initiative}.json`)
const readStored = (initiative) => JSON.parse(readFileSync(recordPath(initiative), 'utf8'))
/** A record that is complete enough to be `ready`: every checkable field is filled. */
const readyRecord = (overrides = {}) => ({
  title: 'Analysis proof initiative',
  requestedSolution: 'Implement analysis-before-decomposition.',
  businessOutcome: {
    problem: 'A root delegates implementation before the business outcome is separated from the requested solution.',
    outcome: 'Every L1/L2 delegation cites a ready Analysis Record whose trace reaches a task and its evidence.',
    successMetrics: ['L1/L2 delegation without a ready record returns analysis_required'],
  },
  process: {
    current: [{ id: 'P-0', name: 'delegate from chat memory', actors: ['root'] }],
    target: [{ id: 'P-1', name: 'analyse, then decompose', actors: ['root', 'specialist'] }],
  },
  requirements: [
    { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'], capability: 'A ready record stops a delegation before a child starts.', status: 'planned', source: { kind: 'owner', quote: 'the owner requires the delegation gate' } },
    { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'], capability: 'An L0 local fix proceeds without a record.', status: 'planned', source: { kind: 'owner', quote: 'the owner keeps the local fix free' } },
  ],
  architecture: {
    contractImpact: 'none',
    components: [{
      id: 'C-1',
      name: 'analysis store',
      responsibility: 'Persist and validate the record',
      owner: 'BACKEND',
      owns: ['D-1'],
      dependsOn: [],
    }],
  },
  data: [{ id: 'D-1', name: 'docs/analysis/<initiative>.json', owner: 'BACKEND', description: 'one repo-tracked record per initiative' }],
  contracts: [],
  invariants: [{ id: 'I-1', text: 'A semantic edit without a re-check cannot keep the record ready.' }],
  decisions: [{ id: 'DEC-1', decision: 'The record is the only trace store.', rationale: 'The taskboard stays a lifecycle ledger.' }],
  openQuestions: [],
  trace: [
    { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
    { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
  ],
  sizing: { class: 'L1', reasons: ['one component, no external contract'] },
  ...overrides,
})
const proofCtx = { KIT, value, dir, keep, check, boardPath, writeDesign, analysisModule, analysisImportError, fingerprintOf, proofRunFixture, harness, rows, recordPath, readStored, readyRecord }
try {
  await runAnalysisProofSectionsOne(proofCtx)
  await runAnalysisProofSectionsTwo(proofCtx)
  await runAnalysisProofSectionsThree(proofCtx)
} finally {
  if (!keep) rmSync(dir, { recursive: true, force: true })
}
const failed = results.filter((entry) => !entry.ok)
process.stdout.write(`\n${results.length - failed.length}/${results.length} checks passed\n`)
process.exitCode = failed.length === 0 ? 0 : 1
