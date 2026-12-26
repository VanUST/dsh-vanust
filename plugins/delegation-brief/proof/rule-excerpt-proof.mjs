/**
 * Probe for R-BRIEFCTX / F-D3: the rule excerpt in the delegation brief.
 * Run: node plugins/delegation-brief/proof/rule-excerpt-proof.mjs
 * Exit 0 when every check holds, 1 otherwise.
 */
import { fileURLToPath } from 'node:url'
import { briefLimitRefusal, briefParts, renderBrief, scopeClaim } from '../../orchestrator/lib/orch-brief.mjs'
import { ruleExcerpt, RULE_EXCERPT_BYTES } from '../lib/rule-excerpt.mjs'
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
let failures = 0
const check = (name, ok) => {
  console.log((ok ? 'ok ' : 'FAIL ') + name)
  if (!ok) failures += 1
}

const one = renderBrief(task(scope), input)
const two = renderBrief(task(scope), input)
const excerpt = ruleExcerpt(scope.map(scopeClaim))
check('equal scopes give identical bytes', one === two && excerpt.length > 0)
check('a brief that fits contains the excerpt', one.includes(excerpt) && one.includes('## Rules for your scope'))
check('the excerpt is at most 1200 UTF-8 bytes', Buffer.byteLength(excerpt, 'utf8') <= RULE_EXCERPT_BYTES)

const parts = briefParts(task(scope), input)
const short = renderBrief(task(scope), input, parts.contract.length + parts.tail.length)
check('the excerpt is dropped first, the contract and the tail stay', short.includes(parts.contract) && short.includes('## Required output') && !short.includes('## Rules for your scope'))

const long = task(scope, { objective: 'o'.repeat(5000) })
const longParts = briefParts(long, input)
const refusal = briefLimitRefusal(long, input, longParts.contract.length - 1)
check('an overlong contract still gives brief_too_long', refusal?.code === 'brief_too_long')
check('the excerpt alone never refuses', briefLimitRefusal(long, input, longParts.contract.length) === null)
check('no rule copy in the static prompt section', !/\| S-1 \|/.test(SECTION) && !SECTION.includes('§7 - один носитель правил реализации'))

console.log('brief-excerpt proof: ' + (failures === 0 ? 'all checks passed' : failures + ' failed'))
process.exitCode = failures === 0 ? 0 : 1
