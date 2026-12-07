// Acceptance driver for L-1 / REQ-017: the project record speaks the owner's language.
// It runs the human-layer test and the language-rules check of the tree it lives in and
// aggregates them into one CASE_SUMMARY. The same driver file runs on the old tree (a copy
// of HEAD without the human layer, carrying tests/b14) and on the working tree.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
// The three criteria of L-1 (REQ-017 acceptance), named as the mirror's criterion ids.
const CRITERIA = ['REQ-017-C01', 'REQ-017-C02', 'REQ-017-C03']
const SUITES = [
  { name: 'human-layer', args: ['--test', 'tests/b14/human.test.mjs'] },
  { name: 'language-rules', args: ['scripts/emit-language-rules.mjs', '--check'] },
]

const results = []
for (const suite of SUITES) {
  const run = spawnSync(process.execPath, suite.args, { cwd: ROOT, encoding: 'utf8', timeout: 120000 })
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
