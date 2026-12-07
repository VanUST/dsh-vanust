/*
PROOF: the brief carries an executable oracle before code, and a task without a measurable goal is refused
Behavior: renderBrief renders an Oracle section from the caller's oracle or the acceptance criteria,
  and names MISSING when neither exists; oracleRefusal returns oracle_required when a new task has
  no oracle, no acceptance and no criteria; delegate_task calls the gate before creating a task.
Fails when: the brief has no oracle section, an empty oracle is silent, or a task without any
  measurable goal is delegated.
Production path: plugins/orchestrator/orchestrator.mjs (oracleSection, oracleRefusal, renderBrief,
  delegate_task).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderBrief, oracleSection, oracleRefusal } from '../../plugins/orchestrator/orchestrator.mjs'

const task = (overrides = {}) => ({ id: 'task-1', title: 'Paint the button', role: 'BACKEND', objective: 'paint it', scope: ['plugins/x/client.js'], nonScope: [], acceptance: [{ text: 'the button is blue' }], ...overrides })
const input = { role: 'BACKEND' }

test('the brief carries the oracle before the code', () => {
  const brief = renderBrief(task(), input)
  assert.match(brief, /Oracle \(run this and quote command, output and exit code\):/)
  assert.match(brief, /measure: the button is blue/)
  const explicit = renderBrief(task(), { ...input, oracle: 'node --test tests/button.test.mjs' })
  assert.match(explicit, /- node --test tests\/button\.test\.mjs/)
})

test('a task without a measurable goal is refused with a code', () => {
  const refusal = oracleRefusal({}, { acceptance: [] })
  assert.equal(refusal.code, 'oracle_required')
  assert.match(refusal.message, /oracle/)
  assert.equal(oracleRefusal({ acceptance: ['the button is blue'] }, {}), null)
  assert.equal(oracleRefusal({ oracle: 'make test' }, {}), null)
  const empty = oracleSection(task({ acceptance: [] }), {})
  assert.match(empty, /MISSING/)
})

test('delegate_task runs the gate before creating the task', () => {
  const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'plugins', 'orchestrator', 'orchestrator.mjs'), 'utf8')
  assert.match(source, /const newOracleGap = oracleRefusal\(args, \{ acceptance: args\.acceptance, criteria: args\.criteria \}\)/)
  assert.match(source, /const attachedOracleGap = oracleRefusal\(args, \{ acceptance: existing\.acceptance, criteria: existing\.criteria \}\)/)
  assert.match(source, /\$\{oracleSection\(task, input\)\}/)
})
