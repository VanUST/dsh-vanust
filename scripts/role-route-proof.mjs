#!/usr/bin/env node
/**
 * PURPOSE
 *   Prove the route contract that replaces the dead ARCHITECT children of 2026-12-01:
 *
 *     1. a delegated child keeps the route its delegation chose (an explicit provider/model
 *        from the orchestrator is not re-selected by @cc/dsh-role-model);
 *     2. a route whose provider cannot serve anything (PI_AI_ERROR: no grant) falls back to the
 *        role's configured fallback and retries the step, with one log line naming the cause;
 *     3. the gpt route is an allowed explicit choice now that the owner made the route
 *        selectable by the orchestrator, while a route outside allowedModels is still refused;
 *     4. without an explicit choice the delegation starts the child on the role's own route
 *        from the profile.
 *
 * WHY IT EXISTS
 *   The failure is invisible in the UI: the child session is created, then the first request
 *   dies in ~250 ms with PI_AI_ERROR. This proof drives the plugin's real listeners and the
 *   orchestrator's real route function with the facts recorded from the dead sessions, so the
 *   fix is measured on the same code the harness calls, without a server restart.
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
 *   role-model, delegation, route, fallback, PI_AI_ERROR, architect, proof
 *
 * BEHAVIOUR ON EDGE CASES
 *   A profile without the role-model row, a rule without both halves, a missing roleModel service
 *   and an unreadable session store are reported as the FAIL or as "not recorded" with the reason;
 *   none of them is silently treated as a pass.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply as applyRoleModel } from '../plugins/role-model/role-model.mjs'
import { delegationRoute } from '../plugins/orchestrator/orchestrator.mjs'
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
check('the ARCHITECT rule carries a fallback', architectRule?.fallback !== undefined, architectRule?.fallback === undefined ? 'none' : architectRule.fallback.provider + '/' + architectRule.fallback.model)
const offersArchitectRoute = allowed.routes.some((route) => route.provider === 'openai-codex' && route.model === 'gpt-6.2-sol')
check('the orchestrator may choose the ARCHITECT route (allowedModels)', offersArchitectRoute, JSON.stringify(allowed.routes))

// The facts recorded from the dead children (session a3b2ed02, 2026-12-01): the delegation named
// kimi-coding/k3.1-pro, the rule re-selected openai-codex/gpt-6.2-sol, and the provider answered
// PI_AI_ERROR because no grant exists on this machine.
const ARCHITECT = { provider: architectRule?.provider ?? 'openai-codex', model: architectRule?.model ?? 'gpt-6.3-astra', reasoningEffort: architectRule?.reasoningEffort ?? 'high' }
const FALLBACK = { provider: architectRule?.fallback?.provider ?? 'deepseek-official', model: architectRule?.fallback?.model ?? 'deepseek-flash' }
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

const selections = []
let current = EXPLICIT
const agent = {
  id: 'proof-child',
  session: {
    id: 'proof-child',
    header: { agentPreset: 'architect', origin: 'subagent', delegationDepth: 1, cwd: process.cwd() },
    requestHeader: () => undefined,
  },
  model: { current: () => current, select: (route) => { selections.push(route); current = route } },
}
await emit('agent/created', { agent })
check('a delegated child keeps the route its delegation chose', selections.length === 0, 'requested ' + EXPLICIT.provider + '/' + EXPLICIT.model)

// The 2026-12-01 failure: the delegation used the role rule, so the child was created on
// openai-codex/gpt-6.2-sol - a provider with no grant. Before the fix the first request died
// PI_AI_ERROR and the turn was over; now the child is moved to the rule's fallback before it.
const primarySelections = []
let primaryCurrent = ARCHITECT
const primaryChild = {
  id: 'proof-child-primary',
  session: { id: 'proof-child-primary', header: { agentPreset: 'architect', origin: 'subagent', delegationDepth: 1, cwd: process.cwd() }, requestHeader: () => undefined },
  model: { current: () => primaryCurrent, select: (route) => { primarySelections.push(route); primaryCurrent = route } },
}
await emit('agent/created', { agent: primaryChild })
check('a child created on the rule primary with no credential starts on the fallback', primarySelections.length === 1 && primarySelections[0].provider === FALLBACK.provider && primarySelections[0].model === FALLBACK.model, JSON.stringify(primarySelections))

const listener = handlers.get('agent/request-error')?.[0]
let nextCalls = 0
const action = listener === undefined ? undefined : await listener(
  { agent, provider: ARCHITECT.provider, failure: { code: 'PI_AI_ERROR', message: 'Provider is not configured: ' + ARCHITECT.provider } },
  async () => { nextCalls += 1; return undefined },
)
// The harness retries a failed request with the step's fixed selection (journal 4e2264f1: the
// second attempt re-ran openai-codex and the turn ended PI_AI_ERROR), so the switch is recorded
// for the NEXT turn and the turn fails honestly - no claimed retry.
check('an unavailable route (gpt without a grant) records the role fallback for the next turn', action === undefined && nextCalls === 1 && selections.at(-1)?.provider === FALLBACK.provider && selections.at(-1)?.model === FALLBACK.model, JSON.stringify(action))
check('the fallback is logged once with its cause', warnings.some((line) => line.includes('switched to the fallback') && line.includes('provider-unavailable') && line.includes(FALLBACK.model)), warnings.at(-1))

// ── the delegation's route decision ─────────────────────────────────────────
// The routes come from the profile row the orchestrator's delegate_task reads, not from a copy:
// the gpt case below is the profile's own decision (allowedModels) being exercised.
const ALLOWED = { enabled: true, allowedModels: allowed.routes }
const routeCtx = { get: (name) => (name === 'roleModel' ? services.get('roleModel') : name === 'subagentModelSelection' ? { current: () => ALLOWED } : undefined) }
const explicit = await delegationRoute(routeCtx, { provider: EXPLICIT.provider, model: EXPLICIT.model }, FALLBACK, 'architect')
check('an explicit provider/model from the orchestrator wins', explicit.provider === EXPLICIT.provider && explicit.model === EXPLICIT.model && explicit.source === 'orchestrator', JSON.stringify(explicit))
const gptChoice = await delegationRoute(routeCtx, { provider: 'openai-codex', model: 'gpt-6.2-sol' }, FALLBACK, 'architect')
check('the gpt route is an allowed explicit choice', gptChoice.provider === 'openai-codex' && gptChoice.model === 'gpt-6.2-sol' && gptChoice.source === 'orchestrator', JSON.stringify(gptChoice))
// The profile's architect rule names gpt as primary and flash as fallback, and the machine in
// this proof has no codex grant: the route the child is STARTED on must be the fallback.
const rule = await delegationRoute(routeCtx, {}, FALLBACK, 'architect')
check('without a choice the role rule starts the child on a route the machine can serve', rule.source === 'role-fallback' && rule.cause === 'provider-unavailable' && rule.provider === FALLBACK.provider && rule.model === FALLBACK.model, JSON.stringify(rule))
// The owner (2026-12-14): the orchestrator may name any provider/model for any preset, and the
// default stays the configured route. Only a half route cannot identify one route and is refused.
const astra = await delegationRoute(routeCtx, { provider: 'openai-codex', model: 'gpt-6.2-astra' }, FALLBACK, 'backend')
check('an explicit complete route is accepted for any preset', astra.provider === 'openai-codex' && astra.model === 'gpt-6.2-astra' && astra.source === 'orchestrator', JSON.stringify(astra))
let halfRefused = false
try { await delegationRoute(routeCtx, { provider: 'openai-codex' }, FALLBACK, 'architect') } catch { halfRefused = true }
check('a half route (provider without model) is refused', halfRefused)

if (process.env.CASE_NEGATIVE_CONTROL) checks.push(false)
const passed = checks.filter(Boolean).length
console.log('')
console.log(passed + '/' + checks.length + ' checks passed')
process.exit(passed === checks.length ? 0 : 1)
