/*
PROOF: acceptance case R-LEGACYFIX - no legacy bypasses or class-list drift; orchestrator and analysis checks pass
Behaviour: runs every test in plugins/orchestrator/test and plugins/analysis/test in one run
  (the suites that hold the attach class inheritance, the ops-class lists and the new probes),
  and requires every file to pass with exit 0.
Fails when: an attach still lowers a task's class or a lighter explicit class is accepted, the
  class lists (L0, L1, L2, ops) drift or a dead legacy reference survives, or any check of the
  orchestrator and analysis suites fails.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const files = []
for (const dir of ['plugins/orchestrator/test', 'plugins/analysis/test']) {
  for (const name of readdirSync(dir).sort()) if (name.endsWith('.test.mjs')) files.push(join(dir, name))
}
const env = { ...process.env }
delete env.NODE_TEST_CONTEXT
const run = spawnSync(process.execPath, ['--test', ...files], { cwd: process.cwd(), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env })
const tail = `${run.stdout ?? ''}${run.stderr ?? ''}`.trim().split('\n').slice(-3).join(' | ').slice(0, 400)
const metrics = {
  suites_ok: run.status === 0 ? 1 : 0,
  suite_files: files.length,
  spec_missing: files.some((file) => file.endsWith('attach-inherit.test.mjs')) && files.some((file) => file.endsWith('ops-class.test.mjs')) ? 1 : 0,
}
const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], notes: tail }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-LEGACYFIX: the orchestrator and analysis suites pass in one run with the attach and ops-class probes', () => {
  assert.equal(metrics.spec_missing, 1, 'the attach-inherit or ops-class probe is missing')
  assert.equal(metrics.suites_ok, 1, 'suite exit ' + run.status + ': ' + tail)
})
