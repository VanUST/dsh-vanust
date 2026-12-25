/* R-H51: qwen4-max, qwen3.8-max and qwen3.8-flash compact at 0.5 in all 11 profile tool sets; other model thresholds stay unchanged. */
import assert from 'node:assert/strict'
import { loadEffectiveProfile } from './profile.mjs'
let failed = null
let step = 'start'
try {
  step = 'qwen-threshold-0.5-in-11-sets'
  const p = await loadEffectiveProfile()
  const withQwen = p.compactions.filter((c) => (c.modelPolicies ?? []).some((x) => x.provider === 'qwen-plus'))
  assert.ok(withQwen.length >= 11, 'Qwen threshold policy is present in all 11 profile tool sets; found ' + withQwen.length + ' of ' + p.compactions.length)
  for (const c of withQwen) {
    for (const id of ['qwen4-max', 'qwen3.8-max', 'qwen3.8-flash']) {
      const row = (c.modelPolicies ?? []).find((x) => x.provider === 'qwen-plus' && x.model === id)
      assert.equal(row?.thresholdRatio, 0.5, 'qwen-plus/' + id + ' has thresholdRatio 0.5')
    }
  }
  const other = withQwen[0].modelPolicies.filter((x) => x.provider !== 'qwen-plus')
  assert.ok(other.some((x) => x.thresholdRatio === 0.8), 'other model thresholds remain (0.8 present)')
  console.log(JSON.stringify({ ok: true, check: 'h25-r51', sets: withQwen.length, compactions: p.compactions.length, qwen: 0.5 }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, sets: withQwen.length }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h25-r51', failedAt: step, message: e instanceof Error ? e.message.slice(0, 800) : String(e) })) }
if (failed !== null) process.exit(1)
