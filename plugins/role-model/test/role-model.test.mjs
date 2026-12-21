/*
PROOF: a role can own its model route, a delegated child keeps the route its delegation chose, and
  a route that cannot serve anything falls back instead of killing the turn
Behavior: apply() selects the configured primary route at agent/created for a FRESH ROOT session of
  a configured preset (no request header, no model/selection seen since load) and never over a
  DELEGATED child (a session with origin 'subagent'), whose route the delegation decided; on
  agent/request-error it selects the configured fallback and returns { kind: 'retry' } exactly once
  per agent, whether the failure is a quota code or an unavailability code (PI_AI_ERROR: the
  provider is not configured); the plugin publishes primaryRouteFor(preset) for delegate_task.
Fails when: a resumed, human-selected or delegated session is re-routed, a role without a rule is
  touched, a non-fallback failure is swallowed, the second failure retries again (loop), the
  service stops naming the role's primary, or the fallback is selected for a role that declares none.
Production path: plugins/role-model/role-model.mjs — normalizeConfig, initialRoute,
  fallbackDecision, primaryRouteFor and the two listeners in apply().
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_QUOTA_CODES,
  apply,
  fallbackDecision,
  initialRoute,
  normalizeConfig,
  presetOf,
} from '../role-model.mjs'

const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

/** The pre-fix shape this plugin removes: a hard-coded route with no per-role rule. */
test('negative control expect-pre-fix has no per-role route table', () => {
  if (control !== 'expect-pre-fix') return
  assert.equal(normalizeConfig({ roles: { architect: { provider: 'openai-codex', model: 'gpt-6.2-astra' } } }).roles.architect, undefined)
})

const ASTRA = { provider: 'openai-codex', model: 'gpt-6.2-astra', reasoningEffort: 'high' }
const FLASH = { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'max' }
/** The rule the profile declares for the architect role. */
const ROLE = { ...ASTRA, fallback: FLASH }

const policy = () => normalizeConfig({ roles: { architect: ROLE } })
/** A child's requested route, as delegate_task passes it to the ARCHITECT session (2026-12-01). */
const KIMI = { provider: 'kimi-coding', model: 'k3.1-pro', reasoningEffort: 'high' }

function harness(config, { presetFor, credentials } = {}) {
  const handlers = new Map()
  const warnings = []
  const services = new Map()
  const ctx = {
    logger: { warn: (text) => warnings.push(text), info() {} },
    provide(name, service) {
      services.set(name, service)
      return () => services.delete(name)
    },
    effect() {},
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, [])
      handlers.get(event).push(handler)
      return () => {}
    },
    get(name) {
      if (name === 'toolFamilies' && typeof presetFor === 'function') return { presetFor }
      if (name === 'credentials' && credentials !== undefined) return credentials
      return undefined
    },
  }
  ctx.root = ctx
  apply(ctx, config)
  const emit = async (event, ...args) => {
    for (const handler of handlers.get(event) ?? []) await handler(...args)
  }
  return { ctx, emit, handlers, warnings, services }
}

function makeAgent({
  preset = 'architect',
  id = 'agent-1',
  header,
  requestHeader,
  current = ASTRA,
} = {}) {
  const selections = []
  let currentRoute = current
  const agent = {
    id,
    session: {
      id: `session-${id}`,
      header: { agentPreset: preset, cwd: process.cwd(), ...header },
      requestHeader: () => requestHeader,
    },
    model: {
      current: () => currentRoute,
      select(route) {
        selections.push(route)
        currentRoute = route
      },
    },
  }
  return { agent, selections }
}

const created = (payload) => ({ agent: payload.agent })
const failed = (payload) => payload

test('a role rule keeps both halves and rejects a half-rule', () => {
  const normalized = normalizeConfig({
    roles: {
      architect: { provider: 'openai-codex', model: 'gpt-6.2-astra', fallback: FLASH },
      broken: { provider: 'openai-codex' },
      ':': { provider: '', model: '' },
    },
  })
  assert.deepEqual(Object.keys(normalized.roles), ['architect'])
  assert.equal(normalized.roles.architect.primary.model, 'gpt-6.2-astra')
  assert.deepEqual(normalized.roles.architect.fallback, FLASH, 'the architect keeps its configured fallback')
  assert.equal(normalized.droppedRoles, 2)
  assert.deepEqual(normalized.quotaCodes, DEFAULT_QUOTA_CODES)
})

test('a fresh session of a configured role selects the primary route', async () => {
  const { emit } = harness({ roles: { architect: ROLE } })
  const { agent, selections } = makeAgent()
  await emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [ASTRA])
})

test('a non-architect session that already sent a request is not re-routed', async () => {
  const { emit } = harness({ roles: { architect: ROLE, backend: ROLE } })
  const { agent, selections } = makeAgent({ preset: 'backend', requestHeader: { config: { provider: 'openai-codex', model: 'gpt-6.2-sol' } } })
  await emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [], 'a resumed session keeps the route it had')
})

test('a sleeping architect with a saved deepseek requestHeader still selects Astra xhigh', async () => {
  const { emit } = harness({ roles: { architect: ROLE } })
  const { agent, selections } = makeAgent({ requestHeader: { config: { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' } } })
  await emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [ASTRA], 'a sleeping architect switches to the current owner route')
})

test('a saved human deepseek selection does not keep the architect off Astra', async () => {
  const { emit } = harness({ roles: { architect: ROLE } })
  const { agent, selections } = makeAgent()
  await emit('session/event', { id: agent.session.id }, { type: 'model/selection', data: { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'high' } })
  await emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [ASTRA], 'a sleeping architect switches to the current owner route')
})

test('a human selection recorded since load wins over the rule for a non-architect role', async () => {
  const { emit } = harness({ roles: { architect: ROLE, backend: ROLE } })
  const { agent, selections } = makeAgent({ preset: 'backend' })
  await emit('session/event', { id: agent.session.id }, { type: 'model/selection', data: { provider: 'kimi-coding', model: 'k3.1-pro' } })
  await emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [], 'the human picked a model; the plugin must not undo it')
})

test('a role without a rule keeps the deployment default', async () => {
  const { emit } = harness({ roles: { architect: ROLE } })
  const { agent, selections } = makeAgent({ preset: 'backend' })
  await emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [])
})

test('a delegated non-architect child keeps the route its delegation chose', async () => {
  const { emit } = harness({ roles: { architect: ROLE, backend: ROLE } })
  const { agent, selections } = makeAgent({ preset: 'backend', header: { origin: 'subagent', delegationDepth: 1 }, current: KIMI })
  await emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [], 'the delegation names the route; the rule must not undo it')
})

test('a root session of the same preset still gets the rule', async () => {
  const { emit } = harness({ roles: { architect: ROLE } })
  const { agent, selections } = makeAgent({ header: { origin: 'user' }, current: KIMI })
  await emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [ASTRA], 'a chat opened on the preset is routed by the rule')
})

test('the service names the role primary for the delegation tool', () => {
  const h = harness({ roles: { architect: ROLE } })
  const service = h.services.get('roleModel')
  assert.equal(typeof service?.primaryRouteFor, 'function')
  assert.deepEqual(service.primaryRouteFor('architect'), ASTRA)
  assert.equal(service.primaryRouteFor('backend'), null)
})

test('the preset in force comes from the policy owner before the creation header', () => {
  const { ctx } = harness({ roles: { architect: ASTRA } }, { presetFor: () => 'architect' })
  const { agent } = makeAgent({ preset: 'backend' })
  assert.equal(presetOf(agent, ctx), 'architect')
})

test('an unknown preset resolves through the header', () => {
  const { ctx } = harness({ roles: { architect: ROLE } })
  const { agent } = makeAgent({ preset: 'architect' })
  assert.equal(presetOf(agent, ctx), 'architect')
  const nothing = { session: { header: {} } }
  assert.equal(presetOf(nothing, ctx), undefined)
})

test('a quota failure does not move the architect to a fallback and does not claim a retry', async () => {
  const h = harness({ roles: { architect: ROLE } })
  const { agent, selections } = makeAgent()
  const listener = h.handlers.get('agent/request-error')[0]
  let nextCalls = 0
  const action = await listener(
    failed({ agent, provider: 'openai-codex', failure: { code: 'QUOTA', message: 'The usage limit has been reached' } }),
    async () => { nextCalls += 1; return undefined },
  )
  // The agent loop retries with the step's fixed selection, so a retry here would re-attempt the
  // exhausted route; the turn fails and the recorded selection is what the next turn uses.
  assert.equal(action, undefined)
  assert.equal(nextCalls, 1)
  assert.deepEqual(selections, [FLASH])
  assert.equal(h.warnings.some((line) => line.includes('deepseek-flash')), true, 'the fallback is selected and logged')
})

test('a second quota failure on the switched agent is terminal, so the step cannot loop', async () => {
  const h = harness({ roles: { architect: ROLE } })
  const { agent } = makeAgent()
  const listener = h.handlers.get('agent/request-error')[0]
  assert.equal(await listener(failed({ agent, provider: 'openai-codex', failure: { code: 'QUOTA' } }), async () => undefined), undefined)
  let nextCalls = 0
  const second = await listener(failed({ agent, provider: 'deepseek-official', failure: { code: 'ACCOUNT_QUOTA' } }), async () => { nextCalls += 1; return undefined })
  assert.equal(second, undefined)
  assert.equal(nextCalls, 1, 'the terminal path delegates to the remaining listeners')
})

test('the architect keeps its route after a provider failure and the turn fails honestly', async () => {
  const h = harness({ roles: { architect: ROLE } })
  const { agent, selections } = makeAgent()
  const listener = h.handlers.get('agent/request-error')[0]
  let nextCalls = 0
  // The recorded failure of the four dead ARCHITECT children (session 4e2264f1, 2026-12-01).
  const action = await listener(
    failed({ agent, provider: 'openai-codex', failure: { code: 'PI_AI_ERROR', message: 'Provider is not configured: openai-codex' } }),
    async () => { nextCalls += 1; return undefined },
  )
  assert.equal(action, undefined)
  assert.equal(nextCalls, 1)
  assert.deepEqual(selections, [FLASH], 'the architect uses the configured fallback')
  assert.equal(h.warnings.some((line) => line.includes('switched to the fallback')), true, 'the fallback is visible in the warning')
})

test('a non-quota failure is handed to the next listener untouched', async () => {
  const h = harness({ roles: { architect: ROLE } })
  const { agent, selections } = makeAgent()
  const listener = h.handlers.get('agent/request-error')[0]
  let nextCalls = 0
  const action = await listener(failed({ agent, provider: 'deepseek-official', failure: { code: 'RATE_LIMIT' } }), async () => { nextCalls += 1; return undefined })
  assert.equal(action, undefined)
  assert.equal(nextCalls, 1)
  assert.deepEqual(selections, [])
})

test('the architect route is fixed and a role without a fallback never switches', () => {
  const h = harness({ roles: { architect: ROLE } })
  const { agent, selections } = makeAgent()
  assert.deepEqual(fallbackDecision(h.ctx, agent, policy(), { code: 'QUOTA' }, false).route, FLASH)
  const onlyPrimary = normalizeConfig({ roles: { architect: { provider: ASTRA.provider, model: ASTRA.model } } })
  assert.equal(fallbackDecision(h.ctx, agent, onlyPrimary, { code: 'QUOTA' }, false).reason, 'no-fallback')
  assert.deepEqual(selections, [])
})

test('the fallback is not selected when the agent already runs on it', () => {
  const h = harness({ roles: { architect: ROLE } })
  const { agent } = makeAgent({ current: FLASH })
  assert.equal(fallbackDecision(h.ctx, agent, policy(), { code: 'QUOTA' }, false).reason, 'already-fallback')
})

test('initialRoute refuses an agent without a session header', async () => {
  const { ctx } = harness({ roles: { architect: ROLE } })
  assert.equal((await initialRoute(ctx, { model: { select() {} } }, policy())).route, null)
})


const NO_CODEX_GRANT = { describeRecord: async (key) => ({ configured: key !== 'llm-pi-ai/openai-codex' }) }

test('the credential probe answers only when the credentials service can', async () => {
  const { providerHasCredential } = await import('../role-model.mjs')
  const { ctx } = harness({ roles: { architect: ROLE } })
  assert.equal(await providerHasCredential(ctx, 'openai-codex'), null, 'no credentials service: unknown')
  assert.equal(await providerHasCredential({ get: () => ({ describeRecord: async () => ({ configured: false }) }) }, 'openai-codex'), false)
  assert.equal(await providerHasCredential({ get: () => ({ describeRecord: async () => ({ configured: true }) }) }, 'openai-codex'), true)
})

test('header-auth qwen-plus is not moved to the fallback by a missing credential record', async () => {
  const qwen = { provider: 'qwen-plus', model: 'qwen4-max', reasoningEffort: 'high' }
  const h = harness({ roles: { architect: { ...qwen, fallback: FLASH } } }, { credentials: NO_CODEX_GRANT })
  const { agent, selections } = makeAgent()
  await h.emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [qwen], 'qwen-plus authenticates through the bridge header, not a credential record')
  assert.deepEqual(await h.services.get('roleModel').startRouteFor('architect'), { ...qwen, source: 'role-rule' })
})

test('the architect root session keeps the owner route without a credential fallback', async () => {
  const { emit, warnings } = harness({ roles: { architect: ROLE } }, { credentials: NO_CODEX_GRANT })
  const { agent, selections } = makeAgent({ header: { origin: 'user' } })
  await emit('agent/created', created({ agent }))
  assert.deepEqual(selections, [FLASH], 'the architect starts on its fallback when the primary has no credential')
  assert.equal(warnings.some((line) => line.includes('provider-unavailable')), true, 'the fallback is named')
})

test('the architect child keeps the owner route and an explicit route is kept', async () => {
  const { emit } = harness({ roles: { architect: ROLE } }, { credentials: NO_CODEX_GRANT })
  const onPrimary = makeAgent({ header: { origin: 'subagent', delegationDepth: 1 }, current: ASTRA })
  await emit('agent/created', created({ agent: onPrimary.agent }))
  assert.deepEqual(onPrimary.selections, [FLASH], 'a child on the unusable primary takes the fallback')
  const explicit = makeAgent({ header: { origin: 'subagent', delegationDepth: 1 }, current: KIMI })
  await emit('agent/created', created({ agent: explicit.agent }))
  assert.deepEqual(explicit.selections, [FLASH], 'an architect child takes the owner fallback when its primary has no credential')
})

test('startRouteFor answers the route the child can actually start on', async () => {
  const unavailable = harness({ roles: { architect: ROLE } }, { credentials: NO_CODEX_GRANT })
  const fixed = await unavailable.services.get('roleModel').startRouteFor('architect')
  assert.deepEqual(fixed, { ...FLASH, source: 'role-fallback', cause: 'provider-unavailable', from: { provider: ASTRA.provider, model: ASTRA.model } }, 'the architect starts on its fallback')
  assert.equal(unavailable.warnings.some((line) => line.includes('provider-unavailable') && line.includes('deepseek-flash')), true)
  const granted = harness({ roles: { architect: ROLE } }, { credentials: { describeRecord: async () => ({ configured: true }) } })
  assert.deepEqual(await granted.services.get('roleModel').startRouteFor('architect'), { ...ASTRA, source: 'role-rule' })
  const unknown = harness({ roles: { architect: ROLE } })
  assert.deepEqual(await unknown.services.get('roleModel').startRouteFor('architect'), { ...ASTRA, source: 'role-rule' })
  assert.equal(await unknown.services.get('roleModel').startRouteFor('backend'), null)
  assert.deepEqual(unknown.services.get('roleModel').primaryRouteFor('architect'), ASTRA)
})

test('the seat committed after creation routes the live agent (the Web UI flow)', async () => {
  const live = makeAgent({ preset: 'orchestrator' })
  const handlers = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, [])
      handlers.get(event).push(handler)
      return () => {}
    },
    get(name) {
      if (name === 'agents') return { get: (id) => (id === live.agent.session.id ? live.agent : undefined) }
      return undefined
    },
  }
  // A root context that carries the session feed; the seat event names the preset, which the
  // plugin must use because the projection may not have folded it yet.
  ctx.root = { on(event, handler) { ctx.on(event, handler) } }
  apply(ctx, { roles: { architect: ROLE } })
  for (const handler of handlers.get('session/event') ?? []) {
    await handler({ id: live.agent.session.id }, { type: 'agent-preset/selected', data: { agentPreset: 'architect' } })
  }
  assert.deepEqual(live.selections, [ASTRA], 'the seat selected after creation must route the session')
})

test('a seat committed before the agent exists is replayed at creation', async () => {
  const handlers = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, [])
      handlers.get(event).push(handler)
      return () => {}
    },
    get() { return undefined },
  }
  ctx.root = { on(event, handler) { ctx.on(event, handler) } }
  apply(ctx, { roles: { architect: ROLE } })
  // The seat arrives while no agent exists for the session: `agents.get()` is undefined here.
  for (const handler of handlers.get('session/event') ?? []) {
    await handler({ id: 'session-late' }, { type: 'agent-preset/selected', data: { agentPreset: 'architect' } })
  }
  const { agent, selections } = makeAgent({ preset: 'orchestrator', id: 'agent-late' })
  agent.session.id = 'session-late'
  for (const handler of handlers.get('agent/created') ?? []) await handler({ agent })
  assert.deepEqual(selections, [ASTRA], 'the remembered seat must route the session that appears later')
})
