
/**
 * Resolve the route a delegated child runs on.
 *
 * The configured route is the default when nothing is named. The owner lets the
 * orchestrator name any provider/model for any preset: an explicit route is
 * accepted as given, and only a half route (provider without model or the
 * reverse) is refused because it cannot identify one route.
 *
 * @param ctx - Cordis context.
 * @param args - Tool arguments.
 * @param defaults - The configured `{ provider, model }` child route.
 * @returns The route to spawn the child with.
 */
export function childRouteFor(ctx, args, defaults) {
  const provider = typeof args?.provider === 'string' ? args.provider.trim() : ''
  const model = typeof args?.model === 'string' ? args.model.trim() : ''
  if (provider === '' && model === '') return { ...defaults }
  if (provider === '' || model === '') {
    throw new Error('delegate_task: provider and model form one route; supply both or neither')
  }
  return { provider, model }
}

/** Keep the role rule's reasoning effort with its route; a route without one leaves it unset. */
const effortOf = (value) => typeof value?.reasoningEffort === 'string' && value.reasoningEffort.trim() !== '' ? value.reasoningEffort.trim() : ''

/** Providers whose route is OpenAI: a delegation on one of them pays for an availability probe. */
export const OPENAI_ROUTE_PROVIDERS = new Set(['openai-codex', 'openai', 'qwen-plus'])

/** How long one availability probe may take before the route counts as unavailable. */
export const PROBE_TIMEOUT_MS = 5000
export const CODEX_PROBE_TIMEOUT_MS = 30000
export const QWEN_PROBE_TIMEOUT_MS = 60000
export function probeTimeoutFor(route, options) {
  if (Number.isFinite(options?.timeoutMs) && options.timeoutMs > 0) return options.timeoutMs
  if (route?.provider === 'qwen-plus') return QWEN_PROBE_TIMEOUT_MS
  if (route?.provider === 'openai-codex') return CODEX_PROBE_TIMEOUT_MS
  return PROBE_TIMEOUT_MS
}

/** Whether one route starts on an OpenAI provider. */
export function isOpenAiRoute(route) {
  return OPENAI_ROUTE_PROVIDERS.has(route?.provider)
}

/**
 * Ask the model one token, to prove the route the machine is about to use actually answers.
 *
 * A stored grant record is not proof: an expired token or an exhausted subscription passes that
 * check and dies on the child's first request (the 2026-12-01 ARCHITECT failure). The probe is
 * one minimal request with a hard timeout; anything but a normal finish is a failed probe. A
 * composition that does not mount the `llm` service skips the probe — it cannot call any model
 * here, and the delegation must not be refused for the composition's shape.
 *
 * @param ctx - Cordis context.
 * @param route - `{ provider, model }` about to be used.
 * @param options - `{ timeoutMs }` override for the probe budget.
 * @returns `{ ok, skipped?, error? }`.
 */
export async function probeModelRoute(ctx, route, options) {
  if (!isOpenAiRoute(route)) return { ok: true, skipped: true }
  let llm
  try {
    llm = ctx?.get?.('llm')
  } catch {
    llm = undefined
  }
  if (llm === undefined || llm === null || typeof llm.stream !== 'function') {
    return { ok: true, skipped: true, error: 'llm-unmounted' }
  }
  const timeoutMs = probeTimeoutFor(route, options)
  const controller = new AbortController()
  let timer
  const timedOut = new Promise((resolve) => {
    timer = setTimeout(() => {
      try { controller.abort() } catch { /* abort is best effort */ }
      resolve({ ok: false, error: 'probe-timeout', reason: 'timeout', timeoutMs })
    }, timeoutMs)
    if (typeof timer?.unref === 'function') timer.unref()
  })
  const answered = (async () => {
    try {
      const stream = llm.stream({
        provider: route.provider,
        model: route.model,
        messages: [{ role: 'user', content: [{ type: 'text', text: 'ping' }] }],
        maxTokens: 1,
        signal: controller.signal,
      })
      for await (const chunk of stream) {
        if (chunk?.type !== 'finish') continue
        const kind = chunk?.reason?.kind
        if (kind === 'error' || kind === 'aborted') {
          const error = String(chunk?.reason?.failure?.message ?? kind)
          const yes = /auth|unauthor|credential|token|grant|expired|quota|usage limit|signin|login|forbidden|\b401\b|\b403\b/i.test(error)
          return { ok: false, error, reason: yes ? 'auth' : 'error', timeoutMs }
        }
        return { ok: true }
      }
      return { ok: true }
    } catch (error) {
      const message = String(error?.message ?? error)
      const yes = /auth|unauthor|credential|token|grant|expired|quota|usage limit|signin|login|forbidden|\b401\b|\b403\b/i.test(message)
      return { ok: false, error: message, reason: yes ? 'auth' : 'error', timeoutMs }
    }
  })()
  try {
    return await Promise.race([answered, timedOut])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Apply the availability probe to a decided route: an OpenAI route the machine cannot serve is
 * replaced by the configured child route (the deployment's DeepSeek default), and the reason is
 * carried in the result and written to the log. Every other route passes through untouched.
 *
 * @param ctx - Cordis context.
 * @param decided - the route `delegationRoute` chose, with its `source`.
 * @param defaults - the configured `{ provider, model }` child route.
 * @returns The route the child actually starts on.
 */
export async function withProbe(ctx, decided, defaults, preset = '') {
  if (!isOpenAiRoute(decided)) return decided
  const probe = await probeModelRoute(ctx, decided)
  if (probe.ok) return decided
  if (preset === 'architect') {
    let roleModel
    try { roleModel = ctx.get?.('roleModel') } catch { roleModel = undefined }
    const same = (route) => route !== null && route !== undefined && route.provider === decided.provider && route.model === decided.model && (route.reasoningEffort ?? '') === (decided.reasoningEffort ?? '')
    const fallback = roleModel?.fallbackRouteFor?.('architect') ?? null
    const primary = roleModel?.primaryRouteFor?.('architect') ?? null
    const alternate = !same(fallback) ? fallback : (!same(primary) ? primary : null)
    if (alternate !== null && typeof alternate.provider === 'string' && typeof alternate.model === 'string') {
      const alternateProbe = await probeModelRoute(ctx, alternate)
      if (alternateProbe.ok) {
        try { ctx.logger?.warn?.(`orchestrator: architect route ${decided.provider}/${decided.model} failed its probe (${probe.error}); the architect continues on ${alternate.provider}/${alternate.model}`) } catch { /* logging must not fail the turn */ }
        return { provider: alternate.provider, model: alternate.model, ...(typeof alternate.reasoningEffort === 'string' && alternate.reasoningEffort !== '' ? { reasoningEffort: alternate.reasoningEffort } : {}), source: 'role-fallback', cause: 'provider-unavailable', from: { provider: decided.provider, model: decided.model } }
      }
    }
    const error = new Error(`delegate_task: architect_unavailable - the architect route ${decided.provider}/${decided.model} failed its availability probe (${probe.error}); no substitute model or child was started`)
    error.code = 'architect_unavailable'
    throw error
  }
  if (decided.source === 'orchestrator') {
    const why = probe.reason === 'timeout'
      ? `timeout after ${probe.timeoutMs} ms`
      : probe.reason === 'auth'
        ? `authorization failure: ${probe.error}`
        : `probe error: ${probe.error}`
    const error = new Error(`delegate_task: route_unavailable - the explicitly requested route ${decided.provider}/${decided.model} failed its availability probe (${why}); no substitute model or child was started`)
    error.code = 'route_unavailable'
    error.probe = { ok: false, reason: probe.reason, error: probe.error, ...(probe.timeoutMs === undefined ? {} : { timeoutMs: probe.timeoutMs }) }
    throw error
  }
  const fallback = { ...defaults }
  try {
    ctx.logger?.warn?.(`orchestrator: ${decided.provider}/${decided.model} failed its availability probe (${probe.error}); the child starts on ${fallback.provider}/${fallback.model}`)
  } catch {
    // Logging must not take the delegation down.
  }
  return {
    ...fallback,
    source: 'probe-fallback',
    cause: 'provider-unavailable',
    from: { provider: decided.provider, model: decided.model },
  }
}

/**
 * The route a delegation starts its child on, and where the decision came from.
 *
 * An explicit provider/model from the orchestrator WINS: the owner lets the orchestrator
 * choose any model for any preset, so this is the caller's choice, not a suggestion.
 * Without one, the role's own route from `@cc/dsh-role-model` is used — a rule that exists for
 * the role must not be replaced by the configured default, and the child's first request is
 * prepared from these options, before `agent/created` could select anything. A role without a
 * rule keeps the configured default. `source` names which of the four happened so the delegation
 * result carries the reason.
 *
 * THE ROLE'S ROUTE IS THE ONE THE MACHINE CAN START. `startRouteFor` answers the rule's primary
 * when its provider has a credential record and the rule's fallback when it does not; asking for
 * the primary here is what started four ARCHITECT children on `openai-codex/gpt-6.2-sol` with no
 * grant, and the harness could not switch them after the first failed request (the step retries
 * with its fixed selection). `source: 'role-fallback'` with `cause: 'provider-unavailable'`
 * records that decision instead of a failed turn.
 *
 * @param ctx - Cordis context (for the optional `roleModel` service).
 * @param args - delegate_task arguments.
 * @param defaults - the configured `{ provider, model }` child route.
 * @param preset - the preset the child will run.
 * @returns `{ provider, model, source, cause? }` with source 'orchestrator' | 'role-rule' |
 *   'role-fallback' | 'probe-fallback' | 'default'.
 */
export async function delegationRoute(ctx, args, defaults, preset) {
  const provider = typeof args?.provider === 'string' ? args.provider.trim() : ''
  const model = typeof args?.model === 'string' ? args.model.trim() : ''
  const route = childRouteFor(ctx, args, defaults)
  let decided
  // THE ARCHITECT IS ASTRA XHIGH ONLY. The owner's declared route wins over any explicit
  // delegate_task route; no route or no owner rule is a named refusal, not the default model.
  if (preset === 'architect') {
    let roleService
    try { roleService = ctx.get?.('roleModel') } catch { roleService = undefined }
    let ownerRoute = null
    try { ownerRoute = roleService?.primaryRouteFor?.('architect') ?? null } catch { ownerRoute = null }
    if ((ownerRoute === null || ownerRoute === undefined) && typeof roleService?.startRouteFor === 'function') {
      try { ownerRoute = await roleService.startRouteFor('architect') } catch { ownerRoute = null }
    }
    if (ownerRoute === null || ownerRoute === undefined || typeof ownerRoute.provider !== 'string' || typeof ownerRoute.model !== 'string') {
      const error = new Error('delegate_task: architect_unavailable - no owner route is declared for the architect; no substitute model or session was started')
      error.code = 'architect_unavailable'
      throw error
    }
    decided = { provider: ownerRoute.provider, model: ownerRoute.model, ...(effortOf(ownerRoute) === '' ? {} : { reasoningEffort: effortOf(ownerRoute) }), source: ownerRoute.source === 'role-fallback' ? 'role-rule' : (ownerRoute.source ?? 'role-rule') }
  }
  if (decided === undefined && (provider !== '' || model !== '')) {
    decided = { ...route, source: 'orchestrator' }
  } else if (decided === undefined) {
    let roleModel
    try {
      roleModel = ctx.get?.('roleModel')
    } catch {
      roleModel = undefined
    }
    if (typeof roleModel?.startRouteFor === 'function') {
      let started
      try {
        started = await roleModel.startRouteFor(preset)
      } catch {
        started = null
      }
      if (started !== null && typeof started.provider === 'string' && typeof started.model === 'string') {
        decided = {
          provider: started.provider,
          model: started.model,
          ...(effortOf(started) === '' ? {} : { reasoningEffort: effortOf(started) }),
          source: started.source === 'role-fallback' ? 'role-fallback' : 'role-rule',
          ...(started.cause === undefined ? {} : { cause: started.cause }),
        }
      }
    }
    if (decided === undefined) {
      const roleRoute = roleModel?.primaryRouteFor?.(preset) ?? null
      if (roleRoute !== null && typeof roleRoute.provider === 'string' && typeof roleRoute.model === 'string') {
        decided = { provider: roleRoute.provider, model: roleRoute.model, ...(effortOf(roleRoute) === '' ? {} : { reasoningEffort: effortOf(roleRoute) }), source: 'role-rule' }
      }
    }
    if (decided === undefined) decided = { ...route, source: 'default' }
  }
  return await withProbe(ctx, decided, defaults, preset)
}

/**
 * The route a child's recorded REQUEST actually used, from its `request/header` event.
 *
 * THE HEADER IS THE MEASUREMENT. `delegationRoute` decides what to ASK for; what ran is what
 * the harness logged: a provider without `agentOptions` keeps its own route, and
 * `@cc/dsh-role-model` may move a session between requests. The loop logs the full canonical
 * header on `initial`, `resume`, `change` and `series`, and `modelSelection.lastUsed` projects
 * the same `config`; folding this event is the same fact without a second read. An effort the
 * adapter defaulted is not a budget the machine chose, so it stays absent.
 *
 * @param header - `event.data.header` of a `request/header` session event.
 * @returns `{ provider, model, reasoningEffort? }`, or null when the header names no route.
 */
export function measuredRouteOf(header) {
  const config = header?.config
  const defaulted = header?.adapterDefaults?.reasoningEffort === true
  return routeOfSelection({
    provider: config?.provider,
    model: config?.model,
    reasoningEffort: defaulted ? undefined : config?.reasoningEffort,
  })
}

/**
 * The same route shape from the `modelSelection.lastUsed` projection, which already omits an
 * effort the adapter defaulted. Used once right after the link, for a child whose first request
 * beat the link: the event listener cannot have seen a header that preceded it.
 *
 * @param selection - `{ provider, model, reasoningEffort? }` or null.
 * @returns the route, or null when the value names none.
 */
export function routeOfSelection(selection) {
  const provider = typeof selection?.provider === 'string' ? selection.provider.trim() : ''
  const model = typeof selection?.model === 'string' ? selection.model.trim() : ''
  if (provider === '' || model === '') return null
  const effort = typeof selection?.reasoningEffort === 'string' ? selection.reasoningEffort.trim() : ''
  return { provider, model, ...(effort === '' ? {} : { reasoningEffort: effort }) }
}

/**
 * The task a role row is busy with FOR THIS DELEGATION: '' when the recorded session can take the
 * brief, otherwise the task id the row is working.
 *
 * A ROLE'S SESSION IS A SOCKET, NOT A QUEUE. While it is still running ANOTHER task, a second
 * brief delivered to it is executed INSIDE the first task's turn: measured 2026-11-12, a ledger
 * brief landed in the child working the stored band, and neither the timeline nor the interrupt
 * could tell the two apart afterwards.
 *
 * THE SAME TASK IS A CONTINUATION, NOT A SECOND BRIEF. A child that dies without an ending event
 * leaves its role row `active` with `currentTaskId` (measured 2026-12-02: BACKEND 65173473
 * after a restart), and re-delegating that task is the work resuming, not a second brief: the row
 * names this very task, so the socket is free for it. Only another task, or a caller that names
 * no task at all, makes the row busy.
 *
 * @param knownAgent - The role row from the taskboard, if any.
 * @param taskId - The task the delegation is for ('' when the caller names none).
 * @returns The task id the row is busy with, or '' when it is free for this delegation.
 */
export function busyTaskOf(knownAgent, taskId) {
  if (knownAgent === undefined) return ''
  if (knownAgent.status !== 'active') return ''
  const working = typeof knownAgent.currentTaskId === 'string' ? knownAgent.currentTaskId : ''
  if (working === '') return ''
  if (taskId !== '' && working === taskId) return ''
  return working
}

/**
 * Whether a role's existing child session can take this brief. Only the same tool set is
 * safe: a session keeps the composition it was created with, and a brief that promises
 * shell access to a session without one (or the reverse) is a lie the child cannot fix.
 *
 * @param knownAgent - The role row from the taskboard, if any.
 * @param preset - Preset id the delegation is about to use.
 * @param taskId - The task the delegation is for; the same task reuses its own session.
 * @returns True when the recorded session can be messaged instead of starting a new one.
 */
export function canReuseAgent(knownAgent, preset, taskId = '') {
  if (knownAgent === undefined) return false
  if (typeof knownAgent.sessionId !== 'string' || knownAgent.sessionId === '') return false
  if (knownAgent.preset !== preset) return false
  return busyTaskOf(knownAgent, taskId) === ''
}

/**
 * Why a known role's session is not reused, or undefined when it is reused (or absent).
 *
 * @param knownAgent - The role row from the taskboard, if any.
 * @param role - Role name, for the sentence.
 * @param preset - Preset id the delegation is about to use.
 * @param taskId - The task the delegation is for; the same task is a continuation.
 * @returns The note for the delegation result, or undefined.
 */
export function reuseNoteFor(knownAgent, role, preset, taskId = '') {
  if (knownAgent === undefined || canReuseAgent(knownAgent, preset, taskId)) return undefined
  if (typeof knownAgent.sessionId !== 'string' || knownAgent.sessionId === '') return undefined
  const busy = busyTaskOf(knownAgent, taskId)
  if (busy !== '') return `the existing ${role} session is still running task ${busy}; a fresh session was started instead of queueing a second brief into it`
  const previous = typeof knownAgent.preset === 'string' && knownAgent.preset !== '' ? knownAgent.preset : 'pre-preset'
  return `the existing ${role} session was created with the ${previous} composition, not ${preset}`
}

/**
 * Mark a task blocked with the code a taskboard write refused it for.
 *
 * The row is the record of WHY the delegation did not happen; a refusal that leaves no trace
 * makes the next reader start the same work again. Best effort by design: when the refusal
 * was `other_chat` or `not_found`, the block write is refused for the same reason and the
 * row is left exactly as it was.
 *
 * @param taskboard - The taskboard service.
 * @param cwd - Session workspace.
 * @param id - Task id.
 * @param code - The refusal code to record.
 * @param extra - Optional extra taskpatch fields.
 */
export function noteRefusal(taskboard, cwd, id, code, extra = {}) {
  try {
    const current = taskboard.get(cwd, id)
    if (current === undefined) return false
    const patched = taskboard.update(cwd, {
      id,
      expectedRevision: current.revision,
      chatId: current.chatId ?? '',
      patch: {
        status: 'blocked',
        reason: `delegation refused: ${code}`,
        result: { risks: [`delegation refused: ${code}`] },
        ...extra,
      },
    })
    return patched?.ok === true
  } catch {
    return false
  }
}

/**
 * The architect's decision in one Analysis Record, or the refusal that says what to write.
 *
 * DEC-002 says an architectural change is consulted before it starts; until now nothing checked
 * it, so a delegation that declared `architectureImpact` went straight to implementation.
 * The consultation already has a home in the record's schema: `decisions[]` with an id starting
 * `ARCH-`. One such decision covers every delegation of that initiative that declares
 * `architectureImpact` - the rule is one per initiative, not one per task - and an existing record
 * needs no migration: a record without one simply cannot start architectural work until the
 * architect's decision is written. The caller decides when to ask; this function only reads.
 *
 * @param service - The analysis service (`ctx.get('analysis')`), which owns the record.
 * @param cwd - Session workspace.
 * @param initiative - The Analysis Record id the delegation named.
 * @returns `{ok:true, decisionId}` when the decision is there; `{ok:false, code, message}` when
 *   it is not, or when the record cannot be read (the gate that reads the same record has
 *   already answered that case, so an unreadable record is not this check's refusal).
 */
export function architectConsultation(service, cwd, initiative, requirementIds = []) {
  const id = String(initiative ?? '').trim()
  if (id === '' || typeof service?.read !== 'function') return { ok: true, skipped: true }
  let read
  try {
    read = service.read(cwd, { initiative: id })
  } catch {
    return { ok: true, skipped: true }
  }
  if (read?.ok !== true || read.exists !== true || read.record === undefined) return { ok: true, skipped: true }
  // THE DECISION MUST SETTLE THIS DELEGATION'S REQUIREMENT, NOT MERELY WEAR THE PREFIX. An ARCH-
  // decision for another requirement of the same record is a decision about other work.
  const wanted = (Array.isArray(requirementIds) ? requirementIds : []).map((entry) => String(entry).trim()).filter((entry) => entry !== '')
  const decisions = Array.isArray(read.record.decisions) ? read.record.decisions : []
  const decision = decisions.find((entry) => {
    if (typeof entry?.id !== 'string' || !entry.id.trim().toUpperCase().startsWith('ARCH-')) return false
    const named = Array.isArray(entry.requirementIds) ? entry.requirementIds.map((value) => String(value)) : []
    return wanted.some((requirementId) => named.includes(requirementId))
  })
  if (decision !== undefined) return { ok: true, decisionId: decision.id }
  return {
    ok: false,
    code: 'architect_consult_required',
    message: `delegate_task: this change declares architectureImpact and the Analysis Record "${id}" holds no architect decision that names ${wanted.length === 0 ? 'a requirement of this delegation (the delegation names none - pass requirementIds)' : `one of its requirements (${wanted.join(', ')})`}. Record one in its decisions[] with an id starting ARCH- AND requirementIds naming the requirement it settles (analysis_upsert): the decision itself, its rationale, the alternatives it rejects, the components and invariants it keeps, the checks that prove the change, and the rollback path; then delegate again (DEC-002).`,
  }
}

/**
 * Whether this agent is the ROOT of its session tree (policy section + delegate_task).
 *
 * Depth alone is not enough: a subagent child can report `delegationDepth: 0` and still name
 * its parent (`parentSession`) or label itself `origin: 'subagent'` - measured in
 * @cc/dsh-notify's core, and a child that is treated as a root gets a second top to the tree
 * and the delegation tool. The same lineage signals the taskboard uses decide it here.
 *
 * @param agent - The agent a session was created for.
 * @returns True for a root session, false for a delegated child.
 */
export function isRootAgent(agent) {
  const header = agent?.session?.header
  const depth = Number(header?.delegationDepth ?? 0)
  if (Number.isFinite(depth) && depth > 0) return false
  if (typeof header?.parentSession === 'string' && header.parentSession !== '') return false
  if (header?.origin === 'subagent') return false
  return true
}
