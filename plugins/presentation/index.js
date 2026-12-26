/**
 * PURPOSE: Host half of the presentation plugin — it contributes the `presentation`
 *          and `dashboard` tools and nothing else; viewing needs no code here
 *          because the harness's Sidebar document preview already renders `.html`.
 * INPUTS:  the cordis context (ctx) with the `tools` service mounted.
 * OUTPUTS: apply() registers the tools for the design seats. Returns nothing; a
 *          missing `tools` service fails the mount loudly instead of silently
 *          doing nothing.
 * KEYWORDS: presentation, dashboard, plugin, host, tool, cordis, deck, board.
 */
import { defineTool } from '@deepseek-ai/dsh-tools'
import { presentationTools } from './plugin-presentation.mjs'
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

export const name = 'presentation'
export const inject = ['tools']


/**
 * The presets that may see these tools: the design seats. An unknown or
 * preset-less session keeps them, so nothing is silently degraded.
 * @param preset - The resolved preset id.
 * @returns Whether the preset may use the deck and the board.
 */
export function designSeat(preset) {
  return ['standard', 'presenter', 'ux'].includes(preset)
}

/**
 * Registers the deck and board tools on the tools service, scoped to the design seats.
 * @param ctx - Cordis context; `ctx.tools` is guaranteed by `inject`.
 */
export function apply(ctx) {
  installPresetGate(ctx, { allows: designSeat, tools: presentationTools(defineTool) })
}

export { renderDeck, THEMES, SLIDE_TYPES } from './render-deck.mjs'
export { renderBoard } from './render-board.mjs'
export { chartSvg } from './charts.mjs'
