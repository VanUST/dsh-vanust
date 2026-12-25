/*
PURPOSE   R-H43 AC-2: a section removed from the brief is detected before implementation through
          the orchestrator's public pre-work/acceptance contract, not only by calling the helper
          directly. Input: agreed sources with five sections, requirements and plan with all five,
          a brief missing one section, and listed checks that passed. Contract expected from
          BACKEND: orch-brief.mjs exports the pre-work promise check (promiseReviewOf /
          briefPromiseAudit / promiseAuditForBrief / auditBriefPromise) used by delegation or
          acceptance; it refuses a missing section and passes the complete brief.
*/
import assert from 'node:assert/strict'
let failed = null
let step = 'start'
try {
  step = 'orchestrator-prework-detects-dropped-section'
  const mod = await import('../../../plugins/orchestrator/lib/orch-brief.mjs')
  const name = ['promiseReviewOf', 'briefPromiseAudit', 'promiseAuditForBrief', 'auditBriefPromise'].find((key) => typeof mod[key] === 'function')
  assert.ok(name !== undefined, 'the orchestrator exposes a pre-work brief promise check, not only the tester helper')
  const sections = ['Plan details right', 'Requirements details right', 'Tasks details right', 'Cases details right', 'Documents details right']
  const sources = [{ id: 'owner', agreed: true, sections }, { id: 'note', agreed: false, sections: ['a new idea in a note'] }]
  const dropped = mod[name]({ sources, requirements: sections, plan: sections, brief: { sections: sections.slice(0, 4) }, checks: ['lint', 'unit', 'build'] })
  const result = typeof dropped === 'function' ? await dropped : await dropped
  assert.equal(result?.ok, false, 'the pre-work check refuses a brief with a dropped section: ' + JSON.stringify(result))
  assert.ok(Array.isArray(result.missing) && result.missing.includes('Documents details right'), 'the missing section is named: ' + JSON.stringify(result))
  assert.equal(result.beforeImplementation, true, 'the refusal is before implementation')
  const complete = await mod[name]({ sources, requirements: sections, plan: sections, brief: { sections }, checks: ['lint', 'unit', 'build'] })
  assert.equal(complete?.ok, true, 'the complete promised brief passes: ' + JSON.stringify(complete))
  console.log(JSON.stringify({ ok: true, check: 'h24-r43', prework: name, missing: result.missing }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, sections: 5 }, coveredCriterionIds: ['AC-2'] }))
} catch (error) { failed = error; console.error(JSON.stringify({ ok: false, check: 'h24-r43', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) })) }
if (failed !== null) process.exit(1)
