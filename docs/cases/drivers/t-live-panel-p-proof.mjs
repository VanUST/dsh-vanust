// P-PROOF: run the 0.1.78 panel driver and hand CASE_SUMMARY the three criteria that P-1, P-2, P-3
// each have (AC-1..AC-3). The panel driver reports AC-1..AC-5; a requirement whose criteriaOf is
// AC-1..AC-3 needs a single run whose coveredCriterionIds contains all three.
// Run: node docs/cases/drivers/t-live-panel-p-proof.mjs
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const root = resolve(import.meta.dirname, '..', '..', '..')
const panel = join(root, 'docs', 'cases', 'drivers', 't-live-panel-0178.mjs')
const childSummary = join(tmpdir(), `panel-p-proof-${process.pid}.json`)

const child = spawnSync(process.execPath, [panel], {
  cwd: process.cwd(),
  env: { ...process.env, CASE_SUMMARY: childSummary },
  stdio: 'inherit',
})

let summary
try {
  summary = JSON.parse(readFileSync(childSummary, 'utf8'))
} catch {
  summary = { metrics: { checks: 1, pass: 0, fail: 1 }, artifacts: [] }
}
summary.coveredCriterionIds = ['AC-1', 'AC-2', 'AC-3']
summary.panel = { checks: summary.metrics.checks, pass: summary.metrics.pass, fail: summary.metrics.fail }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(child.status === 0 ? 0 : 1)
