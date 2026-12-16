import { Refusal } from './store.mjs'
import { callerIdentity } from './test-cases-rules.mjs'

export function collectVerdicts(record, args, exec, env) {
  const verdicts = []
  if (args.verdicts === undefined) return verdicts
  if (!Array.isArray(args.verdicts)) throw new Refusal('VERDICT_INVALID', 'verdicts must be an array of per-requirement verdicts')
  const identity = callerIdentity(exec, env, {})
  const at = new Date().toISOString()
  for (const entry of args.verdicts) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) throw new Refusal('VERDICT_FIELDS_REQUIRED', 'a verdict is an object naming analysisRecord, requirementId, taskId and runId')
    const analysisRecord = typeof entry.analysisRecord === 'string' ? entry.analysisRecord.trim() : ''
    const requirementId = typeof entry.requirementId === 'string' ? entry.requirementId.trim() : ''
    const taskId = typeof entry.taskId === 'string' ? entry.taskId.trim() : ''
    const runId = typeof entry.runId === 'string' ? entry.runId.trim() : ''
    if (analysisRecord === '' || requirementId === '' || taskId === '' || runId === '') {
      throw new Refusal('VERDICT_FIELDS_REQUIRED', 'a verdict must name analysisRecord, requirementId, taskId and runId')
    }
    const runRow = (Array.isArray(record.runs) ? record.runs : []).find((row) => row !== null && typeof row === 'object' && row.runId === runId)
    if (runRow === undefined) throw new Refusal('VERDICT_RUN_REQUIRED', 'a verdict must name a run of this case: "' + runId + '" is not in its runs')
    if (args.passed === true && (runRow.exitCode !== 0 || runRow.passed !== true)) {
      throw new Refusal('VERDICT_RUN_REQUIRED', 'an approving verdict must name a measured green run; run "' + runId + '" is not green')
    }
    verdicts.push({
      analysisRecord, requirementId, taskId, caseId: record.id, runId,
      passed: args.passed === true,
      ...(typeof entry.checked === 'string' && entry.checked.trim() !== '' ? { checked: entry.checked.trim() } : {}),
      ...(typeof entry.failure === 'string' && entry.failure.trim() !== '' ? { failure: entry.failure.trim() } : {}),
      ...(typeof entry.untested === 'string' && entry.untested.trim() !== '' ? { untested: entry.untested.trim() } : {}),
      role: identity.authorPreset, sessionId: identity.authorSessionId, at, source: 'case_verify',
    })
  }
  return verdicts
}
