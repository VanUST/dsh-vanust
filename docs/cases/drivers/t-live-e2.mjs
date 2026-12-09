// Independent E2 (the brief carries an executable oracle) driver.
// Drives the product the way a delegation does: renderBrief always carries the Oracle section - an
// explicit command, the acceptance criteria as measure:, or MISSING; oracleRefusal names a new task
// with no oracle, no acceptance and no criteria (oracle_required) and passes a task that has any of
// them; delegate_task runs that gate before creating the task row and excludes an attach.
// The named limit: the live delegate_task on the server was not run (the server is not restarted).
// Run: node docs/cases/drivers/t-live-e2.mjs
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderBrief, oracleSection, oracleRefusal } from '../../../plugins/orchestrator/orchestrator.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}
const task = (overrides = {}) => ({ id: 'task-1', title: 'Paint the button', role: 'BACKEND', objective: 'paint it', scope: ['plugins/x/client.js'], nonScope: [], acceptance: [{ text: 'the button is blue' }], ...overrides })

// AC-1: the brief carries an executable oracle - the explicit command or the criteria as measure:.
const acceptanceBrief = renderBrief(task(), { role: 'BACKEND' })
check('the brief carries the Oracle section', /Oracle \(run this and quote command, output and exit code\):/.test(acceptanceBrief), acceptanceBrief.slice(0, 300))
check('acceptance criteria become measure: lines', /measure: the button is blue/.test(acceptanceBrief), '')
const explicitBrief = renderBrief(task(), { role: 'BACKEND', oracle: 'node --test tests/button.test.mjs' })
check('an explicit oracle command is quoted in the brief', /- node --test tests\/button\.test\.mjs/.test(explicitBrief), '')
check('the oracle section prefers the explicit command', oracleSection(task(), { oracle: 'make test' }).includes('- make test'), oracleSection(task(), { oracle: 'make test' }).slice(0, 200))

// AC-2: a new task with no oracle, acceptance or criteria is refused before any row exists.
const gap = oracleRefusal({}, { acceptance: [] })
check('a new task with no measurable goal is refused oracle_required', gap?.ok === false && gap?.code === 'oracle_required', JSON.stringify(gap))
check('a task with an acceptance criterion passes the gate', oracleRefusal({ acceptance: ['the button is blue'] }, {}) === null, '')
check('a task with an oracle command passes the gate', oracleRefusal({ oracle: 'make test' }, {}) === null, '')
check('a task with criteria passes the gate', oracleRefusal({}, { criteria: [{ text: 'the button is blue' }] }) === null, '')

const source = readFileSync(join(process.cwd(), 'plugins/orchestrator/orchestrator.mjs'), 'utf8')
check('delegate_task gates every new task and reads an omitted verification as proof', /const newOracleGap = oracleRefusal\(args, \{ acceptance: args\.acceptance, criteria: args\.criteria \}\)/.test(source), '')
check('delegate_task runs the gate before creating the row', source.indexOf('newOracleGap = oracleRefusal') >= 0 && source.indexOf('newOracleGap = oracleRefusal') < source.indexOf('taskboard.create('), JSON.stringify({ gate: source.indexOf('newOracleGap = oracleRefusal'), create: source.indexOf('taskboard.create(') }))
// The attach gate reads the row OR the acceptance stated by the call (the attach patch writes no
// criteria), so a call that states its own acceptance is judged on that statement; criteria come
// only from the existing row. This is the EX-2 contract, not the old exact expression.
const attachStart = source.indexOf('const attachedOracleGap')
const attachEnd = source.indexOf('const updated = taskboard.update', attachStart)
const attachBlock = attachStart >= 0 && attachEnd > attachStart ? source.slice(attachStart, attachEnd) : ''
check('an attach is gated by the row or the call acceptance, so it never breaks', /oracleRefusal\(args, \{/.test(attachBlock) && /acceptance: Array\.isArray\(contract\.acceptance\) \? contract\.acceptance : existing\.acceptance/.test(attachBlock) && /criteria: Array\.isArray\(existing\.criteria\)/.test(attachBlock), attachBlock.slice(0, 300))

// AC-3: a brief with no goal prints MISSING - the absence is visible.
const empty = oracleSection(task({ acceptance: [] }), {})
check('a brief with no goal prints MISSING', /MISSING/.test(empty), empty.slice(0, 300))
const emptyBrief = renderBrief(task({ acceptance: [] }), { role: 'BACKEND' })
check('the rendered brief keeps the visible absence', /Oracle \(run this and quote command, output and exit code\):/.test(emptyBrief) && /MISSING/.test(emptyBrief), '')

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
