/**
 * PURPOSE
 *   Give each agent preset only the tool FAMILIES its job needs, by removing the rest
 *   from that agent's own view before the first request is derived.
 *
 * WHY THIS IS A HOST PLUGIN, NOT A PRESET ROW
 *   MCP tools are registered once, at the host, by the bridge (`@deepseek-ai/dsh-mcp-client`
 *   rows in the home patch layer) — a `mcp__godot__*` tool exists before any preset is
 *   chosen, and a preset cannot unregister a host tool. What an agent CAN do is
 *   `agent.ctx.tools.restrict({ deny })` (`dsh-tools` "Restrict global tools for the
 *   calling agent scope"), which the registry applies per agent scope and re-derives the
 *   visible schema set from, so a denied family leaves the request header instead of only
 *   being refused at call time. One host row therefore serves every preset, and the policy
 *   is config.
 *
 * WHY IT MATTERS (measured on a real child, 2026-11-13)
 *   A BACKEND child was offered 107 tools totalling 114,989 bytes of JSON schema:
 *   `mcp__godot__*` 30 tools / 60,679 B (52.8%), `mcp__playwright__*` 24 / 16,280 B (14.2%),
 *   `hindsight_*` 8 / 6,375 B (5.5%), every kit tool together ~20%. Two thirds of the
 *   per-step prefix that a role never uses is the largest context item this deployment
 *   controls, and it is re-sent every step.
 *
 * INPUTS
 *   Config:
 *     families      { [presetId]: { deny?: [patterns], projectDeny?: [patterns],
 *                                    allow?: [patterns] } }.
 *                   A pattern is an exact tool name or a family prefix ending in `*`.
 *                   `deny` is denied for that preset everywhere.
 *                   `projectDeny` is denied unless the session's cwd holds the marker
 *                   declared for that family in `projectMarkers`: a bridge that drives a
 *                   PROJECT is a capability only where that project is. Without this,
 *                   "the backend role may use the Godot tools" would put an editor bridge
 *                   in every repository the role ever opens.
 *                   Everything is expanded against the tool names the agent can actually
 *                   see and passed to `tools.restrict`; `allow` is forwarded unchanged.
 *                   A preset that is absent (and a session with NO preset, i.e. the
 *                   hands-on `standard` composition) keeps its full surface: a new role
 *                   must not lose tools because nobody wrote a row for it yet.
 *     projectMarkers { [pattern]: markerFile } — which families are project bridges and
 *                   what file marks that project.
 *     disabled      true to load the row and restrict nothing (a one-line rollback).
 *
 * OUTPUTS
 *   An `agent/created` listener PLUS an `agent/pre-step` listener that re-reads the preset on
 *   every step. The preset comes from the `agentPresets` projection
 *   (`presetForSession(agent.session)`, the authority for a selection made AFTER the session
 *   exists) and falls back to `agent.session.header.agentPreset` (the value the session was
 *   created with). For a preset with an effective policy it calls
 *   `agent.ctx.tools.restrict({ deny })` before the first request header exists and logs the
 *   preset, the denied families, the removed tool count and the schema bytes that leave the
 *   prefix. On a preset CHANGE it lifts the previous restriction (the disposer returned by
 *   `restrict`) and installs the new one, so the earlier preset's denies are not left in
 *   force: `dsh-tools` intersects restrictions, so stacking two calls would keep both.
 *   A `toolFamilies` service (`ctx.provide`, optional for the consumer) publishes the policy
 *   facts: the preset in force for a session and the patterns that actually removed tools
 *   from one agent, so a prompt owner states the session's real tool set instead of a literal.
 *   No tool, no prompt section, no session event.
 * KEYWORDS
 *   preset, tool family, MCP, tools.restrict, context economy, godot, playwright, role surface
 * BEHAVIOUR ON EDGE CASES
 *   - No `families` config: every preset keeps its surface (a no-op row).
 *   - A pattern that matches no visible tool: logged, never thrown. An MCP server that is
 *     down, or a renamed tool, must not break a boot or a chat.
 *   - The restriction is applied at creation only. Restricting after a turn would rewrite
 *     the prefix mid-session and re-bill it, which is the failure this exists to avoid.
 *   - Hindsight is never in a policy row: a memory tool a child can call is a capability,
 *     not a family of the role's job.
 *   - A context without a scoped tools registry (a bare headless assembly) is skipped; this
 *     is a context-economy measure, never a permission boundary.
 * ACCEPTS: R-HOST
 * PROOF: node scripts/tool-families-proof.mjs
 */

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { defineTool, projectToolSchema } from '@deepseek-ai/dsh-tools'
import { matches, normalizeConfig, decide, restrictableNames, removedBytes } from './lib/policy.mjs'
import { SDK_REPLY_LIMIT, SDK_TOOL, inModule, mcpServerOf, moduleOf } from './lib/sdk.mjs'
import { createSdkSync } from './lib/sync-sdk.mjs'
/**
 * The tools registry is the only service this row touches.
 *
 * WHY THE HOST VIEW, NOT THE AGENT'S: the names of the families are needed to turn a pattern
 * into the exact tool names `tools.restrict` accepts, and an agent-scoped `tools.schemas()` at
 * `agent/created` is not guaranteed to expose host-plane (MCP) tools yet — measured on a second
 * server 2026-11-13: the policy resolved to an empty deny list and the header kept all 24
 * `mcp__playwright__*` schemas. The plugin's own context is the host plane, which is where the
 * bridge registers them, so the snapshot is taken there and `restrict` is still called through
 * `agent.ctx` (it refuses a context-global restriction by design).
 */
export const inject = ['tools', 'systemPrompt']

export { matches, normalizeConfig, decide, describeRemoved, removedBytes } from './lib/policy.mjs'
export { sdkHeader } from './lib/sdk.mjs'

/**
 * The on-demand declaration tool.
 *
 * It renders through the PTC package's own `renderToolsSdk`/`renderToolsSdkPy`, so the
 * answer is the declaration the prompt used to carry — not a retelling. The visible set is
 * the agent's own (after `tools.restrict`), so a project without the godot marker sees no
 * `mcp__godot__*` module at all.
 */
const SDK_TOOL_DEFINITION = defineTool({
  name: SDK_TOOL,
  description:
    'Exact SDK declarations for the tools visible in this session, fetched on demand instead of being printed in the system prompt. Call it from inside a run_code program before writing code against an unfamiliar tool: pass one module, one MCP server or a few exact names. Returns the real ToolArgsMap/ToolOutputMap code block, not a summary; a selection whose reply would exceed 64000 B is refused with what to choose instead.',
  parameters: {
    names: { type: 'array', items: { type: 'string' }, description: 'Exact tool names, for example read, grep, task_get.' },
    module: { type: 'string', description: 'One module from the prompt header, for example task, bash or outline.' },
    server: { type: 'string', description: 'One MCP server from the prompt header, for example godot or playwright.' },
  },
  output: {
    schema: { type: 'string' },
    render: (_args, value) => [{ type: 'text', text: String(value) }],
  },
  async execute(args, exec) {
    let visible = []
    try {
      const view = exec?.toolSet?.view?.(exec?.agent)
      visible = view === undefined
        ? (exec?.agent?.ctx?.tools?.definitions?.(exec.agent) ?? [])
        : [...view.values()]
    } catch {
      visible = []
    }
    const requested = Array.isArray(args?.names) ? args.names.filter((name) => typeof name === 'string') : []
    const module = typeof args?.module === 'string' ? args.module.trim().replace(/\*+$/, '') : ''
    const server = typeof args?.server === 'string'
      ? args.server.trim().replace(/^mcp__/, '').replace(/_+$/, '')
      : ''
    const modulesOf = () => [...new Set(visible.filter((definition) => mcpServerOf(definition?.name) === null).map((definition) => moduleOf(definition?.name)))].sort()
    const serversOf = () => [...new Set(visible.map((definition) => mcpServerOf(definition?.name)).filter((name) => name !== null))].sort()
    const choices = () =>
      `module '<one of: ${modulesOf().join(', ') || '(none)'}>' or server '<one of: ${serversOf().join(', ') || '(none)'}>'`
    let selected
    if (requested.length > 0) selected = visible.filter((definition) => requested.includes(definition?.name))
    else if (module !== '') selected = visible.filter((definition) => mcpServerOf(definition?.name) === null && inModule(definition?.name, module))
    else if (server !== '') selected = visible.filter((definition) => mcpServerOf(definition?.name) === server)
    else return `Specify what to declare: ${choices()}, or names: [...].`
    if (selected.length === 0) {
      return `Nothing matched. Visible modules: ${modulesOf().join(', ') || '(none)'}. Visible MCP servers: ${serversOf().join(', ') || '(none)'}.`
    }
    const { renderToolsSdk, renderToolsSdkPy } = await import('@deepseek-ai/dsh-tool-executor-ptc')
    const runtime = exec?.agent?.ctx?.get?.('ptcRuntime')
    const render = runtime?.language === 'python' ? renderToolsSdkPy : renderToolsSdk
    const schemas = selected.map((definition) => ({
      ...projectToolSchema(definition, false),
      output: definition?.output?.schema ?? {},
    }))
    const rendered = render(schemas, runtime?.programFormat)
    // TS keeps only its declaration block; Python keeps its runtime notes.
    const text = runtime?.language === 'python' ? rendered : rendered.slice(Math.max(0, rendered.indexOf('```ts')))
    const bytes = Buffer.byteLength(String(text), 'utf8')
    if (bytes > SDK_REPLY_LIMIT) {
      return `That selection is ${bytes} B of declarations, over the ${SDK_REPLY_LIMIT} B limit for one reply. Ask for one module or one MCP server instead — ${choices()} — or fewer names.`
    }
    return text
  },
})

/**
 * Bind the policy for the lifetime of `ctx`.
 *
 * @param ctx - host context; needs `on` (and optionally `logger`).
 * @param config - see INPUTS.
 */
export function apply(ctx, config = {}) {
  const resolved = normalizeConfig(config)
  if (resolved.disabled) {
    try {
      ctx.logger?.info?.('tool-families: disabled by config; every preset keeps its full surface')
    } catch {
      // A logger that throws must not fail the boot.
    }
    return
  }
  const presets = Object.keys(resolved.families)
  if (presets.length === 0) return

  const debug = process.env.TOOL_FAMILIES_DEBUG === '1'
  /**
   * The policy IN FORCE on each agent: `{ preset, dispose }`.
   *
   * A WeakMap rather than a "settled" flag, because the preset can change after the agent
   * exists (the preset seat on an empty session): the map says which preset's restriction is
   * installed, so a different preset is a recompute and not a second, intersecting filter.
   */
  const applied = new WeakMap()

  /**
   * Presets selected on a session that has no agent yet (a blank session being set up).
   *
   * The choice is committed as `agent-preset/selected` BEFORE the first message exists — that
   * is the only moment early enough to restrict before the first request header is derived.
   * The projection cannot answer at `agent/created` (measured on a second server 2026-11-17:
   * `presetForSession` returned nothing there, so the row fell back to the creation header and
   * the FIRST request kept all 24 `mcp__playwright__*` tools; the restriction only reached the
   * second request). Keyed by session id, dropped once the agent has been seen.
   */
  const pending = new Map()
  const remember = (sessionId, preset) => {
    if (typeof sessionId === 'string' && typeof preset === 'string' && preset.trim() !== '') pending.set(sessionId, preset)
  }

  /**
   * The preset in force for an agent, read from the authority rather than the creation header.
   *
   * `agent.session.header.agentPreset` is only the value the session was CREATED with: a
   * selection made afterwards is committed as an `agent-preset/selected` event and reaches the
   * agent through the registry's `agentPreset` projection
   * (`dsh-agent-preset-registry/lib/index.js`, `presetForSession(session)`). Reading the header
   * alone kept the first preset's policy forever — measured on a second server 2026-11-17: a
   * session created under `orchestrator` and switched to `backend` still received all 24
   * `mcp__playwright__*` tools that the backend row denies.
   *
   * @returns the preset id, or undefined when the agent has none (the `standard` composition).
   */
  const resolvePreset = (agent) => {
    try {
      const fromProjection = ctx.get?.('agentPresets')?.presetForSession?.(agent?.session)
      if (typeof fromProjection === 'string' && fromProjection.trim() !== '') return fromProjection
    } catch {
      // A projection that is not mounted (a bare headless assembly) falls through to the header.
    }
    const selected = pending.get(agent?.session?.id)
    if (selected !== undefined) return selected
    const fromHeader = agent?.session?.header?.agentPreset
    return typeof fromHeader === 'string' && fromHeader.trim() !== '' ? fromHeader : undefined
  }

  /**
   * Bring one agent's restriction in line with its CURRENT preset.
   *
   * ORDERING IS THE WHOLE PROBLEM. The bridge registers MCP tools on the host plane, and the
   * agent's visible set is derived when a request is built. An `agent/created` call is the
   * earliest moment, but it is not guaranteed to be AFTER the bridge populated the global layer
   * (and `tools.restrict` validates every name against `restrictableNames`, so an unknown name
   * throws instead of being ignored). This runs at `agent/created` and on EVERY
   * `agent/pre-step` — before the request header of that step exists — so a preset selected
   * after creation, a pattern that matched nothing yet, or a changed global tool surface is
   * recomputed; the tool-surface fingerprint is stored beside the preset in `applied`.
   *
   * REPLACE, DO NOT STACK: `dsh-tools` intersects restrictions ("Restrictions intersect;
   * scoped registrations remain visible"), so a second `restrict` keeps the first preset's
   * denies. The disposer returned by the first call is kept and lifted before the new list
   * is installed.
   *
   * @returns true when the agent's restriction matches its preset (installed, lifted, or out
   *   of policy), false when the attempt has to be retried on the next step.
   */
  const applyTo = (agent, when, presetOverride) => {
    const preset = presetOverride ?? resolvePreset(agent)
    const current = applied.get(agent)
    const cwd = agent?.session?.header?.cwd
    const tools = agent?.ctx?.tools
    const policyEntry = resolved.disabled ? undefined : resolved.families[preset]
    // A preset without a row (PTC, standard, cordis, an unknown role) is out of policy: an
    // installed restriction from another preset is lifted, and no policy probe runs for it.
    if (current !== undefined && current.preset === preset && policyEntry === undefined) return true
    if (typeof tools?.restrict !== 'function') {
      if (debug) console.error(`tool-families[debug:${when}]: no agent-scoped tools.restrict (preset=${preset})`)
      return false
    }
    const has = (marker) => {
      if (typeof cwd !== 'string' || cwd === '') return false
      try {
        return existsSync(join(cwd, marker))
      } catch {
        return false
      }
    }
    // The early return is only safe while the settable surface is the same: which global names
    // `restrict` can mask, and whether the active projectDeny markers exist. A new MCP tool or a
    // project.godot appearing/disappearing changes the decision even though the preset did not.
    const restrictable = policyEntry === undefined ? undefined : restrictableNames(agent)
    const markerState = policyEntry === undefined ? [] : [...new Set(policyEntry.projectDeny ?? [])].sort().map((pattern) => {
      const marker = resolved.projectMarkers[pattern]
      return `${pattern}:${marker === undefined ? 'none' : has(marker) ? 'present' : 'absent'}`
    })
    const fingerprint = restrictable === undefined ? undefined : JSON.stringify({ names: [...restrictable].sort(), markers: markerState })
    if (current !== undefined && current.preset === preset && fingerprint !== undefined && current.fingerprint === fingerprint) return true
    const lift = (why) => {
      try {
        current.dispose?.()
      } catch {
        // A disposer is best-effort: the next restrict is still the current truth.
      }
      applied.delete(agent)
      if (debug) console.error(`tool-families[debug:${when}]: lifted the "${current.preset}" restriction (${why})`)
    }
    try {
      // The GLOBAL view: `schemas()` without a scope is the host plane, which is where the MCP
      // bridge registers and what `restrict` masks. An agent-scoped snapshot can be empty here.
      const hostSchemas = typeof ctx.tools?.schemas === 'function' ? ctx.tools.schemas() : []
      const agentSchemas = typeof tools.schemas === 'function' ? tools.schemas() : []
      const schemas = hostSchemas.length > 0 ? hostSchemas : agentSchemas
      const visible = schemas.map((schema) => schema?.name).filter((name) => typeof name === 'string')
      const decision = decide(resolved, preset, { visible, hostHas: has })
      if (debug) {
        console.error(`tool-families[debug:${when}]: preset=${preset} host=${hostSchemas.length} agent=${agentSchemas.length} deny=${decision.deny.length} unmatched=${decision.unmatched.join(',') || '-'} kept=${decision.keptProjectDeny.join(',') || '-'}`)
      }
      // A preset without a row is out of policy: lift whatever the previous preset installed
      // and stop. A new role must not lose tools because nobody wrote a row for it yet.
      if (resolved.families[preset] === undefined) {
        if (current !== undefined) lift('the preset has no policy row')
        return true
      }
      // Nothing to deny with a pattern still unmatched: the MCP bridge may not have registered
      // yet, so this is a retry, not an applied state.
      if (decision.deny.length === 0 && decision.unmatched.length > 0) return false
      if (decision.deny.length === 0) {
        if (current !== undefined) lift('the current preset denies nothing here')
        if (decision.keptProjectDeny.length > 0) {
          ctx.logger?.info?.(`tool-families: preset "${preset}" keeps ${decision.keptProjectDeny.join(', ')} (project marker present in ${cwd})`)
        }
        return true
      }
      // A scoped tool (mounted by the preset) cannot be masked by `restrict()` and must not be
      // named: only the global names are the policy's business. The kept header therefore
      // includes the preset's own tools, which the budget counts.
      const globalDeny = restrictable === undefined ? decision.deny : decision.deny.filter((name) => restrictable.has(name))
      const scopedKept = decision.deny.length - globalDeny.length
      const narrowed = restrictable === undefined ? decision : decide(resolved, preset, { visible: [...restrictable], hostHas: has })
      const removed = narrowed.removed
      const bytes = removedBytes(schemas, globalDeny)
      if (current !== undefined) lift(current.preset === preset ? `the tool surface or project marker changed for "${preset}"` : `preset changed to "${preset}"`)
      const dispose = globalDeny.length === 0 ? undefined : tools.restrict({ deny: globalDeny })
      applied.set(agent, {
        preset,
        fingerprint,
        dispose: typeof dispose === 'function' ? dispose : undefined,
        matched: decision.matched,
        removed,
        keptProjectDeny: decision.keptProjectDeny,
      })
      ctx.logger?.info?.(
        `tool-families: preset "${preset}" denied ${globalDeny.length} global tool(s) (${bytes} B of schema) via ${decision.patterns.join(', ')}`
          + `${scopedKept > 0 ? `; ${scopedKept} preset-scoped tool(s) stay` : ''}`
          + `${current !== undefined ? (current.preset === preset ? ' [recomputed for the changed tool surface]' : ` [recomputed from "${current.preset}"]`) : ''}`
          + `${decision.keptProjectDeny.length > 0 ? `; kept ${decision.keptProjectDeny.join(', ')}` : ''}`
          + `${decision.unmatched.length > 0 ? `; unmatched ${decision.unmatched.join(', ')}` : ''}`,
      )
      if (debug) console.error(`tool-families[debug:${when}]: applied ${decision.deny.length} deny name(s) for "${preset}"`)
      return true
    } catch (error) {
      // Reported, never thrown: a boot that cannot restrict still works, it just pays more.
      // The console line is deliberate: a `ctx.logger` warning does not reach the process
      // stdout that an operator reads while proving a change on a second server.
      console.error(`tool-families: ${when} could not restrict preset "${preset ?? 'none'}": ${error instanceof Error ? error.message : String(error)}`)
      return false
    }
  }

  // The ONLY moment early enough for the first request header.
  //
  // Order inside a step is: tools resolve -> system prompt assembles -> `agent/pre-step`. The
  // first request header is derived from that resolution, so a `restrict` installed at
  // `agent/pre-step` can only reach the SECOND request (measured: 91 tools with 24
  // `mcp__playwright__*` on request 1, 67 without on request 2). The preset selection itself is
  // committed as a `session/event` of type `agent-preset/selected` while the session is still
  // blank — long before its first step.
  //
  // It must be heard on the ROOT context: this row and the `agentPresets` registry are
  // SIBLINGS, and Cordis raises an event to its ancestors, never sideways to a sibling.
  // `dsh-agent-preset-registry/lib/index.js` listens to the same `session/event` on its own
  // context and re-emits `agent-preset/selected` there, which is why listening on this row's
  // own context saw nothing.
  if (typeof ctx.root?.on === 'function') {
    ctx.root.on('session/event', (session, event) => {
      if (event?.type !== 'agent-preset/selected') return
      const preset = event?.data?.agentPreset
      const sessionId = session?.id
      if (typeof preset !== 'string' || preset.trim() === '') return
      const live = ctx.get?.('agents')?.get?.(sessionId)
      if (live !== undefined && live !== null) applyTo(live, 'selected', preset)
      else remember(sessionId, preset)
    })
  }

  /**
   * The policy facts a prompt owner can quote, published as the `toolFamilies` service.
   *
   * WHY THIS IS A SERVICE AND NOT A LITERAL IN THE CONSUMER. A prompt that says "you have no
   * `bash`" is a claim about the POLICY, and the policy lives here; the same prompt is read by
   * a root whose preset this row does not describe, where the claim is false (measured
   * 2026-11-17: a `cordis` root carried `bash` among 109 tools while the orchestrator policy
   * still said it had none). The consumer also needs the actual set: `removed` is the patterns
   * that really took tools out of this agent's view, not the configured list, so a pattern that
   * matched nothing (a Windows-only `pwsh` on Linux, a bridge that is down) is never quoted.
   *
   * The service is OPTIONAL for a consumer: `ctx.get('toolFamilies')` returns undefined in a
   * composition without this row, and the consumer must then assert nothing rather than guess.
   */
  const service = {
    /** The preset in force for a session, resolved exactly as the restriction is. */
    presetFor(session) {
      return resolvePreset({ session })
    },
    /**
     * Whether this agent's preset admits `name` at all — the registration-time half of the
     * policy.
     *
     * `tools.restrict` masks only global and ancestor registrations; a tool registered into the
     * agent's OWN layer (every kit plugin that registers on `agent/created`) stays visible to
     * every restriction. Those plugins therefore ask this before registering. A preset with no
     * row (standard, cordis, ptc, unknown) admits everything, exactly like `decide`.
     *
     * @returns true when the tool may be registered, false when the preset's row excludes it.
     */
    allows(agent, name) {
      if (resolved.disabled) return true
      if (typeof name !== 'string' || name === '') return true
      const preset = resolvePreset({ session: agent?.session })
      const entry = preset === undefined ? undefined : resolved.families[preset]
      if (entry === undefined) return true
      const cwd = agent?.session?.header?.cwd
      const hostHas = (marker) => {
        if (typeof cwd !== 'string' || cwd === '') return false
        try {
          return existsSync(join(cwd, marker))
        } catch {
          return false
        }
      }
      const denied = (entry.deny ?? []).some((pattern) => matches(name, pattern))
      if (denied) return false
      const projectDenied = (entry.projectDeny ?? []).some((pattern) => {
        if (!matches(name, pattern)) return false
        const marker = resolved.projectMarkers[pattern]
        return marker === undefined || !hostHas(marker)
      })
      if (projectDenied) return false
      const allow = Array.isArray(entry.allow) ? entry.allow : []
      return allow.length === 0 ? true : allow.some((pattern) => matches(name, pattern))
    },
    /**
     * What this policy removed from one agent's view.
     *
     * @returns `{ preset, removed, kept }` once a restriction is installed, `null` before that
     *   (or when the preset has no row): a consumer that gets `null` says nothing.
     */
    factsFor(agent) {
      const record = applied.get(agent)
      if (record === undefined) return null
      return { preset: record.preset, removed: [...record.removed], kept: [...record.keptProjectDeny] }
    },
  }
  try {
    const provided = ctx.provide?.('toolFamilies', service)
    if (typeof provided === 'function') ctx.effect?.(() => provided)
  } catch {
    // A context without service provisioning still restricts; it just publishes no facts.
  }

  const syncSdk = createSdkSync(SDK_TOOL_DEFINITION)

  ctx.on('agent/created', ({ agent }) => {
    if (agent === undefined || agent === null) return
    applyTo(agent, 'created')
    syncSdk(agent)
    pending.delete(agent?.session?.id)
  })
  // The retry AND the recompute: `prepend` so it runs before any other contributor derives a
  // message, and before the request header of this step exists. It compares the agent's current
  // preset with the one in force, so a preset selected after creation is applied here.
  ctx.on('agent/pre-step', async (payload, next) => {
    const agent = payload?.agent
    if (agent !== undefined && agent !== null) {
      applyTo(agent, 'pre-step')
      syncSdk(agent)
    }
    return next()
  }, { prepend: true })
}

export default { name: '@cc/dsh-tool-families', inject: ['tools', 'systemPrompt'], apply }
