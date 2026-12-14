/**
 * PURPOSE: Host half of the diagrams plugin — it contributes the single `diagram`
 *          tool and nothing else; viewing needs no code here because the harness's
 *          Sidebar document preview already renders `.html`.
 * INPUTS:  the cordis context (ctx) with the `tools` service mounted.
 * OUTPUTS: apply() registers the tool. It returns nothing; a missing `tools`
 *          service fails the mount loudly instead of silently doing nothing.
 * KEYWORDS: diagrams, schemes, plugin, host, tool, cordis, svg.
 */
import { defineTool } from '@deepseek-ai/dsh-tools'
import { diagramTool } from './plugin-diagrams.mjs'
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
const { installPresetGate } = hostKit

export const name = 'diagrams'
export const inject = ['tools']



function registerForPresets(ctx, tool, presets) {
  installPresetGate(ctx, { tools: [tool], allows: (preset) => presets.includes(preset) })
}

/**
 * Registers the `diagram` tool on the tools service, scoped to the design roles.
 * @param ctx - Cordis context; `ctx.tools` is guaranteed by `inject`.
 */
export function apply(ctx) {
  registerForPresets(ctx, diagramTool(defineTool), ['standard', 'orchestrator', 'ux', 'presenter'])
}

export { renderDiagram, THEMES, KINDS } from './render.mjs'
