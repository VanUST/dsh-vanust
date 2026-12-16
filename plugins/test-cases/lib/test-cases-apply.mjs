import { createTools } from './test-cases-tools.mjs'
import { mirrorCase } from '../mirror.mjs'
import { resolve } from 'node:path'
import { DEFAULT_ROLE_TOOLS, name } from './test-cases-rules.mjs'
import { installCaseGate, presetOf, workingDir } from './test-cases-helpers.mjs'
import { gateForTask } from './test-cases-gate.mjs'
import { requirementVerdictOf, runVerdictOf } from './acceptance.mjs'
import { Refusal, deprecateCase, libraryDir } from './store.mjs'
/**
 * Register the tools.
 *
 * @param ctx - Host context; needs `tools` and (optionally) `systemPrompt`.
 * @param config - See the file contract.
 */
export function apply(ctx, config = {}) {
  // The harness executor when the host mounted it (sandbox, caps, timeout); the runner falls back
  // to its own sh -c when it is absent (tests, a bare profile). The command still comes from the
  // case, never from the caller.
  let shell
  try {
    shell = ctx.get('shell')
  } catch {
    shell = undefined
  }
  // THE PROJECT STATE CORE IS OPTIONAL. With `ccProjectState` mounted every written case is
  // mirrored into state/test/ (found again by caseId) and the projections are regenerated.
  const mirrorQueue = new Map()
  const coreOf = () => {
    try {
      return ctx.get?.('ccProjectState')
    } catch {
      return undefined
    }
  }
  const scheduleMirror = (agent, record) => {
    const core = coreOf()
    if (core === undefined || core === null) return null
    const cwd = workingDir(agent)
    const run = async () => {
      try {
        const result = await mirrorCase(core, { cwd, record })
        const state = typeof core.open === 'function' ? core.open(cwd) : core
        if (typeof state.regenerateViews === 'function') await state.regenerateViews()
        if (result.ok === false) ctx.logger?.warn?.(`test-cases: TEST mirror for ${record.id} failed: ${result.code ?? 'unknown'}`)
        return result
      } catch (error) {
        ctx.logger?.warn?.(`test-cases: TEST mirror for ${record.id} threw: ${error instanceof Error ? error.message : String(error)}`)
        return { ok: false, code: 'mirror_failed' }
      }
    }
    const previous = mirrorQueue.get(cwd) ?? Promise.resolve()
    mirrorQueue.set(cwd, previous.then(run, run))
    return mirrorQueue.get(cwd)
  }
  const waive = async (agent, code, waiver, meta = {}) => {
    const core = coreOf()
    if (core === undefined || core === null || typeof core.journal !== 'function') return
    try {
      const state = typeof core.open === 'function' ? core.open(workingDir(agent)) : core
      await state.journal({ code, reason: String(waiver?.reason ?? ''), by: 'human', ...meta })
    } catch {
      // The waiver is recorded on a best-effort basis; the operation already passed its gate.
    }
  }
  /**
   * The implementer preset of a taskboard row, read through the taskboard service.
   *
   * It is the FALLBACK for `case_gate`: the close gate gets the preset from the same row and
   * passes it in, so the two doors judge the same fact. An inline task is the owner's own work,
   * and the owner is the orchestrator.
   */
  const taskPresetFor = (cwd, taskId) => {
    if (typeof taskId !== 'string' || taskId === '') return undefined
    try {
      const board = ctx.get?.('taskboard')
      const task = typeof board?.get === 'function' ? board.get(cwd, taskId) : undefined
      if (task === null || typeof task !== 'object') return undefined
      if (typeof task.preset === 'string' && task.preset.trim() !== '') return task.preset.trim()
      return task.inline === true || typeof task.role !== 'string' || task.role.trim() === '' ? 'orchestrator' : undefined
    } catch {
      return undefined
    }
  }
  /**
   * The task row behind #taskId, or undefined: `{ preset, caseIds }`.
   *
   * It is the FALLBACK for `case_gate`, so a gate asked by a tool reads the same row the close
   * gate reads - the preset that did the work and the cases the row owns.
   */
  const taskRowFor = (cwd, taskId) => {
    if (typeof taskId !== 'string' || taskId === '') return undefined
    try {
      const board = ctx.get?.('taskboard')
      const task = typeof board?.get === 'function' ? board.get(cwd, taskId) : undefined
      if (task === null || typeof task !== 'object') return undefined
      const preset = typeof task.preset === 'string' && task.preset.trim() !== ''
        ? task.preset.trim()
        : (task.inline === true || typeof task.role !== 'string' || task.role.trim() === '' ? 'orchestrator' : undefined)
      return { preset, ...(Array.isArray(task.caseIds) ? { caseIds: task.caseIds } : {}) }
    } catch {
      return undefined
    }
  }
  /**
   * Attach a recorded case to its task row.
   *
   * A workspace without the taskboard keeps its case (the write already happened) and the answer
   * says it was not linked; the orchestrator can attach it with `task_update { caseIds }`. The
   * update is compare-and-set against the revision just read, and a concurrent writer simply
   * loses this round - the row is still the authority, and the next case_record retries.
   */
  const linkCase = async (agent, taskId, caseId) => {
    const board = ctx.get?.('taskboard')
    if (board === undefined || board === null || typeof board.get !== 'function' || typeof board.update !== 'function') {
      return { ok: false, code: 'taskboard_missing' }
    }
    try {
      const cwd = workingDir(agent)
      const task = board.get(cwd, taskId)
      if (task === null || typeof task !== 'object') return { ok: false, code: 'task_unknown' }
      const existing = Array.isArray(task.caseIds) ? task.caseIds : []
      if (existing.includes(caseId)) return { ok: true, added: false }
      const updated = board.update(cwd, {
        id: taskId,
        expectedRevision: task.revision,
        patch: { caseIds: [...existing, caseId] },
      })
      if (updated === undefined || updated.ok === false) return { ok: false, code: String(updated?.code ?? 'link_refused') }
      return { ok: true, added: true }
    } catch (error) {
      return { ok: false, code: `link_failed: ${error instanceof Error ? error.message : String(error)}` }
    }
  }
  const tools = createTools(config, {
    shell,
    waive,
    mirror: (agent, record) => scheduleMirror(agent, record),
    // The preset the REGISTRATION resolved, so a case records the same preset its tools were
    // granted for; the session header is the fallback inside callerIdentity.
    presetFor: (agent) => presetOf(agent, ctx),
    taskPresetFor,
    taskRowFor,
    linkCase,
  })
  // THE TASKBOARD'S READ. A workspace without this row keeps its legacy close behaviour: the
  // taskboard looks the service up with ctx.get('cases') and skips the gate when it is absent.
  // The presets a case may name as its author or its runner: the same rows the tool policy grants,
  // so a preset added to the policy is a preset the acceptance rule can compare.
  const policy = config.roles !== null && typeof config.roles === 'object' ? config.roles : DEFAULT_ROLE_TOOLS
  const knownPresets = Object.keys(policy)
  const providedCases = ctx.provide('cases', {
    gateForTask: (cwd, taskId, context) => gateForTask(cwd, taskId, { ...config, knownPresets, ...(context ?? {}) }),
    // CT-INDEPENDENCE: the analysis record's door to the ONE provenance rule. It names the exact
    // task, case and run; the implementer is the one the caller recorded, or the taskboard's row
    // for that task when the caller only knows the task.
    runVerdict: (cwd, query = {}) => runVerdictOf(cwd, {
      ...query,
      dir: libraryDir(cwd, config),
      knownPresets,
      implementerPreset: typeof query.implementerPreset === 'string' && query.implementerPreset !== ''
        ? query.implementerPreset
        : taskPresetFor(cwd, query.taskId),
    }),
    requirementVerdict: (cwd, query = {}) => requirementVerdictOf(cwd, { ...query, dir: libraryDir(cwd, config), knownPresets }),
    flushMirror: async (cwd) => { await (mirrorQueue.get(cwd) ?? Promise.resolve()) },
    // THE ANALYSIS RECORD'S DOOR FOR THE CASES A DELETED REQUIREMENT LEAVES BEHIND (W8-T2b).
    // The library is the one writer of docs/cases: it deprecates each case through the SAME store
    // the case_deprecate tool uses - a reason and a history entry, status 'deprecated', never a
    // deletion - and answers with the status it reached. A case that is already closed is reported
    // as already marked, not as a failure.
    orphanCase: (cwd, input = {}) => {
      const caseId = typeof input.caseId === 'string' ? input.caseId.trim() : ''
      const reason = typeof input.reason === 'string' ? input.reason.trim() : ''
      if (caseId === '') return { ok: false, code: 'CASE_ID_REQUIRED', message: 'orphanCase needs the case id the deleted requirement leaves behind' }
      if (reason === '') return { ok: false, code: 'REASON_REQUIRED', message: 'deprecating an orphaned case needs a reason; it goes into the case history' }
      try {
        const { record } = deprecateCase(libraryDir(cwd, config), caseId, { reason, editedBy: 'human' })
        return { ok: true, caseId, status: record.status, revision: record.revision }
      } catch (error) {
        if (error instanceof Refusal && error.code === 'CASE_CLOSED') {
          return { ok: true, caseId, status: 'deprecated', alreadyMarked: true }
        }
        if (error instanceof Refusal) return { ok: false, code: error.code, message: error.message }
        return { ok: false, code: typeof error?.code === 'string' ? error.code : 'orphan_failed', message: String(error?.message ?? error).slice(0, 200) }
      }
    },
  })
  if (typeof ctx.effect === 'function') ctx.effect(() => providedCases)
  const showSection = config.shownInPrompt !== false
  installCaseGate(ctx, { policy, tools, showSection })

  // THE PANEL'S DOOR. The human's panel is not a tool caller, so the same verbs are exposed
  // as one `/test-cases` JSON command. It executes the very same tool objects (and therefore
  // the same schema, CAS and writer); it never edits docs/cases/ itself.
  const COMMANDS = {
    // THE OWNER'S CREATE PATH (MC-2): the panel records a case through the same tool the model
    // uses, so the requirement, the human layer and the schema are the tool's, not a copy.
    record: 'case_record', create: 'case_record',
    list: 'case_list', detail: 'case_get', get: 'case_get', update: 'case_update',
    verify: 'case_verify', run: 'case_run', suite: 'case_suite', gate: 'case_gate',
    deprecate: 'case_deprecate', remove: 'case_remove', drift: 'case_drift',
  }
  ctx.commands.register({
    name: 'test-cases',
    description: 'Read or change the workspace test-case library (used by the Test cases panel).',
    recordInput: false,
    handler: async (invocation) => {
      let op
      try {
        op = JSON.parse(invocation.rawInput)
      } catch {
        return { kind: 'error', text: 'test-cases: expected a JSON operation' }
      }
      const toolName = COMMANDS[op?.op]
      if (toolName === undefined) return { kind: 'error', text: 'test-cases: unknown op (record | list | detail | update | verify | run | suite | gate | deprecate | remove | drift)' }
      const args = { ...op }
      delete args.op
      try {
        const value = await tools[toolName].execute(args, { agent: invocation.agent, actor: 'human' })
        if (value?.ok === false) {
          const current = Number.isInteger(value.currentRevision) ? ` (current rev ${value.currentRevision})` : ''
          return { kind: 'error', text: `test-cases: ${value.code}: ${value.message}${current}` }
        }
        return { kind: 'success', text: JSON.stringify(value) }
      } catch (error) {
        return { kind: 'error', text: `test-cases: ${error?.message ?? error}` }
      }
    },
  })
}
