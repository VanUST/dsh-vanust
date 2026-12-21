/**
 * PURPOSE
 *   The one host adapter the kit's plugins share: resolve the preset in force, ask whether a *   tool name is admitted, resolve the session workspace, keep an agent's own tool *   registrations in line with its current preset, and validate the human layer *   {what, why, status, fromYou} with the shared language rules. It is a LIBRARY, not a plugin
 *   row: it mounts nothing, registers nothing and owns no service.
 *   API (FROZEN - the name, the order and the meaning of these four calls)
 *   presetOf(agent, services)                          -> preset id | undefined
 *   installPresetGate(ctx, { tools, allows, onRegister }) -> sync(agent[, presetOverride])
 *   surfaceAllows(agent, name, services)               -> boolean
 *   workingDir(agent)                                  -> absolute directory
 *   humanFieldProblem(human, cwd)                      -> {ok, value, warnings} | {ok:false, code, message}
 *   WHAT "services" IS
 *   A context-like object with a `get(name)` method - a Cordis ctx, or a small wrapper around
 *   one. The policy owner is `toolFamilies` (presetFor, allows); the projection is
 *   `agentPresets` (presetForSession); `agents` is the live-agent registry the preset-selected
 *   event resolves through. Every lookup is guarded: a composition that does not mount a service
 *   takes the next fallback, never an exception.
 * INPUTS
 *   Agent/plugin context, preset config, tool name, workspace path and the human layer {what, why, status, fromYou}.
 * OUTPUTS
 *   Effective preset, tool-admission answer, workspace path, preset-gated registrations and human-layer validation.
 * KEYWORDS
 *   host adapter, preset, tool surface, working directory, preset gate, pure function
 *
 * THE SINGLE FALLBACK
 *   presetOf: toolFamilies.presetFor -> agentPresets.presetForSession -> session header ->
 *   undefined. surfaceAllows: toolFamilies.allows !== false -> true. workingDir: session
 *   header.cwd -> process.cwd(). installPresetGate: the creation event, the preset-selected event
 *   and the pre-step re-sync, in that order; a missing service never removes a registration.
 *
 * WHY IT EXISTS
 *   Nine copies of these decisions had drifted: some read only the creation header (so a seat
 *   selected on a blank session kept the first role), some read the projection, some trimmed the
 *   id, some fell back to an empty string. The table in README.md names every old variant, which
 *   one wins and why the others differed. One adapter makes the difference visible instead of
 *   shipping it nine times.
 * ACCEPTS: R-HOST
 * PROOF: node scripts/tool-surface-proof.mjs
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const LANGUAGE_RULES = JSON.parse(readFileSync(new URL('./language-rules.json', import.meta.url), 'utf8'))
export const HUMAN_PARTS = ['what', 'why', 'status', 'fromYou']
export const HUMAN_PLACEHOLDER = /^(?:todo|tbd|n\/a|na|—|-|\.{2,})$/i
export const humanEscape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export function humanExplained(text, name) {
  return new RegExp(humanEscape(name) + '\\s*(?:\\(|—|:|\\s-\\s)', 'i').test(text)
}
export function humanFieldProblem(human, cwd) {
  if (human === undefined || human === null) return { ok: false, code: 'human_required', message: 'human {what, why, status, fromYou} is required for a new or changed record' }
  if (typeof human !== 'object' || Array.isArray(human)) return { ok: false, code: 'human_invalid', message: 'human must be an object with what, why, status, fromYou' }
  const value = {}
  for (const part of HUMAN_PARTS) {
    const text = typeof human[part] === 'string' ? human[part].trim() : ''
    if (text === '' || HUMAN_PLACEHOLDER.test(text)) return { ok: false, code: 'human_placeholder', message: 'human.' + part + ' is empty or a placeholder (TODO, —, n/a)' }
    value[part] = text
  }
  const all = HUMAN_PARTS.map((part) => value[part]).join(' ')
  if (all.length > 500) return { ok: false, code: 'human_too_long', message: 'human is ' + all.length + ' characters; the limit is 500' }
  for (const rule of LANGUAGE_RULES.rules.forbiddenSubstitutes) {
    if (new RegExp('(^|\\W)' + humanEscape(rule.term) + '(?=\\W|$)', 'i').test(all)) return { ok: false, code: 'human_jargon', message: 'human uses "' + rule.term + '"; say "' + rule.say + '"' }
  }
  for (const rule of LANGUAGE_RULES.rules.internalNames) {
    if (new RegExp('(^|\\W)' + humanEscape(rule.name) + '(?=\\W|$)', 'i').test(all) && !humanExplained(all, rule.name)) return { ok: false, code: 'human_name_unexplained', message: 'internal name "' + rule.name + '" needs its human explanation: ' + rule.fact }
  }
  for (const id of LANGUAGE_RULES.rules.identifiersRequiringGlossaryRow) {
    const found = all.match(new RegExp('(^|\\W)(' + humanEscape(id) + '[\\w-]*)(?=\\W|$)', 'i'))
    const token = found === null ? '' : found[2]
    if (token !== '' && !humanExplained(all, token)) return { ok: false, code: 'human_identifier_unglossed', message: 'identifier "' + token + '" needs a human explanation: write "' + token + ' (what it does)" or add a glossary row in docs/TERMINOLOGY.md' }
  }
  const warnings = []
  for (const match of all.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = match[1]
    if (/^(?:https?:|mailto:|#)/i.test(target)) continue
    if (!existsSync(join(cwd, target))) warnings.push({ code: 'human_link_broken', target })
  }
  return { ok: true, value, warnings }
}

/** One guarded service lookup: a missing service, a throwing getter and an empty id all fall through. */
function readService(services, name) {
  try {
    return services?.get?.(name)
  } catch {
    return undefined
  }
}

/**
 * The preset in force for one agent, through the policy owner first.
 *
 * @param agent - Agent whose session is asked about.
 * @param services - Context-like object exposing `get(name)` (a Cordis ctx).
 * @returns The preset id, or undefined when the composition names none.
 */
export function presetOf(agent, services) {
  try {
    const resolved = readService(services, 'toolFamilies')?.presetFor?.(agent?.session)
    if (typeof resolved === 'string' && resolved.trim() !== '') return resolved.trim()
  } catch {
    // No policy owner in this composition: fall through to the projection.
  }
  try {
    const projected = readService(services, 'agentPresets')?.presetForSession?.(agent?.session)
    if (typeof projected === 'string' && projected.trim() !== '') return projected.trim()
  } catch {
    // A bare assembly has no preset projection.
  }
  const header = agent?.session?.header?.agentPreset
  return typeof header === 'string' && header.trim() !== '' ? header.trim() : undefined
}

/**
 * Whether this agent's preset admits one tool name.
 *
 * The policy owner answers; a composition without that row admits everything, exactly like
 * `tools.restrict` does. A missing service must never remove a tool silently.
 *
 * @param agent - The agent the registration or prompt section is for.
 * @param name - Tool name (or a pattern the policy understands).
 * @param services - Context-like object exposing `get(name)`.
 * @returns false only when the policy positively excludes the name.
 */
export function surfaceAllows(agent, name, services) {
  try {
    return readService(services, 'toolFamilies')?.allows?.(agent, name) !== false
  } catch {
    return true
  }
}

/**
 * The workspace a tool call reads from: the session's cwd, then this process's.
 *
 * @param agent - The executing agent, when the harness provides one.
 * @returns Absolute directory.
 */
export function workingDir(agent) {
  const cwd = agent?.session?.header?.cwd
  return typeof cwd === 'string' && cwd.length > 0 ? cwd : process.cwd()
}
/**
 * Keep one agent's tools in line with its CURRENT preset.
 *
 * WHY DEFERRED. A seat selected on a blank session is committed as an
 * `agent-preset/selected` event; a plugin that only listens on `agent/created` keeps the
 * creation-time answer. The event is raised on the ROOT context (this row and the preset
 * registry are siblings), and it can arrive AFTER the agent exists, so the previous set is
 * disposed before the new one is registered - a duplicate registration would throw.
 *
 * @param ctx - Cordis context; needs `on`, `get` and (for the event path) `root`.
 * @param options.tools - Tool definitions to register, or a function(preset) returning them.
 * @param options.allows - Predicate(preset); false leaves the agent without these tools.
 * @param options.onRegister - Called(agent, preset) after a successful registration.
 * @returns sync(agent, presetOverride) so a caller may re-sync directly.
 */
export function installPresetGate(ctx, { tools = [], allows = () => true, onRegister } = {}) {
  const installed = new Map()
  const sync = (agent, presetOverride) => {
    if (agent === undefined || agent === null) return
    try {
      const preset = typeof presetOverride === 'string' && presetOverride !== '' ? presetOverride : presetOf(agent, ctx)
      const current = installed.get(agent)
      if (current !== undefined && current.preset === preset) return
      if (current !== undefined) {
        for (const dispose of current.disposers) {
          try {
            dispose()
          } catch {
            // A disposer that fails must not take the session down.
          }
        }
        installed.delete(agent)
      }
      if (typeof preset !== 'string' || !allows(preset)) return
      const selected = typeof tools === 'function' ? tools(preset) : tools
      const disposers = selected.map((tool) => agent.ctx.tools.register(tool)).filter((dispose) => typeof dispose === 'function')
      installed.set(agent, { preset, disposers })
      onRegister?.(agent, preset)
    } catch {
      // Never throw into agent/created: an exception there cancels the session creation.
    }
  }
  ctx.on('agent/created', ({ agent }) => sync(agent))
  try {
    ctx.root?.on?.('session/event', (session, event) => {
      if (event?.type !== 'agent-preset/selected') return
      let live
      try {
        live = ctx.get?.('agents')?.get?.(session?.id)
      } catch {
        live = undefined
      }
      if (live !== undefined && live !== null) sync(live, event?.data?.agentPreset)
    })
  } catch {
    // A root without the session feed still re-syncs at pre-step.
  }
  // The last line of defence: the first request header is derived after pre-step.
  ctx.on('agent/pre-step', (payload, next) => {
    sync(payload?.agent)
    return next()
  }, { prepend: true })
  return sync
}
