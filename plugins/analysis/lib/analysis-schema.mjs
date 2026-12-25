import { AGENT_DECISION_KEYS, AGENT_REQUIREMENT_KEYS, ARCHITECT_PLAN_FIELDS, AUTHORITY_APPROVAL_KEYS, AUTHORITY_DOCUMENT_KEYS, AUTHORITY_KINDS, AUTHORITY_MESSAGE_KEYS, AUTHORITY_OWNER_KEYS, AUTHORITY_SOURCE_KEYS, CONTRACT_CHANGES, LIMITS, PATCHABLE, RECORD_STATUSES, REQUIREMENT_KINDS, REQUIREMENT_STATUSES, REQUIREMENT_TIERS, SCHEMA_VERSION, SEMANTIC_FIELDS, TRACE_STATUSES, normalizeRecord, quoteHashOf, validateStrict } from '../store.mjs'
import { ANALYSIS_POLICY, surfaceAllows } from './analysis-core.mjs'

/**
 * E-W1b: THE RECORD'S SHAPE, DERIVED FROM THE VALIDATOR THE WRITES USE.
 *
 * The tool must not keep a second copy of the field list: the shapes below come from running the
 * store's own `normalizeRecord` over one worked example, and the "owner may write this" answer
 * comes from poisoning each field and asking `validateStrict` whether it polices it. Only the
 * mask's allowed set (the agent's execution layer) is named here, because store.mjs does not
 * export it - the design note in the task report names that gap.
 */
export const SCHEMA_EXAMPLE = {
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
    forecast: 'the shape is readable before the work starts',
    falsification: 'a field changes without a new schema call',
  }],
  trace: [{ requirementId: 'FR-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'task-1', role: 'backend', at: '2026-01-01T00:00:00.000Z', evidence: [] }] }],
  decisions: [{ id: 'DEC-1', decision: 'The schema is derived, not copied.', rationale: 'one owner of the shape', alternatives: ['a hardcoded list - rejected because it drifts'], requirementIds: ['FR-1'], forecast: 'one call names every field', falsification: 'a field is accepted by the write and missing from the answer' }],
}
/**
 * The agent's execution layer, IMPORTED FROM THE STORE'S OWN MASK, not restated: the record fields a
 * patch may carry outside the owner's semantic surface (PATCHABLE minus SEMANTIC_FIELDS - `trace`)
 * plus the human layer, which is an input ({human}) rather than a patch key; the requirement keys
 * the mask lets an agent name. A change to the mask in store.mjs moves this list by itself.
 */
export const AGENT_WRITABLE = {
  record: [...PATCHABLE].filter((key) => !SEMANTIC_FIELDS.includes(key)).concat('human'),
  requirement: [...AGENT_REQUIREMENT_KEYS],
  decision: [...AGENT_DECISION_KEYS],
  inputs: ['proofRuns', 'human'],
}

export const SCHEMA_POISONS = [{ poisoned: true }, 'POISON', 12345, [1, 2], true]
/** The keys `validateStrict` POLICES at `path`: poison the value and keep the keys it complains about. */
export function policedKeys(record, path) {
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
export function policedRequirementKeys(normalized) {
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
  const recordKeys = policedKeys(normalized, '').filter((key) => !AGENT_WRITABLE.record.includes(key) && key !== 'requirements' && key !== 'decisions')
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
      architectWritable: ARCHITECT_PLAN_FIELDS,
      note: 'a record-level unknown key in a patch is refused as unknown_field; an unknown key inside a requirement row is refused as unknown_key by validateStrict; the owner-only fields above are refused to an agent with owner_only_field, except that the architect role may write the plan fields listed in architectWritable',
    },
    example: SCHEMA_EXAMPLE,
  }
}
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
export function syncRoleSurfaceFor(ctx, tools, config, cache) {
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

