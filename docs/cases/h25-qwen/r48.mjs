/* R-H48: all three local Qwen Plus models are offered by DSH selection (provider models and allowedModels) without hand-editing the profile. */
import assert from 'node:assert/strict'
import { loadEffectiveProfile } from './profile.mjs'
let failed = null
let step = 'start'
try {
  step = 'qwen-models-and-selection'
  const p = await loadEffectiveProfile()
  assert.ok(p.qwen, 'the effective profile has a Qwen Plus provider with models')
  const ids = p.qwen.models.map((m) => m.id)
  for (const id of ['qwen4-max', 'qwen3.8-max', 'qwen3.8-flash']) assert.ok(ids.includes(id), 'Qwen Plus lists ' + id)
  for (const id of ['qwen4-max', 'qwen3.8-max', 'qwen3.8-flash']) assert.ok(p.allowed.some((r) => r.provider === 'qwen-plus' && r.model === id), 'DSH selection allows qwen-plus/' + id)
  const available = new Set(ids)
  for (const route of p.allowed.filter((r) => r.provider === 'qwen-plus')) assert.ok(available.has(route.model), 'an unavailable Qwen model is not offered: ' + route.model)
  assert.equal(p.allowed.filter((r) => r.provider === 'qwen-plus').length, 3, 'selection offers exactly the three available Qwen models')
  console.log(JSON.stringify({ ok: true, check: 'h25-r48', models: ids.filter((id) => id.startsWith('qwen')), allowed: p.allowed.filter((r) => r.provider === 'qwen-plus').map((r) => r.model) }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, models: 3 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h25-r48', failedAt: step, message: e instanceof Error ? e.message.slice(0, 800) : String(e) })) }
if (failed !== null) process.exit(1)
