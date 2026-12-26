/**
 * PURPOSE
 *   Prove that the tool-families allow row decides what a per-agent plugin may register
 *   through the shared host-kit `surfaceAllows` helper, using the real allow rows parsed from
 *   profile/cordis.patch.yml, the real tool-families plugin and the real helper. Measured
 *   2026-11-18: the root header carried 54 tools, 8 of them the orchestrator row never named,
 *   because tools.restrict masks global and ancestor registrations only and these plugins
 *   register into the agent's own layer.
 *
 * WHY IT EXISTS. Every kit plugin that registers on agent/created asks `surfaceAllows` before
 * registering. A policy row that is not consulted there lets an excluded tool reach the
 * request header of the role that must not have it. The proof runs the real pieces on a fake
 * host: no server, no session, no write.
 *
 * INPUTS
 *   The real allow rows, parsed from profile/cordis.patch.yml (the one owner of the policy),
 *   plus one fake host built here.
 *
 * OUTPUTS
 *   One table row per check, then 'tool-surface proof: PASS|FAIL (n checks)'. Exit 0 only when
 *   every row passed.
 *
 * KEYWORDS
 *   tool-families, allow list, per-agent registration, host-kit, surfaceAllows, role surface,
 *   context economy, proof
 */

import { readFileSync } from 'node:fs'

import { apply as applyFamilies } from '../plugins/tool-families/tool-families.mjs'
import { surfaceAllows } from '../plugins/host-kit/index.mjs'

const PROFILE = new URL('../profile/cordis.patch.yml', import.meta.url)

/** Collect the '- name' entries under families.<preset>.allow in the real profile. */
function allowRow(preset) {
  const lines = readFileSync(PROFILE, 'utf8').split('\n')
  const trimmed = lines.map((line) => line.trim())
  const familiesAt = trimmed.indexOf('families:')
  if (familiesAt === -1) throw new Error('profile has no families block')
  const presetAt = trimmed.findIndex((line, index) => index > familiesAt && line === preset + ':')
  if (presetAt === -1) throw new Error('profile has no row for ' + preset)
  const allowAt = trimmed.findIndex((line, index) => index > presetAt && line === 'allow:')
  if (allowAt === -1) throw new Error('row ' + preset + ' has no allow list')
  const names = []
  for (let index = allowAt + 1; index < trimmed.length; index += 1) {
    const line = trimmed[index]
    if (!line.startsWith('- ')) break
    names.push(line.slice(2).trim())
  }
  return names
}

const rows = []
let failed = false
function check(scenario, ok, detail) {
  rows.push({ scenario, ok, detail: detail === undefined ? '' : String(detail) })
  if (!ok) failed = true
}

/** A fake host that captures the toolFamilies service and the listeners. */
function host(families) {
  const handlers = new Map()
  const provided = new Map()
  const ctx = {
    on(event, handler) { handlers.set(event, handler) },
    provide(name, service) { provided.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    get(name) { return provided.get(name) },
    logger: { info() {}, warn() {}, error() {} },
    systemPrompt: { section() {} },
    commands: { register() {} },
    tools: { schemas: () => [], register() {} },
  }
  ctx.root = ctx
  applyFamilies(ctx, { families, projectMarkers: {} })
  return { ctx, handlers, service: provided.get('toolFamilies') }
}

const families = {
  orchestrator: { allow: allowRow('orchestrator') },
  backend: { allow: allowRow('backend') },
  ux: { allow: allowRow('ux') },
}
const env = host(families)
const agentOf = (preset) => ({ session: { id: 'surface-' + preset, header: { agentPreset: preset, cwd: process.cwd() } } })

// The orchestrator allow row names the outline tool and omits the shell.
check('the orchestrator row admits outline through surfaceAllows', surfaceAllows(agentOf('orchestrator'), 'outline', env.ctx) === true)
check('the orchestrator row refuses bash through surfaceAllows', surfaceAllows(agentOf('orchestrator'), 'bash', env.ctx) === false)
// The backend allow row names the shell and omits the Playwright family.
check('the backend row admits bash through surfaceAllows', surfaceAllows(agentOf('backend'), 'bash', env.ctx) === true)
check('the backend row refuses the Playwright family through surfaceAllows', surfaceAllows(agentOf('backend'), 'mcp__playwright__*', env.ctx) === false)
// The ux allow row names the Playwright family.
check('the ux row admits the Playwright family through surfaceAllows', surfaceAllows(agentOf('ux'), 'mcp__playwright__*', env.ctx) === true)
// A preset without a row keeps its full surface; a composition without the policy owner removes nothing.
check('a preset with no row keeps its full surface', surfaceAllows(agentOf('standard'), 'anything_at_all', env.ctx) === true)
check('without the toolFamilies service nothing is removed', surfaceAllows(agentOf('orchestrator'), 'bash', { get: () => undefined }) === true)

const width = rows.reduce((max, row) => Math.max(max, row.scenario.length), 'scenario'.length)
console.log('tool-surface proof - allow rows parsed from profile/cordis.patch.yml and the real host-kit surfaceAllows\n')
for (const row of rows) console.log(row.scenario.padEnd(width) + '  ' + (row.ok ? 'PASS' : 'FAIL') + ' ' + row.detail)
console.log('')
console.log(failed ? 'tool-surface proof: FAIL (' + rows.length + ' checks)' : 'tool-surface proof: PASS (' + rows.length + ' checks)')
process.exitCode = failed ? 1 : 0
