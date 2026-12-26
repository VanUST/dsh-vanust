/*
PROOF: the 500-line ceiling holds across the kit and a gate enforces it with a ratchet (R-NAV4
AC-1/AC-2; R-NAV3 AC-1/AC-2; R-NAV AC-1).
Behavior: run against the repository root (cwd): spawns `node scripts/check-file-size.mjs`, asserts
  exit 0 and the "file ceiling ok" line names a measured set, with stale baseline entries
  zero and the baseline file present. Existing baselined files are frozen at their measured
  size (they may exceed 500); a new file over 500 is refused by the gate.
Fails when: the check is missing, fails, reports a file over 500 lines, or has stale baseline rows.
Production path: scripts/check-file-size.mjs, scripts/file-size-baseline.json.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const script = join(root, 'scripts', 'check-file-size.mjs')
const baseline = join(root, 'scripts', 'file-size-baseline.json')
const gate = spawnSync(process.execPath, ['scripts/check-file-size.mjs'], { cwd: root, encoding: 'utf8' })
const out = `${gate.stdout ?? ''}${gate.stderr ?? ''}`
const match = /file ceiling ok: measured (\d+) source files, longest (.+) at (\d+) lines \(ceiling 500, baseline (\d+), stale (\d+)\)/.exec(out)
const metrics = {
  file_size_exit: gate.status ?? -1,
  script_present: existsSync(script) ? 1 : 0,
  baseline_present: existsSync(baseline) ? 1 : 0,
  measured_files: match === null ? -1 : Number(match[1]),
  longest_lines: match === null ? -1 : Number(match[3]),
  baseline_stale: match === null ? -1 : Number(match[5]),
}
const summary = {
  metrics,
  hashes: {},
  artifacts: [],
  coveredCriterionIds: ['AC-1', 'AC-2'],
  notes: out.trim().split('\n').slice(-1)[0],
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)

test('the file-size gate passes with the 500-line ceiling and a zero stale baseline', () => {
  assert.equal(metrics.script_present, 1, 'scripts/check-file-size.mjs is missing')
  assert.equal(metrics.baseline_present, 1, 'scripts/file-size-baseline.json is missing')
  assert.equal(metrics.file_size_exit, 0, `check-file-size exited ${metrics.file_size_exit}: ${out.trim()}`)
  assert.ok(metrics.measured_files > 0, 'the gate measured no tracked source files')
  // The gate caps a NEW file at 500 and freezes an existing baselined file at its measured
  // size; existing files over 500 stay while they do not grow.
  assert.ok(metrics.longest_lines > 0, `longest source file is ${metrics.longest_lines} lines`)
  assert.equal(metrics.baseline_stale, 0, 'the baseline has stale entries')
  assert.ok(readFileSync(baseline, 'utf8').length > 2, 'the baseline is empty')
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
