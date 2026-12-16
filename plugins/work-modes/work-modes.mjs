/**
 * PURPOSE
 *   One deployment policy: a concurrency cap on the `subagent` tool. At most the CONFIGURED
 *   number of
 *   that tool's children (per session, grandchildren included) may be running; a third
 *   call is refused immediately with the two running agents named, and the calling
 *   agent decides what to do. A `workflow` fan-out is deliberately OUTSIDE this cap —
 *   the human chose that limit knowingly — so this is a cap on the delegation tool,
 *   never a ceiling on concurrent work.
 *
 *   The cap is read at a seam the harness already owns: a monotonic `tools.guard()`,
 *   and a guard may only DENY, so no later listener can turn the refusal back into
 *   permission. A denial is materialized by the registry as an error result carrying
 *   the guard's own text.
 *
 * INPUTS
 *   Config (all optional, all with working defaults):
 *     `toolName` — the delegation tool to cap. Default `subagent`.
 *     `limit` — the most children of that tool that may run at once. Default 2. In this
 *       deployment it is the only way the cap is set: a per-project override would be
 *       read from a `specSettings` service at the moment of each call, and no mounted
 *       plugin publishes one. The service is bound with `inject` rather than declared,
 *       because a required dependency would leave this plugin pending - and the cap
 *       ABSENT - wherever nothing publishes it.
 *     `staleAfterMs` — the FALLBACK bound on an entry the agent registry could not
 *       answer for (an out-of-process child, or a composition with no `agents` service).
 *       Default 900000 (15 minutes). It is not the release mechanism: a child this
 *       process can see is released when the registry stops holding it, however long it
 *       ran, so a lost terminal edge can never refuse delegation for the life of the
 *       process and a live child is never dropped for being slow.
 *     `liveChild` — the reconciliation predicate a ledger built directly may supply:
 *       `(childId) => true | false | null`. `true`/`false` are answers from a live
 *       agent registry; `null` (or no predicate at all) means "cannot tell", which
 *       leaves the entry on the age bound. {@link createLedger} is total for a
 *       predicate that throws — a throw is also "cannot tell".
 *   Services: `tools` (DECLARED in {@link inject}, so a composition with no tool
 *   registry leaves this plugin pending rather than silently capping nothing) and
 *   `agents`, read at call time through {@link liveChildProbe} and nowhere required, so
 *   a composition without an agent registry loses only the exact release and keeps the
 *   age-bounded fallback. `agents` is never read with `ctx.get` while `apply` runs, so
 *   a composition that mounts it on a later turn still gets the registration.
 *
 * OUTPUTS
 *   Registers: one monotonic tool guard and three event listeners (`subagent/start`,
 *   `subagent/end`, `tools/result`). Each registration lives in the `ctx.effect` scope
 *   of the service it uses, so a reload or a replaced service disposes the old
 *   registration instead of colliding with it.
 *   Never throws during event dispatch: a guard that cannot attribute a call lets it
 *   through rather than refusing unrelated work.
 * KEYWORDS
 *   subagent concurrency, delegation cap, monotonic guard, session state
 * BEHAVIOUR ON EDGE CASES
 *   - `limit` below 1: treated as 1, because a cap of zero would make the tool
 *     permanently unusable and is not a policy anyone can want; the configuration is
 *     reported on stderr once.
 *   - A tool call with no `callId` and no agent: the guard lets it through. A refusal
 *     the plugin cannot attribute to a session would refuse unrelated work.
 *   - A `subagent/start` with no recorded admission (a child established outside the
 *     delegation tool): it is counted, rooted at its parent's root when that parent is
 *     known, so the cap still sees it, and it is attributed to itself otherwise.
 *   - Two admissions and one start: the earliest unmatched admission is consumed, which
 *     is the only correlation the event vocabulary supports (the start edge carries the
 *     child id and no parent).
 *   - No tool registry mounted: the plugin stays pending, so the cap is absent rather
 *     than silently installed against a registry that does not exist.
 *   - An unknown reading of `exec.agent.session.header.parentSession`: treated as no
 *     parent, which makes the session its own root.
 *   - A start edge whose child session the `agents` service cannot resolve (an
 *     out-of-process provider): the delegating session is inferred from the oldest
 *     unmatched admission, which is exact when one session delegates at a time and
 *     can cross-attribute when two do. The same child is also UNRECONCILABLE, so its
 *     slot is released by `staleAfterMs` and not by a liveness read.
 *   - A child that never ends: its slot is released as soon as the agent registry
 *     stops holding it, because liveness is read from the registry rather than
 *     inferred from an edge or a clock. A child that runs longer than `staleAfterMs`
 *     therefore KEEPS its slot instead of silently freeing capacity the cap claims to
 *     bound.
 *   - A child the registry holds forever (a resident continuable child, or one the
 *     harness never disposes): its slot is held for as long as it is held. That is the
 *     fail-closed direction and it is deliberate — the alternative is the age bound
 *     silently counting a child that still exists as gone. The delegation is refused,
 *     not lost, and the refusal names the child holding the slot.
 *   - `staleAfterMs` therefore governs only an entry no registry answered for: an
 *     out-of-process child, a composition with no `agents` service, or a probe that
 *     threw. Those are the entries a lost terminal edge can still strand.
 *   - A delegation the guard admitted whose tool call then FAILED: the admission is
 *     settled on that call's failed result, because the call provably spawned no child
 *     the caller can reach. A successful result is not used this way — for a background
 *     or continuable delegation it arrives as soon as the child is established — so
 *     `staleAfterMs` no longer bounds a slot held by a call that never created anything.
 * ACCEPTS: NONE
 * PROOF: none
 */

import {
  DEFAULT_TOOL_NAME,
  createLedger,
  refusalFor,
  usableLimit,
  parentSessionOf,
  liveChildProbe,
} from './lib/ledger.mjs'

export {
  name,
  inject,
  DEFAULT_TOOL_NAME,
  DEFAULT_LIMIT,
  DEFAULT_STALE_AFTER_MS,
  sessionOf,
  headerParentOf,
  createLedger,
  refusalText,
  refusalFor,
  parentSessionOf,
  liveChildProbe,
} from './lib/ledger.mjs'


/**
 * Install the delegation cap.
 *
 * @param ctx - Cordis context; `tools` is present because `inject` names it.
 * @param config - Resolved plugin configuration; see the module header.
 * @returns Nothing; every registration is made through an effect scope owned by the fibre
 *   that supplies the service it uses, so a reload or a replaced service disposes the old
 *   registration instead of colliding with it.
 */
export function apply(ctx, config = {}) {
  const toolName = typeof config.toolName === 'string' && config.toolName.length > 0 ? config.toolName : DEFAULT_TOOL_NAME
  // The liveness probe is bound to the `agents` service LAZILY: this plugin does not
  // depend on an agent registry, so a composition without one must still load. `ctx.get`
  // is therefore called at sweep time, and such a composition gets `null` — the age
  // bound — rather than an error or a false release.
  const liveChild = (childId) => {
    const probe = liveChildProbe(ctx.get('agents'))
    return probe === null ? null : probe(childId)
  }
  const ledger = createLedger({ limit: usableLimit(config), staleAfterMs: config.staleAfterMs, liveChild })
  // ── the per-project cap ───────────────────────────────────────────────────
  // A per-project cap would be read from a `specSettings` service - never parsed here, so
  // the publisher stays the one implementation of scope precedence. Nothing in this
  // deployment publishes that service, so this path is inert and `config.limit` is the
  // cap. The service is OPTIONAL and bound through `inject` rather than declared in this
  // plugin's own `inject` list: a required dependency would leave this plugin pending, and
  // therefore the cap ABSENT, wherever nothing publishes it. That is the same rule the
  // `agents` service is read under.
  let settingsService = null
  ctx.inject(['specSettings'], (scope) => {
    settingsService = scope.specSettings ?? null
  })
  /**
   * The cap configured for one session, or null when nothing configures it.
   *
   * @param sessionId - The root session the delegation counts against.
   * @returns A whole number of one or more, or null.
   */
  const limitFor = (sessionId) => {
    let service = settingsService
    if (service === null) {
      try {
        service = ctx.get('specSettings') ?? null
      } catch {
        service = null
      }
    }
    if (service === null || typeof service.forWorkspace !== 'function') return null
    const agents = ctx.get('agents')
    if (agents === undefined || agents === null || typeof agents.get !== 'function') return null
    let cwd = null
    try {
      cwd = agents.get(sessionId)?.session?.header?.cwd ?? null
    } catch {
      cwd = null
    }
    if (typeof cwd !== 'string' || cwd.length === 0) return null
    const settings = service.forWorkspace(cwd)
    const cap = settings?.['subagent-cap']
    return Number.isFinite(cap) && cap >= 1 ? Math.floor(cap) : null
  }
  // ── the concurrency cap ───────────────────────────────────────────────────
  // A monotonic guard, not a pre-execute listener: a guard may only deny, so no
  // listener ordering can turn the refusal back into permission. The tool registry
  // materializes the returned string as an error result the caller reads.
  //
  // The registry is REQUESTED, never read opportunistically. Measured in this
  // deployment's own web composition: while `apply` runs, `ctx.get('tools')` is
  // undefined — the loader activates the tool registry on a later turn — so an
  // opportunistic read here silently installed no guard at all while the plugin's
  // fibre still reported ACTIVE, and no activation diagnostic could see it.
  ctx.inject(['tools'], (scope) => {
    scope.effect(
      () => scope.tools.guard((exec) => refusalFor(ledger, exec, toolName, limitFor)),
      'work-modes: the subagent concurrency guard',
    )
    // The release for a call whose child never existed. The guard ADMITS a delegation
    // before the body runs, and the real tool throws before publishing any run for the
    // failures a model can actually cause — a route outside the session's allowed set, an
    // unavailable service, a cancelled call. Nothing then consumes that admission, so
    // without this listener it is counted until `staleAfterMs` and the cap refuses work
    // no child is running. Only a FAILED result releases: a successful background or
    // continuable delegation returns as soon as the child is established, so releasing on
    // success would free the slot the moment the child started working, which is the
    // opposite of a cap. A call the guard itself refused was never admitted, so settling
    // it is a no-op.
    scope.effect(
      () => scope.on('tools/result', (exec, result) => {
        if (exec?.name !== toolName) return
        if (result?.isError !== true) return
        ledger.settleCall(exec.callId)
      }),
      'work-modes: release the admission of a call that failed before any child existed',
    )
  })

  // The start edge is the only announcement that a child exists. It is a CONTAINED
  // emit (a throwing listener is logged, never propagated — measured), so this
  // listener records and never vetoes; the guard is where a veto lives.
  ctx.effect(() => ctx.on('subagent/start', (info) => {
    // `agents` is reached at CALL time, not at apply time, so a composition that mounts
    // no agent registry loses only the exact attribution and the liveness release, and
    // keeps the age-bounded fallback.
    ledger.start(info?.runId, info?.id, parentSessionOf(ctx.get('agents'), info?.id))
  }))
  // The terminal edge is recorded but not relied on: measured, a provider that settles
  // its result does not necessarily produce the end edge. It is a fast release, not the
  // mechanism — the slot is released by the agent registry no longer holding the child,
  // and by the age bound only for a child this process cannot see.
  ctx.effect(() => ctx.on('subagent/end', (info) => {
    ledger.end(info?.runId)
  }))
  // A settled SUCCESSFUL tool result is deliberately NOT used to release the slot.
  // Measured while building this: for a background or continuable delegation the tool
  // returns as soon as the child is established, so releasing on success would free the
  // slot the moment the child started working — the opposite of a concurrency cap. The
  // slot a call holds is released by the child's start edge consuming it, by a terminal
  // edge, by the agent registry no longer holding the child, or — for an entry no
  // registry answered for — by the age bound. A FAILED result is the one exception and
  // is handled at the guard's own scope above, because that call provably has no child.

}


