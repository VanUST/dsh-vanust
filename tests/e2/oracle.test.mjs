/* PROOF: the brief carries an executable oracle before code, and a task without a measurable goal is refused; Behavior: renderBrief renders an Oracle section from the caller's oracle or acceptance and names MISSING, oracleRefusal returns oracle_required, delegate_task gates new and attach tasks before create/update; Fails when: the brief has no oracle section, an empty oracle is silent, or a task without a measurable goal is delegated or attached; Production path: plugins/orchestrator/orchestrator.mjs (oracleSection, oracleRefusal, renderBrief, delegate_task).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderBrief, oracleSection, oracleRefusal } from '../../plugins/orchestrator/orchestrator.mjs'
import { createDelegateTask } from '../../plugins/orchestrator/lib/orch-delegate-schema.mjs'
const task = (overrides = {}) => ({ id: 'task-1', title: 'Paint the button', role: 'BACKEND', objective: 'paint it', scope: ['plugins/x/client.js'], nonScope: [], acceptance: [{ text: 'the button is blue' }], ...overrides })
test('the brief carries the oracle before the code', () => {
  const brief = renderBrief(task(), { role: 'BACKEND' })
  assert.match(brief, /Oracle \(run this and quote command, output and exit code\):/)
  assert.match(brief, /measure: the button is blue/)
  const explicit = renderBrief(task(), { role: 'BACKEND', oracle: 'node --test tests/button.test.mjs' })
  assert.match(explicit, /- node --test tests\/button\.test\.mjs/)
})
test('a task without a measurable goal is refused with a code', () => {
  const refusal = oracleRefusal({}, { acceptance: [] }); assert.equal(refusal.code, 'oracle_required')
  assert.match(refusal.message, /oracle/)
  assert.equal(oracleRefusal({ acceptance: ['the button is blue'] }, {}), null)
  assert.equal(oracleRefusal({ oracle: 'make test' }, {}), null)
  const empty = oracleSection(task({ acceptance: [] }), {})
  assert.match(empty, /MISSING/)
})
function delegateOf(getRow) {
  const calls = { create: [], update: [] }
  const taskboard = { agents: () => [], findAgent: () => undefined, list: () => [], get: (cwd, id) => getRow(id),
    create: (cwd, input) => { calls.create.push(input); return { ok: false, code: 'stub_refused' } },
    update: (cwd, input) => { calls.update.push(input); return { ok: false, code: 'stub_refused' } } }
  const ctx = { logger: { warn() {}, info() {} }, get: (name) => name === 'taskboard' ? taskboard : undefined }
  const tool = createDelegateTask({ ctx, provider: 'spawn', childProvider: 'deepseek-official', childModel: 'deepseek-flash', maxBriefChars: 20000 }); const agent = { id: 'chat-1', session: { header: { id: 'chat-1', cwd: process.cwd() } } }
  return { calls, delegate: (args) => tool.execute(args, { agent, signal: new AbortController().signal }) }
}
test('delegate_task runs the gate before creating or attaching a task', async () => {
  const base = { title: 'Task', role: 'BACKEND', objective: 'paint it', chore: true, choreReason: 'oracle test' }
  const fresh = delegateOf(() => undefined), noGoal = await fresh.delegate(base)
  assert.equal(noGoal.code, 'oracle_required', JSON.stringify(noGoal))
  assert.equal(fresh.calls.create.length, 0, 'a task was created without a measurable goal')
  const withGoal = await fresh.delegate({ ...base, acceptance: ['the button is blue'] })
  assert.equal(withGoal.code, 'stub_refused', JSON.stringify(withGoal))
  assert.equal(fresh.calls.create.length, 1, 'a task with a measurable goal did not reach the taskboard')
  const row = (acceptance) => ({ id: 'task-row', revision: 1, title: 'Existing', role: 'BACKEND', status: 'open', chatId: 'chat-1', acceptance, criteria: [], scope: [], nonScope: [] })
  const attachEmpty = delegateOf(() => row([])), attachNoGoal = await attachEmpty.delegate({ ...base, taskId: 'task-row', acceptance: ['call goal'] })
  assert.equal(attachNoGoal.code, 'oracle_required', JSON.stringify(attachNoGoal))
  assert.equal(attachEmpty.calls.update.length, 0, 'the attach counted the call acceptance instead of the row contract')
  const attachWithGoal = delegateOf(() => row(['row goal'])), attached = await attachWithGoal.delegate({ ...base, taskId: 'task-row' })
  assert.equal(attached.code, 'stub_refused', JSON.stringify(attached))
  assert.ok(attachWithGoal.calls.update.length > 0, 'an attach on a row with a goal did not reach the taskboard')
})
