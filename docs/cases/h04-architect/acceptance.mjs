/*
PURPOSE   H04 acceptance in one run: one permanent architect and the full brief (AC-1), direct
          ask/reply with one open question and stale-answer refusal, xhigh route without fallback,
          busy architect and the two chat panels (AC-2). Covers R-H03, R-H08, R-H09, R-H10,
          R-H11, R-H26.
INPUTS    The three H04 drivers over disposable taskboard ledgers and plugin sources.
OUTPUTS   exit 0 only when every H04 driver exits 0 with ok true; exit 1 otherwise.
KEYWORDS  H04, acceptance, permanent architect, brief, ask, reply, xhigh, panels
*/
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const results = []
for (const name of ['permanent.mjs', 'ask-reply.mjs', 'route-panels.mjs']) {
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

console.log(JSON.stringify({ ok: true, check: 'h04-acceptance', results }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
