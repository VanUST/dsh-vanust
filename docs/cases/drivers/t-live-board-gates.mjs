// Acceptance driver for B-1 / REQ-016: the board closes a task by the declared rules.
// It runs the three gate test suites and the portability check of the tree it lives in and
// aggregates them into one CASE_SUMMARY. The same driver file runs on the old tree (the copy
// made from HEAD without the fixes, carrying these tests) and on the working tree.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
// The five criteria of B-1 (REQ-016 acceptance), named as the mirror's criterion ids.
const CRITERIA = ['REQ-016-C01', 'REQ-016-C02', 'REQ-016-C03', 'REQ-016-C04', 'REQ-016-C05']
const SUITES = [
  { name: 'close-gates', args: ['--test', 'plugins/taskboard/test/close-gates.test.mjs'] },
  { name: 'batch-gate', args: ['--test', 'plugins/test-cases/test/batch-gate.test.mjs'] },
  { name: 'accept-task-shell', args: ['--test', 'plugins/orchestrator/test/accept-task-shell.test.mjs'] },
  { name: 'portability', args: ['scripts/check-portability.mjs'] },
]

const results = []
for (const suite of SUITES) {
  const run = spawnSync(process.execPath, suite.args, { cwd: ROOT, encoding: 'utf8', timeout: 180000 })
  const output = `${run.stdout ?? ''}\n${run.stderr ?? ''}`
  results.push({
    name: suite.name,
    command: `${process.execPath} ${suite.args.join(' ')}`,
    passed: run.status === 0,
    exitCode: run.status,
    tail: output.trim().split('\n').slice(-12).join('\n'),
  })
}
const pass = results.filter((result) => result.passed).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: CRITERIA,
  results: results.map(({ name, command, passed, exitCode }) => ({ name, command, passed, exitCode })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: results.filter((result) => !result.passed).map((result) => result.name) }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(results.every((result) => result.passed) ? 0 : 1)
