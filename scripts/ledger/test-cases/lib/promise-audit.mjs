/**
 * R-H43 / ARCH-H-18: the tester's independent recovery of what was promised.
 *
 * Before the executor explains anything, the tester rebuilds the promise from the AGREED primary
 * sources, compares it with the requirement list, the plan and the brief, and names what is
 * missing. A new idea in a note is not consent. A missing section is visible before implementation
 * even when the listed checks passed, and readiness never passes while something promised is absent.
 *
 * This is a different check from the orchestrator's premise review (R-H42): the orchestrator
 * confirms the plan's premises before issuing work; the tester restores the promise before judging
 * the implementation.
 */
const listOf = (value) => {
  if (Array.isArray(value)) return value.filter((entry) => typeof entry === 'string' && entry.trim() !== '').map((entry) => entry.trim())
  return []
}

export function auditPromise({ sources, requirements, plan, brief, checks, observed } = {}) {
  const acceptedSections = []
  const newIdeas = []
  for (const source of Array.isArray(sources) ? sources : []) {
    if (source === null || typeof source !== 'object') continue
    const sections = listOf(source.sections)
    const target = source.agreed === true ? acceptedSections : newIdeas
    for (const section of sections) if (!target.includes(section)) target.push(section)
  }
  const requirementSections = listOf(requirements)
  const planSections = listOf(plan)
  const briefSections = brief !== null && typeof brief === 'object' && !Array.isArray(brief) ? listOf(brief.sections) : listOf(brief)
  const missing = acceptedSections.filter((section) => !requirementSections.includes(section) || !planSections.includes(section) || !briefSections.includes(section))
  const failedSections = []
  if (observed !== null && typeof observed === 'object' && observed.sections !== null && typeof observed.sections === 'object') {
    for (const section of acceptedSections) {
      if (!Object.prototype.hasOwnProperty.call(observed.sections, section)) continue
      const value = observed.sections[section]
      const passed = value === true || (typeof value === 'string' && value.trim() !== '' && value.includes(section))
      if (!passed) failedSections.push(section)
    }
  }
  const ok = missing.length === 0 && failedSections.length === 0
  return {
    ok,
    ready: ok,
    acceptedSections,
    newIdeas,
    missing,
    failedSections,
    beforeImplementation: missing.length > 0,
    checks: listOf(checks),
  }
}

export function readinessOf({ audit, build, requirementVersion, confirmed, evidence, control } = {}) {
  const installed = typeof build?.installed === 'string' ? build.installed.trim() : ''
  const running = typeof build?.running === 'string' ? build.running.trim() : ''
  const buildOk = installed !== '' && installed === running
  const expected = requirementVersion?.expected
  const actual = requirementVersion?.actual
  const versionOk = expected !== undefined && expected !== null && actual !== undefined && actual !== null && String(expected) === String(actual)
  const confirmedOk = confirmed === true
  const measured = evidence?.status === 'measured' && evidence?.passed === true
  const controlOk = control?.prepared === true && control?.passed === true
  const auditOk = audit?.ok === true
  const ready = auditOk && buildOk && versionOk && confirmedOk && measured && controlOk
  const wrong = evidence?.passed === false || evidence?.status === 'failed' || (Array.isArray(audit?.failedSections) && audit.failedSections.length > 0)
  const reasons = []
  if (!auditOk) reasons.push('promise audit did not pass')
  if (!buildOk) reasons.push('the running build is not the installed build')
  if (!versionOk) reasons.push('the requirement version is not the current one')
  if (!confirmedOk) reasons.push('done was not confirmed')
  if (!measured) reasons.push('evidence is not measured and passing')
  if (!controlOk) reasons.push('the control was not prepared and passed')
  return { ready, wrong, ok: ready, reasons }
}
