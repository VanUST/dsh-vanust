/**
 * PURPOSE
 *   Deliver the project state to a ROOT session: L1 once as the first model-visible message,
 *   then L2 — one aggregated delta — at a turn boundary only when the projection hash changed.
 *   A delegated worker gets nothing; a workspace without `state/views/digest.md` gets nothing.
 *   WHY THE PRE-STEP DECISION AND NOT `agent.inject()` FROM INSIDE THE HOOK
 *   `agent.inject()` is synchronous but it does not deliver into the step that is being
 *   prepared: `preStep` claims the step's batch BEFORE it runs the `agent/pre-step` waterfall
 *   (dsh-agent-loop/lib/index.js:683 then :698), and `inject` routes the message to the
 *   "next-step" inbox with `wakeup = false` (:585-587, :573-577). The harness documents the
 *   consequence: injected context "may miss a request whose pre-step already claimed its batch;
 *   idle drivers leave it pending until follow-up or steering wakes them" (docs/subsystems/core.md
 *   :135-143), and "input inserted after the claim stays pending" (:385). So a delta injected
 *   from inside the hook could never join the turn boundary that asked for it; it sat in the
 *   inbox, and when that turn had no further step it stayed there with no driver wake — the
 *   "delta arrives, then the turn stops" symptom.
 *   The boundary that owns "what enters this step" is the waterfall's decision. The harness's
 *   own pre-step participant uses it (dsh-agent-instructions/lib/index.js:1480-1497: await
 *   next(), then return `{...decision, messages: ...}`), and the loop appends those messages
 *   to the session as `user/message` (dsh-agent-loop/lib/index.js:873-878). This plugin does
 *   the same: it never writes the session from inside the hook, the delta enters the step that
 *   was about to start, and it is still logged as a user/message with `source.kind: state-feed`.
 * INPUTS
 *   Project state projections (hash, digest), agent kind and turn boundaries.
 * OUTPUTS
 *   L1 initial state message for a root session and aggregated L2 deltas when the projection hash changes.
 * KEYWORDS
 *   state feed, L1, L2, delta, root session, projection hash
 * LIFECYCLE
 *   - `agent/created` (root, state present): compose compact L1 (digest, open tasks, snapshot,
 *   pointers), inject once, remember the projection hash. L1 is never edited or repeated. This
 *   handler is not a waterfall and does not gate a step, so `inject` is safe here.
 *   - `agent/pre-step`: await the rest of the waterfall, then return its decision with at most
 *   one message added — L1 prepended if the created hook missed it, otherwise one aggregated
 *   L2 appended after the step's claimed batch, and only when `step === 1`, the turn is new
 *   and the projection hash changed. A second change inside the same turn is not delivered
 *   (the next turn picks the newest hash up).
 *   - Any failure is swallowed: a workspace whose state is unreadable must not break a turn.
 * ACCEPTS: R-PLAN
 * PROOF: none */

import { composeL1, composeL2, readState, stateMessage } from './lib/feed.mjs'
import { watchChildStopped } from './lib/child-stopped.mjs'
import { watchAutoResume } from './lib/auto-resume.mjs'
export const name = '@cc/dsh-state-feed'
export const inject = []

/** Lineage test: a delegated child is not a root, whatever its depth reports. */
export function isRootAgent(agent) {
  const header = agent?.session?.header
  if (header === undefined) return false
  const depth = Number(header.delegationDepth ?? 0)
  if (Number.isFinite(depth) && depth > 0) return false
  if (typeof header.parentSession === 'string' && header.parentSession !== '') return false
  if (header.origin === 'subagent') return false
  return true
}
/**
 * The profile hash the launcher measured immediately before exec (the wrapper exports it).
 * Nothing else is a substitute: a hash read from disk now describes later bytes, not this run.
 */
function loadedProfileHash() {
  const value = String(process.env.DSH_LOADED_PROFILE_HASH ?? '')
  return /^[0-9a-f]{64}$/.test(value) ? value : null
}

/**
 * The plugin composition the LAUNCHER measured before exec (ARCH-DRIFT-2). The wrapper exports
 * DSH_LOADED_PLUGINS as {name: version} from the same kit-update call that produced the profile
 * hash, so the launcher and the installer cannot disagree about what they measure. The process
 * never asks the loader: at application readiness it does not expose the composition.
 *
 * A missing or malformed value is unknown, not an empty list: {plugins: null, pluginsSource:
 * null}. A non-empty object is measured and names its source; an empty object is not written.
 */
function loadedPlugins() {
  const raw = String(process.env.DSH_LOADED_PLUGINS ?? '').trim()
  if (raw === '') return { plugins: null, pluginsSource: null }
  try {
    const value = JSON.parse(raw)
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return { plugins: null, pluginsSource: null }
    const plugins = {}
    for (const name of Object.keys(value).sort()) {
      const version = value[name]
      if (typeof version === 'string' && version.trim() !== '') plugins[name] = version.trim()
    }
    if (Object.keys(plugins).length === 0) return { plugins: null, pluginsSource: null }
    return { plugins, pluginsSource: 'launcher' }
  } catch {
    return { plugins: null, pluginsSource: null }
  }
}

function cwdOf(agent) {
  const cwd = agent?.session?.header?.cwd
  return typeof cwd === 'string' && cwd !== '' ? cwd : undefined
}

/**
 * THE SURFACE THIS PROCESS IS. The harness rewrites `dsh web --port 3080` into
 * `--profile web --port 3080` before the profile composes (bin-CwxESKe-.js:128), so the
 * `cmdlineArgs` service the application sees carries only `['--port','3080']`; selecting on
 * its first token skipped every real server start (D1: PID 129334, profile 45bc3652..., no
 * start event). The surface is read where the harness cannot rewrite it: the profile it
 * booted (`profileContext.name`), then the process argv the shell handed to the binary
 * (`web` is the first positional, or the value after `--profile`). Only the web surface
 * records a run; an unknown surface records nothing.
 */
export function launchedSurface(ctx) {
  const declared = String(process.env.DSH_LAUNCH_SURFACE ?? '').trim()
  if (declared !== '') return declared
  try {
    const name = ctx.get?.('profileContext')?.name
    if (typeof name === 'string' && name.trim() !== '') return name.trim()
  } catch {
    // No profile context: the argv below is the remaining signal.
  }
  const argv = Array.isArray(process.argv) ? process.argv.slice(2) : []
  for (let at = 0; at < argv.length; at += 1) {
    const token = String(argv[at] ?? '')
    if (token === '--profile') {
      at += 1
      continue
    }
    if (token !== '' && !token.startsWith('-')) return token
  }
  return ''
}
/** Bind the feed for the lifetime of one workspace session.
 *
 * @param ctx - host context; needs `on`.
 * @param {object} [config] - `disabled: true` turns the feed off without removing the row.
 */
export function apply(ctx, config = {}) {
  if (config.disabled === true) return
  watchChildStopped(ctx)
  const scanAutoResume = watchAutoResume(ctx, isRootAgent)
  // THE RUN THE SERVER IS. At readiness (never at plugin apply: the tree must be settled) this
  // process records what the LAUNCHER measured before exec into the project journal, through
  // the state core, which stays the journal's only writer: the profile hash and the plugin
  // composition from the same kit-update call. A launch outside the wrapper has neither; the
  // core records null on both fields and the drift answers unknown, never an empty list.
  const recordServerStart = () => {
    try {
      // THE WEB SURFACE IS THE SERVER. A one-shot CLI invocation boots the same profile but
      // does not serve the workspace; recording it would claim a run that never answered.
      // The surface is NOT the rewritten cmdlineArgs: the harness consumed the `web` token
      // into `--profile web`, so that service sees only the flags (D1 VERIFY).
      const surface = launchedSurface(ctx)
      if (surface !== 'web') return
      const core = ctx.get?.('ccProjectState')
      if (core === undefined || core === null || typeof core.open !== 'function') return
      // The launch workspace the launcher recorded; the process directory is the fallback.
      const launchCwd = String(process.env.DSH_LAUNCH_CWD ?? '').trim()
      const requested = launchCwd !== '' ? launchCwd : process.cwd()
      // THE JOURNAL BELONGS TO THE PROJECT. The core owns the three-source answer; a start from
      // /home must not create /home/state/events.jsonl. No source is a named refusal, not a guess.
      const projectRoot = typeof core.projectRoot === 'function' ? core.projectRoot(requested) : requested
      if (projectRoot === null || projectRoot === undefined) {
        ctx.logger?.warn?.('state-feed: journal unavailable: DSH_PROJECT_ROOT, a project ancestor (state/ + profile/) and .dsh-kit-state.json projectRoot all failed; the start event was not recorded')
        return
      }
      const state = core.open(projectRoot)
      if (state === null || state === undefined || typeof state.recordStart !== 'function') return
      Promise.resolve(state.recordStart({
        profileHash: loadedProfileHash(),
        ...loadedPlugins(),
        startedAt: process.env.DSH_LAUNCH_STARTED_AT,
      })).then((result) => {
        if (result !== null && typeof result === 'object' && result.ok === false) {
          ctx.logger?.warn?.('state-feed: could not record the server start: ' + (result.message ?? result.code ?? 'journal_unavailable'))
        }
      }).catch((error) => {
        ctx.logger?.warn?.(`state-feed: could not record the server start: ${error instanceof Error ? error.message : String(error)}`)
      })
    } catch (error) {
      ctx.logger?.warn?.(`state-feed: could not record the server start: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  try {
    const ready = ctx.get?.('appReady')
    if (ready !== undefined && ready !== null && typeof ready.onReady === 'function') ready.onReady(() => { recordServerStart(); scanAutoResume() })
  } catch {
    // A composition without the readiness service is not a server run; drift stays unknown.
  }

  /** session id -> { l1: boolean, hash: string|null, lastTurn: number|null } */
  const seen = new Map()
  const stateOf = (agent) => {
    const id = agent?.session?.id
    if (typeof id !== 'string' || id === '') return null
    if (!seen.has(id)) seen.set(id, { l1: false, hash: null, lastTurn: null })
    return seen.get(id)
  }
  /** L1 at session start. Not a step boundary, so a direct session write is safe here. */
  const deliverL1 = (agent) => {
    try {
      if (!isRootAgent(agent)) return
      const record = stateOf(agent)
      if (record === null || record.l1) return
      const state = readState(cwdOf(agent))
      if (state.ok === false) return
      agent.inject(stateMessage(composeL1(state)))
      record.l1 = true
      record.hash = state.hash
    } catch {
      // A feed that cannot compose must never fail the session.
    }
  }
  /**
   * What this pre-step should add to its decision, decided synchronously so a second step in
   * the same turn cannot compose a second delta. Nothing is written and nothing is delivered
   * here: the caller commits the record only when the decision enters a step.
   *
   * @returns {{l1: string|null, l2: string|null, hash: string, turn: number|null}|null}
   */
  const planStep = (agent, payload) => {
    try {
      if (!isRootAgent(agent)) return null
      const record = stateOf(agent)
      if (record === null) return null
      const turn = typeof payload?.turn === 'number' ? payload.turn : null
      // L1 that missed `agent/created` still arrives first, before the delta.
      const needsL1 = !record.l1
      // The checks come BEFORE the read: a step that cannot produce a message must not pay for
      // reading and hashing the projections. Measured on a real project: readState costs ~2 ms
      // per step, a turn has ~15 steps, so the discarded reads were ~30 ms per turn.
      if (!needsL1) {
        if (payload?.step !== 1) return null
        if (turn !== null && record.lastTurn === turn) return null
      }
      const state = readState(cwdOf(agent))
      if (state.ok === false) return null
      if (needsL1) return { l1: composeL1(state), l2: null, hash: state.hash, turn }
      if (state.hash === record.hash) return null
      return { l1: null, l2: composeL2(state, record.hash), hash: state.hash, turn }
    } catch {
      return null
    }
  }
  ctx.on('agent/created', ({ agent }) => deliverL1(agent))
  // One waterfall participant. It returns through `next()` — the hook is never held open for a
  // session write — and adds its message to the decision that the step will actually enter.
  ctx.on('agent/pre-step', (payload, next) => {
    const agent = payload?.agent
    const claimed = Array.isArray(payload?.messages) ? payload.messages : []
    const plan = planStep(agent, payload)
    const decision = next()
    if (plan === null || (plan.l1 === null && plan.l2 === null)) return decision
    return Promise.resolve(decision).then(
      (result) => {
        if (result?.kind !== 'enter') return result
        try {
          const record = stateOf(agent)
          if (record === null) return result
          const messages = [...result.messages]
          if (plan.l2 !== null) {
            const lastClaimed = messages.findLastIndex((message) => claimed.includes(message))
            messages.splice(lastClaimed + 1, 0, stateMessage(plan.l2))
          }
          if (plan.l1 !== null) messages.unshift(stateMessage(plan.l1))
          record.l1 = true
          record.hash = plan.hash
          if (plan.turn !== null) record.lastTurn = plan.turn
          return { ...result, messages }
        } catch {
          // Same rule as before: never throw into the step waterfall.
          return result
        }
      },
      (error) => {
        // The waterfall failed for someone else's reason; do not mask it.
        throw error
      },
    )
  }, { prepend: true })
}
export default { name, inject, apply }
