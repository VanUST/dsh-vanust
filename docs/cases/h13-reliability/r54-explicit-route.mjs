/*
CASE R-H54 (ARCH-H-23): an explicit route is not silently substituted, and probe timeout is told apart
from an authorization failure with the probe result visible to the owner.
Inputs: the orchestrator route module with a fake llm service: one answering unauthorized, one hanging.
Oracle (REQ-110 AC-1..AC-3): an explicitly requested route that fails its probe is refused with
route_unavailable and no substitute route returned; timeout and auth have distinct named causes; the
thrown refusal carries the probe result (ok:false, reason, error) and the cause in its message.
Fails when: the explicit route is silently replaced by the default, timeout and auth share one cause,
or the owner cannot see the probe result/reason.
*/
import assert from 'node:assert/strict'
import { delegationRoute, probeModelRoute, withProbe } from '../../../plugins/orchestrator/lib/orch-route.mjs'

const defaults = { provider: 'deepseek', model: 'deepseek-chat' }
const route = { provider: 'openai', model: 'gpt-test' }

const ctxWith = (stream) => ({
  get: (name) => (name === 'llm' ? { stream } : undefined),
  logger: { warn() {} },
})
const authStream = async function* () {
  yield { type: 'finish', reason: { kind: 'error', failure: { message: '401 unauthorized: token expired' } } }
}
const hangStream = (options) => (async function* () {
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 20000)
    const done = () => { clearTimeout(timer); resolve() }
    options?.signal?.addEventListener('abort', done, { once: true })
  })
  yield { type: 'finish' }
})()
const okStream = async function* () {
  yield { type: 'finish', reason: { kind: 'stop' } }
}

// AC-1: an explicit route that passes the probe is kept as given.
{
  const decided = await delegationRoute(ctxWith(okStream), route, defaults, 'backend')
  assert.equal(decided.provider, route.provider, 'AC-1: an explicit provider is kept when the probe passes')
  assert.equal(decided.model, route.model, 'AC-1: an explicit model is kept when the probe passes')
  assert.equal(decided.source, 'orchestrator', 'AC-1: the decision names the explicit route as its source')
}

// AC-1 + AC-2 + AC-3: explicit route that fails the auth probe is refused, not silently replaced.
{
  let error
  try {
    await delegationRoute(ctxWith(authStream), route, defaults, 'backend')
  } catch (caught) {
    error = caught
  }
  assert.ok(error !== undefined, 'AC-1: a failed probe refuses the explicit route instead of returning a substitute')
  assert.equal(error.code, 'route_unavailable', 'AC-1: the refusal names route_unavailable')
  assert.equal(error.probe?.ok, false, 'AC-3: the refusal carries the failed probe result')
  assert.equal(error.probe?.reason, 'auth', 'AC-2: an authorization failure is named auth')
  assert.match(String(error.message), /authorization failure/i, 'AC-2: the message names the authorization failure')
  assert.match(String(error.message), /no substitute/i, 'AC-1: the refusal says no substitute was started')
  assert.ok(!String(error.message).includes('deepseek/deepseek-chat'), 'AC-1: the refusal does not silently move to the default route')
}

// AC-2 + AC-3: a hanging probe is named timeout, distinct from auth, with its result visible.
{
  const probe = await probeModelRoute(ctxWith(hangStream), route, { timeoutMs: 40 })
  assert.equal(probe.ok, false, 'AC-2: a hanging probe fails')
  assert.equal(probe.reason, 'timeout', 'AC-2: a hanging probe is named timeout')
  assert.equal(probe.timeoutMs, 40, 'AC-2: the probe result names the timeout budget')

  const authProbe = await probeModelRoute(ctxWith(authStream), route, { timeoutMs: 1000 })
  assert.equal(authProbe.reason, 'auth', 'AC-2: an authorization failure is named auth')
  assert.notEqual(probe.reason, authProbe.reason, 'AC-2: timeout and authorization are different causes')

  let error
  try {
    await withProbe(ctxWith(hangStream), { ...route, source: 'orchestrator' }, defaults)
  } catch (caught) {
    error = caught
  }
  assert.ok(error !== undefined, 'AC-1: a timed-out explicit route is refused, not replaced')
  assert.equal(error.code, 'route_unavailable', 'AC-2: the timeout refusal names route_unavailable')
  assert.equal(error.probe?.reason, 'timeout', 'AC-3: the refusal carries the timeout probe result')
  assert.match(String(error.message), /timeout after \d+ ms/i, 'AC-2: the message names the timeout separately')
  assert.ok(!/authorization failure/i.test(String(error.message)), 'AC-2: the timeout message is not an authorization failure')
  assert.match(String(error.message), /no substitute/i, 'AC-1: the timeout refusal says no substitute was started')
}

assert.ok(!process.env.CASE_NEGATIVE_CONTROL, 'CASE_NEGATIVE_CONTROL: ' + process.env.CASE_NEGATIVE_CONTROL)
console.log(JSON.stringify({ ok: true, case: 'R-H54', auth: 'auth', timeout: 'timeout', explicitRefused: true }))
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({
    metrics: { passed: 1 },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    notes: 'R-H54: explicit failing route refused with probe result; timeout and auth are distinct causes',
  }))
}
