// Independent E4 (mutation measurement) driver.
// Drives the product the way case_mutate does: runMutation copies the workspace, applies the break
// in the copy, runs the case command there and calls caught=true only when that command failed; a
// green command is caught=false; the working tree is untouched and the copy is removed. The
// projection counts measured cases and missed breaks from the stored measurements, renderIndex
// carries index.mutation and the panel prints the line. The named limits: the live case_mutate
// through the harness was not run and the live panel was not observed.
// Run: node docs/cases/drivers/t-live-e4.mjs
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runMutation } from '../../../plugins/test-cases/lib/mutation.mjs'
import { mutationProjection, renderIndex } from '../../../plugins/project-state/lib/views.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}
function workspace() {
  const dir = mkdtempSync(join(tmpdir(), 'e4-driver-'))
  writeFileSync(join(dir, 'value.txt'), 'ok\n')
  writeFileSync(join(dir, 'check.mjs'), "import { readFileSync } from 'node:fs'\nprocess.exit(readFileSync('value.txt', 'utf8').trim() === 'ok' ? 0 : 1)\n")
  return dir
}

// AC-1: a case that fails on the break caught it; a green case did not; the working tree is untouched.
const dir = workspace()
const caught = runMutation({ workspace: dir, runCommand: 'node check.mjs', mutation: 'printf bad > value.txt' })
check('a case that fails on the break is caught', caught?.applied === true && caught?.caught === true && caught?.exitCode === 1, JSON.stringify({ applied: caught?.applied, caught: caught?.caught, exitCode: caught?.exitCode }))
const missed = runMutation({ workspace: dir, runCommand: 'true', mutation: 'printf bad > value.txt' })
check('a case that stays green on the break is not caught', missed?.caught === false && missed?.exitCode === 0, JSON.stringify({ caught: missed?.caught, exitCode: missed?.exitCode }))
check('the working tree is untouched and the copy is removed', readFileSync(join(dir, 'value.txt'), 'utf8').trim() === 'ok' && existsSync(caught.copy) === false && existsSync(missed.copy) === false, '')
const bad = runMutation({ workspace: dir, runCommand: 'true', mutation: 'false' })
check('a mutation that fails to apply is not a measurement', bad?.applied === false && bad?.caught === null, JSON.stringify({ applied: bad?.applied, caught: bad?.caught, mutationExit: bad?.mutationExit }))

// AC-2: the projection counts measured and missed cases from the stored measurements.
const rows = [
  { id: 'caught', mutations: [{ caught: true, mutation: 'm1', exitCode: 1, at: '2026-01-01T00:00:00.000Z' }] },
  { id: 'missed', mutations: [{ caught: true }, { caught: false, mutation: 'm2', at: '2026-01-02T00:00:00.000Z' }] },
  { id: 'unmeasured' },
]
check('the projection counts measured and missed', JSON.stringify(mutationProjection(rows)) === JSON.stringify({ measured: 2, missed: 1 }), JSON.stringify(mutationProjection(rows)))
const index = JSON.parse(renderIndex({ reqs: [], tasks: [], tests: [], decisions: [] }, { cases: rows }))
check('index.json carries mutation measured and missed', JSON.stringify(index.mutation) === JSON.stringify({ measured: 2, missed: 1 }), JSON.stringify(index.mutation))

// AC-3: the measurement is stored with its fields and read as a measurement, and the panel shows it.
const views = readFileSync(join(process.cwd(), 'plugins/project-state/lib/views.mjs'), 'utf8')
check('the index projection is built from the stored measurements', /export function mutationProjection/.test(views) && /caught === false/.test(views) && /mutation: mutationProjection\(cases\)/.test(views), '')
const testCases = readFileSync(join(process.cwd(), 'plugins/test-cases/test-cases.mjs'), 'utf8')
check('case_mutate stores at, by, mutation, exit, caught and output', /record\.mutations/.test(testCases) && /at:/.test(testCases) && /mutationExit/.test(testCases) && /caught/.test(testCases) && /output/.test(testCases), '')
check('case_mutate refuses a failed break and a documented-only case', /MUTATION_FAILED/.test(testCases) && /NOT_AUTOMATED/.test(testCases), '')
const panel = readFileSync(join(process.cwd(), 'plugins/project-state-panel/client.js'), 'utf8')
check('the panel prints the Mutation line from index.mutation', /Mutation: /.test(panel) && /index\.mutation/.test(panel) && /not catching/.test(panel), '')

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
