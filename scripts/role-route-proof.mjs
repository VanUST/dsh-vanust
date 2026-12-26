#!/usr/bin/env node
/**
 * PURPOSE
 *   Prove the role-model route contract of the shipped profile against the real plugin:
 *
 *     1. the profile's role-model row declares the owner's architect route and the routes of
 *        the working presets, and the profile allows the architect route to be chosen;
 *     2. the roleModel service reports the primary route for a role that has a rule and null
 *        for a role without one;
 *     3. a fresh session of a configured role selects that route, an architect session is put
 *        on the owner route, a delegated non-architect child keeps the route its delegation
 *        chose, and a role without a rule keeps the deployment default;
 *     4. without a configured fallback a request failure is handed to the next listener and
 *        no route switch is claimed.
 *
 * WHY IT EXISTS
 *   The failure is invisible in the UI: a session starts on the deployment default while the
 *   profile names a route for its role. This proof applies the real plugin's listeners to the
 *   routes read from the profile, so a drifted row or a regressed listener fails here without a
 *   server restart.
 *
 * INPUTS
 *   --profile <file>   profile patch (default profile/cordis.patch.yml)
 *   --sessions <dir>   harness home holding sessions/ (default resolveHome()); the recorded
 *                      architect sessions are quoted as the failure this contract fixes
 *   Nothing is written.
 *
 * OUTPUTS
 *   One PASS/FAIL line per decision plus the quoted recorded evidence, then
 *   `n/m checks passed`; exit 0 only when every decision holds.
 *
 * KEYWORDS
 *   role-model, route, architect, delegated child, profile, proof
 *
 * BEHAVIOUR ON EDGE CASES
 *   A profile without the role-model row, a rule without both halves, a missing roleModel service
 *   and an unreadable session store are reported as the FAIL or as "not recorded" with the reason;
 *   none of them is silently treated as a pass.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply as applyRoleModel } from '../plugins/role-model/role-model.mjs'
import { decodeSession, resolveHome, sessionFiles } from './session/session-log.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const value = (name) => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : ''
}
const profilePath = value('--profile') !== '' ? resolve(value('--profile')) : join(KIT, 'profile', 'cordis.patch.yml')
const home = value('--sessions') !== '' ? resolve(value('--sessions')) : resolveHome()

const checks = []
const check = (name, ok, detail) => {
  checks.push(ok)
  console.log('  [' + (ok ? 'PASS' : 'FAIL') + '] ' + name + (detail === undefined ? '' : ' — ' + detail))
}

/** The role-model row's roles, read the way the kit's other scripts read the profile. */
function roleRules(text) {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => /^\s+- id: role-model\s*$/.test(line))
  if (start < 0) return { found: false, roles: {} }
  let end = lines.length
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^\s*- insert:/.test(lines[index])) { end = index; break }
  }
  const rolesAt = lines.findIndex((line, index) => index > start && index < end && /^\s+roles:\s*$/.test(line))
  if (rolesAt < 0) return { found: true, roles: {} }
  const rolesBase = lines[rolesAt].match(/^\s*/)[0].length
  const roles = {}
  let preset = null
  let section = null
  for (let index = rolesAt + 1; index < end; index += 1) {
    const line = lines[index]
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    const indent = line.match(/^\s*/)[0].length
    if (indent <= rolesBase) break
    const entry = /^\s*([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/.exec(line)
    if (entry === null) continue
    if (indent === rolesBase + 2) {
      preset = entry[1]
      roles[preset] = {}
      section = roles[preset]
      continue
    }
    if (preset === null) continue
    if (indent === rolesBase + 4 && entry[1] === 'fallback' && entry[2].trim() === '') {
      section = roles[preset].fallback = {}
      continue
    }
    if (indent === rolesBase + 4) {
      section = roles[preset]
      section[entry[1]] = entry[2].trim()
    } else if (indent === rolesBase + 6) {
      section[entry[1]] = entry[2].trim()
    }
  }
  return { found: true, roles }
}

/** The child routes the profile's subagent model-selection row offers to the orchestrator. */
function allowedChildRoutes(text) {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => /^\s*- id: subagent-model-selection-settings\s*$/.test(line))
  if (start < 0) return { found: false, routes: [] }
  let end = lines.length
  for (let index = start + 1; index < lines.length; index += 1) {
    // A new top-level row ("- insert:" or "- id: ...") ends this one; the route entries inside
    // allowedModels are indented and must not end the scan.
    if (/^- /.test(lines[index])) { end = index; break }
  }
  const at = lines.findIndex((line, index) => index > start && index < end && /^\s*allowedModels:\s*$/.test(line))
  if (at < 0) return { found: true, routes: [] }
  const base = lines[at].match(/^\s*/)[0].length
  const routes = []
  let route = null
  for (let index = at + 1; index < end; index += 1) {
    const line = lines[index]
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    const indent = line.match(/^\s*/)[0].length
    if (indent <= base) break
    const entry = /^\s*(?:-\s+)?([A-Za-z]+):\s*(\S+)\s*$/.exec(line)
    if (entry === null) continue
    if (entry[1] === 'provider') {
      route = { provider: entry[2], model: '' }
      routes.push(route)
    } else if (entry[1] === 'model' && route !== null) {
      route.model = entry[2]
      route = null
    }
  }
  return { found: true, routes: routes.filter((candidate) => candidate.provider !== '' && candidate.model !== '') }
}

const profileText = readFileSync(profilePath, 'utf8')
const parsed = roleRules(profileText)
const allowed = allowedChildRoutes(profileText)
const architectRule = parsed.roles.architect
check('the profile declares the ARCHITECT rule', parsed.found && architectRule !== undefined, architectRule === undefined ? 'no architect row' : architectRule.provider + '/' + architectRule.model)
const workingPresets = ['backend', 'devops', 'docs', 'orchestrator', 'ux', 'presenter', 'research', 'gatherer', 'tester']
const missingPresets = workingPresets.filter((preset) => typeof parsed.roles[preset]?.provider !== 'string' || typeof parsed.roles[preset]?.model !== 'string')
check('the profile declares a route for every working preset', missingPresets.length === 0, missingPresets.join(',') || 'all present')
const offersArchitectRoute = allowed.routes.some((route) => route.provider === 'openai-codex' && route.model === 'gpt-6.2-sol')
check('the profile allows the ARCHITECT route to be chosen explicitly (allowedModels)', offersArchitectRoute, JSON.stringify(allowed.routes))

// The facts recorded from the dead children (session a3b2ed02, 2026-12-01): the delegation named
// kimi-coding/k3.1-pro, the rule re-selected openai-codex/gpt-6.2-sol, and the provider answered
// PI_AI_ERROR because no grant exists on this machine.
const ARCHITECT = { provider: architectRule?.provider ?? 'openai-codex', model: architectRule?.model ?? 'gpt-6.3-astra', reasoningEffort: architectRule?.reasoningEffort ?? 'high' }
const EXPLICIT = { provider: 'openai-codex', model: 'gpt-6.2-sol', reasoningEffort: 'high' }

// ── the recorded failure, quoted (read-only) ─────────────────────────────────
let recorded = 0
try {
  const files = sessionFiles(home).filter((file) => file.includes('a3b2ed02') || file.includes('a36fa7c8'))
  for (const file of files) {
    const events = []
    for (const line of decodeSession(readFileSync(file)).split('\n')) {
      if (line.trim() === '') continue
      try { events.push(JSON.parse(line)) } catch { /* one damaged record hides nothing */ }
    }
    const header = events.find((event) => event.type === 'session')
    if (header?.agentPreset !== 'architect') continue
    const descriptor = events.find((event) => event.type === 'subagent/descriptor')
    const selection = events.find((event) => event.type === 'model/selection')
    const ended = events.find((event) => event.type === 'turn/end' && event.data?.reason?.kind === 'error')
    if (descriptor === undefined || selection === undefined || ended === undefined) continue
    recorded += 1
    console.log('  [RECORDED] ' + String(header.id).slice(0, 8)
      + ' delegated ' + descriptor.data.agentProvider + '/' + descriptor.data.agentModel
      + ' -> rule selected ' + selection.data.provider + '/' + selection.data.model
      + ' -> ' + ended.data.reason.error.code + ': ' + ended.data.reason.error.message)
  }
} catch (error) {
  console.log('  [not recorded] session store unreadable: ' + String(error.message ?? error))
}
if (recorded === 0) console.log('  [not recorded] no ARCHITECT child log in ' + home + '; the decision checks below still run')

// ── the plugin's real listeners, with the recorded facts ────────────────────
const handlers = new Map()
const warnings = []
const services = new Map()
const ctx = {
  logger: { warn: (text) => warnings.push(text), info() {} },
  on(event, handler) {
    if (!handlers.has(event)) handlers.set(event, [])
    handlers.get(event).push(handler)
    return () => {}
  },
  provide(name, service) { services.set(name, service); return () => services.delete(name) },
  effect() {},
  get(name) {
    // The machine state recorded by the DEVOPS diagnostic (TASK-618): no llm-pi-ai/openai-codex
    // grant exists, everything else is configured. The probe is the same one codex-signin uses.
    if (name === 'credentials') return { describeRecord: async (key) => ({ configured: key !== 'llm-pi-ai/openai-codex' }) }
    return services.get(name)
  },
}
ctx.root = ctx
applyRoleModel(ctx, { roles: parsed.roles })
const emit = async (event, ...args) => { for (const handler of handlers.get(event) ?? []) await handler(...args) }

/** A fake agent whose own model selection records what the plugin chose. */
const makeAgent = ({ preset, header = {}, current = EXPLICIT }) => {
  const picked = []
  const id = 'proof-' + preset + '-' + (header.origin ?? 'user')
  const agent = {
    id,
    session: { id, header: { agentPreset: preset, ...header, cwd: process.cwd() }, requestHeader: () => undefined },
    model: { current: () => current, select: (route) => { picked.push(route); current = route } },
  }
  return { agent, picked }
}
const created = async (spec) => { await emit('agent/created', { agent: spec.agent }); return spec }

const roleModel = services.get('roleModel')
const primary = roleModel?.primaryRouteFor?.('architect')
check('the roleModel service reports the profile route for the architect', primary?.provider === ARCHITECT.provider && primary?.model === ARCHITECT.model, JSON.stringify(primary))
check('the roleModel service reports no route for a role without a rule', roleModel?.primaryRouteFor?.('standard') === null)
const startRoute = await roleModel?.startRouteFor?.('architect')
check('the route a child starts on is the profile route for the architect', startRoute?.provider === ARCHITECT.provider && startRoute?.model === ARCHITECT.model && startRoute?.source === 'role-rule', JSON.stringify(startRoute))

const fresh = await created(makeAgent({ preset: 'backend' }))
check('a fresh session of a configured role selects the profile route', fresh.picked.length === 1 && fresh.picked[0].provider === parsed.roles.backend.provider && fresh.picked[0].model === parsed.roles.backend.model, JSON.stringify(fresh.picked))

const child = await created(makeAgent({ preset: 'backend', header: { origin: 'subagent', delegationDepth: 1 }, current: EXPLICIT }))
check('a delegated non-architect child keeps the route its delegation chose', child.picked.length === 0 && child.agent.model.current().provider === EXPLICIT.provider && child.agent.model.current().model === EXPLICIT.model, JSON.stringify(child.picked))

const archRoot = await created(makeAgent({ preset: 'architect', current: EXPLICIT }))
check('an architect session is put on the owner route', archRoot.picked.length === 1 && archRoot.picked[0].provider === ARCHITECT.provider && archRoot.picked[0].model === ARCHITECT.model, JSON.stringify(archRoot.picked))

const archChild = await created(makeAgent({ preset: 'architect', header: { origin: 'subagent', delegationDepth: 1 }, current: EXPLICIT }))
check('an architect child is put on the owner route', archChild.picked.length === 1 && archChild.picked[0].provider === ARCHITECT.provider && archChild.picked[0].model === ARCHITECT.model, JSON.stringify(archChild.picked))

const unrouted = await created(makeAgent({ preset: 'standard' }))
check('a role without a rule keeps the deployment default', unrouted.picked.length === 0, JSON.stringify(unrouted.picked))

const failure = await created(makeAgent({ preset: 'backend' }))
const before = failure.picked.length
const listener = handlers.get('agent/request-error')?.[0]
let nextCalls = 0
const action = listener === undefined ? undefined : await listener(
  { agent: failure.agent, provider: parsed.roles.backend.provider, failure: { code: 'PI_AI_ERROR', message: 'Provider is not configured: ' + parsed.roles.backend.provider } },
  async () => { nextCalls += 1; return undefined },
)
check('a request failure without a configured fallback is handed to the next listener without a switch', action === undefined && nextCalls === 1 && failure.picked.length === before, `action=${JSON.stringify(action)} next=${nextCalls} picked=${failure.picked.length}`)

if (process.env.CASE_NEGATIVE_CONTROL) checks.push(false)
const passed = checks.filter(Boolean).length
console.log('')
console.log(passed + '/' + checks.length + ' checks passed')
process.exit(passed === checks.length ? 0 : 1)
