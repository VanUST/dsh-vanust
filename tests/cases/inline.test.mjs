/*
PROOF: acceptance case R-INLINE - every module states its four-field block and the outline shows purpose, not body
Behaviour: runs the outline purpose test and check-inline-docs on the tree, checks its registration
  in make verify and the baseline, and runs check-inline-docs --root on a temp tree with a module
  missing the four-field block; writes CASE_SUMMARY.
Fails when: the outline returns a body or loses the purpose, a module without one of the four fields
  passes, check-inline-docs leaves make verify, or the baseline has stale entries.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = process.cwd()
const run = (args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' })
const jobs = {
  inline_purpose_exit: ['--test', 'plugins/outline/test/purpose.test.mjs'],
  inline_check_exit: ['scripts/check-inline-docs.mjs'],
}
const metrics = {}
const outs = {}
const tails = {}
for (const [name, args] of Object.entries(jobs)) {
  const r = run(args)
  metrics[name] = r.status ?? -1
  outs[name] = `${r.stdout ?? ''}${r.stderr ?? ''}`
  tails[name] = outs[name].trim().split('\n').slice(-1)[0].slice(0, 160)
}
const inlineMatch = /baseline (\d+), stale (\d+)\)/.exec(outs.inline_check_exit)
metrics.inline_baseline_frozen = inlineMatch === null ? -1 : Number(inlineMatch[1])
metrics.inline_baseline_stale = inlineMatch === null ? -1 : Number(inlineMatch[2])
metrics.inline_verify_registered = readFileSync(join(root, 'Makefile'), 'utf8').includes('node scripts/check-inline-docs.mjs') ? 1 : 0
const tmpRoot = mkdtempSync(join(tmpdir(), 'inline-ratchet-'))
mkdirSync(join(tmpRoot, 'plugins', 'demo'), { recursive: true })
mkdirSync(join(tmpRoot, 'scripts'), { recursive: true })
writeFileSync(join(tmpRoot, 'plugins', 'demo', 'index.mjs'), 'export function a() { return 1 }\n')
const ratchet = run(['scripts/check-inline-docs.mjs', '--root', tmpRoot])
metrics.inline_missing_exit = ratchet.status ?? -1
metrics.inline_missing_aggregated = /missing the module-level four-field block 1/.test(`${ratchet.stdout ?? ''}${ratchet.stderr ?? ''}`) ? 1 : 0
const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2'], notes: JSON.stringify(tails) }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-INLINE: outline shows purpose without body, the four-field check holds the frozen baseline', () => {
  assert.equal(metrics.inline_purpose_exit, 0, `purpose test exited ${metrics.inline_purpose_exit}: ${tails.inline_purpose_exit}`)
  assert.equal(metrics.inline_check_exit, 0, `check-inline-docs exited ${metrics.inline_check_exit}: ${tails.inline_check_exit}`)
  assert.equal(metrics.inline_baseline_stale, 0, 'the inline-docs baseline has stale entries')
  assert.equal(metrics.inline_verify_registered, 1, 'check-inline-docs is not registered in make verify')
  assert.equal(metrics.inline_missing_exit, 1, 'a module without the block did not fail the check')
  assert.equal(metrics.inline_missing_aggregated, 1, 'the missing-block count is not aggregated')
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
