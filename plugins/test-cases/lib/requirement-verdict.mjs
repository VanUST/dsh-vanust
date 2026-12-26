/* R-CLOSE: the per-requirement verdict read from the case library observation record. */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const text = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null)
export function requirementVerdictOf(cwd, options = {}) {
  const workspace = text(options.workspace) ?? text(cwd) ?? process.cwd()
  const library = text(options.dir) === null ? join(workspace, 'docs', 'cases') : resolve(workspace, options.dir)
  const analysisRecord = text(options.analysisRecord)
  const requirementId = text(options.requirementId)
  const taskId = text(options.taskId)
  const caseId = text(options.caseId)
  const runId = text(options.runId)
  const missing = { analysisRecord, requirementId, taskId, caseId, runId }
  const absent = Object.entries(missing).filter(([, value]) => value === null).map(([key]) => key)
  if (absent.length > 0) return { ok: false, code: 'verdict_required', message: 'a requirement verdict names ' + absent.join(', ') }
  let record
  try {
    record = JSON.parse(readFileSync(join(library, caseId + '.json'), 'utf8'))
  } catch {
    return { ok: false, code: 'verdict_required', message: 'case "' + caseId + '" could not be read for the verdict' }
  }
  if (record === null || typeof record !== 'object' || record.id !== caseId) {
    return { ok: false, code: 'verdict_required', message: 'case "' + caseId + '" could not be read for the verdict' }
  }
  const verdicts = Array.isArray(record.verdicts) ? record.verdicts : []
  const matches = verdicts.filter((entry) => entry !== null && typeof entry === 'object'
    && String(entry.analysisRecord ?? '') === analysisRecord
    && String(entry.requirementId ?? '') === requirementId
    && String(entry.taskId ?? '') === taskId
    && String(entry.caseId ?? '') === caseId
    && String(entry.runId ?? '') === runId)
  const verdict = matches[matches.length - 1]
  if (verdict === undefined) {
    return { ok: false, code: 'verdict_required', message: 'no per-requirement verdict names ' + analysisRecord + '/' + requirementId + ' on case ' + caseId + ' run ' + runId + '; a neighbour verdict does not count, record it with case_verify' }
  }
  const author = String(verdict.role ?? '').trim().toLowerCase()
  if (author !== 'tester') {
    return { ok: false, code: 'verdict_role_required', message: 'the verdict on ' + analysisRecord + '/' + requirementId + ' was authored by role "' + (author || 'unknown') + '", not by the acceptance seat (tester); an objection or approval from another role has no authority' }
  }
  const run = (Array.isArray(record.runs) ? record.runs : []).find((entry) => entry !== null && typeof entry === 'object' && entry.runId === runId)
  if (run === undefined) return { ok: false, code: 'verdict_required', message: 'the verdict names run "' + runId + '" which the case does not record; a verdict does not replace the measurement' }
  if (verdict.passed !== true) {
    return { ok: false, code: 'verdict_objection', message: 'the verdict on ' + analysisRecord + '/' + requirementId + ' is an objection' + (text(verdict.failure) === null ? '' : ': ' + verdict.failure) + '; the requirement returns to work' }
  }
  if (run.exitCode !== 0 || run.passed !== true) {
    return { ok: false, code: 'verdict_run_required', message: 'the approving verdict names run "' + runId + '" which is not a measured green run; a verdict does not replace the measurement' }
  }
  return { ok: true, verdict }
}
