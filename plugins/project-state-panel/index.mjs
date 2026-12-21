/**
 * PURPOSE
 *   Host row of the Project state panel. The client half is the UI; this row only registers
 *   the owner's /docs command, which the Documents screen uses to add one row to docs/INDEX.md.
 * INPUTS
 *   ctx.commands: the host command registry the /docs command is registered on.
 * OUTPUTS
 *   Registers /docs; the panel client writes no file, the state core's regenerate pass writes state/views/docs.json.
 * KEYWORDS
 *   project state panel, docs command, host plugin
 * ACCEPTS: NONE
 * PROOF: node --test plugins/project-state-panel/test/docs-register-command.test.mjs
 */
import { registerDocsCommand } from './src/docs-command-host.mjs'

export const name = '@cc/dsh-project-state-panel'
export const inject = ['commands', 'ccProjectState']

export function apply(ctx) {
  registerDocsCommand(ctx)
}

export default { name, inject, apply }
