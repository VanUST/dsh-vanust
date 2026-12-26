/**
 * PURPOSE
 *   Give one role a model route of its own, and a fallback for a machine that cannot serve that
 *   route. The deployment's default model is a single choice, so a role that must run on an
 *   expensive model (the system designer) had to be re-routed by hand in every session, and an
 *   unavailable provider or an exhausted subscription took the whole turn down with it. This
 *   plugin holds the rule: before a session's first request it selects the route the machine can
 *   actually serve (the rule's primary when its provider has a credential record, the fallback
 *   when it does not); a failure reported later records the fallback for the next turn.
 *
 * WHY THE ROUTE IS CHOSEN BEFORE THE REQUEST
 *   - `agent/created` is the only point before step preparation where `agent.model.select()`
 *     changes the FIRST request. A selection made at `agent/pre-step` lands on the next step,
 *     and a route rewritten on `agent/request` throws inside the turn: dsh freezes the step's
 *     route and rejects a different one ("use agent.model.select() before step preparation").
 *   - `agent/request-error` cannot switch the failed step: the agent loop retries with the step's
 *     FIXED `decision.selection` (measured 2026-12-01: a delegated ARCHITECT child re-attempted
 *     openai-codex after this listener selected deepseek-flash, and 10 ms later the turn ended
 *     PI_AI_ERROR with no second request/header). The listener therefore records the selection for
 *     the NEXT turn and returns `next()`; a provider that cannot serve anything is caught before
 *     the first request instead.
 *
 * INPUTS
 *   Config (all optional):
 *     blockCodexFast     refuse accelerated ChatGPT Codex requests before dispatch, for every role.
 *     roles              map of preset id -> { provider, model, reasoningEffort?, fallback? }.
 *                        `fallback` has the same shape; a role without a fallback never switches.
 *     quotaCodes         failure codes that mean "this route is out of quota". Default
 *                        ["QUOTA", "ACCOUNT_QUOTA"] — the provider-neutral codes dsh-llm assigns
 *                        through isQuotaExceededError(). RATE_LIMIT is deliberately absent: a
 *                        retry on the same route is the right answer there.
 *     unavailableCodes   failure codes that mean "this route cannot serve the request at all":
 *                        the provider is not configured, or its credential is missing, invalid or
 *                        refused. Default PI_AI_ERROR, MISSING_CREDENTIAL, INVALID_CREDENTIAL,
 *                        AUTH, NO_CREDENTIAL_STORE. A matching failure selects the fallback for
 *                        the next turn, exactly like a quota failure — one switch, logged.
 *
 * OUTPUTS
 *   Route listeners, a `roleModel` service and a `model/selection` event per decision. The service
 *   answers `startRouteFor(preset)` — the route the machine can serve, with `source` and `cause`
 *   — so the delegation tool can start a child on the rule's primary, or on its fallback when the
 *   primary's provider has no credential record; `primaryRouteFor(preset)` stays as the rule as
 *   written. The event records the route in the session log like any other selection the human
 *   makes.
 * KEYWORDS
 *   role model, default route, quota, fallback, agent.model.select, agent/request-error,
 *   gpt-6.2-astra, deepseek-flash
 * BEHAVIOUR ON EDGE CASES
 *   - A session that already sent a request keeps its route: a resumed architect chat must not
 *     jump back to the expensive model because the server restarted.
 *   - A `model/selection` event seen since the plugin loaded wins over the rule: the human's pick
 *     is not undone. A pick made before the plugin loaded and before any request cannot be
 *     distinguished from the deployment default, and the rule applies (the picker writes a
 *     selection, so this is the blank-session case).
 *   - An agent without a session header or without `model.select` is left alone: the plugin
 *     cannot prove which role it is, and a wrong route costs money.
 *   - A preset without a rule keeps the deployment default.
 *   - A DELEGATED CHILD KEEPS THE ROUTE ITS DELEGATION CHOSE, UNLESS THAT ROUTE IS THE RULE'S
 *     UNUSABLE PRIMARY. `delegate_task` resolves the child's route (an explicit provider/model
 *     from the orchestrator, else the role's own route through `startRouteFor`) and passes it
 *     as the child's options; a rule that re-selected here would silently undo the caller's
 *     choice. The one exception is the rule's own primary when its provider has no credential
 *     record: the child was started on it, the first request cannot authenticate, and the
 *     harness retries a failed request with the step's FIXED selection (`decision.selection`
 *     in the agent loop), so a switch at `agent/request-error` cannot rescue the turn - it
 *     only adds a second identical attempt. Measured 2026-12-01 on a delegated ARCHITECT child:
 *     request/header openai-codex, attempt PI_AI_ERROR, model/selection deepseek-flash, attempt
 *     AGAIN openai-codex, no second request/header, turn/end PI_AI_ERROR. The fallback is
 *     therefore chosen BEFORE the first request: `startRouteFor` for a delegation, and this
 *     listener for a root session opened ON the role's preset.
 *   - A fallback at `agent/request-error` still records the selection for the NEXT turn (a
 *     quota exhaustion is not knowable in advance) but returns `next()`: claiming a retry the
 *     harness cannot honour left a log line that said "continues on the fallback" while the
 *     turn died on the old route.
 *   - Only one switch per agent: the second failure after the switch is terminal, so a provider
 *     that fails every route cannot loop the step.
 *   - A switched-off fallback is not selected twice: the switch requires the current route to
 *     differ from the fallback.
 *   - A failure whose code is neither a quota nor an unavailability code is returned to `next()`
 *     untouched, so the harness retry policy and the human's error message keep working.
 *   - The availability probe answers one question: is there a stored credential RECORD for the
 *     pi-ai route (`llm-pi-ai/<provider>`, the key codex-signin writes)? A route authenticated
 *     by an environment key (kimi-coding, deepseek-official) has no record there, so the probe
 *     is used only for a rule whose primary is a record-authenticated provider that declares a
 *     fallback. No credentials service or no answer means "unknown", and the rule keeps its
 *     primary rather than falling back on a guess.
 * ACCEPTS: R-MODEL
 * PROOF: node scripts/role-route-proof.mjs
 */

/** Provider-neutral codes dsh-llm assigns when an account or route has no quota left. */
export const DEFAULT_QUOTA_CODES = ['QUOTA', 'ACCOUNT_QUOTA']

/**
 * Codes that mean "this route cannot serve anything": no provider configuration, or a credential
 * that is absent, invalid or refused. A route with one of these is switched away from, not retried.
 */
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
export const { presetOf } = hostKit

export const DEFAULT_UNAVAILABLE_CODES = ['PI_AI_ERROR', 'MISSING_CREDENTIAL', 'INVALID_CREDENTIAL', 'AUTH', 'NO_CREDENTIAL_STORE']

/** Reasoning levels this harness understands, in ascending cost. */
const EFFORT_ORDER = ['off', 'low', 'medium', 'high', 'xhigh', 'max']

/** A route needs both halves; anything else is a half-rule that would route nobody. */
function routeOf(value) {
  if (value === null || typeof value !== 'object') return null
  const provider = typeof value.provider === 'string' ? value.provider.trim() : ''
  const model = typeof value.model === 'string' ? value.model.trim() : ''
  if (provider === '' || model === '') return null
  const route = { provider, model }
  if (EFFORT_ORDER.includes(value.reasoningEffort)) route.reasoningEffort = value.reasoningEffort
  return route
}

/**
 * Normalize the plugin config into a total policy.
 *
 * @param config - Raw Loader config.
 * @returns `{ roles, quotaCodes, unavailableCodes, droppedRoles }`; an empty `roles` means
 *   the plugin is a no-op.
 */
export function normalizeConfig(config = {}) {
  const source = config.roles !== null && typeof config.roles === 'object' && !Array.isArray(config.roles)
    ? config.roles
    : {}
  const roles = {}
  let droppedRoles = 0
  for (const [preset, value] of Object.entries(source)) {
    if (typeof preset !== 'string' || preset.trim() === '') {
      droppedRoles += 1
      continue
    }
    const primary = routeOf(value)
    if (primary === null) {
      droppedRoles += 1
      continue
    }
    const fallback = routeOf(value.fallback)
    roles[preset.trim()] = fallback === null ? { primary } : { primary, fallback }
  }
  const codes = Array.isArray(config.quotaCodes)
    ? config.quotaCodes.filter((code) => typeof code === 'string' && code.trim() !== '').map((code) => code.trim())
    : []
  const unavailable = Array.isArray(config.unavailableCodes)
    ? config.unavailableCodes.filter((code) => typeof code === 'string' && code.trim() !== '').map((code) => code.trim())
    : []
  return {
    roles,
    quotaCodes: codes.length > 0 ? codes : [...DEFAULT_QUOTA_CODES],
    unavailableCodes: unavailable.length > 0 ? unavailable : [...DEFAULT_UNAVAILABLE_CODES],
    droppedRoles,
    configured: Object.keys(source).length,
  }
}

/** Stable key for one route, used for comparison only. */
const routeKey = (route) => `${route?.provider ?? ''}/${route?.model ?? ''}/${route?.reasoningEffort ?? ''}`

/**
 * Whether the route's provider has a stored credential record, or null when this composition
 * cannot answer.
 *
 * The key is the one the pi-ai adapter resolves an OAuth grant through (`llm-pi-ai/<provider>`),
 * the same record codex-signin writes. A provider authenticated by an environment key has no
 * record here; see BEHAVIOUR ON EDGE CASES for why the probe is only used on a primary that also
 * declares a fallback.
 *
 * @param ctx - Cordis context (for the optional `credentials` service).
 * @param provider - Provider route to probe.
 * @returns true/false, or null when the service is absent or refuses to answer.
 */
export const CREDENTIAL_RECORD_PROVIDERS = new Set(['openai-codex'])
export function credentialRecordApplies(provider) {
  return CREDENTIAL_RECORD_PROVIDERS.has(String(provider ?? ''))
}

export async function providerHasCredential(ctx, provider) {
  let credentials
  try {
    credentials = ctx.get?.('credentials')
  } catch {
    return null
  }
  if (credentials === undefined || credentials === null || typeof credentials.describeRecord !== 'function') return null
  try {
    const record = await credentials.describeRecord(`llm-pi-ai/${provider}`)
    return record?.configured === true
  } catch {
    return null
  }
}

/**
 * The route a freshly created agent should start on, and why.
 *
 * @param ctx - Cordis context (for the preset owner and the credentials service).
 * @param agent - The agent created.
 * @param policy - `normalizeConfig()` output.
 * @param seenSelection - Whether a `model/selection` event was observed for this session.
 * @returns `{ route, cause?, from? }`; route null means "leave the agent alone".
 */
export async function initialRoute(ctx, agent, policy, seenSelection = false, presetOverride) {
  const earlyPreset = typeof presetOverride === 'string' && presetOverride !== '' ? presetOverride : presetOf(agent, ctx)
  // A resumed/sleeping architect session must switch to the owner's current route before its
  // first request. The saved selection may name the previous model; the same session and chat
  // stay in place, only the model changes.
  if (earlyPreset === 'architect') {
    const earlyRule = policy.roles.architect
    if (earlyRule === undefined || typeof agent?.model?.select !== 'function') return { route: null }
    if (earlyRule.fallback !== undefined && credentialRecordApplies(earlyRule.primary.provider) && (await providerHasCredential(ctx, earlyRule.primary.provider)) === false) {
      return { route: earlyRule.fallback, cause: 'provider-unavailable', from: { provider: earlyRule.primary.provider, model: earlyRule.primary.model } }
    }
    return { route: earlyRule.primary }
  }
  if (seenSelection) return { route: null }
  // A delegated child's route belongs to its delegation (see BEHAVIOUR ON EDGE CASES). The
  // delegation resolved it and passed it as the child's options; selecting again here would
  // silently undo an explicit choice. The one exception is handled below: the rule's own
  // primary with no credential record cannot serve the child's first request at all.
  const childHeader = agent?.session?.header
  const child = childHeader?.origin === 'subagent' || (typeof childHeader?.delegationDepth === 'number' && childHeader.delegationDepth > 0)
  const preset = typeof presetOverride === 'string' && presetOverride !== '' ? presetOverride : presetOf(agent, ctx)
  const rule = preset === undefined ? undefined : policy.roles[preset]
  if (rule === undefined) return { route: null }
  if (typeof agent?.model?.select !== 'function') return { route: null }
  if (!child) {
    // A session that already sent a request is resumed, not fresh: its recorded route is history.
    try {
      if (typeof agent.session?.requestHeader === 'function' && agent.session.requestHeader() !== undefined) return { route: null }
    } catch {
      return { route: null }
    }
  }
  // THE FALLBACK IS CHOSEN BEFORE THE FIRST REQUEST. The harness retries a failed request with
  // the step's fixed selection, so a switch at `agent/request-error` cannot save the turn.
  // For a child it replaces only the rule's OWN primary: a route the delegation named explicitly
  // is the caller's choice and stays.
  if (rule.fallback !== undefined && credentialRecordApplies(rule.primary.provider) && (await providerHasCredential(ctx, rule.primary.provider)) === false) {
    let current
    try {
      current = agent.model.current?.()
    } catch {
      current = undefined
    }
    if (!child || (current !== undefined && current !== null && routeKey(current) === routeKey(rule.primary))) {
      return { route: rule.fallback, cause: 'provider-unavailable', from: { provider: rule.primary.provider, model: rule.primary.model } }
    }
  }
  return { route: child ? null : rule.primary }
}

/**
 * Decide what one failed request means for the role's route.
 *
 * @param ctx - Cordis context.
 * @param agent - The agent whose request failed.
 * @param policy - `normalizeConfig()` output.
 * @param failure - The serializable failure facts (`code` is the routing key).
 * @param alreadySwitched - Whether this agent already used its one switch.
 * @returns `{ action: 'switch', route, from, cause, code }` or `{ action: 'ignore', reason }`.
 *   `cause` is 'quota' when the route ran out of quota and 'provider-unavailable' when it
 *   cannot serve anything at all (no provider configuration, no usable credential).
 */
export function fallbackDecision(ctx, agent, policy, failure, alreadySwitched = false) {
  if (alreadySwitched) return { action: 'ignore', reason: 'already-switched' }
  const preset = presetOf(agent, ctx)
  const rule = preset === undefined ? undefined : policy.roles[preset]
  if (rule === undefined) return { action: 'ignore', reason: 'no-rule' }
  if (rule.fallback === undefined) return { action: 'ignore', reason: 'no-fallback' }
  const code = typeof failure?.code === 'string' ? failure.code : ''
  const quota = policy.quotaCodes.includes(code)
  const unavailable = (policy.unavailableCodes ?? DEFAULT_UNAVAILABLE_CODES).includes(code)
  if (!quota && !unavailable) return { action: 'ignore', reason: 'not-fallback-cause' }
  if (typeof agent?.model?.select !== 'function') return { action: 'ignore', reason: 'no-select' }
  let current
  try {
    current = agent.model.current()
  } catch {
    current = undefined
  }
  if (current !== undefined && current !== null && routeKey(current) === routeKey(rule.fallback)) {
    return { action: 'ignore', reason: 'already-fallback' }
  }
  return { action: 'switch', route: rule.fallback, from: current ?? null, cause: quota ? 'quota' : 'provider-unavailable', code }
}

// DSH sends both prepared and one-shot calls through llm/stream. Match only
// routing fields, never message text, tool arguments, or unrelated providers.
const accelerated = /(?:^|[-_:/\s])(?:priority|(?:ultra[-_ ]?)?fast)(?:$|[-_:/\s])/i
function guardCodexSpeed(request, next) {
  if (request.provider !== 'openai-codex') return next()
  // pi-ai uses serviceTier, the Codex wire format uses service_tier. Reject
  // unknown explicit tiers rather than treating a new paid tier as ordinary.
  const tiers = [request.serviceTier, request.service_tier]
  if (tiers.some(t => t != null && !/^(?:default|standard|flex)$/i.test(String(t).trim()))) return deniedCodexSpeed()
  const names = [request.model, request.speed, request.mode, request.reasoningEffort]
  const flags = [request.fast, request.ultrafast, request.fastMode, request.ultrafastMode, request.fast_mode, request.ultrafast_mode]
  if (flags.some(Boolean) || names.some(v => typeof v === 'string' && accelerated.test(v))) return deniedCodexSpeed()
  return next()
}

async function* deniedCodexSpeed() {
  const failure = { code: 'CODEX_SPEED_BLOCKED', message: 'Fast and Ultrafast are disabled on the ChatGPT Codex route. Use standard speed.' }
  yield { type: 'finish', reason: { kind: 'error', failure } }
}

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'role-model'

/**
 * The live-agent registry is injected so a seat committed before the first request can find the
 * agent it belongs to. `ctx.get('agents')` is not reliably readable from a plugin context on this
 * harness; an injected service is, and `agents` is core (mounted by `dsh-agent`).
 */
export const inject = ['agents']

/**
 * Register the request policy independently of the optional per-role defaults.
 *
 * @param ctx - Cordis context.
 * @param config - Raw plugin config; see the file contract.
 */
export function apply(ctx, config = {}) {
  if (config.blockCodexFast === true) ctx.on('llm/stream', guardCodexSpeed, { prepend: true })
  const policy = normalizeConfig(config)
  if (policy.droppedRoles > 0) {
    ctx.logger.warn(`role-model: ignored ${policy.droppedRoles} malformed role rule(s) of ${policy.configured}`)
  }
  if (Object.keys(policy.roles).length === 0) return
  // One line at mount: which role will run on which route, and what it falls back to. A routing
  // rule that silently did nothing is exactly the failure this plugin exists to prevent.
  for (const [preset, rule] of Object.entries(policy.roles)) {
    const fallback = rule.fallback === undefined ? 'no fallback' : `falls back to ${rule.fallback.provider}/${rule.fallback.model}`
    ctx.logger.warn(`role-model: ${preset} runs on ${rule.primary.provider}/${rule.primary.model}, ${fallback}`)
  }

  // THE DELEGATION TOOL ASKS THIS SERVICE FOR THE ROLE'S ROUTE. A child's route has to be in
  // place when the child is created (its first request is prepared from the creation options),
  // and only the caller knows whether the orchestrator named a route. `startRouteFor` answers
  // with the route the machine can actually start on: the rule's primary, or its fallback when
  // the primary's provider has no credential record. `primaryRouteFor` stays for a caller that
  // wants the rule as written. An explicit provider/model from the orchestrator wins in the
  // tool, before either is consulted.
  const provided = ctx.provide?.('roleModel', {
    primaryRouteFor(preset) {
      const rule = typeof preset === 'string' ? policy.roles[preset] : undefined
      return rule === undefined ? null : { ...rule.primary }
    },
    fallbackRouteFor(preset) {
      const rule = typeof preset === 'string' ? policy.roles[preset] : undefined
      return rule === undefined || rule.fallback === undefined ? null : { ...rule.fallback }
    },
    async startRouteFor(preset) {
      const rule = typeof preset === 'string' ? policy.roles[preset] : undefined
      if (rule === undefined) return null
      if (rule.fallback !== undefined && credentialRecordApplies(rule.primary.provider) && (await providerHasCredential(ctx, rule.primary.provider)) === false) {
        ctx.logger.warn(`role-model: ${preset} runs on ${rule.primary.provider}/${rule.primary.model}, which is not usable (no credential record for llm-pi-ai/${rule.primary.provider}); the child starts on the fallback ${rule.fallback.provider}/${rule.fallback.model} [provider-unavailable]`)
        return { ...rule.fallback, source: 'role-fallback', cause: 'provider-unavailable', from: { provider: rule.primary.provider, model: rule.primary.model } }
      }
      return { ...rule.primary, source: 'role-rule' }
    },
  })
  if (provided !== undefined) ctx.effect(() => provided)
  /** Sessions whose model was chosen by the human (a `model/selection` this plugin did not write). */
  const selections = new Set()
  /** The selection this plugin made per session, so its own event is never read back as a human's. */
  const ownSelections = new Map()
  /** Agents that already used their one quota switch. */
  const switched = new WeakSet()

  ctx.on('session/event', (session, event) => {
    if (event?.type !== 'model/selection' || typeof session?.id !== 'string') return
    // READ-BACK GUARD. The plugin's own `select()` appends a `model/selection` event; recording it
    // as the human's choice made the rule refuse to route the same session twice (measured
    // 2026-11-19: a resumed architect chat kept astra only because it was already selected).
    const key = routeKey(event.data ?? {})
    if (ownSelections.get(session.id) === key) return
    selections.add(session.id)
  })

  /** Select the role's route for one agent, once. */
  const applyInitial = async (agent, presetOverride) => {
    try {
      const sessionId = agent?.session?.id
      const decision = await initialRoute(ctx, agent, policy, typeof sessionId === 'string' && selections.has(sessionId), presetOverride)
      if (decision.route === null) return
      agent.model.select(decision.route)
      if (typeof sessionId === 'string') ownSelections.set(sessionId, routeKey(decision.route))
      if (decision.cause !== undefined) {
        const preset = typeof presetOverride === 'string' && presetOverride !== '' ? presetOverride : presetOf(agent, ctx)
        ctx.logger.warn(`role-model: ${preset} runs on ${decision.from?.provider}/${decision.from?.model}, which is not usable (no credential record for llm-pi-ai/${decision.from?.provider}); this session starts on the fallback ${decision.route.provider}/${decision.route.model} [${decision.cause}]`)
      }
    } catch (error) {
      // A route is a preference; a plugin that cannot set it must not break the session.
      ctx.logger.warn(`role-model: could not set the role route (${error instanceof Error ? error.message : String(error)})`)
    }
  }

  // A SEAT COMMITTED BEFORE THE AGENT EXISTS MUST SURVIVE. The Web UI commits the chosen preset
  // as `agent-preset/selected` while the session is still blank, often before any Agent is
  // constructed for it — measured 2026-11-19: the seat arrived first, `agents.get()` returned
  // undefined, and the session then started on the deployment default. The seat is remembered by
  // session id, exactly as the tool-family policy does it, and replayed at creation.
  const seats = new Map()
  ctx.on('agent/created', async ({ agent }) => {
    const sessionId = agent?.session?.id
    await applyInitial(agent, typeof sessionId === 'string' ? seats.get(sessionId) : undefined)
  })
  // THE SEAT ARRIVES LATE. A preset picked on a blank session is committed as
  // `agent-preset/selected` AFTER the agent exists — measured 2026-11-19: a new `architect` chat
  // started on the deployment default because the rule was only read at creation. The selection
  // is the moment the role becomes real, and it is before the first request, so this is where
  // the expensive route is chosen.
  try {
    (typeof ctx.root?.on === 'function' ? ctx.root : ctx).on('session/event', async (session, event) => {
      if (event?.type !== 'agent-preset/selected') return
      const preset = event?.data?.agentPreset
      if (typeof session?.id === 'string' && typeof preset === 'string') seats.set(session.id, preset)
      let live
      try {
        live = ctx.agents?.get?.(session?.id) ?? ctx.get?.('agents')?.get?.(session?.id)
      } catch {
        live = undefined
      }
      await applyInitial(live, preset)
    })
  } catch {
    // A root without the session feed leaves the rule to agent/created.
  }

  ctx.on('agent/request-error', async (payload, next) => {
    const agent = payload?.agent
    let decisive
    try {
      decisive = fallbackDecision(ctx, agent, policy, payload?.failure, switched.has(agent))
    } catch {
      decisive = { action: 'ignore', reason: 'error' }
    }
    if (decisive.action !== 'switch') return next()
    try {
      agent.model.select(decisive.route)
      switched.add(agent)
      const why = decisive.cause === 'quota'
        ? 'has no quota left'
        : `is not usable (${String(payload?.failure?.message ?? 'no provider configuration')})`
      // THE TURN STILL FAILS, AND THE LOG SAYS SO. The agent loop retries a failed request with
      // the step's fixed `decision.selection` (measured 2026-12-01: after this switch the retry
      // re-attempted openai-codex and the turn ended PI_AI_ERROR), so claiming a retry would only
      // add a second identical attempt. The selection recorded here is what the NEXT turn uses.
      ctx.logger.warn(`role-model: ${String(payload?.provider ?? 'the provider')} ${why}; ${agent?.id ?? 'the agent'} is switched to the fallback ${decisive.route.provider}/${decisive.route.model} for its next turn [${decisive.cause}]; the current turn fails with the provider's error`)
      return next()
    } catch (error) {
      ctx.logger.warn(`role-model: the quota fallback could not be selected (${error instanceof Error ? error.message : String(error)})`)
      return next()
    }
  })
}
