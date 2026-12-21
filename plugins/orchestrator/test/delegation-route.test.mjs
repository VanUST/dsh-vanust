/*
PROOF: a delegation starts its child on the route the orchestrator chose, else on the role's own
  route, and never silently on a third one
Behavior: delegationRoute(ctx, args, defaults, preset) returns { provider, model, source }:
  an explicit provider/model is accepted for any preset, including routes outside the old fixed
  list and highspeed variants (source 'orchestrator'); without one, the role's route from
  @cc/dsh-role-model is used (source 'role-rule'); a role without a rule, or a composition
  without the service, keeps the configured child route (source 'default'). A half route is
  refused instead of guessed.
Fails when: an explicit choice is replaced by the default or by the role rule, the role rule is
  ignored so an ARCHITECT child silently runs on the configured default, or an explicit route is
  refused by a fixed list.
Probe: a route whose provider is OpenAI is asked one token before the child starts; a failed probe
  replaces it with the configured DeepSeek default (source 'probe-fallback'), and non-OpenAI routes
  are never probed.
Production path: plugins/orchestrator/orchestrator.mjs — delegationRoute and childRouteFor,
  called by delegate_task before any taskboard write.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { delegationRoute, childRouteFor, probeModelRoute } from '../orchestrator.mjs'
import { probeTimeoutFor, CODEX_PROBE_TIMEOUT_MS, PROBE_TIMEOUT_MS, QWEN_PROBE_TIMEOUT_MS } from '../lib/orch-route.mjs'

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
          ...(startRoute === null ? {} : { startRouteFor: async (preset) => (preset === 'architect' || preset === 'backend' ? startRoute : null) }),
        }
      }
      return undefined
    },
  }
}

test('an explicit provider/model from the orchestrator wins', async () => {
  const route = await delegationRoute(context(), { provider: 'kimi-coding', model: 'k3.1-pro' }, DEFAULTS, 'backend')
  assert.deepEqual(route, { provider: 'kimi-coding', model: 'k3.1-pro', source: 'orchestrator' })
})

test('any explicit route is an allowed choice for any preset', async () => {
  // The owner lets the orchestrator name any route for any preset: an explicit choice is the
  // caller's, is not replaced by the role rule, and neither the old allowedModels list nor the
  // highspeed refusal may block it.
  const route = await delegationRoute(context(), { provider: 'openai-codex', model: 'gpt-6.2-sol' }, DEFAULTS, 'backend')
  assert.deepEqual(route, { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'orchestrator' })
  const astra = await delegationRoute(context(), { provider: 'openai-codex', model: 'gpt-6.2-astra' }, DEFAULTS, 'backend')
  assert.deepEqual(astra, { provider: 'openai-codex', model: 'gpt-6.2-astra', source: 'orchestrator' })
  const fast = await delegationRoute(context(), { provider: 'kimi-coding', model: 'kimi-for-coding-highspeed' }, DEFAULTS, 'ux')
  assert.deepEqual(fast, { provider: 'kimi-coding', model: 'kimi-for-coding-highspeed', source: 'orchestrator' })
  const noSelection = await delegationRoute({ get() { return undefined } }, { provider: 'deepseek-official', model: 'deepseek-v4-pro' }, DEFAULTS, 'docs')
  assert.deepEqual(noSelection, { provider: 'deepseek-official', model: 'deepseek-v4-pro', source: 'orchestrator' })
})

test('without an explicit route the role rule supplies it', async () => {
  const roleRoute = { provider: 'openai-codex', model: 'gpt-6.2-sol', reasoningEffort: 'high' }
  const route = await delegationRoute(context({ roleRoute }), {}, DEFAULTS, 'architect')
  assert.deepEqual(route, { provider: 'openai-codex', model: 'gpt-6.2-sol', reasoningEffort: 'high', source: 'role-rule' })
  const xhigh = await delegationRoute(context({ roleRoute: { ...roleRoute, reasoningEffort: 'xhigh' } }), {}, DEFAULTS, 'architect')
  assert.equal(xhigh.reasoningEffort, 'xhigh', 'the role rule effort is part of the child route')
})

test('a role without a rule and a composition without the service keep the default', async () => {
  const roleRoute = { provider: 'openai-codex', model: 'gpt-6.2-sol' }
  assert.deepEqual(await delegationRoute(context({ roleRoute }), {}, DEFAULTS, 'backend'), { ...DEFAULTS, source: 'default' })
  assert.deepEqual(await delegationRoute({ get() { return undefined } }, {}, DEFAULTS, 'backend'), { ...DEFAULTS, source: 'default' })
})

test('a half route is refused, not guessed', async () => {
  await assert.rejects(delegationRoute(context(), { provider: 'kimi-coding' }, DEFAULTS, 'architect'), /supply both or neither/)
  assert.throws(() => childRouteFor(context(), { model: 'gpt-6.2-astra' }, DEFAULTS), /supply both or neither/)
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
  const route = await delegationRoute(context({ startRoute }), {}, DEFAULTS, 'backend')
  assert.deepEqual(route, { provider: 'deepseek-official', model: 'deepseek-flash', source: 'role-fallback', cause: 'provider-unavailable' })
})

test('a role that can start keeps its primary, and an explicit route still wins over both', async () => {
  const startRoute = { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'role-rule' }
  assert.deepEqual(await delegationRoute(context({ startRoute }), {}, DEFAULTS, 'backend'), { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'role-rule' })
  assert.deepEqual(
    await delegationRoute(context({ startRoute }), { provider: 'kimi-coding', model: 'k3.1-pro' }, DEFAULTS, 'backend'),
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

test('childRouteFor accepts any explicit pair and keeps the configured default when omitted', () => {
  assert.deepEqual(childRouteFor(context(), { provider: 'deepseek-official', model: 'deepseek-flash' }, DEFAULTS), DEFAULTS)
  assert.deepEqual(childRouteFor(context(), { provider: 'astra', model: 'sokimi' }, DEFAULTS), { provider: 'astra', model: 'sokimi' })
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

test('an architect probe failure is refused by name, with no deepseek fallback', async () => {
  const ctx = withLlm(context({ roleRoute: { provider: 'openai-codex', model: 'gpt-6.3-astra', reasoningEffort: 'xhigh' } }), () => failingStream())
  await assert.rejects(
    delegationRoute(ctx, {}, DEFAULTS, 'architect'),
    (error) => error?.code === 'architect_unavailable' && /no substitute model or child/.test(String(error.message)),
  )
})

test('an explicit route does not replace the owner Astra route of the architect', async () => {
  const ctx = withLlm(context({ roleRoute: { provider: 'openai-codex', model: 'gpt-6.3-astra', reasoningEffort: 'xhigh' } }), () => okStream())
  assert.deepEqual(
    await delegationRoute(ctx, { provider: 'kimi-coding', model: 'k3.1-pro' }, DEFAULTS, 'architect'),
    { provider: 'openai-codex', model: 'gpt-6.3-astra', reasoningEffort: 'xhigh', source: 'role-rule' },
  )
})

test('an explicit OpenAI route whose probe fails is refused by name, not replaced', async () => {
  const ctx = withLlm(context(), () => failingStream())
  await assert.rejects(
    delegationRoute(ctx, { provider: 'openai-codex', model: 'gpt-6.2-sol' }, DEFAULTS, 'backend'),
    (error) => error?.code === 'route_unavailable' && /openai-codex\/gpt-6.2-sol/.test(String(error.message)) && /authorization failure/.test(String(error.message)) && /no substitute model or child/.test(String(error.message)) && error?.probe?.reason === 'auth',
  )
})

test("the rule\'s OpenAI route is probed too, and a failed probe falls back to deepseek", async () => {
  const startRoute = { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'role-rule' }
  const ctx = withLlm(context({ startRoute }), () => failingStream())
  const route = await delegationRoute(ctx, {}, DEFAULTS, 'backend')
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
    await delegationRoute(ctx, { provider: 'openai-codex', model: 'gpt-6.2-sol' }, DEFAULTS, 'backend'),
    { provider: 'openai-codex', model: 'gpt-6.2-sol', source: 'orchestrator' },
  )
})

test('a non-OpenAI route never pays for the probe', async () => {
  let calls = 0
  const ctx = withLlm(context(), () => { calls += 1; return okStream() })
  assert.deepEqual(
    await delegationRoute(ctx, { provider: 'kimi-coding', model: 'k3.1-pro' }, DEFAULTS, 'backend'),
    { provider: 'kimi-coding', model: 'k3.1-pro', source: 'orchestrator' },
  )
  assert.equal(calls, 0)
})

test('a hanging probe counts as unavailable', async () => {
  const ctx = withLlm(context(), () => (async function* () { await new Promise(() => {}) })())
  const probe = await probeModelRoute(ctx, { provider: 'openai-codex', model: 'gpt-6.2-sol' }, { timeoutMs: 25 })
  assert.equal(probe.ok, false)
  assert.equal(probe.reason, 'timeout')
  assert.equal(probe.timeoutMs, 25)
  assert.equal(probeTimeoutFor({ provider: 'qwen-plus', model: 'qwen4-max' }), QWEN_PROBE_TIMEOUT_MS)
  assert.equal(probeTimeoutFor({ provider: 'openai-codex', model: 'gpt-6.3-astra' }), CODEX_PROBE_TIMEOUT_MS)
  assert.ok(CODEX_PROBE_TIMEOUT_MS > PROBE_TIMEOUT_MS)
  assert.equal(probeTimeoutFor({ provider: 'openai-codex', model: 'gpt-6.3-astra' }, { timeoutMs: 25 }), 25)
})
