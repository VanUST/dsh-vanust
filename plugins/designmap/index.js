/**
 * designmap host plugin (design-map v2): the five page tools and the `/designmap` command.
 *
 * The page document is the only store: one Excalidraw file per page under
 * designmap/pages/, edited by the Project state -> Map panel through the command and by
 * agents through map_list / map_read / map_lint / map_edit / map_render. There is no model,
 * view, overlay, annotation or manifest behind it.
 *
 * Registration follows the shipped pattern: `inject ['tools','commands']`, tools
 * registered per agent from `agent/created` and gated by `agentPreset` (default:
 * orchestrator only — an agent that never received the tool cannot be argued into writing
 * the design of the system it is working in), while the command stays ungated because it
 * is the human panel path.
 */
import { join } from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { createCommandHandler } from './src/command.mjs'
import { createPageTools } from './src/page-tools.mjs'
import { createRequire } from 'node:module'

// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. The shipped host half is bundled into dist/, one
// directory deeper than this source, so its sibling fallback climbs two levels.
const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../host-kit/index.mjs', '../../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
const { presetOf, surfaceAllows, workingDir } = hostKit

/**
 * Register the page tools per agent, and only those the preset's allow row grants (C2).
 *
 * `installPresetGate` answers "does this plugin's own preset list include the agent?"; the
 * second gate is the policy owner: a tool the allow row does not name must never reach the
 * request header. map_edit and map_render are not in families.orchestrator.allow — the owner
 * alone draws the map (W6-T4) — so the root keeps map_list/map_read/map_lint and the panel
 * command, and loses nothing it was granted.
 */
function installSurfaceGate(ctx, tools, allows) {
  const installed = new Map()
  const sync = (agent, presetOverride) => {
    if (agent === undefined || agent === null) return
    try {
      const preset = typeof presetOverride === 'string' && presetOverride !== '' ? presetOverride : presetOf(agent, ctx)
      const current = installed.get(agent)
      if (current !== undefined && current.preset === preset) return
      if (current !== undefined) {
        for (const dispose of current.disposers) {
          try { dispose() } catch {}
        }
        installed.delete(agent)
      }
      if (typeof preset !== 'string' || !allows(preset)) return
      const offered = tools.filter((tool) => surfaceAllows(agent, tool?.name, ctx))
      const disposers = offered.map((tool) => agent.ctx.tools.register(tool)).filter((dispose) => typeof dispose === 'function')
      installed.set(agent, { preset, disposers })
    } catch {
      // Never throw into agent/created: an exception there cancels the session creation.
    }
  }
  ctx.on('agent/created', ({ agent }) => sync(agent))
  ctx.on('agent/pre-step', (payload, next) => { sync(payload?.agent); return next() }, { prepend: true })
  return sync
}

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'designmap'

/** Both registries are required. */
export const inject = ['tools', 'commands']

/** Presets that receive the page tools by default. */
const DEFAULT_PRESETS = ['orchestrator']

/**
 * @param ctx - Cordis host context.
 * @param config - `{dir?: string, presets?: string[]}`.
 *   `dir` is the designmap directory relative to the session workspace (default
 *   `designmap`); `presets` overrides which agent presets receive the tools.
 */
export function apply(ctx, config = {}) {
  const dirName = typeof config.dir === 'string' && config.dir !== '' ? config.dir : 'designmap'
  const presets = Array.isArray(config.presets) && config.presets.length > 0 ? config.presets : DEFAULT_PRESETS
  const pageHostFor = (exec) => ({ designmapDir: join(workingDir(exec.agent), dirName), workspace: workingDir(exec.agent) })

  const pageTools = createPageTools({ defineTool, pageHostFor })

  installSurfaceGate(ctx, pageTools, (preset) => presets.includes(preset))

  ctx.commands.register({
    name: 'designmap',
    description: 'Read or change one design-map page (pages | page | save | tidy-page | render-page | overview | copy-docs). Used by the Project state -> Map editor and by the human.',
    recordInput: false,
    handler: createCommandHandler({ hostFor: (invocation) => pageHostFor(invocation) }),
  })
}
