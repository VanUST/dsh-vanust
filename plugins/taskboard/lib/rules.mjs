import { dirname, join } from 'node:path'
import { CASE_LIBRARY, CHANGE_CLASSES, INCIDENT_LANE, PRIORITIES, TASK_CLASSES, TASK_SEVERITIES, VERIFICATION_LEVELS, criteriaOf, displayStatus, verificationOf } from './model.mjs'

export function priorityOf(value) {
  return PRIORITIES.includes(value) ? value : 'normal'
}

export function classOf(value, fallback = 'committed') {
  return TASK_CLASSES.includes(value) ? value : fallback
}

export function severityOf(value) {
  return TASK_SEVERITIES.includes(value) ? value : undefined
}

export function classByOf(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const by = value.by === 'owner' ? 'owner' : (value.by === 'agent' ? 'agent' : null)
  if (by === null) return null
  const quote = typeof value.quote === 'string' ? value.quote.trim() : ''
  return quote === '' ? { by } : { by, quote }
}

/**
 * The incident lane: class=incident and severity are the owner's, or an agent quoting the owner
 * verbatim. The lane is reserved, not unlimited: two unclosed incidents at most, one blocker.
 * Refusals are named for the caller: incident_owner_required, severity_requires_incident,
 * incident_lane_full, incident_blocker_busy.
 */
export function incidentRefusal(board, { className, severity, classBy }, currentId) {
  const nextClass = classOf(className, 'committed')
  if (nextClass !== 'incident' && severity !== undefined) {
    return { ok: false, code: 'severity_requires_incident', message: 'severity belongs to class "incident" only; set class: "incident" with the owner\'s authority or leave severity out' }
  }
  if (nextClass !== 'incident') return null
  const owner = classBy?.by === 'owner' || (typeof classBy?.quote === 'string' && classBy.quote.trim() !== '')
  if (!owner) {
    return { ok: false, code: 'incident_owner_required', message: 'class "incident" needs the owner: classBy {by:"owner"} or an agent carrying {by:"agent", quote:<the owner\'s verbatim words>}' }
  }
  const incidents = (Array.isArray(board?.tasks) ? board.tasks : []).filter((task) => task.id !== currentId && classOf(task.class, 'committed') === 'incident' && !['done', 'cancelled'].includes(displayStatus(task.status)))
  if (incidents.length >= INCIDENT_LANE) {
    return { ok: false, code: 'incident_lane_full', message: 'the incident lane holds ' + incidents.length + ' unclosed incidents (limit ' + INCIDENT_LANE + '); close or reclassify one before adding another' }
  }
  if (severity === 'blocker' && incidents.some((task) => task.severity === 'blocker')) {
    return { ok: false, code: 'incident_blocker_busy', message: 'another unclosed incident is the blocker; only one blocker may hold the lane' }
  }
  return null
}



/** Refuse a list over its field's item limit instead of silently slicing it. */
export function itemLimitRefusal(source) {
  for (const [field, limit] of Object.entries({ scope: 50, nonScope: 50, constraints: 50, acceptance: 50, criteria: 40, steps: 20, reqIds: 10, dependsOn: 50 })) {
    const values = source?.[field]
    if (!Array.isArray(values) || values.length <= limit) continue
    return { ok: false, code: 'field_too_many', field, size: values.length, limit, message: `taskboard: ${field} has ${values.length} items, over the limit ${limit}; nothing was stored` }
  }
  return null
}

/** Strings, trimmed, deduplicated, with empty entries dropped. */
export function strings(value, limit = 50) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const out = []
  for (const entry of value) {
    if (typeof entry !== 'string') continue
    const text = entry.trim()
    if (text === '' || seen.has(text)) continue
    seen.add(text)
    out.push(text)
    if (out.length >= limit) break
  }
  return out
}

/** Acceptance items accept either strings or `{text, done}` objects. */
export function acceptance(value, existing = []) {
  if (!Array.isArray(value)) return []
  const previous = new Map()
  for (const entry of Array.isArray(existing) ? existing : []) {
    const text = typeof entry === 'string' ? entry : entry?.text
    if (typeof text !== 'string' || text.trim() === '') continue
    const key = text.trim()
    if (!previous.has(key)) previous.set(key, [])
    previous.get(key).push(entry !== null && typeof entry === 'object' && entry.done === true)
  }
  const out = []
  for (const entry of value) {
    if (typeof entry === 'string' && entry.trim() !== '') {
      const text = entry.trim()
      const queue = previous.get(text)
      out.push({ text, done: Array.isArray(queue) && queue.length > 0 ? queue.shift() === true : false })
    } else if (entry !== null && typeof entry === 'object' && typeof entry.text === 'string' && entry.text.trim() !== '') {
      out.push({ text: entry.text.trim(), done: entry.done === true })
    }
    if (out.length >= 50) break
  }
  return out
}

/**
 * The run references a close carries: `{caseId, runId, requirementId?, coveredCriterionIds}` each.
 *
 * These are REFERENCES TO MEASUREMENTS, not a text claim: the analysis record writes evidence
 * only from a run the case library holds. A malformed reference is dropped here and therefore
 * proves nothing; it never becomes evidence by shape.
 */
export function runsOf(value) {
  if (!Array.isArray(value)) return []
  const out = []
  const seen = new Set()
  for (const entry of value) {
    if (entry === null || typeof entry !== 'object') continue
    const caseId = typeof entry.caseId === 'string' ? entry.caseId.trim() : ''
    const runId = typeof entry.runId === 'string' ? entry.runId.trim() : ''
    const coveredCriterionIds = Array.isArray(entry.coveredCriterionIds)
      ? entry.coveredCriterionIds.filter((id) => typeof id === 'string' && id.trim() !== '').map((id) => id.trim())
      : []
    const requirementId = typeof entry.requirementId === 'string' ? entry.requirementId.trim() : ''
    if (caseId === '' || runId === '' || coveredCriterionIds.length === 0) continue
    const key = `${caseId}|${runId}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ caseId, runId, ...(requirementId === '' ? {} : { requirementId }), coveredCriterionIds })
    if (out.length >= 20) break
  }
  return out
}

/** A result object from the fields the tools accept. */
export function resultOf(input, existing = undefined) {
  const result = existing !== null && typeof existing === 'object' ? { ...existing } : {}
  if (input !== null && typeof input === 'object' && Object.hasOwn(input, 'summary')) {
    if (typeof input.summary === 'string' && input.summary.trim() !== '') result.summary = input.summary.trim()
    else delete result.summary
  }
  for (const key of ['evidence', 'artifacts', 'decisions', 'risks']) {
    if (input === null || typeof input !== 'object' || !Object.hasOwn(input, key)) continue
    const list = strings(input[key], 50)
    if (list.length > 0) result[key] = list
    else delete result[key]
  }
  if (input !== null && typeof input === 'object' && Object.hasOwn(input, 'runs')) {
    const runs = runsOf(input.runs)
    if (runs.length > 0) result.runs = runs
    else delete result.runs
  }
  return Object.keys(result).length > 0 ? result : undefined
}

/**
 * The acceptance gate: a result is a claim only when it says what was achieved and carries at
 * least one piece of evidence. The same check guards a move to review and an acceptance, so a
 * close cannot accept a result a review would have refused.
 */
export function acceptanceRefusal(result) {
  if (typeof result?.summary !== 'string' || result.summary.trim() === '') return 'needs_result'
  if (!Array.isArray(result?.evidence) || result.evidence.length === 0) return 'needs_evidence'
  return null
}

/**
 * The board's close rule over a task-shaped row, WITHOUT writing: the row must be in review and
 * its result must carry a summary and at least one evidence item.
 *
 * ONE RULE, TWO DOORS. `closeOne` uses it for `task_close`, and the state command asks the
 * taskboard service for it before it would accept a TASK status edit, so the state panel cannot
 * close a row the board's close would refuse (the 2026-11-29 bypass: `status` was a hand-editable
 * field, so /state set a task to done with no result and no evidence).
 */
export function closeRefusal(task) {
  if (displayStatus(task?.status) !== 'review') return 'needs_review'
  return acceptanceRefusal(task?.result)
}

/** One close finding: the refusal and the action that clears it. */
export function closeFinding(code, message, action, extra = {}) {
  return { code, message, ...(action === undefined ? {} : { action }), ...extra }
}

/**
 * The case gate's refusal as one close finding, with the action that clears it. The gate names
 * an uncovered criterion in `coverage`; the action lists those ids so the caller does not have
 * to read the whole answer to know what to link.
 */
export function caseGateFinding(gate) {
  const uncovered = Array.isArray(gate.coverage)
    ? gate.coverage.filter((entry) => entry?.covered !== true).map((entry) => entry?.id).filter((id) => typeof id === 'string')
    : []
  const action = gate.code === 'CRITERIA_REQUIRED'
    ? 'pass criteria: [{id, text}, ...] with this close, or record them with task_update criteria'
    : gate.code === 'CRITERIA_UNCOVERED'
      ? 'link an acceptable case to every uncovered criterion (' + (uncovered.join(', ') || 'see coverage') + '), then pass its measured run in resultRuns with this close'
      : gate.code === 'cases_unreadable'
        ? 'repair or remove the case file(s) named in the message: a file that cannot be read cannot be judged'
        : 'the linked acceptance case must be measured green by another preset (case_run) with its test file unchanged, and the close passes its run in resultRuns'
  const extra = {}
  for (const key of ['coverage', 'blockers', 'evidence', 'errors']) {
    if (gate[key] !== undefined) extra[key] = gate[key]
  }
  return closeFinding(gate.code ?? 'cases_not_green', gate.message, action, extra)
}

/**
 * ONE REFUSAL FOR EVERY FINDING. A close used to answer with its first refusal, so a row with a
 * missing criterion, a class lighter than its diff and no accepted run took three calls to
 * discover. The first finding keeps its own fields, so a caller that reads `code`, `coverage`
 * or `blockers` keeps its answer, and `findings` names every other refusal with its action.
 */
export function closeBlocked(findings, task) {
  const [first, ...rest] = findings
  const text = (entry) => (typeof entry.message === 'string' && entry.message !== '' ? entry.message : (entry.code ?? 'refused'))
  const message = rest.length === 0 ? text(first) : text(first) + '; also: ' + rest.map(text).join('; ')
  return { ok: false, ...first, message, findings, ...(task === undefined ? {} : { task }) }
}

/**
 * THE CORRECTIONS A CLOSE MAY CARRY FOR ITS OWN ROW: the declared class, the acceptance criteria
 * and a verification level. A wrong class or an empty criteria list used to need `task_update`
 * and a second close; the same call now states them, and the gates below are measured on the
 * corrected row, so a correction that still leaves a violation is refused in the same answer.
 *
 * The corrections are applied to a COPY. The row is written only together with the close, so a
 * refused close leaves it exactly as it was.
 *
 * A LEVEL MAY BE RAISED, NEVER LOWERED. The level decides whether a case is owed and whether
 * the criteria must be covered; a close that could lower it would weaken its own gate.
 *
 * A batch close states a correction on the row's own entry (`results[]`); a single close states
 * it on the call. The entry wins, like every other per-task field.
 */
export function closeCorrections(task, input, incoming) {
  const row = { ...task }
  const fields = {}
  const findings = []
  const perRow = incoming !== null && typeof incoming === 'object' && typeof incoming.id === 'string' ? incoming : undefined
  const fix = (key) => (perRow !== undefined && perRow[key] !== undefined ? perRow[key] : input?.[key])
  const wantedClass = fix('changeClass')
  if (wantedClass !== undefined && wantedClass !== null && String(wantedClass).trim() !== '') {
    const next = String(wantedClass).trim()
    if (!CHANGE_CLASSES.includes(next)) {
      findings.push(closeFinding('change_class_invalid', 'changeClass "' + next + '" is not one of ' + CHANGE_CLASSES.join(', '), 'pass changeClass as one of ' + CHANGE_CLASSES.join(', ')))
    } else if (task.changeClass !== next) {
      row.changeClass = next
      fields.changeClass = next
    }
  }
  const wantedCriteria = fix('criteria')
  if (wantedCriteria !== undefined) {
    const next = criteriaOf(wantedCriteria)
    if (JSON.stringify(next) !== JSON.stringify(Array.isArray(task.criteria) ? task.criteria : [])) {
      row.criteria = next
      fields.criteria = next
    }
  }
  const wantedLevel = fix('verification')
  if (wantedLevel !== undefined && wantedLevel !== null && String(wantedLevel).trim() !== '') {
    const next = String(wantedLevel).trim()
    const current = verificationOf(task.verification)
    const rank = (value) => VERIFICATION_LEVELS.indexOf(value)
    if (!VERIFICATION_LEVELS.includes(next)) {
      findings.push(closeFinding('verification_invalid', 'verification "' + next + '" is not one of ' + VERIFICATION_LEVELS.join(', '), 'pass verification as one of ' + VERIFICATION_LEVELS.join(', ')))
    } else if (current !== '' && rank(next) < rank(current)) {
      findings.push(closeFinding('verification_lowered', 'task "' + task.id + '" is recorded at verification ' + current + '; a close may not lower it to ' + next + ', because the level is what the row is accepted against', 'keep ' + current + ' and pass the criteria it requires with this close'))
    } else if (current !== next) {
      row.verification = next
      fields.verification = next
    }
  }
  return { row, fields, findings }
}

/**
 * FR8: an explicit waiver turns a lifecycle refusal into an accepted, RECORDED decision.
 * The rule lives in the case library (`test-cases/lib/test-cases-gate.mjs`); the board reads it
 * through the installed package or the checkout, like the case-gate wording in model.mjs.
 */
const WAIVER_RULE = (() => {
  const candidates = ['@cc/dsh-test-cases/lib/test-cases-gate.mjs', '../../test-cases/lib/test-cases-gate.mjs']
  try {
    candidates.push(join(dirname(CASE_LIBRARY.resolve('@cc/dsh-test-cases/package.json')), 'lib', 'test-cases-gate.mjs'))
  } catch {
    // The checkout has no installed package entry; the relative candidate covers it.
  }
  for (const specifier of candidates) {
    try {
      const loaded = CASE_LIBRARY(specifier)
      if (loaded !== null && typeof loaded === 'object' && typeof loaded.validWaiver === 'function') return loaded.validWaiver
    } catch {
      // Try the next layout.
    }
  }
  return undefined
})()

export const validWaiver = WAIVER_RULE ?? (() => false)

/** The refusal caused by a MALFORMED waiver, or null (absent keeps the gate's own code). */
export function waiverRefusal(code, waiver) {
  if (waiver === undefined) return null
  if (validWaiver(waiver)) return null
  return { ok: false, code: 'waiver_required', message: `${code} is waived only with {reason, by:'human'}; both fields are required` }
}

/**
 * Fill the result fields supplied at acceptance, without rewriting anything already recorded.
 *
 * WHY FILL-ONLY. A batch cleanup accepts rows whose children already settled; their result is
 * the only record of what happened, and a shared cleanup summary must not overwrite it. The
 * same rule lets one call fill the 19 legacy rows that are in review with no result at all:
 * the supplied summary lands only where there is none, and the evidence list is filled only
 * when it is empty.
 *
 * @param existing - The task's stored result, if any.
 * @param incoming - Result fields supplied with the close; absent means keep the stored result.
 * @returns A new result object; the stored object is never mutated.
 */
export function fillResult(existing, incoming) {
  const base = existing !== null && typeof existing === 'object' ? { ...existing } : {}
  const provided = resultOf(incoming)
  if (provided === undefined) return base
  if ((typeof base.summary !== 'string' || base.summary.trim() === '') && typeof provided.summary === 'string') {
    base.summary = provided.summary
  }
  for (const key of ['evidence', 'artifacts', 'decisions', 'risks']) {
    const current = Array.isArray(base[key]) ? base[key] : []
    if (current.length === 0 && Array.isArray(provided[key]) && provided[key].length > 0) base[key] = provided[key]
  }
  // A retry after an interrupted trace write needs the run references it accepted. Fill-only,
  // like every other field: a recorded result is never rewritten by a later close.
  if (!Array.isArray(base.runs) && Array.isArray(provided.runs) && provided.runs.length > 0) base.runs = provided.runs
  return base
}

/**
 * R-H45: one return reason, one addressee.
 *
 * A return names WHY the work goes back; the reason decides WHO receives it. Ordinary execution
 * errors go to the executor, weak evidence to the tester, a wrong architecture or a systematic
 * miss to the same architect, and a change of intent, authority or contract, a weakened check, an
 * exceeded limit or an irreversible step to the owner. The mapping lives here and nowhere else.
 */
const RETURN_ROUTES = [
  ['executor', ['ordinary-error', 'execution-error', 'executor-error', 'implementation-error', 'mistake']],
  ['tester', ['weak-evidence', 'weak-proof', 'insufficient-evidence']],
  ['architect', ['wrong-architecture', 'architecture-error', 'systematic-miss', 'systematic-gap']],
  ['owner', ['intent-change', 'authority-change', 'contract-change', 'weakened-check', 'weak-check', 'limit-exceeded', 'irreversible', 'irreversibility']],
]

/** The addressee of one return reason, or null when the reason names none. */
export function returnRouteOf(value) {
  const reason = String(value ?? '').trim().toLowerCase()
  if (reason === '') return null
  for (const [route, keys] of RETURN_ROUTES) if (keys.includes(reason)) return route
  return null
}

/** Append one timeline event and trim the oldest entries. */