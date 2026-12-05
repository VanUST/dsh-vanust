// Acceptance driver for R-1 / REQ-022: the project root and the launcher.
// It runs the project-root tests and checks start.sh: DSH_HOME defaults to ~/.dsh, DSH_BIN is
// taken from it, and the installed launcher exists and is executable. The driver aggregates the
// results into one CASE_SUMMARY. The same driver file runs on the old tree (a copy of 8bac98d
// before the root resolution and the launcher lines, carrying tests/b22) and on the current tree.
import { spawnSync } from 'node:child_process'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
// The three criteria of R-1 (REQ-022 acceptance), named as the mirror's criterion ids.
const CRITERIA = ['R-1-C01', 'R-1-C02', 'R-1-C03']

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
runSuite('project-root-tests', ['--test', 'tests/b22/project-root.test.mjs'])

// start.sh: the default home and the launcher it derives, and the launcher itself.
let startOk = false
let startDetail = 'start.sh is missing'
try {
  const start = readFileSync(join(ROOT, 'start.sh'), 'utf8')
  const homeDefault = /DSH_HOME=.*\$HOME\/\.dsh/.test(start)
  const binFromHome = /DSH_BIN=.*\$\{?DSH_HOME\}?\/bin\/dsh/.test(start)
  const home = process.env.DSH_HOME || join(process.env.HOME ?? '', '.dsh')
  const launcher = process.env.DSH_BIN || join(home, 'bin', 'dsh')
  let launcherOk = false
  try {
    const stat = statSync(launcher)
    launcherOk = stat.isFile() && (stat.mode & 0o111) !== 0
  } catch { /* absent or unreadable */ }
  startDetail = JSON.stringify({ homeDefault, binFromHome, launcher, launcherOk })
  startOk = homeDefault && binFromHome && launcherOk
} catch (error) {
  startDetail = String(error.message)
}
results.push({ name: 'start-sh', command: 'start.sh + ~/.dsh/bin/dsh', passed: startOk, exitCode: startOk ? 0 : 1, tail: startDetail })

const pass = results.filter((result) => result.passed).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: CRITERIA,
  results: results.map(({ name, command, passed, exitCode }) => ({ name, command, passed, exitCode })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: results.filter((result) => !result.passed).map((result) => result.name) }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(results.every((result) => result.passed) ? 0 : 1)
