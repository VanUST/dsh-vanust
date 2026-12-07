// W-2: ONE run over all four criteria.
//   AC-1 one requirement change with the impact report      <- t-live-b17
//   AC-2 removal and replacement without the owner quote    <- t-live-b17 + t-live-b18
//   AC-3 docs/cases edit in an invariant diff escalates,   <- t-live-b19
//        an empty library refuses invariant
//   AC-4 a class lighter than the actual diff is refused    <- tests/w2/class-close.test.mjs
// The sub-drivers are the measured checks of the same requirements; this driver is the one run
// C1 needs. Run: node docs/cases/drivers/t-live-w2.mjs
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const results = []
let checks = 0
let pass = 0
let fail = 0
for (const part of ['t-live-b17.mjs', 't-live-b18.mjs', 't-live-b19.mjs']) {
  const tmp = join(mkdtempSync(join(tmpdir(), 'w2-')), part + '.json')
  let crashed = ''
  try {
    execFileSync(process.execPath, [join('docs/cases/drivers', part)], { cwd: process.cwd(), env: { ...process.env, CASE_SUMMARY: tmp }, encoding: 'utf8', stdio: 'pipe' })
  } catch (error) {
    crashed = String(error?.stderr ?? error?.message ?? error)
  }
  let summary = null
  try { summary = JSON.parse(readFileSync(tmp, 'utf8')) } catch { /* no summary: the sub-driver crashed */ }
  const subChecks = Number(summary?.metrics?.checks ?? 0)
  const subPass = Number(summary?.metrics?.pass ?? 0)
  const subFail = Number(summary?.metrics?.fail ?? 0)
  checks += subChecks
  pass += subPass
  fail += subFail
  if (summary === null) { checks += 1; fail += 1 }
  results.push({ name: 'sub-driver ' + part, passed: summary !== null && subFail === 0, detail: summary === null ? crashed.slice(0, 300) : `${subChecks} checks, ${subPass} pass, ${subFail} fail` })
}

// AC-4: the close rechecks the declared class against the actual diff.
let out = ''
let exitCode = 0
try {
  out = execFileSync(process.execPath, ['--test', '--test-reporter=tap', 'tests/w2/class-close.test.mjs'], { cwd: process.cwd(), encoding: 'utf8', stdio: 'pipe' })
} catch (error) {
  exitCode = Number(error?.status ?? 1)
  out = String(error?.stdout ?? '') + String(error?.stderr ?? '')
}
const passMatch = /# pass (\d+)/.exec(out)
const failMatch = /# fail (\d+)/.exec(out)
const classPass = passMatch === null ? 0 : Number(passMatch[1])
const classFail = failMatch === null ? 1 : Number(failMatch[1])
checks += classPass + classFail
pass += classPass
fail += classFail
results.push({ name: 'class-close tests', passed: exitCode === 0 && classFail === 0, detail: `${classPass} pass, ${classFail} fail, exit ${exitCode}` })

const summary = { metrics: { checks, pass, fail }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4'], artifacts: [] }
console.log(JSON.stringify({ results, metrics: summary.metrics }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(fail === 0 ? 0 : 1)
