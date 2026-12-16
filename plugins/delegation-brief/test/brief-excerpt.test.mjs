/*
PROOF: the delegation brief carries the rule excerpt derived from the task's own scope (R-BRIEFCTX, F-D3)
Behavior: renderBrief reads docs/ARCHITECTURE.md section 7 at render time, takes its one intro
  line and the rule rows whose owner, caller or check path overlaps the task's scope, and keeps
  the excerpt within 1200 UTF-8 bytes; two briefs with equal scopes are byte-identical; when the
  brief does not fit, the excerpt is dropped first while the contract and the tail stay; a
  contract that alone exceeds the limit is still refused brief_too_long; the delegation-brief
  prompt section carries no copy of the rule rows.
Fails when: the excerpt is copied from a prompt instead of derived from section 7, equal scopes
  render different bytes, a short brief cuts the contract or loses the excerpt before the tail,
  an overlong contract stops refusing, or the excerpt exceeds its byte budget.
Production path: plugins/orchestrator/orchestrator.mjs (renderBrief, briefLimitRefusal) and
  plugins/orchestrator/lib/orch-brief.mjs (briefParts, ruleExcerpt) reading docs/ARCHITECTURE.md.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { briefLimitRefusal, briefParts, renderBrief, scopeClaim } from '../../orchestrator/lib/orch-brief.mjs'
import { RULE_EXCERPT_BYTES, ruleExcerpt } from '../lib/rule-excerpt.mjs'
import { SECTION } from '../index.mjs'

process.env.DSH_PROJECT_ROOT = fileURLToPath(new URL('../../../', import.meta.url))

const task = (scope, overrides = {}) => ({
  id: 'task-rule-excerpt',
  title: 'The scope rules',
  role: 'BACKEND',
  objective: 'render the scope rules',
  scope,
  nonScope: [],
  acceptance: [{ text: 'the brief carries the rules of its scope' }],
  verification: 'proof',
  criteria: [],
  constraints: [],
  ...overrides,
})
const input = { role: 'BACKEND' }
const scope = ['plugins/orchestrator/lib/orch-brief.mjs', 'plugins/delegation-brief/']

test('a brief that fits carries the section 7 rows of its scope, and equal scopes give identical bytes', () => {
  const one = renderBrief(task(scope), input)
  const two = renderBrief(task(scope), input)
  assert.equal(one, two)
  assert.match(one, /## Rules for your scope \(docs\/ARCHITECTURE\.md §7\)/)
  assert.match(one, /§7 - один носитель правил реализации/)
  assert.match(one, /S-1 \|/)
  assert.match(one, /S-4 \|/)
  const excerpt = ruleExcerpt(scope.map(scopeClaim))
  assert.ok(Buffer.byteLength(excerpt, 'utf8') <= RULE_EXCERPT_BYTES)
  assert.ok(one.includes(excerpt), 'the brief does not carry the derived excerpt')
})

test('the rule excerpt is dropped first when the brief is short, and the contract and tail stay', () => {
  const { contract, excerpt, tail } = briefParts(task(scope), input)
  assert.ok(excerpt.length > 0, 'the fixture scope matched no rule')
  const limit = contract.length + tail.length
  const brief = renderBrief(task(scope), input, limit)
  assert.ok(brief.includes(contract), 'the contract was cut')
  assert.ok(brief.includes('## Required output'), 'the tail was dropped before the excerpt')
  assert.doesNotMatch(brief, /## Rules for your scope/)
  assert.match(brief, /scope rule excerpt was left out first/)
})

test('brief_too_long is preserved for an overlong contract; an excerpt alone never refuses', () => {
  const long = task(scope, { objective: 'o'.repeat(5000) })
  const { contract, excerpt } = briefParts(long, input)
  const refusal = briefLimitRefusal(long, input, contract.length - 1)
  assert.equal(refusal?.ok, false)
  assert.equal(refusal?.code, 'brief_too_long')
  assert.match(refusal.message, /nothing was cut/)
  assert.ok(refusal.contractChars > contract.length - 1)
  const between = contract.length + excerpt.length - 1
  assert.equal(briefLimitRefusal(long, input, between), null)
  const brief = renderBrief(long, input, between)
  assert.ok(brief.includes(contract), 'the contract was cut while only the excerpt had to go')
  assert.doesNotMatch(brief, /## Rules for your scope/)
})

test('the excerpt stays within 1200 UTF-8 bytes even when every rule row matches', () => {
  const all = [
    'plugins/host-kit/index.mjs',
    'plugins/test-cases/lib/acceptance.mjs',
    'plugins/analysis/lib/analysis-mask.mjs',
    'scripts/lib/shipping-rule.mjs',
    'plugins/orchestrator/orchestrator.mjs',
  ]
  const excerpt = ruleExcerpt(all)
  assert.ok(excerpt.length > 0)
  assert.ok(Buffer.byteLength(excerpt, 'utf8') <= RULE_EXCERPT_BYTES)
  for (const line of excerpt.split('\n').filter((entry) => entry.startsWith('- '))) {
    assert.ok(line.endsWith('|'), 'a rule row was cut in half: ' + line.slice(0, 60))
  }
})

test('the static prompt section carries no copy of the rule rows', () => {
  assert.doesNotMatch(SECTION, /\| S-1 \|/)
  assert.doesNotMatch(SECTION, /§7 - один носитель правил реализации/)
})
