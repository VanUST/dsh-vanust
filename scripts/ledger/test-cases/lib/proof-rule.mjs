/**
 * R-H29: the proof rule for acceptance cases.
 *
 * A red run counts only when it fails on the behaviour being checked; an import, launch or
 * preparation failure is not a red. Every acceptance criterion needs its own measured
 * observation, visible interface behaviour needs a continuous scenario with substantive
 * intermediate content, insufficient proof returns a requirement to planned with its history
 * instead of declaring the implementation wrong, and a mechanism check on artificial data is
 * marked separately from product evidence.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
const textOf = (run) => [run?.stderr, run?.stdout, run?.error].filter((value) => typeof value === 'string').join(' ')

export function redFailureKind(run) {
  const text = textOf(run)
  if (run?.timedOut === true) return 'timeout'
  if (/ERR_MODULE_NOT_FOUND|Cannot find module|Cannot find package|ERR_PACKAGE_PATH_NOT_EXPORTED|module not found/i.test(text)) return 'import'
  if (/preparation failed|prepare failed|prepar\w*\s+fail|lock timeout|setup failed/i.test(text)) return 'preparation'
  if (/command not found|ENOENT|spawn .* ENOENT|launch failed|not recognized/i.test(text)) return 'launch'
  if (/timed?\s*out|ETIMEDOUT/i.test(text)) return 'timeout'
  return 'behaviour'
}

export function criterionGaps(record, criteria) {
  const observations = record?.criterionObservations !== null && typeof record?.criterionObservations === 'object'
    ? record.criterionObservations
    : {}
  const wanted = Array.isArray(criteria) ? criteria : []
  return wanted.filter((id) => {
    const value = observations[id]
    return typeof value !== 'string' || value.trim() === ''
  })
}

export function continuousUiEvidence(run) {
  if (run?.finalOnly === true) return false
  const metrics = run?.metrics !== null && typeof run?.metrics === 'object' ? run.metrics : {}
  const intermediate = Number.isFinite(metrics.intermediate) ? metrics.intermediate : 0
  return intermediate > 0 && metrics.contentChecked === true
}

export function returnToPlanned(record, input = {}) {
  const requirementId = typeof input?.requirementId === 'string' ? input.requirementId.trim() : ''
  const reason = typeof input?.reason === 'string' ? input.reason : ''
  const requirements = Array.isArray(record?.requirements) ? record.requirements : []
  const existing = requirements.find((entry) => entry?.id === requirementId)
  if (requirementId === '' || existing === undefined) {
    return { ok: false, code: 'not_found', message: requirementId === '' ? 'returnToPlanned needs a requirementId' : 'no requirement "' + requirementId + '" in the record' }
  }
  const before = { status: existing.status }
  const requirement = { ...existing, status: 'planned' }
  delete requirement.wrong
  const historyEntry = {
    requirementId,
    action: 'return-to-planned',
    reason,
    before,
    after: { status: 'planned' },
    at: new Date().toISOString(),
  }
  const nextRequirements = requirements.map((entry) => (entry?.id === requirementId ? requirement : entry))
  return {
    ok: true,
    requirement,
    historyEntry,
    record: {
      ...record,
      requirements: nextRequirements,
      history: [...(Array.isArray(record?.history) ? record.history : []), historyEntry],
    },
  }
}

export function evidenceScope(record) {
  if (record?.fixture === true) return 'mechanism'
  const realism = typeof record?.realism === 'string' ? record.realism : ''
  if (/artificial|mechanism|synthetic|fixture|mock|stub|placeholder/i.test(realism)) return 'mechanism'
  return 'product'
}

/**
 * R-H28: the automatic duplicate-rule audit. It reads the files itself, never the implementer's
 * report: a candidate that imports the owner shares the rule, an independent copy of the owner's
 * code lines is rejected with the exact file and line.
 */
export function auditRuleCopies({ root, owner, candidates } = {}) {
  const ownerPath = typeof owner?.path === 'string' ? owner.path.trim() : ''
  const ownerAbs = ownerPath === '' ? '' : resolve(root, ownerPath)
  const ownerCode = new Set()
  if (ownerAbs !== '' && existsSync(ownerAbs)) {
    for (const line of readFileSync(ownerAbs, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim()
      if (trimmed === '' || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) continue
      ownerCode.add(trimmed)
    }
  }
  const isOwnerImport = (candidateAbs, text) => {
    const specifiers = new Set()
    for (const match of text.matchAll(/from\s+['"]([^'"]+)['"]/g)) specifiers.add(match[1])
    for (const match of text.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) specifiers.add(match[1])
    for (const specifier of specifiers) {
      if (!specifier.startsWith('.') && !specifier.startsWith('/')) continue
      if (resolve(dirname(candidateAbs), specifier) === ownerAbs) return true
    }
    return false
  }
  const accepted = []
  const rejected = []
  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    const id = typeof candidate?.id === 'string' ? candidate.id : ''
    const path = typeof candidate?.path === 'string' ? candidate.path.trim() : ''
    if (path === '') continue
    const candidateAbs = resolve(root, path)
    const text = existsSync(candidateAbs) ? readFileSync(candidateAbs, 'utf8') : ''
    if (ownerAbs !== '' && isOwnerImport(candidateAbs, text)) {
      accepted.push(id)
      continue
    }
    const lines = text.split(/\r?\n/)
    const line = lines.findIndex((entry) => ownerCode.has(entry.trim()))
    if (line >= 0 && ownerCode.size > 0) {
      rejected.push({ id, path, line: line + 1 })
      continue
    }
    accepted.push(id)
  }
  return { accepted, rejected, nextChangeFiles: ownerPath === '' ? [] : [ownerPath] }
}

/**
 * R-H28 / AC-5: a defect found after acceptance gets its missed-cause analysis and a reproducible
 * case instead of disappearing into a closing summary.
 */
export function postAcceptanceDefect({ defect, cause, caseId } = {}) {
  const causeText = typeof cause === 'string' ? cause.trim() : ''
  const reproductionCase = typeof caseId === 'string' ? caseId.trim() : ''
  const ok = causeText !== '' && reproductionCase !== ''
  return {
    ok,
    defect: typeof defect === 'string' ? defect.trim() : '',
    cause: causeText,
    reproductionCase,
    ...(ok ? {} : { code: 'defect_cause_required', message: 'a post-acceptance defect needs its cause and a reproducible case id' }),
  }
}
