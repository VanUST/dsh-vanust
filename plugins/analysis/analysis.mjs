/**
 * PURPOSE
 *   Analysis before decomposition: one repo-tracked Analysis Record per initiative, role-scoped
 *   tools over it, and a short policy the roles that get them read. The record keeps the business outcome
 *   separate from the requested solution and traces every requirement through its process,
 *   component, task and evidence. The taskboard stays a lifecycle ledger; the design map is a
 *   drawing the record may name in prose, and nothing in the record reads it.
 *
 * INPUTS
 *   Config (all optional):
 *     dir            record directory relative to the session workspace. Default 'docs/analysis'.
 *     promptSection  false turns the short policy section off. Default true.
 *
 * OUTPUTS
 *   A `analysis` service (ctx.provide) used by the orchestrator's delegation gate, and the
 *   tools the agent's preset allow row admits: analysis_read, analysis_upsert, analysis_check,
 *   analysis_impact and their siblings. An agent whose role admits them also gets a short
 *   `deployment:analysis-policy` section. ROOT AND DELEGATED CHILD ARE THE SAME RULE (D-4):
 *   the architect preset owns the analysis write, so a delegated architect child writes the
 *   record; a child of a role whose allow row has no analysis_* tool is offered none.
 *
 * KEYWORDS
 *   analysis, analysis record, analysis_required, analysis_stale, L0/L1/L2, traceability,
 *   requirement, process, component, task, evidence
 *
 * BEHAVIOUR ON EDGE CASES
 *   - The plugin provides its service even when mounted without the orchestrator; the
 *     orchestrator reads it through ctx.get('analysis') and stays inert when it is absent,
 *     so a composition without this row keeps the legacy delegation behaviour.
 *   - Registration is scoped per agent on `agent/created` by the agent's preset; depth is not
 *     a factor, so a delegated child of a role that owns the record is offered its tools at
 *     creation, not only from the second request.
 *   - A refusal from the store is returned as a canonical JSON value, never turned into a
 *     thrown error the model has to parse out of prose.
 *   - The prompt section is a function of static text only; it does not read the record, so
 *     it cannot churn the provider's cached prefix mid-turn.
 */

import { defineTool } from '@deepseek-ai/dsh-tools'
import {
  AGENT_REQUIREMENT_KEYS,
  AUTHORITY_APPROVAL_KEYS,
  AUTHORITY_DOCUMENT_KEYS,
  AUTHORITY_KINDS,
  AUTHORITY_MESSAGE_KEYS,
  AUTHORITY_OWNER_KEYS,
  AUTHORITY_SOURCE_KEYS,
  CONTRACT_CHANGES,
  LIMITS,
  PATCHABLE,
  RECORD_STATUSES,
  REQUIREMENT_KINDS,
  REQUIREMENT_STATUSES,
  REQUIREMENT_TIERS,
  SCHEMA_VERSION,
  SEMANTIC_FIELDS,
  authorityOf,
  TRACE_STATUSES,
  createService,
  humanFieldProblem,
  normalizeRecord,
  quoteHashOf,
  validateStrict,
} from './store.mjs'
import { mirror, precheck, precheckEvidence } from './mirror.mjs'
import { createRequire } from 'node:module'

// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
const { surfaceAllows, workingDir } = hostKit

/**
 * E-W1b: THE RECORD'S SHAPE, DERIVED FROM THE VALIDATOR THE WRITES USE.
 *
 * The tool must not keep a second copy of the field list: the shapes below come from running the
 * store's own `normalizeRecord` over one worked example, and the "owner may write this" answer
 * comes from poisoning each field and asking `validateStrict` whether it polices it. Only the
 * mask's allowed set (the agent's execution layer) is named here, because store.mjs does not
 * export it - the design note in the task report names that gap.
 */
const SCHEMA_EXAMPLE = {
  title: 'One worked example record',
  requestedSolution: 'read the shape the writes accept',
  businessOutcome: { problem: 'the shape lives only in the validator', outcome: 'one call names it', successMetrics: ['the call answers without a record'] },
  process: { current: [{ id: 'P-1', name: 'draft the analysis', actors: ['owner'], steps: ['read the schema'] }], target: [] },
  architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'schema', responsibility: 'name the shape', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] }] },
  data: [{ id: 'D-1', name: 'record', owner: 'BACKEND', description: 'one record file' }],
  sizing: { class: 'L1', reasons: ['one read with no write'] },
  status: 'draft',
  requirements: [{
    id: 'FR-1',
    kind: 'FR',
    text: 'The owner reads the record shape from one call.',
    acceptance: ['the call names every field the validator polices'],
    capability: 'The owner can write a record without guessing a field name.',
    status: 'unverified',
    source: { kind: 'owner', by: 'owner', quote: 'the owner stated this', quoteHash: quoteHashOf('the owner stated this'), capturedAt: '2026-01-01T00:00:00.000Z' },
  }],
  trace: [{ requirementId: 'FR-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'task-1', role: 'backend', at: '2026-01-01T00:00:00.000Z', evidence: [] }] }],
  decisions: [{ id: 'DEC-1', decision: 'The schema is derived, not copied.', rationale: 'one owner of the shape', alternatives: ['a hardcoded list - rejected because it drifts'], requirementIds: ['FR-1'] }],
}

/**
 * The agent's execution layer, IMPORTED FROM THE STORE'S OWN MASK, not restated: the record fields a
 * patch may carry outside the owner's semantic surface (PATCHABLE minus SEMANTIC_FIELDS - `trace`)
 * plus the human layer, which is an input ({human}) rather than a patch key; the requirement keys
 * the mask lets an agent name. A change to the mask in store.mjs moves this list by itself.
 */
const AGENT_WRITABLE = {
  record: [...PATCHABLE].filter((key) => !SEMANTIC_FIELDS.includes(key)).concat('human'),
  requirement: [...AGENT_REQUIREMENT_KEYS],
  inputs: ['proofRuns', 'human'],
}

const SCHEMA_POISONS = [{ poisoned: true }, 'POISON', 12345, [1, 2], true]

/** The keys `validateStrict` POLICES at `path`: poison the value and keep the keys it complains about. */
function policedKeys(record, path) {
  const normalized = JSON.parse(JSON.stringify(record))
  const node = path === '' ? normalized : path.split('.').reduce((value, key) => value?.[key], normalized)
  if (node === null || typeof node !== 'object' || Array.isArray(node)) return []
  const validated = []
  for (const key of Object.keys(node)) {
    const found = SCHEMA_POISONS.some((value) => {
      const copy = JSON.parse(JSON.stringify(normalized))
      const target = path === '' ? copy : path.split('.').reduce((holder, part) => holder?.[part], copy)
      target[key] = value
      const result = validateStrict(copy, { allowAmbiguousOwnership: true, requireContent: false, enforceLimits: false, tolerateUnknownKeys: true })
      const prefix = path === '' ? key : path + '.' + key
      return result.findings.some((finding) => finding.severity === 'error' && (finding.path === prefix || String(finding.path).startsWith(prefix + '.') || String(finding.path).startsWith(prefix + '[')))
    })
    if (found) validated.push(key)
  }
  return validated
}

/** The requirement row's policed keys (the validator names them `requirements[0].<key>`). */
function policedRequirementKeys(normalized) {
  const validated = []
  for (const key of Object.keys(normalized.requirements[0])) {
    const found = SCHEMA_POISONS.some((value) => {
      const copy = JSON.parse(JSON.stringify(normalized))
      copy.requirements[0][key] = value
      const prefix = 'requirements[0].' + key
      return validateStrict(copy, { allowAmbiguousOwnership: true, requireContent: false, enforceLimits: false, tolerateUnknownKeys: true })
        .findings.some((finding) => finding.severity === 'error' && (finding.path === prefix || String(finding.path).startsWith(prefix + '.') || String(finding.path).startsWith(prefix + '[')))
    })
    if (found) validated.push(key)
  }
  return validated
}

/** The record schema, the owner-only fields with their refusal, and the worked example. */
export function analysisSchema() {
  const normalized = normalizeRecord(SCHEMA_EXAMPLE, 'example')
  const validation = validateStrict(normalized, { allowAmbiguousOwnership: true, requireContent: false, enforceLimits: false })
  // `requirements` is the container of rows the agent may edit by status; `id` is not a patch field
  // at all (mergePatch refuses it as unknown_field), so both are answered separately below.
  const recordKeys = policedKeys(normalized, '').filter((key) => !AGENT_WRITABLE.record.includes(key) && key !== 'requirements')
  const requirementKeys = policedRequirementKeys(normalized).filter((key) => !AGENT_WRITABLE.requirement.includes(key))
  return {
    ok: true,
    schemaVersion: SCHEMA_VERSION,
    sampleMatchesValidator: validation.ok === true,
    ...(validation.ok === true ? {} : { findings: validation.findings }),
    shape: {
      record: Object.keys(normalized),
      requirement: Object.keys(normalized.requirements[0]),
      trace: Object.keys(normalized.trace[0]),
      traceTask: Object.keys(normalized.trace[0].tasks[0]),
      decision: Object.keys(normalized.decisions[0]),
      source: {
        kinds: AUTHORITY_KINDS,
        keys: AUTHORITY_SOURCE_KEYS,
        message: AUTHORITY_MESSAGE_KEYS,
        document: AUTHORITY_DOCUMENT_KEYS,
        approval: AUTHORITY_APPROVAL_KEYS,
        owner: AUTHORITY_OWNER_KEYS,
      },
      enums: {
        recordStatus: RECORD_STATUSES,
        requirementKind: REQUIREMENT_KINDS,
        requirementStatus: REQUIREMENT_STATUSES,
        requirementTier: REQUIREMENT_TIERS,
        traceStatus: TRACE_STATUSES,
        contractChange: CONTRACT_CHANGES,
      },
      limits: LIMITS,
    },
    ownerOnly: {
      record: recordKeys.map((field) => ({ field, refusal: field === 'id' ? 'unknown_field' : 'owner_only_field', why: field === 'id' ? 'the record id is the file name; a patch cannot name it' : 'an agent writes execution state only; the owner writes this field through the panel' })),
      requirement: requirementKeys.map((field) => ({ field: 'requirements[].' + field, refusal: 'owner_only_field', why: 'the requirement text, criteria and basis are the words of the owner' })),
      agentWritable: AGENT_WRITABLE,
      note: 'a record-level unknown key in a patch is refused as unknown_field; an unknown key inside a requirement row is refused as unknown_key by validateStrict; the owner-only fields above are refused to an agent with owner_only_field',
    },
    example: SCHEMA_EXAMPLE,
  }
}

/**
 * Whether this agent's preset admits one tool name.
 *
 * The policy owner (`toolFamilies`) answers; a composition without that row admits everything,
 * exactly like `tools.restrict` does. A missing service must never remove a tool silently.
 *
 * @param ctx - Cordis context.
 * @param agent - The agent the tool would be registered on.
 * @param name - Tool name.
 * @returns false only when the policy positively excludes the name.
 */

/**
 * The role's Analysis surface: the tools its allow row admits, and the policy section only when
 * at least one of them is registered.
 *
 * WHY IT FOLLOWS THE SEAT. A seat picked on a blank session is committed as an
 * `agent-preset/selected` event AFTER `agent/created`, so a plugin that registers once keeps the
 * creation-time answer: measured 2026-11-19, a new `architect` chat (created as `orchestrator`,
 * seat chosen before the first message) shipped analysis_* tools and 6 641 B of policy into a
 * role whose allow row has none of them. The gate therefore re-syncs on the seat, disposing the
 * previous set first — a duplicate registration would throw.
 *
 * @param ctx - Cordis context.
 * @param agent - Agent whose surface is synced.
 * @param tools - The four Analysis tools (name-carrying definitions).
 * @param config - Plugin config; `promptSection: false` turns the section off.
 * @param cache - WeakMap from agent to what is installed, owned by apply().
 */
function syncRoleSurfaceFor(ctx, tools, config, cache) {
  return (agent, presetOverride) => {
    if (agent === undefined || agent === null) return
    let preset
    try {
      preset = ctx.get?.('toolFamilies')?.presetFor?.(agent?.session)
    } catch {
      preset = undefined
    }
    // A composition without a preset owner (a bare assembly, a test harness) admits everything:
    // the sentinel keeps the cache stable and the filter below then admits every tool.
    if (typeof preset !== 'string' || preset === '') preset = agent?.session?.header?.agentPreset
    if (typeof preset !== 'string' || preset === '') preset = typeof presetOverride === 'string' && presetOverride !== '' ? presetOverride : '(none)'
    const current = cache.get(agent)
    if (current !== undefined && current.preset === preset) return
    if (current !== undefined) {
      for (const dispose of current.disposers) {
        try {
          dispose()
        } catch {
          // A failing disposer must not take the session down.
        }
      }
      cache.delete(agent)
    }
    // THE ROLE'S SURFACE DECIDES, NOT THE FACT THAT THIS IS A ROOT (D-4, codex-context-bounds):
    // a tool this preset does not admit is not registered in the agent's own layer either, where
    // `tools.restrict` could never mask it again.
    const offered = tools.filter((tool) => surfaceAllows(agent, tool.name, ctx))
    const disposers = offered.map((tool) => {
      try {
        return agent.ctx.tools.register(tool)
      } catch {
        return undefined
      }
    }).filter((dispose) => typeof dispose === 'function')
    let disposeSection
    if (offered.length > 0 && config.promptSection !== false) {
      // THE SECTION DESCRIBES THE TOOLS, SO A ROLE WITHOUT THEM MUST NOT PAY FOR IT. Measured
      // 2026-11-19: 6 641 B of "Analysis before decomposition" sat in the system prompt of every
      // root of every preset, including roles whose allow row has no analysis_* tool at all.
      try {
        let order = 123
        try {
          const base = agent.ctx.systemPrompt.getSectionOrder('SUBAGENT_DELEGATION')
          if (Number.isFinite(base)) order = base + 2
        } catch {
          // A prompt registry that cannot report an order still accepts an explicit one.
        }
        disposeSection = agent.ctx.systemPrompt.section({ name: 'deployment:analysis-policy', order, text: ANALYSIS_POLICY })
      } catch {
        // The tools are the enforcement; a section that cannot register must not break the agent.
      }
    }
    cache.set(agent, { preset, disposers: disposeSection === undefined ? disposers : [...disposers, disposeSection] })
  }
}

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'analysis'

/**
 * Whether this agent's preset admits one tool name.
 *
 * The policy owner (`toolFamilies`) answers; a composition without that row admits everything,
 * exactly like `tools.restrict` does. A missing service must never remove a tool silently.
 *
 * @param ctx - Cordis context.
 * @param agent - The agent the tool would be registered on.
 * @param name - Tool name.
 * @returns false only when the policy positively excludes the name.
 */
/** The tool, prompt and command registries are required; the store needs nothing else. */
export const inject = ['tools', 'systemPrompt', 'commands']

/** The short policy an agent with the tools reads every turn. Static text: no record is read here. */
export const ANALYSIS_POLICY = `## Analysis before decomposition (deployment)

An **L0 local edit** is a local fix with no contract, architecture or data change - a typo, a copy change, a one-file correction inside an existing behaviour. Do it **inline**: no Analysis Record, no case per requirement, no delegation; the task record and the report are enough. When the change touches a contract, the architecture or the data, it is not L0: an L1/L2 change starts with ONE Analysis Record in \`docs/analysis/<initiative>.json\` before you create or delegate tasks. A question needs no change at all.

- \`analysis_upsert\` records the business outcome (separate from the requested solution), the process, BR/FR/NFR with a capability and acceptance, architecture and data ownership, contract impact, invariants, decisions, open questions and a trace row per requirement. Every edit of an existing record needs the \`expectedRev\` it read.
- A requirement is a **capability** (what the user or caller gets and what stays true after the code is reworked), not an action, file, command or tool. A new requirement or a changed text needs \`capability\`; a new requirement on an existing record also needs \`newRequirementWhy\` naming the existing requirement it is not covered by. If an existing requirement covers it, attach the task with \`reqIds\`; if it is side work, use \`chore: true\` with \`choreReason\`. A record without a capability still reads: \`capability_missing\` is a warning until that requirement is rewritten.
- \`analysis_check\` must pass before the record can be \`ready\`. It names missing acceptance, missing component/data ownership, missing contract impact and an unresolved trace; it also reports completion as proven vs explicitly deferred. A decision is a CHOICE: name the rejected alternative and why it lost in its alternatives field. A decision without one is still accepted; analysis_check reports a decision_without_alternative WARNING and the record stays ready - a warning never blocks the owner's choice.
- \`delegate_task\` for L1/L2 needs \`changeClass\`, \`analysisId\` and the \`requirementIds\` it implements. A missing/unready record is refused \`analysis_required\`; an affected record is refused \`analysis_stale\`. L0 passes without a record. Read-only RESEARCH/CONTEXT/REVIEWER/CRITIC work and a legacy \`taskId\` attach (no changeClass/analysisId) are exempt.
- When a requirement, architecture or contract changes mid-work, \`analysis_upsert\` records a pending impact and reopens the record. Update it, pass \`resolveImpacts\`, and re-check before delegating again. Adding or removing a requirement also counts; a requirement with traced tasks cannot be removed — mark it rejected or deferred with a reason.
- \`task_close\` is refused while a task traced in the record points at a planned requirement, or at a proven requirement without task evidence. \`update_goal action:"complete"\` is refused while a record that names that \`goalId\` is not completed.
- Finish with every requirement proven with a task and its evidence, or explicitly deferred with a reason.`

/** Turn a thrown store error into the canonical refusal value. */
function refused(error) {
  if (error !== null && typeof error === 'object' && typeof error.code === 'string') {
    return { ok: false, code: error.code, message: error.message, ...(error.details ?? {}) }
  }
  throw error
}

/**
 * Register the store, the policy section and the role-scoped tools.
 *
 * @param ctx - Cordis context.
 * @param config - Raw plugin config.
 */
/**
 * PURPOSE
 *   Register the analysis tools and the close/completion guards; the store is the one writer.
 * INPUTS
 *   ctx - Cordis context; config - dir, historyLimit, bin and the independence adapter.
 * OUTPUTS
 *   None; registers the tools per seat and the guard on every agent.
 * KEYWORDS
 *   analysis record, tools, guard, registration
 */
export function apply(ctx, config = {}) {
  const service = createService({
    dir: config.dir,
    historyLimit: config.historyLimit,
    // CT-INDEPENDENCE: the provenance verdict is the case library's, asked for the exact task,
    // case and run. The record never re-implements the rule and never reads a `runBy` itself; a
    // composition without the cases service answers "unknown", which is not a proof.
    independence: (cwd, query) => {
      try {
        const cases = ctx.get?.('cases')
        return typeof cases?.runVerdict === 'function' ? cases.runVerdict(cwd, query) : undefined
      } catch {
        return undefined
      }
    },
    // CT-AUTHORITY: this composition exposes no message history, so a message reference stays
    // unresolved and reads as a proposal. Deliberately not faked from the quote or the file path.
  }, ctx.logger)
  const provided = ctx.provide('analysis', service)
  ctx.effect(() => provided)
  // The project state core is OPTIONAL: a composition without project-state keeps the old
  // analysis behaviour (no mirroring, no duplicate gate).
  const coreOf = () => {
    try {
      return ctx.get?.('ccProjectState')
    } catch {
      return undefined
    }
  }

  // THE REQ REGISTER IS A PROJECTION OF THE RECORD, AND A CLOSE MUST NOT LEAVE IT BEHIND.
  // A task close writes the proof synchronously through the store (the board's lifecycle is
  // synchronous), so the derived REQ row and the views are refreshed immediately after, one
  // chain per workspace. A caller that needs the projection settled (the task_close tool does)
  // awaits `whenMirrored`; a caller that does not keeps the synchronous answer.
  const mirrorChains = new Map()
  const mirrorOne = async (cwd, initiative) => {
    const core = coreOf()
    if (core === undefined || core === null) return { ok: true, skipped: 'no-core' }
    let read
    try {
      read = service.read(cwd, { initiative })
    } catch (error) {
      return { ok: false, code: error?.code ?? 'invalid_initiative', message: error instanceof Error ? error.message : String(error) }
    }
    if (read?.ok !== true || read.exists !== true) {
      return { ok: false, code: read?.code ?? 'analysis_required', message: read?.message ?? `no Analysis Record "${initiative}" to mirror` }
    }
    return mirror(core, { cwd, initiative, record: read.record })
  }
  /**
   * Refresh the REQ rows (and the views) of the named initiatives, serialized per workspace.
   * The chain is what keeps an older read from overwriting a newer proof: a second call runs
   * only after the first has finished.
   */
  const refreshMirror = (cwd, initiatives) => {
    const list = [...new Set((Array.isArray(initiatives) ? initiatives : [initiatives])
      .map((value) => String(value ?? '').trim())
      .filter((value) => value !== ''))]
    if (list.length === 0) return Promise.resolve({ ok: true, results: [] })
    const previous = mirrorChains.get(cwd) ?? Promise.resolve()
    const run = previous.catch(() => undefined).then(async () => {
      const results = []
      for (const initiative of list) results.push({ initiative, ...(await mirrorOne(cwd, initiative)) })
      return { ok: results.every((entry) => entry.ok !== false), results }
    })
    mirrorChains.set(cwd, run)
    run.catch(() => undefined).finally(() => {
      if (mirrorChains.get(cwd) === run) mirrorChains.delete(cwd)
    })
    return run
  }
  /** Wait until every scheduled mirror write for this workspace has finished. */
  const whenMirrored = async (cwd) => {
    for (;;) {
      const pending = mirrorChains.get(cwd)
      if (pending === undefined) return { ok: true }
      const result = await pending.catch((error) => ({ ok: false, message: error instanceof Error ? error.message : String(error) }))
      if (mirrorChains.get(cwd) === pending) return result
    }
  }
  // The store keeps the ONE writer of trace[].tasks[].evidence. This wrapper adds only the
  // projection refresh the close used to skip: a write that PROVED a requirement schedules the
  // same mirror an analysis_upsert runs, so state/req/<REQ>.md and index.json stop lagging.
  const storeRecordEvidence = service.recordEvidence
  service.recordEvidence = (cwd, input = {}) => {
    const result = storeRecordEvidence(cwd, input)
    if (result?.ok === true && input?.dryRun !== true && Array.isArray(result.proven) && result.proven.length > 0) {
      const initiatives = [...new Set(result.proven
        .map((id) => String(id).slice(0, String(id).lastIndexOf('/')))
        .filter((id) => id !== ''))]
      refreshMirror(cwd, initiatives).then((mirrored) => {
        if (mirrored.ok === false) {
          const failed = mirrored.results.filter((entry) => entry.ok === false).map((entry) => `${entry.initiative}: ${entry.code ?? 'mirror_failed'}`)
          ctx.logger?.warn?.(`analysis: the REQ mirror after a close failed (${failed.join('; ')}); the record is written and the projection can be regenerated`)
        }
      }).catch((error) => {
        ctx.logger?.warn?.(`analysis: the REQ mirror after a close threw: ${error instanceof Error ? error.message : String(error)}`)
      })
    }
    return result
  }
  service.refreshMirror = refreshMirror
  service.whenMirrored = whenMirrored

  const out = () => ({
    schema: { type: 'json' },
    render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
  })

/**
 * E-W2b: EVERY MUTATION ANSWER NAMES THE CURRENT REVISION, so the next call always has the
 * expectedRev it must carry. A success answers with the revision it just wrote; a refusal names
 * the revision the record is at (the store already reports it as currentRev).
 */
function withRevision(result, context = {}) {
  if (result === null || typeof result !== 'object' || Array.isArray(result)) return result
  if (result.rev !== undefined && result.rev !== null) return result
  if (result.ok === true) return { ...result, rev: result.record?.rev ?? result.currentRev ?? null }
  if (result.currentRev !== undefined) return { ...result, rev: result.currentRev }
  // A refusal that does not carry the revision still tells the caller where the record is.
  const initiative = String(context.initiative ?? '')
  if (initiative !== '' && context.cwd !== undefined) {
    try {
      const read = service.read(context.cwd, { initiative })
      if (read?.ok === true && read.exists !== false) return { ...result, rev: read.record?.rev ?? null }
    } catch {
      // An unreadable record keeps the refusal's own shape.
    }
  }
  return result
}

/** E-W3a: the small facts a client needs, from the same read and the same debt count. */
function metaOf(cwd, initiative) {
  const read = service.read(cwd, { initiative })
  if (read?.ok !== true || read.exists === false) return read
  const record = read.record
  const rows = Array.isArray(record.requirements) ? record.requirements : []
  const requirements = rows.map((row) => ({ id: String(row.id), status: String(row.status) }))
  // PROVABLE = the requirements whose basis the record itself verifies (authorityOf recomputes an
  // owner quote hash). A message or document basis is resolved against the session at the proof,
  // so it is counted separately instead of being called unprovable.
  const approved = rows.filter((row) => authorityOf(row).approved === true).length
  const external = rows.filter((row) => ['message', 'document', 'proposal'].includes(String(row.source?.kind ?? ''))).length
  const debt = typeof service.debt === 'function' ? service.debt(cwd) : undefined
  const owed = Array.isArray(debt?.items) ? debt.items.filter((item) => item.initiative === record.id).length : null
  const findings = Array.isArray(read.check?.findings) ? read.check.findings : []
  return {
    ok: true,
    exists: true,
    initiative: record.id,
    rev: record.rev,
    status: record.status,
    debt: owed,
    threshold: debt?.threshold ?? null,
    provable: { n: approved, m: rows.length, externalBasis: external },
    check: {
      ok: read.check?.ok === true,
      errors: findings.filter((finding) => finding.severity === 'error').length,
      warnings: findings.filter((finding) => finding.severity === 'warning').length,
    },
    requirements,
  }
}

/** E-W3a: the compact views analysis_read answers when a selector is set. */
function readSelected(cwd, initiative, selector) {
  const read = service.read(cwd, { initiative })
  if (read?.ok !== true || read.exists === false) return read
  const record = read.record
  if (selector === 'meta') return metaOf(cwd, initiative)
  const head = { ok: true, exists: true, initiative: record.id, rev: record.rev }
  if (selector === 'requirements') {
    return {
      ...head,
      requirements: (record.requirements ?? []).map((row) => ({
        id: String(row.id),
        kind: String(row.kind),
        status: String(row.status),
        criteria: Array.isArray(row.acceptance) ? row.acceptance.length : 0,
        capability: String(row.capability ?? '') !== '',
        source: String(row.source?.kind ?? ''),
        ...(String(row.expiresAt ?? '') === '' ? {} : { expiresAt: String(row.expiresAt) }),
      })),
    }
  }
  if (selector === 'trace') {
    return {
      ...head,
      trace: (record.trace ?? []).map((row) => ({
        requirementId: String(row.requirementId),
        status: String(row.status),
        processId: String(row.processId ?? ''),
        componentId: String(row.componentId ?? ''),
        tasks: (row.tasks ?? []).map((task) => ({ taskId: String(task.taskId), role: String(task.role ?? ''), at: String(task.at ?? ''), evidence: (task.evidence ?? []).length })),
      })),
    }
  }
  if (selector === 'human') {
    return { ...head, human: record.human ?? null }
  }
  return { ok: false, code: 'invalid_selector', message: `analysis_read: selector "${selector}" is not one of meta, requirements, trace, human` }
}

  const readTool = defineTool({
    name: 'analysis_read',
    description: 'Read one Analysis Record from docs/analysis/<initiative>.json, or list the records when initiative is omitted. Returns the revision, status, semantic fingerprint and whether it still matches (with the recognised legacy version when the stored hash is an earlier algorithm), ambiguousOwnership when legacy data ownership needs resolution, the completeness check and the proven/deferred completion summary. Call it before reusing an analysis in a new chat: the file, not the conversation, is the state.',
    parameters: {
      initiative: { type: 'string', description: 'Initiative id (kebab-case, e.g. "analysis-before-decomposition"). Omit to list every record with its status and staleness.' },
      selector: { type: 'string', enum: ['meta', 'requirements', 'trace', 'human'], description: 'Read a compact view of one record instead of the whole file: meta (rev, status, debt, provable N/M, requirement ids with statuses, check counts), requirements (one row per requirement), trace (one row per requirement with its tasks and evidence counts) or human (the human layer). Needs initiative. Small enough to read a 30 KB record without loading it.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        const cwd = workingDir(exec.agent)
        if (args.initiative === undefined || args.initiative === '') return service.list(cwd)
        if (typeof args.selector === 'string' && args.selector !== '') return readSelected(cwd, args.initiative, args.selector)
        return service.read(cwd, { initiative: args.initiative })
      } catch (error) {
        return refused(error)
      }
    },
  })

  const metaTool = defineTool({
    name: 'analysis_meta',
    description: 'One small answer about one Analysis Record: revision, status, the evidence debt the record carries (the same store count the delegation gate names), provable N of M (requirements whose basis the record itself verifies; a message or document basis is resolved against the session at the proof and is counted separately), every requirement id with its status, and the check error/warning counts. Read-only: nothing is written and the record is not created.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id; the record file in docs/analysis/.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return metaOf(workingDir(exec.agent), args.initiative)
      } catch (error) {
        return refused(error)
      }
    },
  })

  const debtTool = defineTool({
    name: 'analysis_debt',
    description: 'The evidence debt the delegation gate reads, from the same store count: how many requirements still owe proof, the threshold that refuses a delegation, the oldest items first (the refusal names the three oldest), and the next expiry. Read-only. Omit initiative for the whole workspace.',
    parameters: {
      initiative: { type: 'string', description: 'Limit the answer to one record; omit for the workspace.' },
      limit: { type: 'integer', description: 'How many oldest items to name (default 10).' },
    },
    output: out(),
    execute(args, exec) {
      try {
        const cwd = workingDir(exec.agent)
        const debt = service.debt(cwd)
        if (debt?.ok !== true) return debt
        const items = Array.isArray(debt.items) ? debt.items : []
        const filtered = typeof args.initiative === 'string' && args.initiative !== '' ? items.filter((item) => item.initiative === args.initiative) : items
        const limit = Number.isInteger(args.limit) && args.limit > 0 ? args.limit : 10
        return {
          ok: true,
          count: filtered.length,
          threshold: debt.threshold,
          items: filtered.slice(0, limit).map((item) => ({
            initiative: item.initiative,
            requirementId: item.requirementId,
            status: item.status,
            tier: item.tier,
            createdAt: item.createdAt,
            ...(item.expiresAt === undefined ? {} : { expiresAt: item.expiresAt }),
          })),
          nextExpiry: debt.nextExpiry ?? null,
        }
      } catch (error) {
        return refused(error)
      }
    },
  })

  const schemaTool = defineTool({
    name: 'analysis_schema',
    description: 'Read the Analysis Record schema with no record and no write: the shape the write validator accepts (record, requirement, trace row, trace task, decision, source kinds and keys), the enums and the content limits, the fields only the owner may write and the refusal an agent gets for each, and one worked example. The shape is derived from the same validator the writes use, so it cannot drift from it; the read is pure (no file is read or written).',
    parameters: {},
    output: out(),
    execute() {
      try {
        return analysisSchema()
      } catch (error) {
        return refused(error)
      }
    },
  })

  const upsertTool = defineTool({
    name: 'analysis_upsert',
    description: 'Create or edit one Analysis Record with compare-and-set. The patch may carry title, requestedSolution, businessOutcome, process, requirements [{id,kind,text,acceptance,status,capability,newRequirementWhy,reason}], architecture, data, decisions, contracts, trace and links. A new requirement or a changed requirement text needs capability (the user/caller outcome; a file, command or tool name is refused capability_action); a new requirement on an existing record also needs newRequirementWhy naming the existing requirement it is not covered by. An unknown key is invalid_record and nothing is written. This tool writes with AGENT origin: on an existing record the patch may name only requirements[].status, trace (with its evidence), the human layer and proofRuns; any other field is refused as owner_only_field naming it, because the owner writes text, criteria, basis, plan and decisions from the panel. A requirement cannot be marked proven directly: pass proofRuns [{requirementId, taskId, caseId, runId}] naming an independent measured run (self-check and unknown provenance are not evidence; independent_evidence_required and nothing is written). A proofRun needs a basis the record can act on (source.kind owner, message/document, or proposal with an owner approval); a record without one reads with unknown authorship. source.kind owner is the words the owner sent {quote, quoteHash, capturedAt} verified by recomputing quoteHash over the quote; only the panel submission from the owner mints it - the same payload sent by an agent is stored as a proposal plus a draft, and a quoteHash that does not describe the quote is refused with nothing written. With the project-state core, requirements mirror into REQ (criteria + criteriaHash).',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id; also the file name in docs/analysis/.' },
      expectedRev: { type: 'integer', description: 'The revision you read. Required for an existing record; omit or 0 for a new one.' },
      patch: { type: 'object', additionalProperties: true, description: 'Fields to create or replace. businessOutcome/process/architecture/sizing/designRef merge one level. requirements merge by id and trace by requirementId: a named row patches the stored row field by field (omitted fields stay, so a status-only row retires a requirement without resending it), an unnamed row stays, a new row is appended. Every other array replaces; a requirement is retired by status, never by dropping it.' },
      proofRuns: { type: 'array', description: 'The direct door to proven: one entry per requirement that becomes proven, {requirementId, taskId, caseId, runId}. The run must be the case library\'s independent measurement of this task (control refusal on the wrong product, green on this build, every current criterion), and the task must already be traced to the requirement. The evidence and the status are written in one revision; without an admissible entry the write is refused independent_evidence_required and nothing changes.', items: { type: 'object', additionalProperties: false, properties: { requirementId: { type: 'string', required: true }, taskId: { type: 'string', required: true }, caseId: { type: 'string', required: true }, runId: { type: 'string', required: true } } } },
      resolveImpacts: { type: 'json', description: "Optional: 'all' or an array of pending impact ids to resolve after updating the record." },
      acceptHandEdit: { type: 'boolean', description: 'Acknowledge a semantic fingerprint mismatch caused by editing the file outside analysis_upsert. Without this every write to a hand-edited record is refused.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer required on a new record or a change of a record that has it: {what, why, status, fromYou}; at most 500 characters; linted against the generated language rules.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
      waiver: { type: 'object', additionalProperties: false, description: 'Explicit waiver of evidence_required: {reason, by: "human"}; written to the state journal.', properties: { reason: { type: 'string' }, by: { type: 'string' } } },
      allowDuplicate: { type: 'boolean', description: 'With project-state mounted, every requirement is mirrored into a REQ. A new requirement that looks like an existing REQ is refused with req_duplicate_candidates until this is true AND duplicateReview carries the reason for accepting the duplicate.' },
      duplicateReview: { type: 'string', description: 'The reason the duplicate candidates were reviewed and the new requirement is still distinct (required with allowDuplicate:true).' },
      by: { type: 'string', enum: ['agent', 'human'], description: 'Kept for compatibility; this tool writes with agent origin. The owner writes through the panel, which is the only human origin (CT-WRITE).' },
    },
    output: out(),
    async execute(args, exec) {
      try {
        const cwd = workingDir(exec.agent)
        const core = coreOf()
        // THE PATCH ROW IS PARTIAL (CT-WRITE): an agent's allowed edit names requirements[].status
        // and nothing else, while the precheck below reads the requirement the record will carry.
        // Merge the patch row over the stored one before the precheck, so the execution-state
        // write is judged against the acceptance, text and basis that stay in place.
        const storedRequirements = new Map()
        if (typeof args.initiative === 'string' && args.initiative !== '') {
          try {
            const stored = service.read(cwd, { initiative: args.initiative })
            for (const row of stored?.ok === true ? stored.record?.requirements ?? [] : []) storedRequirements.set(row.id, row)
          } catch {
            // An unreadable record is the service's own refusal to make; the precheck keeps
            // reading the patch rows as they came.
          }
        }
        const patchRequirements = Array.isArray(args.patch?.requirements)
          ? args.patch.requirements.map((row) => (row !== null && typeof row === 'object' && storedRequirements.has(row.id) ? { ...storedRequirements.get(row.id), ...row } : row))
          : []
        const gate = await precheck(core, {
          cwd,
          initiative: args.initiative,
          requirements: patchRequirements,
          allowDuplicate: args.allowDuplicate === true,
          duplicateReview: args.duplicateReview,
        })
        if (gate.ok === false) return gate
        // CT-INDEPENDENCE: proofRuns ARE the evidence for a direct transition to proven, and the
        // record admits them through the same rule a close uses. The older TEST gate below is for
        // a caller that brought neither proofRuns nor a run.
        const proofRuns = Array.isArray(args.proofRuns) ? args.proofRuns : []
        // FR11: a requirement marked proven needs a TEST with a passed red→green pair; the
        // record is not written when that evidence is missing (the REQ keeps its status).
        const evidence = proofRuns.length > 0 ? { ok: true } : await precheckEvidence(core, { cwd, initiative: args.initiative, requirements: patchRequirements })
        if (evidence.ok === false) {
          // FR8: an explicit waiver is the only way past the evidence gate, and it is recorded.
          if (args.waiver === undefined) return withRevision(evidence, { cwd, initiative: args.initiative })
          // CT-INDEPENDENCE: an exception cannot carry a direct transition to proven. proofRuns are
          // the only door, so the refusal comes before anything is written - the journal included.
          if (patchRequirements.some((requirement) => requirement?.status === 'proven')) {
            return { ok: false, code: 'independent_evidence_required', message: 'a waiver cannot mark a requirement proven: pass proofRuns [{requirementId, taskId, caseId, runId}] naming an independent measured run; a self-check or an unknown run proves nothing' }
          }
          if (args.waiver === null || typeof args.waiver !== 'object' || typeof args.waiver.reason !== 'string' || args.waiver.reason.trim() === '' || args.waiver.by !== 'human') {
            return { ok: false, code: 'waiver_required', message: 'evidence_required is waived only with {reason, by: "human"}; both fields are required' }
          }
          const state = typeof core.open === 'function' ? core.open(cwd) : core
          if (typeof state.journal === 'function') await state.journal({ code: 'evidence_required', reason: String(args.waiver.reason).slice(0, 1000), by: 'human', initiative: args.initiative, requirementId: evidence.requirementId })
        }
        const human = humanFieldProblem(args.human, cwd)
        if (!human.ok) return withRevision(human, { cwd, initiative: args.initiative })
        const result = service.upsert(cwd, {
          initiative: args.initiative,
          expectedRev: args.expectedRev,
          patch: args.patch,
          proofRuns,
          human: args.human,
          resolveImpacts: args.resolveImpacts,
          acceptHandEdit: args.acceptHandEdit === true,
          // THIS TOOL IS THE AGENT DOOR (CT-WRITE): the origin is not a caller choice, so a model
          // cannot name itself human and write the owner's fields. The panel calls the service
          // directly with by:'human'.
          by: 'agent',
        })
        if (result?.ok === false || core === undefined || core === null) return withRevision(result, { cwd, initiative: args.initiative })
        // Mirror AFTER the record is safely on disk: the record is the justification, the REQ
        // register is derived from it; a mirror failure is reported, never rolled back into a
        // lost analysis write.
        const mirrored = await mirror(core, { cwd, initiative: args.initiative, record: result.record })
        // THE MODEL'S COPY IS A SUMMARY, NOT THE RECORD. The full record is 10-15 KB per call
        // and the caller just wrote it; what it needs back is the revision, the verdicts and
        // the REQ mirror. `analysis_read` returns the record when a caller really needs it.
        const record = result.record ?? null
        return withRevision({
          ok: result.ok === true,
          created: result.created === true,
          rev: result.rev,
          status: record?.status ?? result.status,
          title: record?.title,
          counts: {
            requirements: Array.isArray(record?.requirements) ? record.requirements.length : 0,
            trace: Array.isArray(record?.trace) ? record.trace.length : 0,
            decisions: Array.isArray(record?.decisions) ? record.decisions.length : 0,
            components: Array.isArray(record?.architecture?.components) ? record.architecture.components.length : 0,
          },
          readiness: result.readiness,
          check: result.check,
          completion: result.completion,
          pendingImpacts: Array.isArray(record?.pendingImpacts) ? record.pendingImpacts.map((impact) => ({ id: impact.id, change: impact.change })) : [],
          reqMirror: mirrored,
          recordHint: 'call analysis_read for the full record',
        }, { cwd, initiative: args.initiative })
      } catch (error) {
        return withRevision(refused(error))
      }
    },
  })

  const deltaTool = defineTool({
    name: 'analysis_delta',
    description: 'Change ONE field of ONE requirement row without resending the row: pass initiative, the requirement id, the fields to change and expectedRev. The write goes through the store\'s requirement-row delta path: the stored row merges field by field (omitted fields stay), a revision that moved is refused stale with the current rev and nothing is written, and an oversized field refuses by name with the record intact. This tool writes with AGENT origin, so it may carry execution state only (status); text, criteria and basis are the owner\'s fields, written from the panel. The answer carries the new revision (or the current one on a refusal) for the next call.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id; the record file in docs/analysis/.' },
      id: { type: 'string', required: true, description: 'The requirement id whose field changes.' },
      fields: { type: 'object', additionalProperties: true, required: true, description: 'The fields to change; merged onto the stored row, omitted fields stay. An agent may change status; any other field is refused owner_only_field.' },
      expectedRev: { type: 'integer', required: true, description: 'The revision you read; the answer carries the next one.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        const cwd = workingDir(exec.agent)
        const fields = args.fields !== null && typeof args.fields === 'object' && !Array.isArray(args.fields) ? args.fields : {}
        const result = service.upsert(cwd, {
          initiative: args.initiative,
          expectedRev: args.expectedRev,
          by: 'agent',
          patch: { requirements: [{ id: args.id, ...fields, expectedRev: args.expectedRev }] },
        })
        if (result?.ok === false) return withRevision({ ...result, requirementId: args.id }, { cwd, initiative: args.initiative })
        const row = (result?.record?.requirements ?? []).find((entry) => entry.id === args.id)
        return withRevision({
          ok: true,
          initiative: result?.initiative ?? args.initiative,
          rev: result?.rev,
          requirementId: args.id,
          changed: Object.keys(fields),
          status: row?.status,
        })
      } catch (error) {
        return withRevision(refused(error), { cwd, initiative: args.initiative })
      }
    },
  })

  const intakeTool = defineTool({
    name: 'analysis_intake',
    description: 'Intake from ONE owner message: action draft records a DRAFT requirement with the verbatim owner quote and its basis (source: kind owner/message/document/proposal; an owner basis is the words the owner sent, with quoteHash and capturedAt, and only the panel submission from the owner mints it; a document names path, sha256 and section; a proposal carries no approval yet); action confirm removes the draft flag only when the basis is an approval the record can check (otherwise authority_required, the draft stays) and mirrors the REQ; action archive runs the auto-archive. confirm and archive are the owner actions in the panel, so this tool refuses them with human_origin_required; draft is the agent work. A draft is a record flag, not a status.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Analysis Record initiative.' },
      action: { type: 'string', enum: ['draft', 'confirm', 'archive'], required: true, description: 'draft | confirm | archive.' },
      id: { type: 'string', description: 'Draft requirement id (confirm) or the id to give the new draft.' },
      text: { type: 'string', description: 'The owner\'s message, in the owner\'s words (draft).' },
      quote: { type: 'string', description: 'The verbatim owner quote (draft); required and stored as source.quote.' },
      source: { type: 'object', additionalProperties: true, description: 'The basis (draft): {kind:"owner", by:"owner", quote, quoteHash, capturedAt} | {kind:"message", message:{sessionId,messageId}} | {kind:"document", message:{sessionId,messageId}, document:{path,sha256,section}} | {kind:"proposal"}. A document is checked from its bytes: the section must still be there and the file must still hash to sha256. An owner basis is the owner\'s quote alone (quoteHash is sha256 of the stored quote bytes) and is minted only by the owner\'s panel submission; the same source sent through this tool is stored as a proposal plus a draft.' },
      approval: { type: 'object', additionalProperties: true, description: 'The owner\'s separate approval of a proposal (confirm): {message:{sessionId,messageId}}. It is bound to the draft text and its criteria; without a resolvable approval the draft stays a draft.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer for the changed record: {what, why, status, fromYou}.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
    },
    output: out(),
    async execute(args, exec) {
      const cwd = workingDir(exec.agent)
      try {
        // THE INTAKE ACTIONS HAVE AN ORIGIN (CT-WRITE): draft is the agent's work - it records the
        // owner's words as a proposal or a basis the owner sent - while confirm and archive are the
        // owner's acts in the panel. This tool is the agent door, so it refuses them by name.
        if (args.action === 'archive') {
          return withRevision({ ok: false, code: 'human_origin_required', message: 'archive is the owner\'s action: the panel runs the auto-archive; an agent cannot trigger it' })
        }
        if (args.action === 'draft') {
          const human = humanFieldProblem(args.human, cwd)
          if (!human.ok) return withRevision(human, { cwd, initiative: args.initiative })
          return withRevision(service.draftRequirement(cwd, { initiative: args.initiative, id: args.id, text: args.text, quote: args.quote, source: args.source, human: args.human }), { cwd, initiative: args.initiative })
        }
        if (args.action === 'confirm') {
          const human = humanFieldProblem(args.human, cwd)
          if (!human.ok) return withRevision(human, { cwd, initiative: args.initiative })
          const result = service.confirmRequirement(cwd, { initiative: args.initiative, id: args.id, approval: args.approval, human: args.human, by: 'agent' })
          // THE CORE IS OPTIONAL AND THERE IS NO `core` IN THIS SCOPE: the accessor is coreOf().
          // Naming an undefined binding made every SUCCESSFUL confirmation throw after the write.
          const core = coreOf()
          if (result?.ok === true && core !== undefined && core !== null) {
            await mirror(core, { cwd, initiative: args.initiative, record: result.record })
          }
          return withRevision(result, { cwd, initiative: args.initiative })
        }
        return withRevision({ ok: false, code: 'intake_action_invalid', message: 'action must be draft, confirm or archive' })
      } catch (error) {
        return withRevision(refused(error), { cwd, initiative: args.initiative })
      }
    },
  })

  const clarityTool = defineTool({
    name: 'clarity_signal',
    description: 'Record ONE owner clarity observation: mark a record address (a file path or a requirement id) as unclear with the owner\'s verbatim quote. Appends to state/clarity.ndjson; it changes no requirement status, task or proof. Use it when the owner says a record is unclear.',
    parameters: {
      address: { type: 'string', required: true, description: 'The record address: docs/analysis/<id>.json, an initiative/requirement id, a case id or a task id.' },
      quote: { type: 'string', required: true, description: 'The owner\'s verbatim words; do not paraphrase.' },
      by: { type: 'string', description: 'Who said it: owner (default) or the root session acting on the owner\'s words.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return withRevision(service.claritySignal(workingDir(exec.agent), { address: args.address, quote: args.quote, by: args.by }), { cwd: workingDir(exec.agent) })
      } catch (error) {
        return refused(error)
      }
    },
  })

  const checkTool = defineTool({
    name: 'analysis_check',
    description: 'Run the completeness checker over one Analysis Record: readiness (missing business outcome, solution, process, acceptance, ownership, contract impact, trace) apart from completion (requirements without tasks or evidence). Read-only; returns findings with paths.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id to check.' },
      forCompletion: { type: 'boolean', description: 'Also enforce the completion gate: every requirement proven with evidence or closed by a recorded decision (deferred/withdrawn/superseded/rejected).' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return service.check(workingDir(exec.agent), { initiative: args.initiative, forCompletion: args.forCompletion === true })
      } catch (error) {
        return refused(error)
      }
    },
  })

  const impactTool = defineTool({
    name: 'analysis_impact',
    description: 'Record that a requirement, component, contract, data item or invariant changed, and return what the change affects: requirement ids, process ids, component ids, contract/data ids and the task ids already traced to them. It reopens the record as draft and records a pending impact, so the next L1/L2 delegation is refused analysis_stale until the record is updated and resolveImpacts clears it. Call this before continuing after any mid-work change.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id whose analysis must absorb the change.' },
      expectedRev: { type: 'integer', required: true, description: 'The revision you read; a stale one is refused.' },
      change: { type: 'string', required: true, description: 'One sentence naming what changed.' },
      requirementId: { type: 'string', description: 'The requirement that changed, when the change is requirement-level.' },
      kind: { type: 'string', enum: ['requirement', 'process', 'component', 'contract', 'data', 'invariant', 'architecture', 'design'], description: 'What kind of thing changed. Default requirement.' },
      targetId: { type: 'string', description: 'The component/contract/data/invariant id that changed, when the change is not requirement-level.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return withRevision(service.impact(workingDir(exec.agent), {
          initiative: args.initiative,
          expectedRev: args.expectedRev,
          change: args.change,
          requirementId: args.requirementId,
          kind: args.kind,
          targetId: args.targetId,
        }), { cwd: workingDir(exec.agent), initiative: args.initiative })
      } catch (error) {
        return withRevision(refused(error), { cwd: workingDir(exec.agent), initiative: args.initiative })
      }
    },
  })

  const changeTool = defineTool({
    name: 'analysis_change',
    description: 'Change one requirement in ONE atomic operation: text, criteria and status together with the owner\'s verbatim quote. Returns the impact report (tasks, cases, runs, criteria that disappear, cases whose criterion vanished and will stop being evidence) and the revision; any refusal writes nothing. proven and violated cannot be set here.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id.' },
      requirementId: { type: 'string', required: true, description: 'Requirement id in the record.' },
      expectedRev: { type: 'integer', required: true, description: 'The revision the caller read.' },
      ownerQuote: { type: 'string', required: true, description: 'The owner\'s verbatim words that justify the change.' },
      mode: { type: 'string', enum: ['change', 'refactor'], description: 'change (default) is a respecification: criteria may change and the requirement returns to unverified. refactor keeps the criterion set and needs green runs before and after (afterRuns).' },
      taskId: { type: 'string', description: 'Task whose trace carries the after run (refactor); defaults to the first task with evidence.' },
      afterRuns: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { caseId: { type: 'string' }, runId: { type: 'string' }, coveredCriterionIds: { type: 'array', items: { type: 'string' } } } }, description: 'Refactor only: the green case runs measured after the change.' },
      text: { type: 'string', description: 'New requirement text; omit to keep it.' },
      criteria: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { id: { type: 'string' }, text: { type: 'string' } } }, description: 'The new criteria with ids; a changed set returns the requirement to unverified.' },
      status: { type: 'string', description: 'New status other than proven/violated; a criteria change forces unverified.' },
      reason: { type: 'string', description: 'Optional why, recorded in the change.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return withRevision(service.change(workingDir(exec.agent), {
          initiative: args.initiative,
          requirementId: args.requirementId,
          expectedRev: args.expectedRev,
          ownerQuote: args.ownerQuote,
          text: args.text,
          criteria: args.criteria,
          status: args.status,
          reason: args.reason,
          mode: args.mode,
          taskId: args.taskId,
          afterRuns: args.afterRuns,
        }), { cwd: workingDir(exec.agent), initiative: args.initiative })
      } catch (error) {
        return withRevision(refused(error), { cwd: workingDir(exec.agent), initiative: args.initiative })
      }
    },
  })

  const tools = [readTool, metaTool, debtTool, schemaTool, upsertTool, deltaTool, intakeTool, clarityTool, checkTool, impactTool, changeTool]
  const roleSurfaces = new WeakMap()
  const syncRoleSurface = syncRoleSurfaceFor(ctx, tools, config, roleSurfaces)
  ctx.on('agent/created', ({ agent }) => {
    // COMPLETION GUARDS RUN FOR EVERY AGENT. A task_close or a goal completion is a
    // lifecycle action, not a root tool: a child must not be able to close traced work
    // either. The guard is monotonic (tools.guard), so no later listener can re-allow it.
    agent.ctx.tools.guard((exec) => {
      if (exec === null || exec === undefined) return undefined
      const args = exec.arguments !== null && typeof exec.arguments === 'object' ? exec.arguments : {}
      const cwd = workingDir(exec.agent ?? agent)
      try {
        if (exec.name === 'task_close') {
          const ids = []
          if (typeof args.id === 'string' && args.id !== '') ids.push(args.id)
          if (Array.isArray(args.ids)) for (const id of args.ids) if (typeof id === 'string' && id !== '') ids.push(id)
          let taskboard
          try { taskboard = ctx.get('taskboard') } catch { taskboard = undefined }
          const statusOf = (taskId) => {
            try { return taskboard?.get?.(cwd, taskId)?.status } catch { return undefined }
          }
          const isOpenTask = (taskId) => {
            const status = statusOf(taskId)
            return status !== 'done' && status !== 'cancelled'
          }
          // THE RUNS THE CLOSE CARRIES. The guard runs before the tool, so the requirement is
          // still unproven here; an admissible full run would prove it in the same close and
          // must not be refused as "the last task of an unproven requirement".
          const sharedRuns = Array.isArray(args.resultRuns)
            ? args.resultRuns
            : (Array.isArray(args.result?.runs) ? args.result.runs : [])
          // A BATCH CARRIES EACH TASK'S RUNS IN ITS OWN ENTRY. The taskboard hands closeOne the
          // task's results[].runs when it has that entry and the shared result otherwise; the
          // precheck reads the same pair, so a batch is not refused as "the last unproven task"
          // while its own runs would prove the requirement in the same close.
          const perTaskRuns = new Map()
          if (Array.isArray(args.results)) {
            for (const entry of args.results) {
              if (entry !== null && typeof entry === 'object' && typeof entry.id === 'string' && entry.id !== '') {
                perTaskRuns.set(entry.id, Array.isArray(entry.runs) ? entry.runs : [])
              }
            }
          }
          for (const id of ids) {
            const status = statusOf(id)
            if (status === 'done' || status === 'cancelled') continue
            const runs = perTaskRuns.has(id) ? perTaskRuns.get(id) : sharedRuns
            const refusal = service.taskCloseRefusal(cwd, id, { isOpenTask, closingIds: ids, ...(runs.length === 0 ? {} : { runs }) })
            if (refusal.ok !== true) {
              // E-W5a: ONLY THE LAST-OUTSTANDING-TASK REFUSAL GOES. A traced row closes on its own
              // measured criteria while its requirement stays unverified, so the requirement keeps
              // its status and its debt and the next row is not deadlocked. The run the close carries
              // was already judged by the store's admission: a case that names no criterion of the
              // requirement is refused there as case_criterion_required, and every other refusal
              // (analysis_stale, evidence drift, independence) is kept unchanged. A close with no run
              // still gets the last-task refusal.
              const lastTask = refusal.code === 'analysis_incomplete'
                && String(refusal.message).includes('is the last outstanding task for requirement')
              if (!(lastTask && runs.length > 0)) return `analysis: ${refusal.message}`
            }
          }
        }
        if (exec.name === 'update_goal' && (args.action === 'complete' || args.status === 'complete')) {
          const refusal = service.goalRefusal(cwd, typeof args.goal_id === 'string' ? args.goal_id : '')
          if (refusal.ok !== true) return `analysis: ${refusal.message}`
        }
      } catch (error) {
        return `analysis: could not verify the Analysis Record for ${exec.name} (${error instanceof Error ? error.message : String(error)}); retry before completing`
      }
      return undefined
    })
    // THE ROLE'S PRESET DECIDES, NOT THE DEPTH (D-4). A delegated architect child owns the
    // analysis write as much as a root does; a child of a role whose allow row has no analysis_*
    // tool is offered none by the surface filter below, exactly like a root of that role.
    syncRoleSurface(agent)
  })

  ctx.on('agent/pre-step', (payload, next) => {
    // THE LAST LINE OF DEFENCE. A seat picked on a blank session is committed as
    // `agent-preset/selected` after the agent exists, and the first request header is derived
    // after pre-step: this is the last point where the surface can still follow the seat.
    syncRoleSurface(payload?.agent)
    return next()
  }, { prepend: true })
  try {
    ctx.root?.on?.('session/event', (session, event) => {
      if (event?.type !== 'agent-preset/selected') return
      let live
      try {
        live = ctx.get?.('agents')?.get?.(session?.id)
      } catch {
        live = undefined
      }
      syncRoleSurface(live, event?.data?.agentPreset)
    })
  } catch {
    // A root without the session feed still re-syncs at pre-step.
  }

  // THE PANEL'S WRITE, THROUGH THE SERVICE THAT OWNS THE RECORD. The browser cannot call the
  // `analysis_upsert` tool, and it must not edit the REQ mirror by hand (DEC-PANEL-1): the
  // command parses one JSON operation, applies the same `service.upsert` the tool uses and
  // mirrors the record into REQ, so the record stays the only writer of a requirement.
  if (typeof ctx.commands?.register === 'function') {
    ctx.commands.register({
      name: 'analysis',
      description: 'The Project state panel\'s write. {"op":"upsert","initiative":"init-panel","expectedRev":3,"patch":{...},"proofRuns":[...]} edits one Analysis Record by hand with compare-and-set; the service writes it and the REQ mirror follows. `proven` and `violated` are refused as hand-set statuses: only an accepted run (proofRuns) writes them. The owner\'s other verbs: initiative.create {initiative,title}, initiative.remove {initiative,reason,confirm,expectedRev}, requirement.remove {initiative,requirementId,reason,confirm,expectedRev}, decision {initiative,requirementId,status:"deferred"|"rejected",reason,ownerQuote,expiresAt?,expectedRev}. Every verb calls the same service rule as the tools.',
      recordInput: false,
      handler: async (invocation) => {
        let op
        try {
          op = JSON.parse(invocation.rawInput)
        } catch {
          return { kind: 'error', text: 'analysis: expected a JSON operation' }
        }
        const opName = String(op?.op ?? '')
        // THE PANEL'S WRITE VERBS. The model tools stay as they are; these are the human door:
        // create/edit a record, remove a requirement from the plan, create or remove an
        // initiative, and close a requirement by decision. Every one of them calls the same
        // services the tools call, so the storage, authority and evidence rules are unchanged.
        const PANEL_OPS = ['upsert', 'intake', 'initiative.create', 'initiative.remove', 'requirement.remove', 'decision']
        if (!PANEL_OPS.includes(opName)) return { kind: 'error', text: 'analysis: unknown op "' + opName + '"; the panel sends ' + PANEL_OPS.join(' | ') }
        const initiative = typeof op.initiative === 'string' ? op.initiative.trim() : ''
        if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) return { kind: 'error', text: 'analysis: initiative is required and is the record file name' }
        // COMPARE-AND-SET IS THE UPSERT'S RULE, NOT THE INTAKE'S. The intake verbs (draft,
        // confirm, archive) send an action, an id and a quote/approval and no patch; requiring
        // expectedRev and patch here refused every panel intake before the service saw it. The
        // store computes the revision it writes against for each intake verb.
        if (opName === 'upsert') {
          if (!Number.isInteger(op.expectedRev) || op.expectedRev < 0) return { kind: 'error', text: 'analysis: expectedRev is required (0 creates); re-read the record and retry' }
          if (op.patch === null || typeof op.patch !== 'object' || Array.isArray(op.patch)) return { kind: 'error', text: 'analysis: patch must be an object' }
        }
        const cwd = workingDir(invocation.agent)
        const refuse = (result) => ({ kind: 'error', text: 'analysis: ' + String(result.code ?? 'refused') + '; ' + String(result.message ?? 'the record refused the change') })
        // THE OWNER'S DECISION LEAVES A TRAIL. The record history keeps the write; the state
        // journal keeps the reason and the owner's words (CT-DEBT / MC-4). A composition without
        // the core journal stays silent, exactly as the other journal writes do.
        const journalDecision = async (event) => {
          const core = coreOf()
          if (core === undefined || core === null) return
          try {
            const state = typeof core.open === 'function' ? core.open(cwd) : core
            if (typeof state?.journal === 'function') await state.journal({ by: 'human', ...event })
          } catch {
            // A journal failure is named by the record's own history; it never undoes the write.
          }
        }
        if (opName === 'initiative.create') {
          const result = service.createInitiative(cwd, { initiative, title: op.title, human: op.human, patch: op.patch })
          if (result?.ok === false) return refuse(result)
          const core = coreOf()
          const mirrored = core === undefined || core === null ? { ok: true, skipped: 'no-core' } : await mirror(core, { cwd, initiative, record: result.record })
          return { kind: 'success', text: JSON.stringify({ ok: true, initiative, rev: result.rev, created: true, reqMirror: mirrored }) }
        }
        if (opName === 'initiative.remove') {
          const result = service.removeInitiative(cwd, { initiative, reason: op.reason, confirm: op.confirm === true, expectedRev: op.expectedRev })
          if (result?.ok === false) return refuse(result)
          const core = coreOf()
          try { if (core !== undefined && core !== null && typeof core.regenerateViews === 'function') await core.regenerateViews(cwd) } catch { /* the journal below is the trail */ }
          await journalDecision({ code: 'initiative_removed', reason: String(op.reason), initiative })
          return { kind: 'success', text: JSON.stringify({ ok: true, initiative, rev: result.rev, removedAt: result.removedAt, tombstone: result.tombstone }) }
        }
        if (opName === 'requirement.remove') {
          // A DELETE IS A DECISION, NOT A KEYSTROKE: the panel sends confirm:true from its dialog.
          if (op.confirm !== true) return { kind: 'error', text: 'analysis: confirmation_required; deleting a requirement needs confirm: true and a reason' }
          // W8-T1/W8-T2: THE OWNER'S DELETE DOOR. The panel verb reaches deleteRequirement, which
          // removes the row through the store's writer; the board closes its own rows through its
          // own update; the plan event goes through the state core's journal. The case library has
          // no service door yet (its case_deprecate/case_remove are tools), so no orphan adapter is
          // passed: the store reports the orphaned cases instead of writing docs/cases, and that
          // list is surfaced here.
          let taskboard
          try { taskboard = ctx.get('taskboard') } catch { taskboard = undefined }
          const closeTask = taskboard === undefined || taskboard === null
            ? undefined
            : (taskId) => {
              const row = typeof taskboard.get === 'function' ? taskboard.get(cwd, taskId) : undefined
              if (row === undefined) return { ok: false, code: 'not_found', message: 'the taskboard has no task ' + taskId }
              if (row.status === 'done' || row.status === 'cancelled') return { ok: true }
              return taskboard.update(cwd, {
                id: taskId,
                expectedRevision: row.revision,
                patch: { status: 'cancelled', reason: 'the owner deleted requirement ' + String(op.requirementId ?? op.id ?? '') + ': ' + String(op.reason ?? '') },
              })
            }
          // THE CASE LIBRARY MARKS ITS OWN CASES (W8-T2b): the adapter is its service door, so
          // docs/cases is written by the library's store and never by this plugin. A composition
          // without the cases service is reported as an orphan with no adapter, not silently.
          let casesService
          try { casesService = ctx.get('cases') } catch { casesService = undefined }
          const orphanCase = typeof casesService?.orphanCase === 'function'
            ? (caseId, context) => {
              try {
                return casesService.orphanCase(cwd, {
                  caseId,
                  initiative: context?.initiative,
                  requirementId: context?.requirementId,
                  reason: String(op.reason ?? ''),
                  by: 'human',
                })
              } catch (error) {
                return { ok: false, code: 'case_door_failed', message: String(error).slice(0, 200) }
              }
            }
            : undefined
          const result = service.deleteRequirement(cwd, {
            initiative,
            id: op.requirementId ?? op.id,
            reason: op.reason,
            expectedRev: op.expectedRev,
            by: 'human',
            ...(closeTask === undefined ? {} : { closeTask }),
            ...(orphanCase === undefined ? {} : { orphanCase }),
            journal: (event) => {
              journalDecision({ code: 'requirement_removed', reason: String(op.reason), initiative, requirementId: event.requirementId })
              return true
            },
          })
          if (result?.ok === false) return refuse(result)
          const core = coreOf()
          const fresh = service.read(cwd, { initiative })
          const mirrored = core === undefined || core === null || fresh?.record === undefined
            ? { ok: true, skipped: core === undefined || core === null ? 'no-core' : 'record-unreadable' }
            : await mirror(core, { cwd, initiative, record: fresh.record })
          return {
            kind: 'success',
            text: JSON.stringify({
              ok: true,
              initiative,
              requirementId: result.requirementId,
              rev: result.rev,
              tombstone: result.tombstone,
              closedTasks: result.closedTasks,
              orphanedCases: result.orphanedCases,
              ...(result.orphanErrors === undefined ? {} : { orphanErrors: result.orphanErrors }),
              reqMirror: mirrored,
            }),
          }
        }
        if (opName === 'decision') {
          const result = service.decideRequirement(cwd, { initiative, requirementId: op.requirementId ?? op.id, status: op.status, reason: op.reason, ownerQuote: op.ownerQuote, expiresAt: op.expiresAt, expectedRev: op.expectedRev, human: op.human })
          if (result?.ok === false) return refuse(result)
          const core = coreOf()
          const mirrored = core === undefined || core === null ? { ok: true, skipped: 'no-core' } : await mirror(core, { cwd, initiative, record: result.record })
          await journalDecision({ code: 'requirement_decision', reason: result.reason, citation: result.ownerQuote, status: result.status, initiative, requirementId: result.requirementId })
          return { kind: 'success', text: JSON.stringify({ ok: true, initiative, requirementId: result.requirementId, status: result.status, rev: result.rev, reqMirror: mirrored }) }
        }
        if (op?.op === 'intake') {
          // THE OWNER'S INTAKE: a draft keeps the owner's verbatim quote and the basis it came
          // from; confirmation is the service's authority check, not a second rule here.
          const action = String(op.action ?? '')
          if (!['draft', 'confirm', 'archive'].includes(action)) return { kind: 'error', text: 'analysis: intake action is draft, confirm or archive' }
          const intakeInitiative = typeof op.initiative === 'string' ? op.initiative.trim() : ''
          if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(intakeInitiative)) return { kind: 'error', text: 'analysis: initiative is required and is the record file name' }
          let intakeResult
          try {
            if (action === 'archive') intakeResult = service.archiveStale(cwd)
            // THE PANEL IS THE HUMAN DOOR: it names its origin, so an owner basis can be minted
            // here and only here (ARCH-AUTH-2). The model tool passes no origin and cannot mint it.
            else if (action === 'draft') intakeResult = service.draftRequirement(cwd, { initiative: intakeInitiative, id: op.id, text: op.text, quote: op.quote, source: op.source, human: op.human, by: 'human' })
            else intakeResult = service.confirmRequirement(cwd, { initiative: intakeInitiative, id: op.id, approval: op.approval, human: op.human, by: 'human' })
          } catch (error) {
            return { kind: 'error', text: 'analysis: ' + (error?.code ?? 'intake_failed') + '; ' + (error instanceof Error ? error.message : String(error)) }
          }
          if (intakeResult?.ok === false) return { kind: 'error', text: 'analysis: ' + String(intakeResult.code ?? 'refused') + '; ' + String(intakeResult.message ?? 'the intake refused the change') }
          if (action === 'confirm') {
            const core = coreOf()
            const mirrored = core === undefined || core === null ? { ok: true, skipped: 'no-core' } : await mirror(core, { cwd, initiative: intakeInitiative, record: intakeResult.record })
            return { kind: 'success', text: JSON.stringify({ ok: true, initiative: intakeInitiative, action, rev: intakeResult.rev, reqMirror: mirrored }) }
          }
          return { kind: 'success', text: JSON.stringify({ ok: true, initiative: intakeInitiative, action, rev: intakeResult.rev, requirement: intakeResult.requirement ?? null }) }
        }
        // THE RUN OWNS `proven` AND `violated`. The owner edits text, criteria, tier, a
        // deferral, a withdrawal or a replacement; a status the panel sends that the record did
        // not already carry is refused here, before the store sees it.
        let current
        try {
          current = service.read(cwd, { initiative })
        } catch (error) {
          return { kind: 'error', text: 'analysis: ' + (error?.code ?? 'invalid_initiative') + '; ' + (error instanceof Error ? error.message : String(error)) }
        }
        if (current?.ok === false) return { kind: 'error', text: 'analysis: ' + String(current.code ?? 'analysis_required') + '; ' + String(current.message ?? 'the record could not be read') }
        const stored = new Map((Array.isArray(current?.record?.requirements) ? current.record.requirements : []).map((row) => [String(row.id), row]))
        for (const row of Array.isArray(op.patch.requirements) ? op.patch.requirements : []) {
          const id = String(row?.id ?? '')
          const before = stored.get(id)
          if (before === undefined) continue
          if ((row?.status === 'proven' || row?.status === 'violated') && before.status !== row.status) {
            return { kind: 'error', text: 'analysis: owner_status_forbidden; ' + row.status + ' is set by an accepted run, not by the owner' }
          }
          // A DEFERRAL NEEDS A DATE AND THE OWNER'S WORDS, also when it only moves an existing
          // deferral: the store's own rule fires on the transition, and the owner's second
          // deferral must not silently drop the quote CT-DEBT requires.
          if (row?.status === 'deferred') {
            const quote = String(row.ownerQuote ?? row.source?.quote ?? '').trim()
            if (String(row.expiresAt ?? '').trim() === '') return { kind: 'error', text: 'analysis: deferral_expires_required; a deferral is a UTC date, not an open park' }
            if (quote === '') return { kind: 'error', text: 'analysis: deferral_owner_quote_required; record the owner\'s own words' }
          }
        }
        let result
        try {
          result = service.upsert(cwd, {
            initiative,
            expectedRev: op.expectedRev,
            patch: op.patch,
            // THE PANEL'S ACCEPTANCE DOOR (MC-4): the same proofRuns the root tool takes. The
            // store's admission (independent, green, every current criterion) decides, so the
            // panel can accept a measured run and cannot accept a foreign or unadmitted one.
            proofRuns: Array.isArray(op.proofRuns) ? op.proofRuns : undefined,
            acceptHandEdit: op.acceptHandEdit === true,
            by: 'human',
          })
        } catch (error) {
          return { kind: 'error', text: 'analysis: ' + (error?.code ?? 'write_failed') + '; ' + (error instanceof Error ? error.message : String(error)) }
        }
        if (result?.ok === false) return { kind: 'error', text: 'analysis: ' + String(result.code ?? 'refused') + '; ' + String(result.message ?? 'the record refused the change') }
        // THE MIRROR FOLLOWS THE RECORD, exactly as the tool does; a mirror failure is named,
        // never turned into a lost write.
        const core = coreOf()
        const mirrored = core === undefined || core === null ? { ok: true, skipped: 'no-core' } : await mirror(core, { cwd, initiative, record: result.record })
        return { kind: 'success', text: JSON.stringify({ ok: true, initiative, rev: result.rev, reqMirror: mirrored }) }
      },
    })
  }
}

export { createService }
