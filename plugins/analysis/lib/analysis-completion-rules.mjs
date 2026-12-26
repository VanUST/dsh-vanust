/* R-CLOSE completion context: stale registry rows and the architect plan-completion verdict. */
import { presetOf } from './analysis-core.mjs'
export function authorPlanVerdictFor(patch, agent, ctx) {
  if (patch === null || typeof patch !== 'object' || !Object.prototype.hasOwnProperty.call(patch, 'architectVerdict') || patch.architectVerdict === undefined) return { ok: true, patch }
  const role = String(presetOf(agent, ctx) ?? '').trim().toLowerCase()
  if (role !== 'architect') {
    return { ok: false, code: 'architect_verdict_role_required', message: 'the plan-completion verdict can only be recorded by the architect role; this session is "' + (role || 'unknown') + '", and a caller-supplied role in the patch is not trusted' }
  }
  const sessionId = typeof agent?.session?.id === 'string' ? agent.session.id.trim() : ''
  const value = patch.architectVerdict !== null && typeof patch.architectVerdict === 'object' ? patch.architectVerdict : {}
  return { ok: true, patch: { ...patch, architectVerdict: { ...value, role: 'architect', sessionId } } }
}
export function normalizeArchitectVerdict(value) {
  if (value === undefined) return undefined
  const text = (v) => (typeof v === 'string' ? v.trim() : '')
  return { verdict: text(value?.verdict), planFingerprint: text(value?.planFingerprint), registryFingerprint: text(value?.registryFingerprint), at: text(value?.at), role: text(value?.role), sessionId: text(value?.sessionId), findings: Array.isArray(value?.findings) ? value.findings.map((entry) => String(entry)) : [] }
}
export function addCompletionContextFindings(findings, record, context, addFinding) {
  const registry = context.registry
  for (const problem of registry.problems ?? []) {
    addFinding(findings, 'registry_invalid', 'error', registry.path ?? 'docs/INDEX.md', (registry.path ?? 'docs/INDEX.md') + ': ' + problem + '; fix: repair the registry row or its document, then regenerate the registry projection')
  }
  for (const row of registry.stale ?? []) {
    addFinding(findings, 'document_stale', 'error', row.path, row.path + ' (registry ' + (registry.path ?? 'docs/INDEX.md') + ') is stale: ' + row.reason + ' — ' + row.detail + '; fix: review the document, update its Дата проверки/Срок and links in ' + (registry.path ?? 'docs/INDEX.md') + ', then record the architect plan-completion verdict again')
  }
  const verdict = record.architectVerdict
  if (verdict === undefined || String(verdict.verdict ?? '') !== 'approved') {
    addFinding(findings, 'architect_verdict_required', 'error', 'architectVerdict', 'the architect plan-completion verdict is missing or not approved (registry ' + (registry.path ?? 'docs/INDEX.md') + ' version ' + (registry.fingerprint ?? 'unknown') + ', plan fingerprint ' + (context.plan?.fingerprint ?? 'unknown') + '); fix: record architectVerdict {verdict:"approved", planFingerprint:"' + (context.plan?.fingerprint ?? '') + '", registryFingerprint:"' + (registry.fingerprint ?? '') + '"} in the analysis record')
    return
  }
  const author = String(verdict.role ?? '').trim().toLowerCase()
  if (author !== 'architect') {
    addFinding(findings, 'architect_verdict_role_required', 'error', 'architectVerdict.role', 'the plan-completion verdict was authored by role "' + (author || 'unknown') + '", not by the architect role (architect_verdict_role_required); fix: the architect re-runs the plan pass and records architectVerdict {verdict:"approved", planFingerprint:"' + (context.plan?.fingerprint ?? '') + '", registryFingerprint:"' + (registry.fingerprint ?? '') + '", role:"architect"} in the analysis record')
    return
  }
  if (context.plan !== undefined && String(verdict.planFingerprint ?? '') !== String(context.plan.fingerprint ?? '')) {
    addFinding(findings, 'plan_fingerprint_stale', 'error', 'architectVerdict.planFingerprint', 'the architect checked plan fingerprint ' + (String(verdict.planFingerprint ?? '') || 'none') + ', the current plan is ' + context.plan.fingerprint + '; fix: re-run the architect plan pass and store the current fingerprint')
  }
  if (String(verdict.registryFingerprint ?? '') !== String(registry.fingerprint ?? '')) {
    addFinding(findings, 'registry_fingerprint_stale', 'error', 'architectVerdict.registryFingerprint', 'the architect checked registry ' + (registry.path ?? 'docs/INDEX.md') + ' version ' + (String(verdict.registryFingerprint ?? '') || 'none') + ', the current version is ' + registry.fingerprint + '; fix: re-run the architect plan check over the current registry and store its new version')
  }
}
