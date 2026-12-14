/*
PROOF: a long delegation brief loses its generic tail with a named note, never a contract field;
a contract that cannot fit is refused, not cut.

Behavior: renderBrief keeps every task-contract field (objective, scope, non-scope, inputs,
acceptance, oracle/criteria) when only the generic tail exceeds the limit, and replaces the tail
with a "Brief shortened at <limit> characters" note; briefLimitRefusal returns
{ok:false, code:'brief_too_long'} when the contract itself is over the limit, and renderBrief in
that case returns the contract whole (the caller refuses; nothing is cut).

Fails when: an input, a criterion or the objective is missing from a shortened brief; the note is
missing; a brief is silently truncated; an over-limit contract is shortened instead of refused;
or a contract that fits is refused.

Production path: plugins/orchestrator/orchestrator.mjs (renderBrief, briefLimitRefusal).

Run from the tree root:  node tests/w2/brief-degradation.mjs
The CASE_SUMMARY file is written when CASE_SUMMARY is set by the case runner.
*/
import { writeFileSync } from 'node:fs'
import { briefLimitRefusal, renderBrief } from '../../plugins/orchestrator/orchestrator.mjs'

const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''
const failures = []

const assert = (condition, message) => {
  if (condition !== true) throw new Error(message)
}

const inputs = Array.from({ length: 400 }, (_, at) => `input ${at}: ` + 'x'.repeat(60))
const acceptance = [{ text: 'criterion one holds' }, { text: 'criterion two holds' }]
const task = {
  id: 'task-long',
  title: 'A long brief',
  role: 'BACKEND',
  objective: 'o'.repeat(6000),
  scope: ['src/a.mjs'],
  nonScope: ['src/b.mjs'],
  inputs,
  acceptance,
  verification: 'independent',
  criteria: [{ id: 'AC-1', text: 'criterion one holds' }, { id: 'AC-2', text: 'criterion two holds' }],
  constraints: ['no new dependency'],
}

function probe(name, body) {
  try {
    const note = body()
    console.log(`ok   ${name}${note === undefined ? '' : ` - ${note}`}`)
    return true
  } catch (error) {
    failures.push({ probe: name, message: error.message })
    console.log(`FAIL ${name} - ${error.message}`)
    return false
  }
}

probe('a brief that fits is rendered whole with no note', () => {
  const brief = renderBrief(task, { role: 'BACKEND', inputs }, 20000)
  assert(brief.includes(task.objective), 'the objective is missing from a brief that fits')
  for (const entry of acceptance) assert(brief.includes(entry.text), `criterion missing: ${entry.text}`)
  assert(!brief.includes('Brief shortened'), 'a brief that fits carries a shortening note')
  return `${brief.length} characters`
})

probe('an over-limit tail is dropped with a note and every contract field survives', () => {
  const whole = renderBrief(task, { role: 'BACKEND', inputs }, 10_000_000)
  const limit = whole.length - 10
  assert(limit > 6000 + inputs.join('').length / 2, 'the chosen limit does not fit the contract')
  const brief = renderBrief(task, { role: 'BACKEND', inputs }, limit)
  for (const entry of inputs) assert(brief.includes(entry), `input missing from the shortened brief: ${entry.slice(0, 40)}`)
  for (const entry of acceptance) assert(brief.includes(entry.text), `criterion missing from the shortened brief: ${entry.text}`)
  assert(brief.includes(task.objective), 'the objective is missing from the shortened brief')
  assert(brief.includes('src/a.mjs') && brief.includes('src/b.mjs'), 'scope or non-scope is missing from the shortened brief')
  const note = CONTROL === 'break-brief' ? null : brief.match(/Brief shortened at (\d+) characters/)
  assert(note !== null, 'the shortened brief carries no named note')
  assert(Number(note[1]) === limit, `the note names ${note[1]} characters, the limit is ${limit}`)
  assert(!brief.includes('[Brief truncated'), 'the brief says it was truncated')
  return `contract kept, note at ${limit}`
})

probe('a contract that cannot fit is refused, and the contract is returned whole', () => {
  const whole = briefLimitRefusal(task, { role: 'BACKEND', inputs }, 1)
  assert(whole !== null && whole.ok === false, 'an over-limit contract was not refused')
  const limit = whole.contractChars - 100
  const refusal = briefLimitRefusal(task, { role: 'BACKEND', inputs }, limit)
  assert(refusal !== null && refusal.ok === false, 'an over-limit contract was not refused at the smaller limit')
  assert(refusal.code === 'brief_too_long', `the refusal code is "${refusal.code}", expected "brief_too_long"`)
  assert(refusal.contractChars > limit, 'the refusal does not report the contract size')
  assert(/nothing was cut/.test(refusal.message), `the refusal does not say nothing was cut: ${refusal.message}`)
  const rendered = renderBrief(task, { role: 'BACKEND', inputs }, limit)
  assert(rendered.length === refusal.contractChars, `the over-limit render is ${rendered.length} characters, the contract is ${refusal.contractChars}: the contract was cut`)
  assert(!rendered.includes('Brief shortened'), 'the over-limit render pretends the contract fits with a note')
  return `contract ${refusal.contractChars} > limit ${limit}`
})

const summary = {
  metrics: { failedProbes: failures.length, probes: 3 },
  coveredCriterionIds: ['AC-1'],
  notes: failures.map((failure) => `${failure.probe}: ${failure.message}`).join(' | ').slice(0, 2000),
}
if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary), 'utf8')
}
console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
process.exit(failures.length === 0 ? 0 : 1)
