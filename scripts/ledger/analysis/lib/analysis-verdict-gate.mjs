/* R-CLOSE: the per-requirement verdict check shared by close and direct confirmation. */
const ACCEPTANCE_SEAT = 'tester'
export { ACCEPTANCE_SEAT }
export function closeVerdictFatal(config, cwd, initiative, requirementId, taskId, evidence) {
  let verdict
  if (typeof config.verdict === 'function') {
    try {
      verdict = config.verdict(cwd, { analysisRecord: initiative, requirementId, taskId, caseId: evidence.caseId, runId: evidence.runId })
    } catch {
      verdict = undefined
    }
  }
  if (verdict !== null && verdict !== undefined && typeof verdict === 'object' && verdict.ok === true) {
    const author = typeof verdict.verdict?.role === 'string' ? verdict.verdict.role.trim().toLowerCase() : ''
    if (author !== ACCEPTANCE_SEAT) {
      return {
        ok: false,
        code: 'verdict_role_required',
        message: 'requirement "' + requirementId + '" has a verdict on case ' + evidence.caseId + ' run ' + evidence.runId + ' authored by role "' + (author || 'unknown') + '", not by the acceptance seat (tester); only a tester verdict proves the requirement',
      }
    }
    return null
  }
  return {
    ok: false,
    code: typeof verdict?.code === 'string' ? verdict.code : 'verdict_required',
    message: typeof verdict?.message === 'string' ? verdict.message : 'requirement "' + requirementId + '" cannot be proven: no per-requirement verdict names it on case ' + evidence.caseId + ' run ' + evidence.runId,
  }
}

export function verdictSeamFromCases(ctx) {
  return (cwd, query) => {
    try {
      const cases = ctx.get?.('cases')
      return typeof cases?.requirementVerdict === 'function' ? cases.requirementVerdict(cwd, query) : { ok: false, code: 'verdict_required', message: 'the case library has no requirement verdict reader' }
    } catch {
      return { ok: false, code: 'verdict_required', message: 'the case library could not answer the requirement verdict' }
    }
  }
}
