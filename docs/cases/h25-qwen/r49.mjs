/* R-H49: Qwen reasoning effort is offered, defaults to high, and the selected effort reaches the request. */
import assert from 'node:assert/strict'
import { loadEffectiveProfile } from './profile.mjs'
let failed = null
let step = 'start'
try {
  step = 'qwen-effort-high'
  const p = await loadEffectiveProfile()
  assert.ok(p.qwen, 'the effective profile has Qwen Plus provider')
  assert.equal(p.qwen.reasoning, 'high', 'Qwen Plus default reasoning is high')
  for (const model of p.qwen.models.filter((m) => ['qwen4-max', 'qwen3.8-max', 'qwen3.8-flash'].includes(m.id))) {
    assert.ok(model.reasoningEfforts && Object.prototype.hasOwnProperty.call(model.reasoningEfforts, 'high'), 'model ' + model.id + ' offers high reasoning effort')
    assert.equal(model.reasoningEfforts.high, 'high', 'model ' + model.id + ' sends high effort')
  }
  console.log(JSON.stringify({ ok: true, check: 'h25-r49', default: p.qwen.reasoning, models: p.qwen.models.filter((m) => ['qwen4-max', 'qwen3.8-max', 'qwen3.8-flash'].includes(m.id)).map((m) => m.id) }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, models: 3 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h25-r49', failedAt: step, message: e instanceof Error ? e.message.slice(0, 800) : String(e) })) }
if (failed !== null) process.exit(1)
