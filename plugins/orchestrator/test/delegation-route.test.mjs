/*
PROOF: a delegation starts its child on the route the orchestrator chose, else on the role's own
  route, and never silently on a third one
Behavior: delegationRoute(ctx, args, defaults, preset) returns { provider, model, source }:
  an explicit provider/model wins and is validated against the allowed child routes
  (source 'orchestrator'); without one, the role's route from @cc/dsh-role-model is used
  (source 'role-rule'); a role without a rule, or a composition without the service, keeps the
  configured child route (source 'default'). A half route and a route outside allowedModels are
  refused instead of guessed.
Fails when: an explicit choice is replaced by the default or by the role rule, the role rule is
  ignored so an ARCHITECT child silently runs on the configured default, or a disallowed explicit
  route is accepted.
Probe: a route whose provider is OpenAI is asked one token before the child starts; a failed probe
  replaces it with the configured DeepSeek default (source 'probe-fallback'), and non-OpenAI routes
  are never probed.
Production path: plugins/orchestrator/orchestrator.mjs — delegationRoute and childRouteFor,
  called by delegate_task before any taskboard write.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { delegationRoute, childRouteFor, probeModelRoute } from '../orchestrator.mjs'

const DEFAULTS = { provider: 'deepseek-official', model: 'deepseek-flash' }
const ALLOWED = { enabled: true, allowedModels: [
  { provider: 'deepseek-official', model: 'deepseek-flash' },
  { provider: 'kimi-coding', model: 'k3.1-pro' },
  { provider: 'kimi-coding', model: 'kimi-for-coding' },
  { provider: 'openai-codex', model: 'gpt-6.2-sol' },
] }

/** A context with only the two services the route decision reads. */
function context({ roleRoute = null, startRoute = null, selection = ALLOWED } = {}) {
  return {
    get(name) {
      if (name === 'subagentModelSelection') return { current: () => selection }
      if (name === 'roleModel' && (roleRoute !== null || startRoute !== null)) {
        return {
          primaryRouteFor: (preset) => (preset === 'architect' && roleRoute !== null ? roleRoute : null),
          ...(startRoute === null ? {} : { startRouteFor: async (preset) => (preset === 'architect' ? startRoute : null) }),
        }
      }
      return undefined
    },
  }
}

test('an explicit provider/model from the orchestrator wins', async () => {
  const route = await delegationRoute(context(), { provider: 'kimi-coding', model: 'k3.1-pro' }, DEFAULTS, 'architect')
  assert.deepEqual(route, { provider: 'kimi-coding', model: 'k3.1-pro', source: 'orchestrator' })
})

test('the gpt route is an allowed explicit choice', async () => {
  // The owner made the ARCHITECT route selectable by the orchestrator: allowedModels now names
  // it, so an explicit choice is the caller's and is not replaced by the role rule.
  const route = await delegationRoute(context(), { provider: 'openai-codex', model: 'gpt-6.2-sol' }, DEFAULTS, 'architect')
  assert.deepEqual(route, { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'orchestrator' })
})

test('without an explicit route the role rule supplies it', async () => {
  const roleRoute = { provider: 'openai-codex', model: 'gpt-6.2-sol', reasoningEffort: 'high' }
  const route = await delegationRoute(context({ roleRoute }), {}, DEFAULTS, 'architect')
  assert.deepEqual(route, { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'role-rule' })
})

test('a role without a rule and a composition without the service keep the default', async () => {
  const roleRoute = { provider: 'openai-codex', model: 'gpt-6.2-sol' }
  assert.deepEqual(await delegationRoute(context({ roleRoute }), {}, DEFAULTS, 'backend'), { ...DEFAULTS, source: 'default' })
  assert.deepEqual(await delegationRoute({ get() { return undefined } }, {}, DEFAULTS, 'architect'), { ...DEFAULTS, source: 'default' })
})

test('an explicit route outside the allowed child routes is refused, not downgraded', async () => {
  await assert.rejects(
    delegationRoute(context(), { provider: 'openai-codex', model: 'gpt-6.2-astra' }, DEFAULTS, 'architect'),
    /not an allowed child route/,
  )
  await assert.rejects(delegationRoute(context(), { provider: 'kimi-coding' }, DEFAULTS, 'architect'), /supply both or neither/)
})


test('the role route is the one the machine can start: no credential means the role fallback', async () => {
  // The 2026-12-01 ARCHITECT failure: the rule's primary is openai-codex/gpt-6.2-sol, the machine
  // has no grant for it, and the child's first request died PI_AI_ERROR. The route decision now
  // starts the child on the rule's fallback and records why.
  const startRoute = {
    provider: 'deepseek-official',
    model: 'deepseek-flash',
    source: 'role-fallback',
    cause: 'provider-unavailable',
    from: { provider: 'openai-codex', model: 'gpt-6.2-sol' },
  }
  const route = await delegationRoute(context({ startRoute }), {}, DEFAULTS, 'architect')
  assert.deepEqual(route, { provider: 'deepseek-official', model: 'deepseek-flash', source: 'role-fallback', cause: 'provider-unavailable' })
})

test('a role that can start keeps its primary, and an explicit route still wins over both', async () => {
  const startRoute = { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'role-rule' }
  assert.deepEqual(await delegationRoute(context({ startRoute }), {}, DEFAULTS, 'architect'), { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'role-rule' })
  assert.deepEqual(
    await delegationRoute(context({ startRoute }), { provider: 'kimi-coding', model: 'k3.1-pro' }, DEFAULTS, 'architect'),
    { provider: 'kimi-coding', model: 'k3.1-pro', source: 'orchestrator' },
  )
})

test('a failing startRouteFor falls back to the rule as written, not to the default', async () => {
  const roleRoute = { provider: 'openai-codex', model: 'gpt-6.2-sol' }
  const ctx = {
    get(name) {
      if (name === 'subagentModelSelection') return { current: () => ALLOWED }
      if (name === 'roleModel') return { primaryRouteFor: (preset) => (preset === 'architect' ? roleRoute : null), startRouteFor: async () => { throw new Error('credentials unavailable') } }
      return undefined
    },
  }
  assert.deepEqual(await delegationRoute(ctx, {}, DEFAULTS, 'architect'), { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'role-rule' })
})

test('childRouteFor keeps validating the explicit pair on its own', () => {
  assert.deepEqual(childRouteFor(context(), { provider: 'deepseek-official', model: 'deepseek-flash' }, DEFAULTS), DEFAULTS)
  assert.deepEqual(childRouteFor(context(), {}, DEFAULTS), DEFAULTS)
})

/** A context that also mounts the llm service the availability probe calls. */
function withLlm(base, stream) {
  return {
    ...base,
    get(name) {
      if (name === 'llm') return { stream }
      return base.get(name)
    },
  }
}

const okStream = async function* () {
  yield { type: 'text-delta', index: 0, text: 'ok' }
  yield { type: 'finish', reason: { kind: 'stop' } }
}
const failingStream = async function* () {
  yield { type: 'finish', reason: { kind: 'error', failure: { code: 'INVALID_CREDENTIAL', message: 'grant expired' } } }
}

test('an OpenAI route whose probe fails starts the child on the deepseek default', async () => {
  const ctx = withLlm(context(), () => failingStream())
  const route = await delegationRoute(ctx, { provider: 'openai-codex', model: 'gpt-6.2-sol' }, DEFAULTS, 'architect')
  assert.deepEqual(route, {
    ...DEFAULTS,
    source: 'probe-fallback',
    cause: 'provider-unavailable',
    from: { provider: 'openai-codex', model: 'gpt-6.2-sol' },
  })
})

test("the rule\'s OpenAI route is probed too, and a failed probe falls back to deepseek", async () => {
  const startRoute = { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'role-rule' }
  const ctx = withLlm(context({ startRoute }), () => failingStream())
  const route = await delegationRoute(ctx, {}, DEFAULTS, 'architect')
  assert.deepEqual(route, {
    ...DEFAULTS,
    source: 'probe-fallback',
    cause: 'provider-unavailable',
    from: { provider: 'openai-codex', model: 'gpt-6.2-sol' },
  })
})

test('a working OpenAI model keeps the decided route', async () => {
  const ctx = withLlm(context(), () => okStream())
  assert.deepEqual(
    await delegationRoute(ctx, { provider: 'openai-codex', model: 'gpt-6.2-sol' }, DEFAULTS, 'architect'),
    { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'orchestrator' },
  )
})

test('a non-OpenAI route never pays for the probe', async () => {
  let calls = 0
  const ctx = withLlm(context(), () => { calls += 1; return okStream() })
  assert.deepEqual(
    await delegationRoute(ctx, { provider: 'kimi-coding', model: 'k3.1-pro' }, DEFAULTS, 'architect'),
    { provider: 'kimi-coding', model: 'k3.1-pro', source: 'orchestrator' },
  )
  assert.equal(calls, 0)
})

test('a hanging probe counts as unavailable', async () => {
  const ctx = withLlm(context(), () => (async function* () { await new Promise(() => {}) })())
  const probe = await probeModelRoute(ctx, { provider: 'openai-codex', model: 'gpt-6.2-sol' }, { timeoutMs: 25 })
  assert.deepEqual(probe, { ok: false, error: 'probe-timeout' })
})
