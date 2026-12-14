#!/usr/bin/env node
/**
 * PURPOSE
 *   Prove analysis-before-decomposition end to end against the REAL plugin modules: the
 *   Analysis Record store and its four root-only tools, the REAL `delegate_task` body, and a
 *   REAL taskboard service over a disposable board. One run answers the questions the owner
 *   asked: can an L1/L2 delegation start without a ready analysis, does a mid-work
 *   requirement change make the affected record stale, does the record survive a new chat,
 *   does an L0 local fix stay unblocked, and does completion separate proven requirements
 *   from explicitly deferred ones?
 *
 * WHY IT EXISTS. The owner stated the requirement on 2026-11-13 (docs/cases/
 * orchestrator-traces-requirements-through-system-design.json and
 * small-changes-skip-heavy-analysis.json): a non-trivial request must be traced from business
 * outcome through process, requirement, component, task and evidence BEFORE decomposition,
 * while a question or local L0 fix must not acquire a heavy document. This script is the
 * observed red-first proof for that requirement and the green proof after implementation; it
 * is not a restatement of the plugin internals.
 *
 * INPUTS
 *   --analysis <path>      analysis module to test (default plugins/analysis/analysis.mjs)
 *   --orchestrator <path>  orchestrator module (default plugins/orchestrator/orchestrator.mjs)
 *   --taskboard <path>     taskboard module (default plugins/taskboard/taskboard.mjs)
 *   --dir <path>           scratch directory (default: a temp dir)
 *   --keep                 keep the scratch directory for inspection
 *   No model call and no real child: `startActivation` is a recorder, so the proof is
 *   deterministic and free. The fake subagent provider exposes the same capabilities the
 *   installed provider must expose (agentPreset + agentOptions).
 *
 * OUTPUTS
 *   One PASS/FAIL line per check, then `n/m checks passed`; exit 0 only when every check
 *   passed, 1 otherwise. A failing line names the observed value, so the red run shows the
 *   missing behaviour rather than a stack trace.
 *
 * KEYWORDS
 *   analysis before decomposition, analysis record, delegate_task gate, analysis_required,
 *   analysis_stale, L0/L1/L2, requirement trace, designMapRev, red-first proof
 *
 * BEHAVIOUR ON EDGE CASES
 *   - A missing analysis module is a recorded FAILURE of the checks, not a crash: the first
 *     red run of a new plugin must still print every other observation.
 *   - A thrown refusal is recorded as `{ok:false, code:'threw', message}` so one hard
 *     refusal cannot hide the remaining checks.
 *   - Module paths are imported through `pathToFileURL`, so the same script proves the
 *     working tree and a checkout of an earlier revision on either platform.
 *   - Cleanup is in a `finally`; --keep preserves the scratch tree for a failing run.
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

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
mkdirSync(dir, { recursive: true })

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
  services.set('cases', options.cases ?? { runVerdict: () => ({ ok: true, independent: true }) })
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
      return await definition.execute(input, { agent, signal: new AbortController().signal })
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

try {
  // ── 0. The plugin exists, provides a root-only service and four tools ───────
  check(
    'the analysis plugin exists and imports',
    analysisModule !== undefined,
    analysisImportError,
  )
  check(
    'the analysis plugin exports a service factory and apply()',
    analysisModule !== undefined && typeof analysisModule.createService === 'function' && typeof analysisModule.apply === 'function',
  )

  const a = harness()
  const root = a.agentFor('chat-a')
  const child = a.agentFor('child-a', { delegationDepth: 1, parentSession: 'chat-a', agentPreset: 'backend' })
  const ANALYSIS_TOOLS = ['analysis_read', 'analysis_upsert', 'analysis_check', 'analysis_impact']
  check('a root agent receives all four analysis tools', ANALYSIS_TOOLS.every((name) => root.tools.has(name)), [...root.tools.keys()])
  check('a delegated child receives no analysis tool', ANALYSIS_TOOLS.every((name) => !child.tools.has(name)), [...child.tools.keys()])
  check('the delegated tool is still registered', root.tools.has('delegate_task'))
  check('the analysis service is provided as `analysis`', a.analysis !== undefined && typeof a.analysis.gate === 'function')

  const call = (name, args) => a.call(root.tools, name, args, root.agent)
  const delegate = (args) => a.delegate(root.tools, root.agent, args)

  /**
   * The board ceiling (BOARD_WIP_LIMIT, 10 unclosed tasks in one chat) is production
   * behaviour newer than this proof: the refusal fixtures stay open on purpose, and
   * section 26's first delegation is the eleventh. An orchestrator over the ceiling closes
   * the rows it no longer needs before starting new work; the proof does the same so each
   * block that creates tasks starts below the ceiling. `keep` names a row a later block
   * still attaches to.
   */
  const settleProofBoard = (keep = []) => {
    const keepIds = new Set(keep.filter((id) => typeof id === 'string' && id !== ''))
    for (const row of a.taskboard.list(dir, { chatId: root.agent.id })) {
      if (row.status === 'done' || row.status === 'cancelled' || keepIds.has(row.id)) continue
      a.taskboard.cancel(dir, { id: row.id, chatId: root.agent.id, reason: 'proof fixture settled before the next section' })
    }
  }

  // ── 36. Strict nested schema, aggregate findings, canonical ownership ───────
  const schemaInit = await call('analysis_upsert', { initiative: 'schema-proof', patch: readyRecord({ status: 'ready', title: 'Schema proof' }) })
  check('the schema fixture is ready', schemaInit?.ok === true, { code: schemaInit?.code, findings: schemaInit?.findings })
  const schemaBytesBefore = readFileSync(recordPath('schema-proof'), 'utf8')
  const schemaRevBefore = schemaInit?.rev
  const unknownNested = await call('analysis_upsert', {
    initiative: 'schema-proof', expectedRev: schemaRevBefore,
    patch: {
      decisions: [{ id: 'D-X', text: 'decision text' }],
      process: { target: [{ id: 'P-1', text: 'process text' }] },
    },
  })
  const unknownPaths = (unknownNested?.findings ?? []).map((finding) => finding.path)
  check('unknown nested keys are rejected with exact paths', unknownNested?.ok === false && unknownNested?.code === 'invalid_record' && unknownPaths.includes('decisions[0].text') && unknownPaths.includes('process.target[0].text'), { code: unknownNested?.code, findings: unknownNested?.findings })
  check('a rejected validation leaves the file byte-identical and the rev unchanged', readFileSync(recordPath('schema-proof'), 'utf8') === schemaBytesBefore && (await call('analysis_read', { initiative: 'schema-proof' }))?.rev === schemaRevBefore)

  const removedContract = await call('analysis_upsert', {
    initiative: 'schema-proof', expectedRev: schemaRevBefore,
    patch: { architecture: { contractImpact: 'breaking', components: [{ id: 'C-1', name: 'analysis store', responsibility: 'persist', owner: 'BACKEND', owns: [], dependsOn: [] }] }, contracts: [{ id: 'CT-1', name: 'removal', between: [], change: 'removed', description: 'remove it' }] },
  })
  check('change:removed is rejected with the breaking recommendation', removedContract?.ok === false && (removedContract?.findings ?? []).some((finding) => finding.path === 'contracts[0].change' && /breaking/i.test(finding.message) && /description/i.test(finding.message)), { code: removedContract?.code, findings: removedContract?.findings })

  const emptyDecision = await call('analysis_upsert', {
    initiative: 'schema-proof', expectedRev: schemaRevBefore,
    patch: { decisions: [{ id: 'D-EMPTY', decision: '', rationale: '' }] },
  })
  check('empty required decision/rationale is rejected', emptyDecision?.ok === false && (emptyDecision?.findings ?? []).some((finding) => finding.path === 'decisions[0].decision') && (emptyDecision?.findings ?? []).some((finding) => finding.path === 'decisions[0].rationale'), { code: emptyDecision?.code, findings: emptyDecision?.findings })

  const aggregate = await call('analysis_upsert', {
    initiative: 'schema-aggregate',
    patch: readyRecord({
      status: 'draft',
      title: 'Aggregate proof',
      decisions: [{ id: 'D-1', decision: '', rationale: '' }],
      contracts: [{ id: 'CT-1', name: 'bad', between: [], change: 'removed', description: 'bad' }],
      data: [{ id: 'D-1', name: 'record', owner: 'BACKEND', ownerComponentId: 'C-MISSING' }],
      trace: [{ requirementId: 'REQ-MISSING', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  const aggregatePaths = (aggregate?.findings ?? []).map((finding) => finding.path)
  check(
    'all independent validation errors are returned in one response',
    aggregate?.ok === false && aggregate?.code === 'invalid_record' &&
      aggregatePaths.includes('decisions[0].decision') &&
      aggregatePaths.includes('contracts[0].change') &&
      aggregatePaths.includes('data[0].ownerComponentId') &&
      aggregatePaths.includes('trace[0].requirementId'),
    { code: aggregate?.code, findings: aggregate?.findings },
  )
  check('an aggregate rejection creates no file', !existsSync(recordPath('schema-aggregate')))

  const canonical = await call('analysis_upsert', {
    initiative: 'ownership-canonical',
    patch: readyRecord({
      status: 'ready',
      title: 'Canonical ownership',
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'analysis store', responsibility: 'persist', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      data: [{ id: 'D-1', name: 'record', owner: 'BACKEND', ownerComponentId: 'C-1' }],
    }),
  })
  const canonicalRead = await call('analysis_read', { initiative: 'ownership-canonical' })
  check('ownerComponentId is canonical and owns is derived', canonical?.ok === true && canonicalRead?.record?.data?.[0]?.ownerComponentId === 'C-1' && JSON.stringify(canonicalRead?.record?.architecture?.components?.[0]?.owns) === JSON.stringify(['D-1']), { code: canonical?.code, findings: canonical?.findings, data: canonicalRead?.record?.data, components: canonicalRead?.record?.architecture?.components })

  const legacyOwnership = await call('analysis_upsert', { initiative: 'ownership-legacy', patch: readyRecord({ status: 'ready', title: 'Legacy ownership' }) })
  const legacyOwnershipRead = await call('analysis_read', { initiative: 'ownership-legacy' })
  check('a unique legacy owns is projected to ownerComponentId', legacyOwnership?.ok === true && legacyOwnershipRead?.record?.data?.[0]?.ownerComponentId === 'C-1', { code: legacyOwnership?.code, data: legacyOwnershipRead?.record?.data })

  const ownershipConflict = await call('analysis_upsert', {
    initiative: 'ownership-conflict',
    patch: readyRecord({
      status: 'draft',
      title: 'Ownership conflict',
      architecture: { contractImpact: 'none', components: [
        { id: 'C-1', name: 'one', responsibility: 'one', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
        { id: 'C-2', name: 'two', responsibility: 'two', owner: 'BACKEND', owns: [], dependsOn: [] },
      ] },
      data: [{ id: 'D-1', name: 'record', owner: 'BACKEND', ownerComponentId: 'C-2' }],
    }),
  })
  check('conflicting canonical/legacy ownership is rejected', ownershipConflict?.ok === false && (ownershipConflict?.findings ?? []).some((finding) => finding.code === 'ownership_conflict'), { code: ownershipConflict?.code, findings: ownershipConflict?.findings })

  const ownershipAmbiguous = await call('analysis_upsert', {
    initiative: 'ownership-ambiguous',
    patch: readyRecord({
      status: 'draft',
      title: 'Ownership ambiguous',
      architecture: { contractImpact: 'none', components: [
        { id: 'C-1', name: 'one', responsibility: 'one', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
        { id: 'C-2', name: 'two', responsibility: 'two', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
      ] },
    }),
  })
  check('ambiguous legacy ownership is rejected', ownershipAmbiguous?.ok === false && (ownershipAmbiguous?.findings ?? []).some((finding) => finding.code === 'ownership_ambiguous'), { code: ownershipAmbiguous?.code, findings: ownershipAmbiguous?.findings })

  const schemaCheck = await call('analysis_check', { initiative: 'schema-proof' })
  const schemaRead = await call('analysis_read', { initiative: 'schema-proof' })
  check(
    'readiness and completion are explicit and distinct',
    schemaCheck?.readiness?.ok === true && schemaCheck?.completion?.state === 'in_progress' && schemaCheck?.completion?.counts?.planned === 2 && schemaCheck?.ok === true,
    { readiness: schemaCheck?.readiness, completion: schemaCheck?.completion, ok: schemaCheck?.ok },
  )
  check('a ready record no longer captures a designRef', schemaRead?.record?.designRef === null, { designRef: schemaRead?.record?.designRef })
  const badDesignAt = await call('analysis_upsert', {
    initiative: 'design-at-proof',
    patch: readyRecord({ status: 'ready', title: 'Design at proof', designRef: { mapRev: 7, at: 'not-a-date', source: 'design.excalidraw' } }),
  })
  check('an invalid designRef.at is rejected', badDesignAt?.ok === false && (badDesignAt?.findings ?? []).some((finding) => finding.path === 'designRef.at'), { code: badDesignAt?.code, findings: badDesignAt?.findings })

  // ── 1. A record keeps the business outcome apart from the requested solution ─
  const created = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    patch: readyRecord({ status: 'ready' }),
  })
  check('analysis_upsert creates a ready record', created?.ok === true, { code: created?.code, findings: created?.findings })
  const read = await call('analysis_read', { initiative: 'analysis-proof' })
  check(
    'the record keeps businessOutcome, requestedSolution and process apart',
    read?.record?.businessOutcome?.outcome?.includes('ready Analysis Record') === true &&
      read?.record?.requestedSolution === 'Implement analysis-before-decomposition.' &&
      read?.record?.process?.target?.[0]?.id === 'P-1',
    { businessOutcome: read?.record?.businessOutcome, requestedSolution: read?.record?.requestedSolution },
  )
  check('a ready record needs no design-map reference', read?.record?.designRef === null, read?.record?.designRef)
  check('a fresh ready record has no findings', read?.check?.ok === true && read?.record?.status === 'ready', { check: read?.check, status: read?.record?.status })

  // ── 2. analysis_check finds incompleteness, not only malformed JSON ─────────
  const incomplete = await call('analysis_upsert', {
    initiative: 'incomplete-proof',
    patch: {
      title: 'Incomplete', requestedSolution: 'do the thing',
      businessOutcome: { problem: 'p', outcome: 'o' },
      process: { target: [{ id: 'P-1', name: 'target' }] },
      requirements: [{ id: 'REQ-1', kind: 'FR', text: 'unaccepted', capability: 'The unfinished record is visible as a draft.', status: 'planned' }],
      architecture: { components: [{ id: 'C-1', name: 'component' }] },
      data: [{ id: 'D-1', name: 'data' }],
      trace: [],
    },
  })
  const incompleteCheck = await call('analysis_check', { initiative: 'incomplete-proof' })
  const codes = (incompleteCheck?.findings ?? []).map((finding) => finding.code)
  check('analysis_upsert creates a draft with incomplete fields', incomplete?.ok === true && incomplete?.record?.status === 'draft', incomplete?.code)
  check('analysis_check names the missing acceptance', codes.includes('missing_acceptance'), codes)
  check('analysis_check names the missing component ownership', codes.includes('missing_component_ownership'), codes)
  check('analysis_check names the missing data ownership', codes.includes('missing_data_ownership'), codes)
  check('analysis_check names the missing contract impact', codes.includes('missing_contract_impact'), codes)
  check('analysis_check names the unresolved trace', codes.includes('unresolved_trace'), codes)
  const forcedReady = await call('analysis_upsert', {
    initiative: 'incomplete-proof',
    expectedRev: incomplete?.rev,
    patch: { status: 'ready' },
  })
  check('an incomplete record cannot be marked ready', forcedReady?.ok === false && forcedReady?.code === 'analysis_incomplete', { code: forcedReady?.code, findings: forcedReady?.findings })

  // ── 3. L1 delegation without a ready record is refused, no row and no child ─
  const beforeRows = rows().length
  const startsBefore = a.calls.startActivation.length
  const required = await delegate({
    title: 'L1 without analysis', role: 'BACKEND', objective: 'implement without a record',
    changeClass: 'L1', analysisId: 'missing-initiative', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('L1 delegation without a ready analysis is refused analysis_required', required?.ok === false && required?.code === 'analysis_required', required)
  check('a refused delegation creates no task row', rows().length === beforeRows, { before: beforeRows, after: rows().length })
  check('a refused delegation starts no child', a.calls.startActivation.length === startsBefore)

  // ── 4. A ready record lets the delegation start and traces the task ─────────
  const first = await delegate({
    title: 'L1 with analysis', role: 'BACKEND', objective: 'implement against the ready record',
    changeClass: 'L1', analysisId: 'analysis-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('L1 delegation with a ready analysis starts a child', first?.ok !== false && first?.taskId !== undefined && first?.childId !== undefined, first)
  check('the delegation reports the analysis it used', first?.analysisId === 'analysis-proof' && Array.isArray(first?.requirementIds) && first.requirementIds.includes('REQ-1'), { analysisId: first?.analysisId, requirementIds: first?.requirementIds })
  const traced = await call('analysis_read', { initiative: 'analysis-proof' })
  const req1Trace = (traced?.record?.trace ?? []).find((row) => row.requirementId === 'REQ-1')
  check(
    'the delegated task is traced on its requirement in the Analysis Record',
    req1Trace?.tasks?.some((task) => task.taskId === first?.taskId && task.role === 'BACKEND') === true,
    req1Trace?.tasks,
  )

  // ── 5. A mid-work requirement change gets an impact and makes the record stale ─
  const impact = await call('analysis_impact', {
    initiative: 'analysis-proof',
    expectedRev: traced?.rev,
    requirementId: 'REQ-1',
    kind: 'requirement',
    change: 'acceptance tightened after the first delegation started',
  })
  check('analysis_impact reports the affected requirement and task', impact?.ok === true && impact?.code === 'analysis_stale' && impact?.affected?.requirementIds?.includes('REQ-1') && impact?.affected?.taskIds?.includes(first?.taskId), { code: impact?.code, affected: impact?.affected })
  const startsBeforeStale = a.calls.startActivation.length
  const stale = await delegate({
    title: 'L1 after change', role: 'BACKEND', objective: 'continue after a requirement change',
    changeClass: 'L1', analysisId: 'analysis-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('delegation for the affected requirement is refused analysis_stale', stale?.ok === false && stale?.code === 'analysis_stale', stale)
  check('the stale refusal starts no child', a.calls.startActivation.length === startsBeforeStale)

  // ── 6. Compare-and-set: a stale revision cannot overwrite the record ────────
  const afterImpact = await call('analysis_read', { initiative: 'analysis-proof' })
  const conflict = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: Math.max(0, (afterImpact?.rev ?? 0) - 1),
    patch: { title: 'a competing writer' },
  })
  check('an upsert with a stale revision is refused stale', conflict?.ok === false && conflict?.code === 'stale', { code: conflict?.code, currentRev: conflict?.currentRev })
  check('the refused upsert left the record unchanged', (await call('analysis_read', { initiative: 'analysis-proof' }))?.record?.title === 'Analysis proof initiative')

  // ── 7. Resolving the impact and re-checking opens the gate again ────────────
  const resolved = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: afterImpact?.rev,
    resolveImpacts: 'all',
    patch: {
      status: 'ready',
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts', 'analysis_stale after an affected change'] },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'] },
      ],
    },
  })
  check('a resolved and re-checked record becomes ready again', resolved?.ok === true && resolved?.record?.status === 'ready' && (resolved?.record?.pendingImpacts ?? []).length === 0, { code: resolved?.code, findings: resolved?.findings })
  const again = await delegate({
    title: 'L1 after resolution', role: 'BACKEND', objective: 'continue after the analysis is refreshed',
    changeClass: 'L1', analysisId: 'analysis-proof', requirementIds: ['REQ-1', 'REQ-2'], cwd: dir,
  })
  check('delegation is allowed again after the impact is resolved', again?.ok !== false && again?.childId !== undefined, { code: again?.code, message: again?.message })

  // ── 8. A new chat / restart reads the same record and trace from disk ──────
  const b = harness()
  const newChat = b.agentFor('chat-b')
  check('a new chat receives the analysis tools', ANALYSIS_TOOLS.every((name) => newChat.tools.has(name)), [...newChat.tools.keys()])
  const reloaded = await b.call(newChat.tools, 'analysis_read', { initiative: 'analysis-proof' }, newChat.agent)
  check(
    'a new chat reads the same record and traced task',
    reloaded?.exists === true && reloaded?.rev === (await call('analysis_read', { initiative: 'analysis-proof' }))?.rev &&
      (reloaded?.record?.trace ?? []).some((row) => (row.tasks ?? []).some((task) => task.taskId === first?.taskId)),
    { rev: reloaded?.rev, exists: reloaded?.exists },
  )

  // ── 9. L0 stays unblocked: no record, no gate ──────────────────────────────
  const startsBeforeL0 = a.calls.startActivation.length
  const l0 = await delegate({
    title: 'L0 local fix', role: 'BACKEND', objective: 'rename a local variable',
    changeClass: 'L0', cwd: dir,
  })
  check('an L0 delegation without any record is not blocked', l0?.ok !== false && l0?.childId !== undefined, { code: l0?.code, message: l0?.message })
  check('the L0 delegation created exactly one task and one child', rows().length > 0 && a.calls.startActivation.length === startsBeforeL0 + 1)

  // ── 10. Completion separates proven from explicitly deferred ───────────────
  const beforeComplete = await call('analysis_read', { initiative: 'analysis-proof' })
  const openCompletion = await call('analysis_check', { initiative: 'analysis-proof', forCompletion: true })
  check(
    'completion refuses while a requirement is still planned',
    openCompletion?.completion?.ok === false && openCompletion?.completion?.counts?.planned >= 1,
    openCompletion?.completion,
  )
  const completionTrace = (beforeComplete?.record?.trace ?? []).map((row) => {
    if (row.requirementId === 'REQ-1') {
      const tasks = (row.tasks ?? []).map((task, at) => (at === 0 ? { ...task, evidence: [...task.evidence, 'node scripts/analysis-before-decomposition-proof.mjs exit 0'] } : task))
      return { ...row, status: 'proven', tasks: tasks.length > 0 ? tasks : [{ taskId: first?.taskId, role: 'BACKEND', evidence: ['node scripts/analysis-before-decomposition-proof.mjs exit 0'] }] }
    }
    return { ...row, status: 'deferred', reason: 'explicitly deferred: the L0 case is proved by the harness run' }
  })
  const completedBlocked = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: beforeComplete?.rev,
    patch: { status: 'completed' },
  })
  check('marking an unresolved initiative completed is refused', completedBlocked?.ok === false && completedBlocked?.code === 'completion_blocked', { code: completedBlocked?.code, findings: completedBlocked?.findings })
  const provenDeferred = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: beforeComplete?.rev,
    resolveImpacts: 'all',
    proofRuns: [{ requirementId: 'REQ-1', ...proofRunFixture(dir, { caseId: 'CASE-COMPLETE', runId: 'RUN-COMPLETE', taskId: first?.taskId, criteria: ['AC-1', 'AC-2'] }) }],
    patch: {
      status: 'ready',
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts', 'analysis_stale after an affected change'], status: 'proven' },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'], status: 'deferred', reason: 'L0 has no record to gate; covered by the delegation harness check.', expiresAt: '2026-12-31T00:00:00.000Z', ownerQuote: 'the owner parks the L0 case for a later build' },
      ],
      trace: completionTrace,
    },
  })
  check(
    'completion records one proven and one explicitly deferred requirement',
    provenDeferred?.ok === true && provenDeferred?.completion?.counts?.proven === 1 && provenDeferred?.completion?.counts?.deferred === 1,
    { code: provenDeferred?.code, completion: provenDeferred?.completion },
  )
  const finish = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: provenDeferred?.rev,
    patch: { status: 'completed' },
  })
  check('a fully proven/deferred initiative can be completed', finish?.ok === true && finish?.record?.status === 'completed', { code: finish?.code, findings: finish?.findings })

  // ── 11. A record's design revision is dead data, not a gate ───────────────
  const designRead = await call('analysis_read', { initiative: 'analysis-proof' })
  writeDesign(8)
  check('a record that named a revision reports no drift and no design block', designRead?.design === undefined && designRead?.record?.designRef === null && designRead?.stale?.code !== 'design_drift', { design: designRead?.design, designRef: designRead?.record?.designRef, stale: designRead?.stale })
  writeDesign(7)

  // ── 12. A hand-edited file is caught by the semantic fingerprint ───────────
  const tamperInitiative = 'tamper-proof'
  const tamperCreate = await call('analysis_upsert', { initiative: tamperInitiative, patch: readyRecord({ status: 'ready' }) })
  const tamperFile = recordPath(tamperInitiative)
  check('the tamper fixture was written', tamperCreate?.ok === true && existsSync(tamperFile), { code: tamperCreate?.code })
  if (existsSync(tamperFile)) {
    const tampered = readStored(tamperInitiative)
    tampered.requirements[0].text = 'edited outside the tool'
    writeFileSync(tamperFile, `${JSON.stringify(tampered, null, 2)}\n`)
  }
  const tamperRead = await call('analysis_read', { initiative: tamperInitiative })
  check('analysis_read detects that the semantic fingerprint no longer matches', tamperRead?.fingerprintMatches === false && tamperRead?.stale?.code === 'fingerprint_mismatch', { fingerprintMatches: tamperRead?.fingerprintMatches, stale: tamperRead?.stale })
  const tamperGate = await delegate({
    title: 'delegate against a tampered record', role: 'BACKEND', objective: 'use a hand-edited analysis',
    changeClass: 'L1', analysisId: tamperInitiative, requirementIds: ['REQ-1'], cwd: dir,
  })
  check('a hand-edited record is refused analysis_stale at the gate', tamperGate?.ok === false && tamperGate?.code === 'analysis_stale', { code: tamperGate?.code, message: tamperGate?.message })

  // ── 13. An unknown requirement is not a ready analysis for this delegation ──
  const unknownFixture = await call('analysis_upsert', { initiative: 'unknown-proof', patch: readyRecord({ status: 'ready' }) })
  check('the unknown-requirement fixture is ready', unknownFixture?.ok === true, { code: unknownFixture?.code })
  const unknownReq = await delegate({
    title: 'unknown requirement', role: 'BACKEND', objective: 'delegate a requirement the record does not hold',
    changeClass: 'L1', analysisId: 'unknown-proof', requirementIds: ['REQ-404'], cwd: dir,
  })
  check('an unknown requirement id is refused analysis_required', unknownReq?.ok === false && unknownReq?.code === 'analysis_required', { code: unknownReq?.code, message: unknownReq?.message })
  // ── 14. Read-only presets are exempt from the analysis gate ────────────────
  for (const role of ['RESEARCH', 'REVIEWER']) {
    const readOnly = await delegate({ title: `${role} read-only`, role, objective: 'read the code and report', cwd: dir })
    check(`a ${role} delegation with no changeClass is exempt`, readOnly?.ok !== false && readOnly?.childId !== undefined, { code: readOnly?.code, message: readOnly?.message })
  }
  // R-SEAT: CRITIC merged into TESTER, the single acceptance seat. TESTER measures a product, so
  // it is not read-only; the gate asks for a record. The old CRITIC exemption is gone.
  const tester = await delegate({ title: 'TESTER acceptance work', role: 'TESTER', objective: 'measure the change', cwd: dir })
  check('a TESTER delegation with no changeClass is gated (CRITIC merged into TESTER)', tester?.ok === false && tester?.code === 'analysis_required', { code: tester?.code, message: tester?.message })

  // ── 15. A legacy taskId attach keeps working without a record ──────────────
  const legacyTask = a.taskboard.create(dir, {
    title: 'legacy task before the analysis contour', role: 'BACKEND', preset: 'backend', objective: 'continue the pre-existing work',
    status: 'open', parentSessionId: root.agent.id, chatId: root.agent.id,
  }, 'orchestrator')
  const legacyId = legacyTask?.id ?? legacyTask?.task?.id
  const legacyBoard = JSON.parse(readFileSync(boardPath, 'utf8'))
  const legacyRow = legacyBoard.tasks.find((entry) => entry.id === legacyId)
  if (legacyRow !== undefined) legacyRow.createdAt = '2020-01-01T00:00:00.000Z'
  writeFileSync(boardPath, `${JSON.stringify(legacyBoard, null, 2)}\n`)
  const legacyAttach = await delegate({ title: 'attach legacy', role: 'BACKEND', objective: 'continue', taskId: legacyId, legacyAttach: true, cwd: dir })
  check('a legacy taskId attach with no changeClass is exempt', legacyAttach?.ok !== false && legacyAttach?.childId !== undefined, { code: legacyAttach?.code, message: legacyAttach?.message })

  // ── 16. A traced task cannot be closed while its requirement is planned ────
  const closeInit = await call('analysis_upsert', { initiative: 'close-proof', patch: readyRecord({ status: 'ready', title: 'Close proof' }) })
  check('the close-guard fixture is ready', closeInit?.ok === true, { code: closeInit?.code })
  const closeDelegation = await delegate({
    title: 'close guard task', role: 'BACKEND', objective: 'implement REQ-1',
    changeClass: 'L1', analysisId: 'close-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('the close-guard task is traced', closeDelegation?.ok !== false && closeDelegation?.taskId !== undefined, { code: closeDelegation?.code })
  const closeTask = a.taskboard.get(dir, closeDelegation?.taskId)
  a.taskboard.update(dir, {
    id: closeTask.id, expectedRevision: closeTask.revision, chatId: root.agent.id,
    patch: { status: 'review', result: { summary: 'implemented', evidence: ['proof run'] } },
  })
  root.tools.set('task_close', {
    name: 'task_close',
    execute: (args) => (Array.isArray(args.ids)
      ? a.taskboard.closeMany(dir, {
        ids: args.ids,
        parentSessionId: root.agent.id,
        chatId: root.agent.id,
        result: { summary: args.resultSummary, evidence: args.resultEvidence },
      })
      : a.taskboard.close(dir, {
        id: args.id,
        parentSessionId: root.agent.id,
        chatId: root.agent.id,
        result: { summary: args.resultSummary, evidence: args.resultEvidence },
      })),
  })
  const deniedClose = await a.guarded(root.tools, root.guards, 'task_close', { id: closeTask.id, resultSummary: 'done', resultEvidence: ['proof run'] }, root.agent)
  check('task_close is refused while the traced requirement is planned', deniedClose?.ok === false && /analysis/i.test(deniedClose?.message ?? ''), { code: deniedClose?.code, message: deniedClose?.message })
  const closeRecord = await call('analysis_read', { initiative: 'close-proof' })
  const closeUpsert = await call('analysis_upsert', {
    initiative: 'close-proof', expectedRev: closeRecord.rev,
    proofRuns: [{ requirementId: 'REQ-1', ...proofRunFixture(dir, { caseId: 'CASE-CLOSE', runId: 'RUN-CLOSE', taskId: closeTask.id, criteria: ['AC-1'] }) }],
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'], status: 'proven' },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'] },
      ],
      trace: [
        { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'proven', tasks: [{ taskId: closeTask.id, role: 'BACKEND', evidence: ['proof run'] }] },
        { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
      ],
      status: 'ready',
    },
  })
  check('the traced requirement can be proven in the record', closeUpsert?.ok === true, { code: closeUpsert?.code, findings: closeUpsert?.findings })
  const allowedClose = await a.guarded(root.tools, root.guards, 'task_close', { id: closeTask.id, resultSummary: 'done', resultEvidence: ['proof run'] }, root.agent)
  check('task_close is allowed after the traced requirement is proven', allowedClose?.ok === true && allowedClose?.task?.status === 'done', { code: allowedClose?.code, message: allowedClose?.message, status: allowedClose?.task?.status })

  // ── 17. design-map v1 is retired: no map is read, no drift is raised ───────
  // P3 deleted the map manifest and its reader. A record that names a revision keeps it as
  // dead data; a drawing that changed no longer makes architecture work stale.
  const designInit = await call('analysis_upsert', { initiative: 'design-proof', patch: readyRecord({ status: 'ready', title: 'Design proof' }) })
  check('a ready record needs no design revision', designInit?.ok === true && designInit?.record?.designRef === null, { code: designInit?.code, designRef: designInit?.record?.designRef })
  writeDesign(8)
  const arch = await delegate({
    title: 'architecture change after a drawing changed', role: 'BACKEND', objective: 'change the architecture',
    changeClass: 'L2', analysisId: 'design-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('a changed drawing no longer makes architecture work stale', arch?.childId !== undefined && arch?.code !== 'analysis_stale', { result: arch ?? null })
  writeDesign(7)

  // ── 17b. A design revision supplied by a record is dead data ───────────────
  // v1 captured designRef from a manifest and reported design_drift. The field is still
  // accepted and validated, and no check or gate consults it.
  const retiredHarness = harness({ analysisConfig: { dir: 'docs/analysis' } })
  const retiredRoot = retiredHarness.agentFor('chat-retired-map')
  const retiredInit = await retiredHarness.call(retiredRoot.tools, 'analysis_upsert', { initiative: 'retired-map-proof', patch: readyRecord({ status: 'ready', title: 'Retired map proof', designRef: { mapRev: 30, at: '2026-11-17T00:00:00.000Z', source: 'retired-proof' } }) }, retiredRoot.agent)
  check('a record that names a retired design revision still reads', retiredInit?.ok === true && retiredInit?.record?.designRef?.mapRev === 30, { code: retiredInit?.code, designRef: retiredInit?.record?.designRef })
  const retiredCheck = await retiredHarness.call(retiredRoot.tools, 'analysis_check', { initiative: 'retired-map-proof' }, retiredRoot.agent)
  check('no check reports design drift and no design block is returned', retiredCheck?.ok === true && (retiredCheck?.findings ?? []).every((finding) => finding.code !== 'design_drift') && retiredCheck?.design === undefined, { codes: (retiredCheck?.findings ?? []).map((finding) => finding.code), design: retiredCheck?.design })

  // ── 18. Adding/removing requirements and architecture edits reopen the record ─
  const changeInit = await call('analysis_upsert', { initiative: 'change-proof', patch: readyRecord({ status: 'ready', title: 'Change proof' }) })
  check('the change-proof fixture is ready', changeInit?.ok === true, { code: changeInit?.code })
  const added = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: changeInit.rev,
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'] },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'] },
        { id: 'REQ-3', kind: 'BR', text: 'scope added after ready', acceptance: ['a3'], capability: 'The added scope is visible in the plan.', newRequirementWhy: 'REQ-1 gates a delegation; this is separate added scope.' },
      ],
      trace: [
        { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-3', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
      ],
    },
  })
  check('adding a requirement to a ready record records an impact', added?.ok === true && (added?.record?.pendingImpacts ?? []).length >= 1 && added?.record?.status === 'draft', { status: added?.record?.status, pending: added?.record?.pendingImpacts?.length, code: added?.code })
  const addedGate = await delegate({
    title: 'delegate an added requirement', role: 'BACKEND', objective: 'build the added scope',
    changeClass: 'L1', analysisId: 'change-proof', requirementIds: ['REQ-3'], cwd: dir,
  })
  check('an added requirement is refused analysis_stale before it is acknowledged', addedGate?.ok === false && addedGate?.code === 'analysis_stale', { code: addedGate?.code, message: addedGate?.message })
  const resolveAdded = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: added.rev, resolveImpacts: 'all', patch: { status: 'ready' },
  })
  check('the added requirement can be acknowledged and the record made ready', resolveAdded?.ok === true && resolveAdded?.record?.status === 'ready', { code: resolveAdded?.code, findings: resolveAdded?.findings })
  const removed = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: resolveAdded.rev,
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'] },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'] },
        { id: 'REQ-3', kind: 'BR', text: 'scope added after ready', acceptance: ['a3'], capability: 'The added scope is visible in the plan.', newRequirementWhy: 'REQ-1 gates a delegation; this is separate added scope.', status: 'rejected', reason: 'the added scope was withdrawn' },
      ],
      trace: [
        { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-3', processId: 'P-1', componentId: 'C-1', status: 'rejected', reason: 'the added scope was withdrawn', tasks: [] },
      ],
    },
  })
  check('retiring a requirement on a ready record records an impact', removed?.ok === true && (removed?.record?.pendingImpacts ?? []).length >= 1 && removed?.record?.status === 'draft', { status: removed?.record?.status, pending: removed?.record?.pendingImpacts?.length, code: removed?.code })
  const resolveRemoved = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: removed.rev, resolveImpacts: 'all', patch: { status: 'ready' },
  })
  check('the retired requirement can be acknowledged', resolveRemoved?.ok === true && resolveRemoved?.record?.status === 'ready', { code: resolveRemoved?.code, findings: resolveRemoved?.findings })
  const archChange = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: resolveRemoved.rev,
    mode: 'change',
    patch: {
      architecture: { contractImpact: 'breaking', components: [
        { id: 'C-1', name: 'analysis store', responsibility: 'Persist and validate the record', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
        { id: 'C-2', name: 'new contract surface', responsibility: 'new', owner: 'BACKEND', owns: [], dependsOn: ['C-1'] },
      ] },
      contracts: [{ id: 'CT-1', name: 'trace API', between: ['C-1', 'C-2'], change: 'breaking', description: 'breaks callers' }],
    },
  })
  check('a breaking architecture/contract edit records an impact', archChange?.ok === true && (archChange?.record?.pendingImpacts ?? []).length >= 1 && archChange?.record?.status === 'draft', { status: archChange?.record?.status, pending: archChange?.record?.pendingImpacts?.length, code: archChange?.code, findings: archChange?.findings })
  const resolveArch = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: archChange.rev, resolveImpacts: 'all', mode: 'change', patch: { status: 'ready' },
  })
  check('the architecture change can be acknowledged', resolveArch?.ok === true && resolveArch?.record?.status === 'ready', { code: resolveArch?.code, findings: resolveArch?.findings })
  const deferred = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: resolveArch.rev, resolveImpacts: 'all', mode: 'change',
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'] },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'], status: 'deferred', reason: 'not in this build', expiresAt: '2026-12-31T00:00:00.000Z', ownerQuote: 'the owner parks this for a later build' },
      ],
      trace: [
        { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'deferred', reason: 'not in this build', tasks: [] },
      ],
      status: 'ready',
    },
  })
  check('a deferred requirement can be recorded ready', deferred?.ok === true, { code: deferred?.code, findings: deferred?.findings })
  const deferredGate = await delegate({
    title: 'delegate a deferred requirement', role: 'BACKEND', objective: 'build what was deferred',
    changeClass: 'L1', analysisId: 'change-proof', requirementIds: ['REQ-2'], cwd: dir,
  })
  check('a deferred requirement is refused analysis_required', deferredGate?.ok === false && deferredGate?.code === 'analysis_required', { code: deferredGate?.code, message: deferredGate?.message })

  // ── 19. A removed requirement with a traced task is refused ────────────────
  const traceInit = await call('analysis_upsert', { initiative: 'trace-proof', patch: readyRecord({ status: 'ready', title: 'Trace proof' }) })
  const traceDelegation = await delegate({
    title: 'traced task', role: 'BACKEND', objective: 'implement REQ-1',
    changeClass: 'L1', analysisId: 'trace-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  const traceRead = await call('analysis_read', { initiative: 'trace-proof' })
  // Requirements are retired by status, never by dropping the row; the delete is its own door,
  // and it refuses a requirement whose trace still carries a task (no board close adapter passed).
  const removeTraced = a.analysis.deleteRequirement(dir, {
    initiative: 'trace-proof', id: 'REQ-1', reason: 'the owner drops the traced requirement', expectedRev: traceRead.rev, by: 'human',
  })
  check('removing a requirement that still has a traced task is refused', traceInit?.ok === true && traceDelegation?.ok !== false && removeTraced?.ok === false && removeTraced?.code === 'board_door_required', { code: removeTraced?.code, message: removeTraced?.message })

  // ── 20. A designRef bump is dead data: it does not reopen the record ───────
  const designRefInit = await call('analysis_upsert', { initiative: 'designref-proof', patch: readyRecord({ status: 'ready', title: 'DesignRef proof' }) })
  const bareBump = await call('analysis_upsert', {
    initiative: 'designref-proof', expectedRev: designRefInit.rev,
    patch: { designRef: { mapRev: 8, at: '2026-11-17T00:00:00.000Z', source: 'retired-proof' }, status: 'ready' },
  })
  check('a designRef bump is accepted and records no pending impact', bareBump?.ok === true && (bareBump?.record?.pendingImpacts ?? []).length === 0 && bareBump?.record?.status === 'ready', { code: bareBump?.code, status: bareBump?.record?.status, pending: bareBump?.record?.pendingImpacts?.length })

  // ── 21. Goal completion is gated for a linked initiative ───────────────────
  root.tools.set('update_goal', { name: 'update_goal', execute: (args) => ({ ok: true, status: args.action }) })
  const goalInit = await call('analysis_upsert', { initiative: 'goal-proof', patch: { ...readyRecord({ status: 'ready', title: 'Goal proof' }), goalId: 'goal-1' } })
  const goalDenied = await a.guarded(root.tools, root.guards, 'update_goal', { goal_id: 'goal-1', revision: 1, action: 'complete' }, root.agent)
  check('goal completion is refused while the linked initiative is not completed', goalInit?.ok === true && goalDenied?.ok === false && /analysis/i.test(goalDenied?.message ?? ''), { code: goalDenied?.code, message: goalDenied?.message })
  // ── 22. Forged role / preset-only read-only exemption ──────────────────────
  const forgedHarness = harness()
  const forgedRoot = forgedHarness.agentFor('chat-forged')
  const forgedRole = await forgedHarness.call(forgedRoot.tools, 'delegate_task', { title: 'forged research', role: 'RESEARCH', preset: 'backend', objective: 'write with a read-only label', cwd: dir }, forgedRoot.agent)
  check('a read-only role with a write preset is gated', forgedRole?.ok === false && forgedRole?.code === 'analysis_required', { code: forgedRole?.code, message: forgedRole?.message })
  const presetHarness = harness()
  const presetRoot = presetHarness.agentFor('chat-preset')
  const presetResearch = await presetHarness.call(presetRoot.tools, 'delegate_task', { title: 'preset research', role: 'BACKEND', preset: 'research', objective: 'read-only work', cwd: dir }, presetRoot.agent)
  check('a read-only preset is exempt regardless of the role label', presetResearch?.ok !== false && presetResearch?.childId !== undefined, { code: presetResearch?.code, message: presetResearch?.message })
  const optInHarness = harness()
  const optInRoot = optInHarness.agentFor('chat-optin')
  const readOnlyOptIn = await optInHarness.call(optInRoot.tools, 'delegate_task', { title: 'read-only opt-in', role: 'RESEARCH', preset: 'research', objective: 'read only', changeClass: 'L1', analysisId: 'missing-initiative', requirementIds: ['REQ-1'], cwd: dir }, optInRoot.agent)
  check('an explicit class/record opts a read-only delegation back into the gate', readOnlyOptIn?.ok === false && readOnlyOptIn?.code === 'analysis_required', { code: readOnlyOptIn?.code, message: readOnlyOptIn?.message })

  // ── 23. Legacy attach only for a pre-existing task ─────────────────────────
  const freshTask = a.taskboard.create(dir, {
    title: 'fresh task after the contour', role: 'BACKEND', preset: 'backend', objective: 'new work',
    status: 'open', parentSessionId: root.agent.id, chatId: root.agent.id,
  }, 'orchestrator')
  const freshAttach = await delegate({ title: 'attach fresh', role: 'BACKEND', objective: 'new work', taskId: freshTask?.id ?? freshTask?.task?.id, cwd: dir })
  check('a fresh task attach with no class is refused analysis_required', freshAttach?.ok === false && freshAttach?.code === 'analysis_required', { code: freshAttach?.code, message: freshAttach?.message })
  const oldBoard = JSON.parse(readFileSync(boardPath, 'utf8'))
  const oldRow = oldBoard.tasks.find((entry) => entry.id === (freshTask?.id ?? freshTask?.task?.id))
  if (oldRow !== undefined) oldRow.createdAt = '2020-01-01T00:00:00.000Z'
  writeFileSync(boardPath, `${JSON.stringify(oldBoard, null, 2)}\n`)
  const oldAttach = await delegate({ title: 'attach old', role: 'BACKEND', objective: 'continue pre-existing work', taskId: freshTask?.id ?? freshTask?.task?.id, legacyAttach: true, cwd: dir })
  check('a pre-existing task attach is exempt', oldAttach?.ok !== false && oldAttach?.childId !== undefined, { code: oldAttach?.code, message: oldAttach?.message })

  // ── 24. Process changes are semantic impacts ───────────────────────────────
  const processInit = await call('analysis_upsert', { initiative: 'process-proof', patch: readyRecord({ status: 'ready', title: 'Process proof' }) })
  const processChange = await call('analysis_upsert', {
    initiative: 'process-proof', expectedRev: processInit.rev,
    patch: { process: { target: [{ id: 'P-1', name: 'changed process' }] } },
  })
  check('a process change on a ready record records an impact', processChange?.ok === true && (processChange?.record?.pendingImpacts ?? []).length >= 1 && processChange?.record?.status === 'draft', { status: processChange?.record?.status, pending: processChange?.record?.pendingImpacts?.length, code: processChange?.code })

  // ── 25. Malformed records fail closed for the completion guards ────────────
  const malformedInit = await call('analysis_upsert', { initiative: 'malformed-task', patch: readyRecord({ status: 'ready', title: 'Malformed task proof' }) })
  const malformedTask = await delegate({
    title: 'malformed traced task', role: 'BACKEND', objective: 'implement REQ-1',
    changeClass: 'L1', analysisId: 'malformed-task', requirementIds: ['REQ-1'], cwd: dir,
  })
  writeFileSync(recordPath('malformed-task'), `<<<<<<< HEAD\n${malformedTask?.taskId ?? 'task-x'}\n=======\n>>>>>>> branch\n`)
  const malformedRow = a.taskboard.get(dir, malformedTask?.taskId)
  if (malformedRow !== undefined) a.taskboard.update(dir, { id: malformedRow.id, expectedRevision: malformedRow.revision, chatId: root.agent.id, patch: { status: 'review', result: { summary: 'done', evidence: ['x'] } } })
  const malformedClose = await a.guarded(root.tools, root.guards, 'task_close', { id: malformedTask?.taskId, resultSummary: 'done', resultEvidence: ['x'] }, root.agent)
  check('task_close fails closed when the traced record is malformed', malformedInit?.ok === true && malformedClose?.ok === false && /analysis/i.test(malformedClose?.message ?? ''), { code: malformedClose?.code, message: malformedClose?.message })
  const malformedGoalInit = await call('analysis_upsert', { initiative: 'malformed-goal', patch: { ...readyRecord({ status: 'ready', title: 'Malformed goal proof' }), goalId: 'goal-malformed' } })
  writeFileSync(recordPath('malformed-goal'), `<<<<<<< HEAD\ngoal-malformed\n=======\n>>>>>>> branch\n`)
  const malformedGoal = await a.guarded(root.tools, root.guards, 'update_goal', { goal_id: 'goal-malformed', revision: 1, action: 'complete' }, root.agent)
  check('goal completion fails closed when the linked record is malformed', malformedGoalInit?.ok === true && malformedGoal?.ok === false && /analysis/i.test(malformedGoal?.message ?? ''), { code: malformedGoal?.code, message: malformedGoal?.message })

  // ── 26. Multi-task requirement: only the last outstanding close is blocked ─
  settleProofBoard([freshTask?.id ?? freshTask?.task?.id])
  const multiInit = await call('analysis_upsert', { initiative: 'multi-proof', patch: readyRecord({ status: 'ready', title: 'Multi task proof' }) })
  const multiOne = await delegate({ title: 'multi task one', role: 'BACKEND', objective: 'implement REQ-1', changeClass: 'L1', analysisId: 'multi-proof', requirementIds: ['REQ-1'], cwd: dir })
  const multiTwo = await delegate({ title: 'multi task two', role: 'BACKEND', objective: 'implement REQ-1 more', changeClass: 'L1', analysisId: 'multi-proof', requirementIds: ['REQ-1'], cwd: dir })
  const setReview = (id) => {
    const row = a.taskboard.get(dir, id)
    return a.taskboard.update(dir, { id, expectedRevision: row.revision, chatId: root.agent.id, patch: { status: 'review', result: { summary: 'done', evidence: ['x'] } } })
  }
  setReview(multiOne.taskId)
  setReview(multiTwo.taskId)
  const nonLastClose = await a.guarded(root.tools, root.guards, 'task_close', { id: multiOne.taskId, resultSummary: 'done', resultEvidence: ['x'] }, root.agent)
  check('closing a non-last task on a planned requirement is allowed', multiInit?.ok === true && nonLastClose?.ok === true, { code: nonLastClose?.code, message: nonLastClose?.message })
  const lastClose = await a.guarded(root.tools, root.guards, 'task_close', { id: multiTwo.taskId, resultSummary: 'done', resultEvidence: ['x'] }, root.agent)
  check('closing the last outstanding task on a planned requirement is refused', lastClose?.ok === false && /analysis/i.test(lastClose?.message ?? ''), { code: lastClose?.code, message: lastClose?.message })

  // ── 27. GoalId is a commitment: unlink is refused on a ready record ────────
  const goalLock = await call('analysis_upsert', { initiative: 'goal-lock', patch: { ...readyRecord({ status: 'ready', title: 'Goal lock' }), goalId: 'goal-lock' } })
  const unlink = await call('analysis_upsert', { initiative: 'goal-lock', expectedRev: goalLock.rev, patch: { goalId: '' } })
  check('unlinking goalId on a ready record is refused', goalLock?.ok === true && unlink?.ok === false && unlink?.code === 'goal_link_locked', { code: unlink?.code, message: unlink?.message })

  // ── 28. Hand edits need an explicit acknowledgement ────────────────────────
  const handInit = await call('analysis_upsert', { initiative: 'hand-proof', patch: readyRecord({ status: 'ready', title: 'Hand edit proof' }) })
  const handFile = recordPath('hand-proof')
  const handStored = readStored('hand-proof')
  handStored.requirements[0].text = 'HAND EDIT: different requirement'
  writeFileSync(handFile, `${JSON.stringify(handStored, null, 2)}\n`)
  const benign = await call('analysis_upsert', { initiative: 'hand-proof', expectedRev: handInit.rev, patch: { title: 'benign' } })
  check('a hand edit is refused until it is explicitly acknowledged', benign?.ok === false && benign?.code === 'fingerprint_mismatch', { code: benign?.code, message: benign?.message })
  const afterBenign = await call('analysis_read', { initiative: 'hand-proof' })
  const accepted = await call('analysis_upsert', { initiative: 'hand-proof', expectedRev: afterBenign?.rev, acceptHandEdit: true, patch: { title: 'benign' } })
  check('an explicitly acknowledged hand edit can be repaired', accepted?.ok === true, { code: accepted?.code, findings: accepted?.findings })

  // ── 29. linkTask honours expectedRev ──────────────────────────────────────
  const linkInit = await call('analysis_upsert', { initiative: 'link-proof', patch: readyRecord({ status: 'ready', title: 'Link CAS proof' }) })
  const staleLink = a.analysis.linkTask(dir, { initiative: 'link-proof', requirementIds: ['REQ-1'], taskId: 'task-cas', expectedRev: 0 })
  check('linkTask refuses a stale expectedRev', linkInit?.ok === true && staleLink?.ok === false && staleLink?.code === 'stale', { code: staleLink?.code, message: staleLink?.message })

  // ── 30. A trace-only upsert cannot remove a task link from a ready record ──
  settleProofBoard([freshTask?.id ?? freshTask?.task?.id])
  const unlinkInit = await call('analysis_upsert', { initiative: 'unlink-proof', patch: readyRecord({ status: 'ready', title: 'Trace unlink proof' }) })
  const unlinkTask = await delegate({ title: 'trace unlink task', role: 'BACKEND', objective: 'implement REQ-1', changeClass: 'L1', analysisId: 'unlink-proof', requirementIds: ['REQ-1'], cwd: dir })
  const unlinkRead = await call('analysis_read', { initiative: 'unlink-proof' })
  const traceRemoval = await call('analysis_upsert', {
    initiative: 'unlink-proof', expectedRev: unlinkRead.rev,
    patch: { trace: [
      { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
      { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
    ] },
  })
  check('removing a traced task from a ready record is refused', unlinkInit?.ok === true && unlinkTask?.ok !== false && traceRemoval?.ok === false && traceRemoval?.code === 'trace_task_removal', { code: traceRemoval?.code, message: traceRemoval?.message })



  // ── 35. Deferring/rejecting a requirement is a semantic change ─────────────
  const statusInit = await call('analysis_upsert', { initiative: 'status-proof', patch: readyRecord({ status: 'ready', title: 'Status proof' }) })
  const statusRead = await call('analysis_read', { initiative: 'status-proof' })
  const deferredChange = await call('analysis_upsert', {
    initiative: 'status-proof', expectedRev: statusRead.rev,
    patch: { requirements: [
      { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'] },
      { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'], status: 'deferred', reason: 'not in this build', expiresAt: '2026-12-31T00:00:00.000Z', ownerQuote: 'the owner parks this for a later build' },
    ] },
  })
  check('deferring a requirement on a ready record records an impact', statusInit?.ok === true && deferredChange?.ok === true && (deferredChange?.record?.pendingImpacts ?? []).length >= 1 && deferredChange?.record?.status === 'draft', { status: deferredChange?.record?.status, pending: deferredChange?.record?.pendingImpacts?.length, code: deferredChange?.code })

  // ── 32. Trace MAPPING changes are semantic impacts; task links are still not ─
  const mappingInit = await call('analysis_upsert', {
    initiative: 'mapping-proof',
    patch: readyRecord({
      status: 'ready',
      title: 'Mapping proof',
      architecture: {
        contractImpact: 'none',
        components: [
          { id: 'C-1', name: 'analysis store', responsibility: 'persist', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
          { id: 'C-2', name: 'other store', responsibility: 'other', owner: 'BACKEND', owns: [], dependsOn: [] },
        ],
      },
      process: { target: [{ id: 'P-1', name: 'one' }, { id: 'P-2', name: 'two' }] },
      trace: [{ requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }, { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  const remapped = await call('analysis_upsert', {
    initiative: 'mapping-proof', expectedRev: mappingInit.rev,
    patch: { trace: [
      { requirementId: 'REQ-1', processId: 'P-2', componentId: 'C-2', status: 'planned', tasks: [] },
      { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
    ] },
  })
  check('a trace mapping change on a ready record records an impact', mappingInit?.ok === true && remapped?.ok === true && (remapped?.record?.pendingImpacts ?? []).length >= 1 && remapped?.record?.status === 'draft', { status: remapped?.record?.status, pending: remapped?.record?.pendingImpacts?.length, code: remapped?.code })
  const mappingRead = await call('analysis_read', { initiative: 'mapping-proof' })
  check('the mapping change is visible in the semantic fingerprint', mappingRead?.fingerprintMatches === true, { fingerprintMatches: mappingRead?.fingerprintMatches })

  // ── 33. Task links cannot be erased from a draft record either ─────────────
  settleProofBoard([freshTask?.id ?? freshTask?.task?.id])
  const draftUnlinkInit = await call('analysis_upsert', { initiative: 'draft-unlink', patch: readyRecord({ status: 'ready', title: 'Draft unlink proof' }) })
  const draftUnlinkTask = await delegate({ title: 'draft unlink task', role: 'BACKEND', objective: 'implement REQ-1', changeClass: 'L1', analysisId: 'draft-unlink', requirementIds: ['REQ-1'], cwd: dir })
  const draftUnlinkRead = await call('analysis_read', { initiative: 'draft-unlink' })
  const toDraft = await call('analysis_upsert', { initiative: 'draft-unlink', expectedRev: draftUnlinkRead.rev, patch: { status: 'draft' } })
  const draftRemoval = await call('analysis_upsert', {
    initiative: 'draft-unlink', expectedRev: toDraft.rev,
    patch: { trace: [
      { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
      { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
    ] },
  })
  check('removing a traced task from a draft record is also refused', draftUnlinkInit?.ok === true && draftUnlinkTask?.ok !== false && toDraft?.ok === true && draftRemoval?.ok === false && draftRemoval?.code === 'trace_task_removal', { code: draftRemoval?.code, message: draftRemoval?.message })

  // ── 34. legacyAttach is explicit; an explicit class still opts back in ─────
  settleProofBoard([freshTask?.id ?? freshTask?.task?.id])
  const explicitLegacy = await delegate({ title: 'explicit legacy fresh', role: 'BACKEND', objective: 'fresh work', taskId: freshTask?.id ?? freshTask?.task?.id, legacyAttach: true, cwd: dir })
  check('legacyAttach:true is an explicit escape hatch', explicitLegacy?.ok !== false && explicitLegacy?.childId !== undefined, { code: explicitLegacy?.code, message: explicitLegacy?.message })
  const legacyOptIn = await delegate({ title: 'legacy opt-in', role: 'BACKEND', objective: 'fresh work with a class', taskId: freshTask?.id ?? freshTask?.task?.id, legacyAttach: true, changeClass: 'L1', analysisId: 'missing-initiative', requirementIds: ['REQ-1'], cwd: dir })
  check('an explicit class overrides legacyAttach', legacyOptIn?.ok === false && legacyOptIn?.code === 'analysis_required', { code: legacyOptIn?.code, message: legacyOptIn?.message })

  // ── 31. A batch closes when every traced task is closable; a mixed batch is atomic ─
  settleProofBoard()
  const batchInit = await call('analysis_upsert', { initiative: 'batch-proof', patch: readyRecord({ status: 'ready', title: 'Batch proof' }) })
  const batchOne = await delegate({ title: 'batch one', role: 'BACKEND', objective: 'implement REQ-1', changeClass: 'L1', analysisId: 'batch-proof', requirementIds: ['REQ-1'], cwd: dir })
  const batchTwo = await delegate({ title: 'batch two', role: 'BACKEND', objective: 'implement REQ-2', changeClass: 'L1', analysisId: 'batch-proof', requirementIds: ['REQ-2'], cwd: dir })
  const batchRead = await call('analysis_read', { initiative: 'batch-proof' })
  const batchResolved = await call('analysis_upsert', {
    initiative: 'batch-proof', expectedRev: batchRead.rev,
    proofRuns: [
      { requirementId: 'REQ-1', ...proofRunFixture(dir, { caseId: 'CASE-BATCH-1', runId: 'RUN-BATCH-1', taskId: batchOne.taskId, criteria: ['AC-1'] }) },
      { requirementId: 'REQ-2', ...proofRunFixture(dir, { caseId: 'CASE-BATCH-2', runId: 'RUN-BATCH-2', taskId: batchTwo.taskId, criteria: ['AC-1'] }) },
    ],
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'], status: 'proven' },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'], status: 'proven' },
      ],
      trace: batchRead.record.trace.map((row) => ({ ...row, status: 'proven', tasks: row.tasks.map((task) => ({ ...task, evidence: ['proof run'] })) })),
      status: 'ready',
    },
  })
  setReview(batchOne.taskId)
  setReview(batchTwo.taskId)
  const batchClose = await a.guarded(root.tools, root.guards, 'task_close', { ids: [batchOne.taskId, batchTwo.taskId], resultSummary: 'done', resultEvidence: ['proof run'] }, root.agent)
  check('a batch close succeeds when every traced task is proven', batchInit?.ok === true && batchResolved?.ok === true && batchClose?.ok === true && batchClose?.closed === 2, { code: batchClose?.code, message: batchClose?.message, closed: batchClose?.closed })

  settleProofBoard()
  const partialInit = await call('analysis_upsert', { initiative: 'partial-proof', patch: readyRecord({ status: 'ready', title: 'Partial batch proof' }) })
  const partialOne = await delegate({ title: 'partial one', role: 'BACKEND', objective: 'implement REQ-1', changeClass: 'L1', analysisId: 'partial-proof', requirementIds: ['REQ-1'], cwd: dir })
  const partialTwo = await delegate({ title: 'partial two', role: 'BACKEND', objective: 'implement REQ-2', changeClass: 'L1', analysisId: 'partial-proof', requirementIds: ['REQ-2'], cwd: dir })
  const partialRead = await call('analysis_read', { initiative: 'partial-proof' })
  const partialResolved = await call('analysis_upsert', {
    initiative: 'partial-proof', expectedRev: partialRead.rev,
    proofRuns: [{ requirementId: 'REQ-1', ...proofRunFixture(dir, { caseId: 'CASE-PARTIAL-1', runId: 'RUN-PARTIAL-1', taskId: partialOne.taskId, criteria: ['AC-1'] }) }],
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'], status: 'proven' },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'] },
      ],
      trace: partialRead.record.trace.map((row) => (row.requirementId === 'REQ-1'
        ? { ...row, status: 'proven', tasks: row.tasks.map((task) => ({ ...task, evidence: ['proof run'] })) }
        : row)),
      status: 'ready',
    },
  })
  setReview(partialOne.taskId)
  setReview(partialTwo.taskId)
  const partialClose = await a.guarded(root.tools, root.guards, 'task_close', { ids: [partialOne.taskId, partialTwo.taskId], resultSummary: 'done', resultEvidence: ['proof run'] }, root.agent)
  const partialStatuses = [a.taskboard.get(dir, partialOne.taskId)?.status, a.taskboard.get(dir, partialTwo.taskId)?.status]
  check(
    'a mixed batch is refused atomically and leaves both tasks in review',
    partialInit?.ok === true && partialResolved?.ok === true && partialClose?.ok === false && partialStatuses[0] === 'review' && partialStatuses[1] === 'review',
    { code: partialClose?.code, message: partialClose?.message, statuses: partialStatuses },
  )


  // ── 37. No silent loss: over-limit content is refused, never sliced ─────────
  const lossRefused = await call('analysis_upsert', {
    initiative: 'loss-refused',
    patch: readyRecord({
      status: 'draft',
      title: 'T'.repeat(250),
      requestedSolution: 'S'.repeat(8100),
      businessOutcome: { problem: 'p', outcome: 'o', successMetrics: Array.from({ length: 25 }, (_, at) => `m-${at}`) },
      requirements: [{ id: 'REQ-1', kind: 'FR', text: 'r', acceptance: Array.from({ length: 35 }, (_, at) => `a-${at}`) }],
      trace: [{ requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  const limitFindings = (lossRefused?.findings ?? []).filter((finding) => finding.code === 'limit_exceeded')
  const limitOf = (path) => limitFindings.find((finding) => finding.path === path)
  check(
    'an over-limit write is refused before normalize with limit_exceeded path/max/actual',
    lossRefused?.ok === false && lossRefused?.code === 'invalid_record' &&
      limitOf('title')?.max === 200 && limitOf('title')?.actual === 250 &&
      limitOf('requestedSolution')?.max === 8000 && limitOf('requestedSolution')?.actual === 8100 &&
      limitOf('businessOutcome.successMetrics')?.max === 20 && limitOf('businessOutcome.successMetrics')?.actual === 25 &&
      limitOf('requirements[0].acceptance')?.max === 30 && limitOf('requirements[0].acceptance')?.actual === 35,
    { code: lossRefused?.code, findings: limitFindings },
  )
  check('a refused over-limit record is not created', !existsSync(recordPath('loss-refused')))

  const boundaryText = `${'a'.repeat(3998)}\u{1F600}`
  const lossBoundary = await call('analysis_upsert', {
    initiative: 'loss-boundary',
    patch: readyRecord({
      status: 'draft',
      title: 'T'.repeat(200),
      requestedSolution: 'S'.repeat(8000),
      businessOutcome: { problem: 'p', outcome: 'o', successMetrics: Array.from({ length: 20 }, (_, at) => `m-${at}`) },
      requirements: [{ id: 'REQ-1', kind: 'FR', text: boundaryText, acceptance: Array.from({ length: 30 }, (_, at) => `a-${at}`), capability: 'The boundary write keeps every code unit.' }],
      trace: [{ requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  const boundaryRead = await call('analysis_read', { initiative: 'loss-boundary' })
  const boundaryStored = readStored('loss-boundary')
  check(
    'a successful boundary write keeps every code unit and never splits a surrogate pair',
    lossBoundary?.ok === true &&
      boundaryRead?.record?.title?.length === 200 &&
      boundaryRead?.record?.requestedSolution?.length === 8000 &&
      boundaryRead?.record?.businessOutcome?.successMetrics?.length === 20 &&
      boundaryRead?.record?.requirements?.[0]?.acceptance?.length === 30 &&
      boundaryRead?.record?.requirements?.[0]?.text === boundaryText &&
      boundaryStored?.requirements?.[0]?.text === boundaryText &&
      !/[\uD800-\uDBFF]$/.test(boundaryStored?.requirements?.[0]?.text ?? ''),
    { code: lossBoundary?.code, textLength: boundaryStored?.requirements?.[0]?.text?.length, findings: lossBoundary?.findings },
  )

  const splitText = `${'a'.repeat(3999)}\u{1F600}`
  const lossUnicode = await call('analysis_upsert', {
    initiative: 'loss-unicode',
    patch: readyRecord({
      status: 'draft',
      title: 'Unicode loss',
      requirements: [{ id: 'REQ-1', kind: 'FR', text: splitText, acceptance: ['a'] }],
      trace: [{ requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  check(
    'an over-limit Unicode value is refused, not sliced into a lone surrogate',
    lossUnicode?.ok === false &&
      (lossUnicode?.findings ?? []).some((finding) => finding.code === 'limit_exceeded' && finding.path === 'requirements[0].text' && finding.max === 4000 && finding.actual === 4001) &&
      !existsSync(recordPath('loss-unicode')),
    { code: lossUnicode?.code, findings: lossUnicode?.findings },
  )

  const lossAtomic = await call('analysis_upsert', { initiative: 'loss-atomic', patch: readyRecord({ status: 'draft', title: 'Atomic loss' }) })
  const lossAtomicBytes = readFileSync(recordPath('loss-atomic'), 'utf8')
  const lossAtomicRefused = await call('analysis_upsert', { initiative: 'loss-atomic', expectedRev: lossAtomic?.rev, patch: { title: 'X'.repeat(201) } })
  const lossAtomicRead = await call('analysis_read', { initiative: 'loss-atomic' })
  check(
    'a refused over-limit edit leaves the bytes and the rev unchanged',
    lossAtomic?.ok === true && lossAtomicRefused?.ok === false &&
      readFileSync(recordPath('loss-atomic'), 'utf8') === lossAtomicBytes &&
      lossAtomicRead?.rev === lossAtomic?.rev,
    { code: lossAtomicRefused?.code, rev: lossAtomicRead?.rev },
  )

  // ── 38. Aggregate validation: trim duplicates, process ids, semantic findings ─
  const duplicateRefused = await call('analysis_upsert', {
    initiative: 'dup-refused',
    patch: readyRecord({
      status: 'draft',
      requirements: [
        { id: ' REQ-1 ', kind: 'FR', text: 'a', acceptance: ['x'] },
        { id: 'REQ-1', kind: 'FR', text: 'b', acceptance: ['x'] },
      ],
      contracts: [{ id: 'CT-1', name: 'x', between: [], change: 'removed', description: 'x' }],
      trace: [{ requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  const duplicatePaths = (duplicateRefused?.findings ?? []).map((finding) => `${finding.code}@${finding.path}`)
  check(
    'a duplicate-after-trim id and an independent enum error come back in one response',
    duplicateRefused?.ok === false && duplicateRefused?.code === 'invalid_record' &&
      duplicatePaths.includes('duplicate_id@requirements[1].id') &&
      duplicatePaths.includes('invalid_enum@contracts[0].change'),
    { code: duplicateRefused?.code, findings: duplicatePaths },
  )
  check('the duplicate refusal creates no file', !existsSync(recordPath('dup-refused')))

  const duplicateProcess = await call('analysis_upsert', {
    initiative: 'dup-process',
    patch: readyRecord({
      status: 'draft',
      process: { current: [{ id: 'P-1', name: 'current' }], target: [{ id: ' P-1 ', name: 'target' }] },
      trace: [{ requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  check(
    'a process id duplicated across current and target is refused in the first response',
    duplicateProcess?.ok === false &&
      (duplicateProcess?.findings ?? []).some((finding) => finding.code === 'duplicate_id' && finding.path === 'process.target[0].id'),
    { code: duplicateProcess?.code, findings: duplicateProcess?.findings },
  )

  const duplicateSections = await call('analysis_upsert', {
    initiative: 'dup-sections',
    patch: readyRecord({
      status: 'draft',
      data: [{ id: ' D-1 ', name: 'a', owner: 'BACKEND' }, { id: 'D-1', name: 'b', owner: 'BACKEND' }],
      contracts: [{ id: ' CT-1 ', name: 'c', between: [], change: 'none' }, { id: 'CT-1', name: 'd', between: [], change: 'none' }],
      invariants: [{ id: ' I-1 ', text: 'i' }, { id: 'I-1', text: 'j' }],
      decisions: [{ id: ' DEC-1 ', decision: 'd', rationale: 'r' }, { id: 'DEC-1', decision: 'e', rationale: 'r' }],
      openQuestions: [{ id: ' Q-1 ', question: 'q' }, { id: 'Q-1', question: 'r' }],
      trace: [{ requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  const duplicateSectionPaths = (duplicateSections?.findings ?? []).map((finding) => `${finding.code}@${finding.path}`)
  check(
    'trimmed duplicates are refused in every id-bearing section in one response',
    duplicateSections?.ok === false && duplicateSections?.code === 'invalid_record' &&
      duplicateSectionPaths.includes('duplicate_id@data[1].id') &&
      duplicateSectionPaths.includes('duplicate_id@contracts[1].id') &&
      duplicateSectionPaths.includes('duplicate_id@invariants[1].id') &&
      duplicateSectionPaths.includes('duplicate_id@decisions[1].id') &&
      duplicateSectionPaths.includes('duplicate_id@openQuestions[1].id'),
    { code: duplicateSections?.code, findings: duplicateSectionPaths },
  )

  const aggregateSemantic = await call('analysis_upsert', {
    initiative: 'agg-semantic',
    patch: readyRecord({
      status: 'draft',
      requestedSolution: '',
      businessOutcome: { problem: '', outcome: '' },
      process: { current: [], target: [{ id: 'P-1', name: 'target', bogus: true }] },
    }),
  })
  const aggregateCodes = (aggregateSemantic?.findings ?? []).map((finding) => finding.code)
  check(
    'structural and independent semantic findings are returned in one response',
    aggregateSemantic?.ok === false &&
      aggregateSemantic?.code === 'invalid_record' &&
      aggregateCodes.includes('unknown_key') &&
      aggregateCodes.includes('missing_requested_solution') &&
      aggregateCodes.includes('missing_business_problem') &&
      (aggregateSemantic?.findings ?? []).some((finding) => finding.source === 'semantic'),
    { code: aggregateSemantic?.code, findings: (aggregateSemantic?.findings ?? []).map((finding) => `${finding.code}@${finding.path}${finding.source ? `:${finding.source}` : ''}`) },
  )

  const aggregateSuppress = await call('analysis_upsert', {
    initiative: 'agg-suppress',
    patch: readyRecord({
      status: 'draft',
      requirements: [{ id: 'REQ-1', kind: 'FR', text: 'r', acceptance: 'not-an-array' }],
      trace: [{ requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  const suppressFindings = aggregateSuppress?.findings ?? []
  check(
    'a semantic finding inside a structurally broken subtree is suppressed, not cascaded',
    aggregateSuppress?.ok === false &&
      suppressFindings.some((finding) => finding.code === 'invalid_type' && finding.path === 'requirements[0].acceptance') &&
      !suppressFindings.some((finding) => finding.code === 'missing_acceptance'),
    { code: aggregateSuppress?.code, findings: suppressFindings.map((finding) => `${finding.code}@${finding.path}`) },
  )

  // ── 39. Ambiguous legacy ownership: read compatible, gates fail closed ──────
  const ownershipInit = await call('analysis_upsert', { initiative: 'ownership-gate', patch: readyRecord({ status: 'ready', title: 'Ownership gate' }) })
  const ownershipFile = recordPath('ownership-gate')
  const ownershipRaw = readStored('ownership-gate')
  ownershipRaw.architecture.components = [
    { id: 'C-1', name: 'one', responsibility: 'one', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
    { id: 'C-2', name: 'two', responsibility: 'two', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
  ]
  for (const row of ownershipRaw.data) delete row.ownerComponentId
  ownershipRaw.fingerprint = fingerprintOf(ownershipRaw)
  writeFileSync(ownershipFile, `${JSON.stringify(ownershipRaw, null, 2)}\n`)
  const ownershipRead = await call('analysis_read', { initiative: 'ownership-gate' })
  check(
    'an ambiguous legacy record still reads, with an explicit compatibility warning',
    ownershipInit?.ok === true && ownershipRead?.ok === true &&
      ownershipRead?.ambiguousOwnership === true &&
      ownershipRead?.fingerprintMatches === true &&
      (ownershipRead?.readiness?.findings ?? []).some((finding) => finding.code === 'ownership_ambiguous_compat' && finding.severity === 'warning'),
    { ambiguous: ownershipRead?.ambiguousOwnership, fingerprintMatches: ownershipRead?.fingerprintMatches, findings: ownershipRead?.readiness?.findings },
  )
  const ownershipGate = a.analysis.gate(dir, { changeClass: 'L1', initiative: 'ownership-gate', requirementIds: ['REQ-1'] })
  check('the delegation gate fails closed while ownership is ambiguous', ownershipGate?.ok === false && ownershipGate?.code === 'analysis_stale', { code: ownershipGate?.code, message: ownershipGate?.message })
  const ownershipBytes = readFileSync(ownershipFile, 'utf8')
  const ownershipLink = a.analysis.linkTask(dir, { initiative: 'ownership-gate', requirementIds: ['REQ-1'], taskId: 'task-ownership-ambiguous', role: 'BACKEND', expectedRev: ownershipRead?.rev })
  check('linkTask fails closed while ownership is ambiguous and writes nothing', ownershipLink?.ok === false && ownershipLink?.code === 'analysis_stale' && readFileSync(ownershipFile, 'utf8') === ownershipBytes, { code: ownershipLink?.code, message: ownershipLink?.message })
  const ownershipResolved = await call('analysis_upsert', {
    initiative: 'ownership-gate',
    expectedRev: ownershipRead?.rev,
    resolveImpacts: 'all',
    patch: {
      data: [{ id: 'D-1', name: 'docs/analysis/<initiative>.json', owner: 'BACKEND', ownerComponentId: 'C-1', description: 'one repo-tracked record per initiative' }],
      architecture: {
        contractImpact: 'none',
        components: [
          { id: 'C-1', name: 'one', responsibility: 'one', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
          { id: 'C-2', name: 'two', responsibility: 'two', owner: 'BACKEND', owns: [], dependsOn: [] },
        ],
      },
      status: 'ready',
    },
  })
  const ownershipAfter = await call('analysis_read', { initiative: 'ownership-gate' })
  const ownershipGateAfter = a.analysis.gate(dir, { changeClass: 'L1', initiative: 'ownership-gate', requirementIds: ['REQ-1'] })
  const ownershipLinkAfter = a.analysis.linkTask(dir, { initiative: 'ownership-gate', requirementIds: ['REQ-2'], taskId: 'task-ownership-resolved', role: 'BACKEND', expectedRev: ownershipAfter?.rev })
  check(
    'after the canonical owner is resolved the read, gate and link all work',
    ownershipResolved?.ok === true && ownershipAfter?.ambiguousOwnership === false &&
      ownershipAfter?.record?.data?.[0]?.ownerComponentId === 'C-1' &&
      JSON.stringify(ownershipAfter?.record?.architecture?.components?.map((component) => component.owns)) === JSON.stringify([['D-1'], []]) &&
      ownershipGateAfter?.ok === true && ownershipGateAfter?.analysisRequired === true &&
      ownershipLinkAfter?.ok === true,
    { code: ownershipResolved?.code, ambiguous: ownershipAfter?.ambiguousOwnership, gate: ownershipGateAfter?.code, link: ownershipLinkAfter?.code },
  )

  // ── 40. A genuine 0.1.4 record is legacy, not a hand edit ───────────────────
  const legacyInit = await call('analysis_upsert', { initiative: 'legacy-proof', patch: readyRecord({ status: 'ready', title: 'Legacy proof' }) })
  const legacyFile = recordPath('legacy-proof')
  const legacyRaw = readStored('legacy-proof')
  legacyRaw.goalId = 'goal-legacy-proof'
  for (const row of legacyRaw.data) delete row.ownerComponentId
  legacyRaw.fingerprint = fingerprintOf(legacyRaw)
  writeFileSync(legacyFile, `${JSON.stringify(legacyRaw, null, 2)}\n`)
  const legacyRead = await call('analysis_read', { initiative: 'legacy-proof' })
  check(
    'a genuine 0.1.4 record is recognised as legacy, not as a hand edit',
    legacyInit?.ok === true && legacyRead?.ok === true &&
      legacyRead?.fingerprintMatches === true &&
      legacyRead?.legacyFingerprint?.recognized === true &&
      legacyRead?.legacyFingerprint?.version === '0.1.4' &&
      legacyRead?.stale === null &&
      (legacyRead?.readiness?.findings ?? []).some((finding) => finding.code === 'legacy_fingerprint' && finding.severity === 'warning'),
    { fingerprintMatches: legacyRead?.fingerprintMatches, legacy: legacyRead?.legacyFingerprint, stale: legacyRead?.stale, findings: legacyRead?.readiness?.findings },
  )
  const legacyGate = a.analysis.gate(dir, { changeClass: 'L1', initiative: 'legacy-proof', requirementIds: ['REQ-1'] })
  check('a recognised legacy record still gates a delegation', legacyGate?.ok === true && legacyGate?.analysisRequired === true, { code: legacyGate?.code, message: legacyGate?.message })
  const legacyLink = a.analysis.linkTask(dir, { initiative: 'legacy-proof', requirementIds: ['REQ-1'], taskId: 'task-legacy-proof', role: 'BACKEND', expectedRev: legacyRead?.rev })
  check('a recognised legacy record accepts a task link', legacyLink?.ok === true && legacyLink?.rev === (legacyRead?.rev ?? 0) + 1, { code: legacyLink?.code, rev: legacyLink?.rev })
  const legacyClose = a.analysis.taskCloseRefusal(dir, 'task-legacy-proof')
  const legacyGoal = a.analysis.goalRefusal(dir, 'goal-legacy-proof')
  check(
    'the close and goal guards reach the legacy record and refuse on analysis, not on the fingerprint',
    legacyClose?.code === 'analysis_incomplete' && legacyGoal?.code === 'analysis_incomplete',
    { close: { code: legacyClose?.code, message: legacyClose?.message }, goal: { code: legacyGoal?.code, message: legacyGoal?.message } },
  )
  const legacyAfterLink = await call('analysis_read', { initiative: 'legacy-proof' })
  const legacyMigrated = await call('analysis_upsert', { initiative: 'legacy-proof', expectedRev: legacyAfterLink?.rev, patch: { title: 'Legacy proof' } })
  const legacyStored = readStored('legacy-proof')
  const legacyHistory = (legacyMigrated?.record?.history ?? []).slice(-1)[0] ?? {}
  check(
    'the next write migrates the legacy fingerprint deterministically and records it',
    legacyMigrated?.ok === true && legacyMigrated?.record?.status === 'ready' &&
      legacyHistory.action === 'migrate' && /0\.1\.4/.test(legacyHistory.summary ?? '') &&
      legacyStored.fingerprint === fingerprintOf(legacyStored),
    { code: legacyMigrated?.code, history: legacyHistory, fingerprintSealed: legacyStored.fingerprint === fingerprintOf(legacyStored) },
  )
  const legacyTamper = readStored('legacy-proof')
  legacyTamper.title = 'hand edit after migration'
  writeFileSync(legacyFile, `${JSON.stringify(legacyTamper, null, 2)}\n`)
  const legacyTampered = await call('analysis_upsert', { initiative: 'legacy-proof', expectedRev: legacyMigrated?.rev, patch: { title: 'Legacy proof' } })
  check('a real hand edit after migration is still refused', legacyTampered?.ok === false && legacyTampered?.code === 'fingerprint_mismatch', { code: legacyTampered?.code, message: legacyTampered?.message })

  // ── 41. The canonical record was migrated through the service, not hand-typed ─
  const canonicalPath = join(KIT, 'docs', 'analysis', 'analysis-record-schema-integrity.json')
  const canonicalStored = existsSync(canonicalPath) ? JSON.parse(readFileSync(canonicalPath, 'utf8')) : null
  const canonicalData = new Map((canonicalStored?.data ?? []).map((row) => [row.id, row]))
  const canonicalComponents = new Map((canonicalStored?.architecture?.components ?? []).map((row) => [row.id, row]))
  if (canonicalStored === null) {
    // THE LEDGER WAS RESET TO EMPTY (commit db97d97): the canonical schema record is not in the
    // tree. The old expectation (terminal, C-STORE owner) cannot hold for a record the project
    // deleted on purpose; what stays true is that its return is deliberate, and the live record
    // is present. When the record exists, the original assertion below still runs unchanged.
    check(
      'the canonical schema record is absent after the ledger reset (db97d97), and the live record is present',
      !existsSync(canonicalPath) && existsSync(join(KIT, 'docs', 'analysis', 'harness-workflow.json')),
      { path: canonicalPath },
    )
  } else {
  check(
    'the canonical Analysis Record names C-STORE as system owner, is terminal (ready or completed) and carries the current fingerprint',
    canonicalStored !== null &&
      (canonicalStored.status === 'ready' || canonicalStored.status === 'completed') &&
      canonicalData.get('D-RECORD')?.ownerComponentId === 'C-STORE' &&
      canonicalData.get('D-FINDINGS')?.ownerComponentId === 'C-STORE' &&
      JSON.stringify(canonicalComponents.get('C-STORE')?.owns) === JSON.stringify(['D-RECORD', 'D-FINDINGS']) &&
      JSON.stringify(canonicalComponents.get('C-TOOLS')?.owns) === JSON.stringify([]) &&
      JSON.stringify(canonicalComponents.get('C-PROOF')?.owns) === JSON.stringify([]) &&
      (canonicalStored.pendingImpacts ?? []).length === 0 &&
      canonicalStored.fingerprint === fingerprintOf(canonicalStored),
    {
      status: canonicalStored?.status,
      owners: [...canonicalData.values()].map((row) => `${row.id}:${row.ownerComponentId ?? '-'}`),
      owns: [...canonicalComponents.values()].map((row) => `${row.id}:${JSON.stringify(row.owns)}`),
      pending: canonicalStored?.pendingImpacts?.length,
      fingerprintCurrent: canonicalStored === null ? null : canonicalStored.fingerprint === fingerprintOf(canonicalStored),
    },
  )
  }

  // ── 42. The terminal record and its goal agree: completion is honest, not premature ─
  const terminalService = analysisModule === undefined ? null : analysisModule.createService({ dir: 'docs/analysis' })
  const terminalRead = terminalService === null ? null : terminalService.read(KIT, { initiative: 'analysis-record-schema-integrity' })
  const terminalGoal = terminalService === null ? null : terminalService.goalRefusal(KIT, canonicalStored?.goalId ?? '')
  if (canonicalStored === null) {
    check(
      'the terminal canonical record and its goal are absent after the ledger reset (db97d97)',
      canonicalStored === null && terminalRead?.exists === false,
      { exists: terminalRead?.exists },
    )
  } else {
  check(
    'the canonical record is completed with evidence and its linked goal is completable',
    canonicalStored !== null &&
      canonicalStored.status === 'completed' &&
      terminalRead?.completion?.state === 'complete' &&
      terminalRead?.completion?.counts?.planned === 0 &&
      terminalRead?.completion?.counts?.proven === canonicalStored.requirements.length &&
      terminalRead?.fingerprintMatches === true &&
      terminalGoal?.ok === true && terminalGoal?.linked === true,
    {
      status: canonicalStored?.status,
      completion: terminalRead?.completion?.state,
      counts: terminalRead?.completion?.counts,
      goalId: canonicalStored?.goalId,
      goal: terminalGoal,
      findings: terminalRead?.completion?.findings,
    },
  )
  }

} finally {
  if (!keep) rmSync(dir, { recursive: true, force: true })
}

const failed = results.filter((entry) => !entry.ok)
process.stdout.write(`\n${results.length - failed.length}/${results.length} checks passed\n`)
process.exitCode = failed.length === 0 ? 0 : 1
