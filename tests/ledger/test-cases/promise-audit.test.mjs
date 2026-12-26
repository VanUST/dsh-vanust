/*
PROOF: the tester recovers the promised sections independently of the executor's explanation
Behavior: auditPromise reads only agreed sources, reports a new idea as not accepted, names a
  section missing from the brief even when checks passed, and refuses an observed section whose
  details sit below instead of inside it; readinessOf refuses a foreign build, an old requirement
  version, unconfirmed done, unknown evidence and a control that failed during preparation while
  an evidence gap never marks a correct implementation wrong.
Fails when: an unagreed note becomes consent, a dropped section passes readiness, a wrong observed
  section is not named, or unknown evidence is treated as success or as a wrong implementation.
Production path: scripts/ledger/test-cases/lib/promise-audit.mjs (auditPromise, readinessOf), exported by
  scripts/ledger/test-cases/lib/acceptance.mjs and named in the TESTER brief (orch-brief.mjs).
*/
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { auditPromise, readinessOf } from '../../../scripts/ledger/test-cases/lib/promise-audit.mjs'

const sources = [
  { id: 'owner', agreed: true, sections: ['Plan details right', 'Requirements details right', 'Tasks details right', 'Cases details right', 'Documents details right'] },
  { id: 'new-idea', agreed: false, sections: ['a new idea in a note is not consent'] },
]
const requirements = ['Plan details right', 'Requirements details right', 'Tasks details right', 'Cases details right', 'Documents details right']
const plan = [...requirements]

test('a dropped section is named before work and a note is not consent', () => {
  const audit = auditPromise({ sources, requirements, plan, brief: { sections: requirements.slice(0, 4) }, checks: ['lint', 'unit', 'build'] })
  assert.equal(audit.ok, false)
  assert.deepEqual(audit.missing, ['Documents details right'])
  assert.equal(audit.beforeImplementation, true)
  assert.equal(audit.ready, false)
  assert.equal(audit.newIdeas.length, 1)
  assert.equal(audit.acceptedSections.includes('a new idea in a note is not consent'), false)
})

test('a wrong observed section is refused at that section', () => {
  const right = auditPromise({ sources, requirements, plan, brief: { sections: requirements }, checks: ['all five'] })
  assert.equal(right.ok, true)
  const wrong = auditPromise({ sources, requirements, plan, brief: { sections: requirements }, observed: { final: 'five right', sections: { 'Documents details right': 'details below' } } })
  assert.equal(wrong.ok, false)
  assert.deepEqual(wrong.failedSections, ['Documents details right'])
})

test('readiness needs the right build, version, confirmation, evidence and control', () => {
  const right = auditPromise({ sources, requirements, plan, brief: { sections: requirements }, checks: ['all five'] })
  const ready = { audit: right, build: { installed: '1.0.0', running: '1.0.0' }, requirementVersion: { expected: 2, actual: 2 }, confirmed: true, evidence: { status: 'measured', passed: true }, control: { prepared: true, passed: true } }
  assert.equal(readinessOf(ready).ready, true)
  assert.equal(readinessOf({ ...ready, build: { installed: '1.0.0', running: '0.9.0' } }).ready, false)
  assert.equal(readinessOf({ ...ready, requirementVersion: { expected: 2, actual: 1 } }).ready, false)
  assert.equal(readinessOf({ ...ready, confirmed: false }).ready, false)
  const unknown = readinessOf({ ...ready, evidence: { status: 'unknown' } })
  assert.equal(unknown.ready, false)
  assert.equal(unknown.wrong, false)
  assert.equal(readinessOf({ ...ready, control: { prepared: false, passed: true } }).ready, false)
})
