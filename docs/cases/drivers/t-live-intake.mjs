// Acceptance driver for I-1 and I-2 / REQ-019 and REQ-020: a requirement appears from the
// owner's message and an old requirement goes to the auto-archive. It runs the intake test and
// checks the orchestrator allow-list for analysis_intake, then aggregates them into one
// CASE_SUMMARY. The same driver file runs on the old tree (a copy of HEAD without intake and
// without the allow-list entry, carrying tests/b13) and on the working tree.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
// The six criteria of I-1 and I-2 (the REQ-019 and REQ-020 acceptance), named as the mirrors' ids.
const CRITERIA = ['I-1-C01', 'I-1-C02', 'I-1-C03', 'I-2-C01', 'I-2-C02', 'I-2-C03']

const results = []
const runSuite = (name, args) => {
  const run = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 120000 })
  const output = `${run.stdout ?? ''}\n${run.stderr ?? ''}`
  results.push({
    name,
    command: `${process.execPath} ${args.join(' ')}`,
    passed: run.status === 0,
    exitCode: run.status,
    tail: output.trim().split('\n').slice(-12).join('\n'),
  })
}
runSuite('intake-tests', ['--test', 'tests/b13/intake.test.mjs'])

// The root profile must allow the intake tool: an allow-list entry analysis_intake.
let allowOk = false
let allowDetail = 'profile/cordis.patch.yml is missing'
try {
  const profile = readFileSync(join(ROOT, 'profile/cordis.patch.yml'), 'utf8')
  allowOk = /^\s*-\s*analysis_intake\s*$/m.test(profile)
  allowDetail = allowOk ? 'allow-list entry analysis_intake present' : 'allow-list entry analysis_intake absent'
} catch (error) {
  allowDetail = String(error.message)
}
results.push({ name: 'allow-list', command: 'profile/cordis.patch.yml', passed: allowOk, exitCode: allowOk ? 0 : 1, tail: allowDetail })

const pass = results.filter((result) => result.passed).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: CRITERIA,
  results: results.map(({ name, command, passed, exitCode }) => ({ name, command, passed, exitCode })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: results.filter((result) => !result.passed).map((result) => result.name) }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(results.every((result) => result.passed) ? 0 : 1)
