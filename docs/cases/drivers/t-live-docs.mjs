// Acceptance driver for D-1 / REQ-018: the registry of live documents and the write gate.
// It runs the registry-gate tests, the registry-only check and the --propose refusal of an
// ephemeral document (the file must not be created), and aggregates them into one CASE_SUMMARY.
// The same driver file runs on the old tree (a copy of HEAD without the registry and the gate,
// carrying tests/b20) and on the working tree.
import { spawnSync } from 'node:child_process'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
// The four criteria of D-1 (REQ-018 acceptance), named as the mirror's criterion ids.
const CRITERIA = ['REQ-018-C01', 'REQ-018-C02', 'REQ-018-C03', 'REQ-018-C04']
const PROBE = join(ROOT, 'docs/plan-d1-probe.md')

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
  return { status: run.status, output }
}

runSuite('registry-gate-tests', ['--test', 'tests/b20/registry-gate.test.mjs'])
runSuite('registry-only', ['scripts/check-documentation.mjs', '--registry-only'])

// The write gate must refuse the ephemeral probe with document_ephemeral and must not create it.
const probe = runSuite('propose-refusal', ['scripts/check-documentation.mjs', '--registry-only', '--propose', 'docs/plan-d1-probe.md'])
const created = existsSync(PROBE)
if (created) rmSync(PROBE, { force: true }) // keep the tree clean even when the gate fails
const refusal = results[results.length - 1]
refusal.passed = probe.status === 1 && /document_ephemeral/.test(probe.output) && !created
refusal.created = created

const pass = results.filter((result) => result.passed).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: CRITERIA,
  results: results.map(({ name, command, passed, exitCode }) => ({ name, command, passed, exitCode })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: results.filter((result) => !result.passed).map((result) => result.name) }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(results.every((result) => result.passed) ? 0 : 1)
