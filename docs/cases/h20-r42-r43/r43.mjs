/*
PURPOSE   R-H43 independent promise recovery: the tester restores the promised sections from the
          agreed sources, compares requirements/plan/brief, detects a dropped section before
          implementation and refuses readiness for foreign build, old requirement, unconfirmed
          done, unknown proof or a control that failed during preparation.
INPUTS    Temporary fixtures of agreed sources, requirements, plan, brief, notes and readiness.
OUTPUTS   exit 0 with ok true; exit 1 at the first missing promise/readiness rule.
*/
import assert from 'node:assert/strict'

const promiseModulePath = '../../../plugins/test-cases/lib/promise-audit.mjs'
let module = null
try { module = await import(promiseModulePath) } catch {}

let failed = null
let step = 'start'
try {
  step = 'ac1-recover-from-agreed-sources'
  assert.ok(module !== null && typeof module.auditPromise === 'function', 'the tester has an independent promise audit over agreed sources')
  const sources = [
    { id: 'owner', agreed: true, sections: ['Plan details right', 'Requirements details right', 'Tasks details right', 'Cases details right', 'Documents details right'] },
    { id: 'new-idea', agreed: false, sections: ['a new idea in a note is not consent'] },
  ]
  const requirements = ['Plan details right', 'Requirements details right', 'Tasks details right', 'Cases details right', 'Documents details right']
  const plan = ['Plan details right', 'Requirements details right', 'Tasks details right', 'Cases details right', 'Documents details right']
  const brief = { sections: ['Plan details right', 'Requirements details right', 'Tasks details right', 'Cases details right'] }
  const audit = module.auditPromise({ sources, requirements, plan, brief })
  assert.equal(audit.ok, false, 'a missing promised section is detected')
  assert.deepEqual(audit.missing, ['Documents details right'], 'the audit names the dropped section')
  assert.equal(audit.newIdeas.length, 1, 'a new idea in a note is reported but is not agreement')
  assert.equal(audit.acceptedSections.includes('a new idea in a note is not consent'), false, 'a note idea is not an accepted promised section')

  step = 'ac2-dropped-brief-section-before-work'
  const dropped = module.auditPromise({ sources, requirements, plan, brief, checks: ['lint', 'unit', 'build'] })
  assert.equal(dropped.ready, false, 'readiness does not pass while a promised section is missing from the brief')
  assert.equal(dropped.beforeImplementation, true, 'the drop is visible before implementation')
  assert.ok(dropped.missing.includes('Documents details right'), 'the dropped brief section is named even when listed checks pass')

  step = 'ac3-wrong-isolated-five-sections'
  const right = module.auditPromise({ sources, requirements, plan, brief: { sections: requirements }, checks: ['all five'] })
  assert.equal(right.ok, true, 'the correct version passes all five sections')
  const wrong = module.auditPromise({ sources, requirements, plan, brief: { sections: requirements }, observed: { final: 'five right', sections: { 'Documents details right': 'details below' } } })
  assert.equal(wrong.ok, false, 'the wrong isolated version is refused even when the final state looks right')
  assert.deepEqual(wrong.failedSections, ['Documents details right'], 'the refusal is exactly at the section with details below')

  step = 'ac4-readiness-and-evidence'
  const readyInput = { audit: right, build: { installed: '0.1.156', running: '0.1.156' }, requirementVersion: { expected: 2, actual: 2 }, confirmed: true, evidence: { status: 'measured', passed: true }, control: { prepared: true, passed: true } }
  assert.equal(module.readinessOf(readyInput).ready, true, 'the correct confirmed measured build is ready')
  assert.equal(module.readinessOf({ ...readyInput, build: { installed: '0.1.156', running: '0.1.100' } }).ready, false, 'a foreign build is not ready')
  assert.equal(module.readinessOf({ ...readyInput, requirementVersion: { expected: 2, actual: 1 } }).ready, false, 'an old requirement version is not ready')
  assert.equal(module.readinessOf({ ...readyInput, confirmed: false }).ready, false, 'done without confirmation is not ready')
  const unknown = module.readinessOf({ ...readyInput, evidence: { status: 'unknown' } })
  assert.equal(unknown.ready, false, 'unknown evidence is not success')
  assert.equal(unknown.wrong, false, 'missing evidence does not make a correct implementation wrong')
  assert.equal(module.readinessOf({ ...readyInput, control: { prepared: false, passed: true } }).ready, false, 'a control that failed during preparation is not proof')
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: promise audit and readiness are enabled')
  console.log(JSON.stringify({ ok: true, check: 'r43', missing: audit.missing, readiness: 'checked' }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, sections: 5 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'r43', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) }))
}
if (failed !== null) process.exit(1)
