/*
CASE H13 acceptance of the task (AC-1..AC-4): the independent drivers for R-H52, R-H53, R-H54 and
R-H55 run in this tree and each exits 0 with its ok marker.
Inputs: the five drivers under docs/cases/h13-reliability/ (r52-vanished-executor,
r53-child-result-persisted, r53-live-task-wait, r54-explicit-route, r55-mechanical-scope-human).
Oracle: the acceptance criteria of the H13 task AC-1..AC-4 and REQ-108..REQ-111: every requirement
case measures its criteria on the product's public modules and passes on the current sources.
Fails when: any requirement driver fails (wrong product, missing behaviour) or does not print its
own ok marker.
Mapping: AC-1 -> R-H52 driver; AC-2 -> both R-H53 drivers; AC-3 -> R-H54 driver; AC-4 -> R-H55 driver.
*/
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const drivers = [
  { file: 'r52-vanished-executor.mjs', criterion: 'AC-1', marker: '"case":"R-H52"' },
  { file: 'r53-child-result-persisted.mjs', criterion: 'AC-2', marker: '"case":"R-H53"' },
  { file: 'r53-live-task-wait.mjs', criterion: 'AC-2', marker: '"case":"R-H53-live-task-wait"' },
  { file: 'r54-explicit-route.mjs', criterion: 'AC-3', marker: '"case":"R-H54"' },
  { file: 'r55-mechanical-scope-human.mjs', criterion: 'AC-4', marker: '"case":"R-H55"' },
]

const env = { ...process.env }
delete env.CASE_SUMMARY
const results = []
for (const driver of drivers) {
  const run = spawnSync(process.execPath, [join(here, driver.file)], { encoding: 'utf8', timeout: 60000, env })
  results.push({ file: driver.file, criterion: driver.criterion, status: run.status, stdout: run.stdout ?? '', stderr: run.stderr ?? '' })
}

const failed = results.filter((entry) => entry.status !== 0 || !entry.stdout.includes(drivers.find((driver) => driver.file === entry.file).marker))
assert.equal(failed.length, 0, 'AC: every H13 requirement driver must exit 0 with its ok marker; failed: ' + JSON.stringify(failed.map((entry) => ({ file: entry.file, criterion: entry.criterion, status: entry.status, stderr: entry.stderr.trim().slice(0, 500) }))))

assert.ok(!process.env.CASE_NEGATIVE_CONTROL, 'CASE_NEGATIVE_CONTROL: ' + process.env.CASE_NEGATIVE_CONTROL)
console.log(JSON.stringify({ ok: true, case: 'H13-acceptance-suite', drivers: results.length, criteria: ['AC-1', 'AC-2', 'AC-3', 'AC-4'] }))
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({
    metrics: { passed: 1, drivers_passed: results.length },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4'],
    notes: 'H13 suite: R-H52, R-H53 (two drivers), R-H54 and R-H55 drivers all exited 0 with their ok markers',
  }))
}
