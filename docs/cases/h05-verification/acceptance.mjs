/*
PURPOSE   H05 acceptance in one run: shared preparation and causeId, targeted retry with version
          mismatch and selective checkId clearing (AC-1), and the continuous scenario with
          intermediate steps and checks, risk-based verification and independence (AC-2). Covers
          R-H12, R-H13, R-H14, R-H27.
INPUTS    The three H05 drivers over disposable case libraries, taskboard boards and sources.
OUTPUTS   exit 0 only when every H05 driver exits 0 with ok true; exit 1 otherwise.
KEYWORDS  H05, acceptance, preparationId, causeId, retry, scenario, checks, risk
*/
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const results = []
for (const name of ['preparation.mjs', 'retry.mjs', 'scenario.mjs']) {
  const child = spawnSync(process.execPath, [join(root, name)], { cwd: process.cwd(), encoding: 'utf8', env: { ...process.env, CASE_SUMMARY: '' } })
  if (child.status !== 0) {
    console.error(child.stderr || child.stdout)
    assert.equal(child.status, 0, name + ' failed')
  }
  const line = (child.stdout ?? '').trim().split('\n').filter((entry) => entry.startsWith('{')).at(-1)
  const value = JSON.parse(line)
  assert.equal(value.ok, true, name + ' did not report ok true')
  results.push({ driver: name, check: value.check })
}

console.log(JSON.stringify({ ok: true, check: 'h05-acceptance', results }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
