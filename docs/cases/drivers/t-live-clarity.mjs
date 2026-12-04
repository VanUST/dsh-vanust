// Acceptance driver for A-1 / REQ-021: the owner's "unclear" signal and the selective audit.
// It runs the clarity tests and the audit script (--limit 2), checks that the audit prints a list
// with record addresses and does not write the analysis records, then aggregates the results into
// one CASE_SUMMARY. The same driver file runs on the old tree (a copy of HEAD without clarity_signal
// and without the audit script, carrying tests/b16) and on the working tree.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
// The three criteria of A-1 (REQ-021 acceptance), named as the mirror's criterion ids.
const CRITERIA = ['A-1-C01', 'A-1-C02', 'A-1-C03']

const analysisDigest = () => {
  const dir = join(ROOT, 'docs/analysis')
  const hash = createHash('sha256')
  for (const name of readdirSync(dir).filter((entry) => entry.endsWith('.json')).sort()) hash.update(name).update(readFileSync(join(dir, name)))
  return hash.digest('hex')
}

const results = []
const runSuite = (name, args) => {
  const run = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: 120000 })
  const output = `${run.stdout ?? ''}\n${run.stderr ?? ''}`
  const result = {
    name,
    command: `${process.execPath} ${args.join(' ')}`,
    passed: run.status === 0,
    exitCode: run.status,
    tail: output.trim().split('\n').slice(-12).join('\n'),
  }
  results.push(result)
  return { output, result }
}

runSuite('clarity-tests', ['--test', 'tests/b16/clarity.test.mjs'])

const before = analysisDigest()
const audit = runSuite('clarity-audit', ['scripts/audit-clarity.mjs', '--limit', '2'])
const after = analysisDigest()
audit.result.passed = audit.result.exitCode === 0
  && /clarity-audit:/m.test(audit.output)
  && /docs\/analysis\//m.test(audit.output)
  && before === after
audit.result.analysisUnchanged = before === after

const pass = results.filter((result) => result.passed).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: CRITERIA,
  results: results.map(({ name, command, passed, exitCode }) => ({ name, command, passed, exitCode })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: results.filter((result) => !result.passed).map((result) => result.name) }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(results.every((result) => result.passed) ? 0 : 1)
