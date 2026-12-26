import { errorText } from './projection.mjs'
import { runTaskboard } from './tasks.mjs'
export function parseStateReply(result) {
  if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the state command returned no result' }
  if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
  const outcome = result.value?.result
  if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the state command returned no result' }
  if (outcome.kind === 'error') {
    const text = String(outcome.text ?? '')
    const match = /^state:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
    if (match === null) return { ok: false, code: 'command_failed', message: text }
    return { ok: false, code: match[1], message: match[2] }
  }
  if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the state command returned an unexpected result' }
  let payload
  try {
    payload = JSON.parse(outcome.text)
  } catch (error) {
    return { ok: false, code: 'command_result_invalid', message: errorText(error) }
  }
  if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the state command returned no payload' }
  if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the state command refused the change' }
  return { ok: true, payload }
}

export async function runStateCommand(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
    return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so the entity cannot be edited' }
  }
  let result
  try {
    result = await remote.commands.execute(sessionId, `/state ${JSON.stringify(op)}`, [])
  } catch (error) {
    return { ok: false, code: 'command_failed', message: errorText(error) }
  }
  return parseStateReply(result)
}

/**
 * Save a hand edit. `expectedRevision` is the revision of the file the form was built from;
 * a refusal keeps its code (`revision_conflict`, `status_invalid`, `field_not_editable`) so
 * the panel quotes the core instead of paraphrasing it.
 */
export async function editStateEntity(remote, sessionId, { id, kind, expectedRevision, patch, release }) {
  if (typeof id !== 'string' || id === '') return { ok: false, code: 'id_required', message: 'the edit has no entity id' }
  if (!Number.isInteger(expectedRevision)) return { ok: false, code: 'revision_required', message: `the form has no revision for ${id}; close and reopen it` }
  const op = { op: 'edit', id, expectedRevision, ...(Object.keys(patch ?? {}).length === 0 ? {} : { patch }), ...(Array.isArray(release) && release.length > 0 ? { release } : {}) }
  return runStateCommand(remote, sessionId, op)
}

/** Plan item CRUD through the panel's one state door: owner create and reject with a reason. */
export const createPlanItem = (remote, sessionId, input) => runStateCommand(remote, sessionId, { op: 'create', kind: 'plan', input })
export const rejectPlanItem = (remote, sessionId, { id, expectedRevision, reason }) => runStateCommand(remote, sessionId, { op: 'reject', id, expectedRevision, reason })

/** One /analysis reply: {kind:'success'|'error'}, errors as 'analysis: CODE; message'. */
export function parseAnalysisReply(result) {
  if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the analysis command returned no result' }
  if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
  const outcome = result.value?.result
  if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the analysis command returned no result' }
  if (outcome.kind === 'error') {
    const text = String(outcome.text ?? '')
    const match = /^analysis:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
    if (match === null) return { ok: false, code: 'command_failed', message: text }
    return { ok: false, code: match[1], message: match[2] }
  }
  if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the analysis command returned an unexpected result' }
  let payload
  try {
    payload = JSON.parse(outcome.text)
  } catch (error) {
    return { ok: false, code: 'command_result_invalid', message: errorText(error) }
  }
  if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the analysis command returned no payload' }
  if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the analysis command refused the change' }
  return { ok: true, payload }
}

export async function runAnalysisCommand(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
    return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so a requirement cannot be edited' }
  }
  let result
  try {
    result = await remote.commands.execute(sessionId, '/analysis ' + JSON.stringify(op), [])
  } catch (error) {
    return { ok: false, code: 'command_failed', message: errorText(error) }
  }
  return parseAnalysisReply(result)
}

/** The intake operation the panel sends; the service owns the quote and authority rules. */
export function intakeDraftRequest({ initiative, text, quote, capability, acceptance, id, source }) {
  return {
    op: 'intake',
    action: 'draft',
    initiative,
    text,
    quote,
    ...(capability === undefined ? {} : { capability }),
    ...(acceptance === undefined ? {} : { acceptance }),
    ...(id === undefined || String(id).trim() === '' ? {} : { id: String(id).trim() }),
    ...(source === undefined ? {} : { source }),
  }
}

export function intakeConfirmRequest({ initiative, id, approval, expectedRev, operationId }) {
  return { op: 'intake', action: 'confirm', initiative, id, ...(approval === undefined ? {} : { approval }), ...(Number.isSafeInteger(expectedRev) ? { expectedRev } : {}), ...(typeof operationId === 'string' && operationId !== '' ? { operationId } : {}) }
}

export async function runAnalysisIntake(remote, sessionId, op) {
  return runAnalysisCommand(remote, sessionId, op)
}

/* THE OWNER'S OWN FORMS (manual-control MC-1..MC-4). The panel writes nothing itself:
   every form sends one command the services already own - /analysis for a requirement, an
   initiative or an accepted run, /test-cases for a case - and quotes the refusal code. */
export function parseCaseReply(result) {
  if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the case command returned no result' }
  if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
  const outcome = result.value?.result
  if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the case command returned no result' }
  if (outcome.kind === 'error') {
    const text = String(outcome.text ?? '')
    const match = /^test-cases:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
    if (match === null) return { ok: false, code: 'command_failed', message: text }
    return { ok: false, code: match[1], message: match[2] }
  }
  if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the case command returned an unexpected result' }
  let payload
  try {
    payload = JSON.parse(outcome.text)
  } catch (error) {
    return { ok: false, code: 'command_result_invalid', message: errorText(error) }
  }
  if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the case command returned no payload' }
  if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the case command refused the change' }
  return { ok: true, payload }
}

export async function runCaseCommand(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
    return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so a case cannot be changed' }
  }
  let result
  try {
    result = await remote.commands.execute(sessionId, '/test-cases ' + JSON.stringify(op), [])
  } catch (error) {
    return { ok: false, code: 'command_failed', message: errorText(error) }
  }
  return parseCaseReply(result)
}

/** The requirement row a form creates: the record's own shape, status proposed. */
export function requirementRowOfDraft(draft, at) {
  const id = String(draft.id ?? '').trim()
  const texts = (Array.isArray(draft.criteria) ? draft.criteria : []).map((line) => String(line ?? '').trim()).filter((line) => line !== '')
  const document = String(draft.document ?? '').trim()
  const section = String(draft.section ?? '').trim()
  return {
    id,
    kind: 'FR',
    text: String(draft.text ?? '').trim(),
    acceptance: texts,
    criteria: texts.map((text, index) => ({ id: id + '-AC-' + String(index + 1), text })),
    status: 'proposed',
    tier: String(draft.tier ?? '').trim() || 'normal',
    capability: String(draft.capability ?? '').trim(),
    source: { by: 'owner', quote: String(draft.quote ?? '').trim(), ...(document === '' ? {} : { document: { path: document, section } }) },
  }
}

/** Create one requirement: an upsert whose requirements array keeps every stored row. */
export async function createRequirement(remote, sessionId, record, draft) {
  const rows = Array.isArray(record?.requirements) ? record.requirements : []
  const row = requirementRowOfDraft(draft)
  if (row.id === '') return { ok: false, code: 'id_required', message: 'a new requirement needs an id' }
  if (row.text === '') return { ok: false, code: 'text_required', message: 'a new requirement needs its text' }
  if (rows.some((entry) => String(entry?.id ?? '') === row.id)) return { ok: false, code: 'id_taken', message: 'this record already has ' + row.id }
  return editAnalysisRequirement(remote, sessionId, { initiative: record?.id, expectedRev: record?.rev, requirements: [...rows, row] })
}

/* Deleting a requirement: the record retires a requirement by status, never by dropping
   the row, so the plan and the journal keep the history. The owner confirms first, and
   the reason he types is stored with it. */
export async function retireRequirement(remote, sessionId, record, requirementId, reason) {
  const text = String(reason ?? '').trim()
  if (text === '') return { ok: false, code: 'reason_required', message: 'say why the requirement goes' }
  return editAnalysisRequirement(remote, sessionId, {
    initiative: record?.id,
    expectedRev: record?.rev,
    requirements: requirementsAfterEdit(record, requirementId, { status: 'withdrawn', reason: text, ownerQuote: text }),
  })
}

/* The owner's closing verbs (MC-4): the service's `decision` op, never an upsert. */
export async function decideRequirement(remote, sessionId, { initiative, expectedRev, requirementId, status, reason, ownerQuote, expiresAt }) {
  if (!Number.isInteger(expectedRev)) return { ok: false, code: 'revision_required', message: 'the record revision is missing; reopen the requirement before deciding' }
  return runAnalysisCommand(remote, sessionId, {
    op: 'decision', initiative, expectedRev, requirementId, status, reason,
    ...(String(ownerQuote ?? '').trim() === '' ? {} : { ownerQuote: String(ownerQuote).trim() }),
    ...(status === 'deferred' && String(expiresAt ?? '').trim() !== '' ? { expiresAt: String(expiresAt).trim() } : {}),
  })
}

/** Deleting a requirement is the service's own remove verb; the owner's reason and confirm travel as entered. */
export async function removeRequirement(remote, sessionId, { initiative, expectedRev, requirementId, reason, confirm, operationId }) {
  return runAnalysisCommand(remote, sessionId, {
    op: 'requirement.remove', initiative, expectedRev, requirementId, reason,
    ...(confirm === undefined ? {} : { confirm }),
    ...(operationId === undefined ? {} : { operationId }),
  })
}

/** One initiative from nothing: expectedRev 0 creates the record file. */
export async function createInitiative(remote, sessionId, draft) {
  const initiative = String(draft.initiative ?? '').trim()
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) return { ok: false, code: 'initiative_required', message: 'the plan identifier is invalid' }
  const row = requirementRowOfDraft({ ...draft, id: String(draft.id ?? '').trim() || 'R-1' })
  if (row.text === '') return { ok: false, code: 'text_required', message: 'the first requirement needs its text' }
  return runAnalysisCommand(remote, sessionId, {
    op: 'upsert',
    initiative,
    expectedRev: 0,
    patch: { title: String(draft.title ?? '').trim() || initiative, businessOutcome: String(draft.outcome ?? '').trim() || row.text, requirements: [row] },
  })
}

/** Only the owner record path creates a new, manual case. */
export async function saveCase(remote, sessionId, draft) {
  const title = String(draft.title ?? '').trim()
  const requirement = String(draft.requirement ?? '').trim()
  const steps = (Array.isArray(draft.steps) ? draft.steps : String(draft.steps ?? '').split('\n')).map((line) => String(line).trim()).filter((line) => line !== '')
  const expected = String(draft.expected ?? '').trim()
  const command = String(draft.command ?? '').trim()
  if (title === '') return { ok: false, code: 'title_required', message: 'a case needs a title' }
  if (steps.length === 0) return { ok: false, code: 'steps_required', message: 'a case needs its steps' }
  if (expected === '') return { ok: false, code: 'expected_required', message: 'a case needs the expected outcome' }
  const id = String(draft.id ?? '').trim()
  const reqId = String(draft.reqId ?? '').trim()
  if (!id && (!reqId || !requirement)) return { ok: false, code: 'requirement_required', message: 'Select a requirement and describe the check.' }
  const expectedRevision = Number(draft.expectedRevision)
  if (id !== '' && !Number.isSafeInteger(expectedRevision)) return { ok: false, code: 'revision_required', message: 'the case record carries no revision; reopen the block and retry' }
  const quote = String(draft.quote ?? '').trim()
  const human = {
    what: (id ? 'Edit case: ' : 'Add manual case: ') + title,
    why: expected.length > 0 ? expected.slice(0, 200) : 'The owner clarified the behavior check.',
    status: quote === '' ? 'Saved by the owner from the panel.' : 'Saved by the owner from the panel: ' + quote.slice(0, 120),
    fromYou: quote === '' ? title : quote,
  }
  return runCaseCommand(remote, sessionId, {
    ...(id ? { op: 'update', id, expectedRevision } : {
      op: 'record', source: 'human', authorRole: 'human', automated: false,
      reason: draft.reason?.trim() || 'Manual check: no test file or run command was provided.',
    }),
    ...(reqId ? { reqId } : {}),
    ...(id && draft.criterionId !== undefined ? { criterionId: draft.criterionId } : {}),
    ...(draft.clearCoverage ? { coveredCriterionIds: [] } : {}),
    title,
    ...(requirement === '' ? {} : { requirement }),
    steps,
    expected,
    ...(command === '' ? {} : { testPath: String(draft.testPath ?? '').trim(), runCommand: command }),
    human,
  })
}

export async function removeCase(remote, sessionId, caseId) {
  const id = String(caseId ?? '').trim()
  if (id === '') return { ok: false, code: 'id_required', message: 'the case has no id' }
  return runCaseCommand(remote, sessionId, { op: 'remove', id })
}

/* ACCEPT (MC-4): the owner takes a measured run as the proof, or closes the requirement by
   a decision with a reason. Both go to the record's own op: the service owns what proven
   means, the panel only names the run and the words. */
/* There is no `accept` op: the record's write takes the run as a proofRun, and the service
   decides whether it may prove anything. taskId, caseId and runId are the run's own names. */
export async function acceptRequirementRun(remote, sessionId, { initiative, expectedRev, requirementId, taskId, caseId, runId }) {
  return runAnalysisCommand(remote, sessionId, {
    op: 'upsert',
    initiative,
    expectedRev,
    patch: {},
    proofRuns: [{ requirementId, taskId, caseId, runId }],
  })
}

/**
 * Start work from a requirement: one /taskboard create that links the task to the mirror
 * REQ and records the Analysis Record revision it was started from. The task carries only
 * the fields the taskboard create reads; the revision travels in constraints where a
 * reader can see it.
 */
export function taskStartRequest(row, form = {}) {
  const reqId = row?.reqId === null || row?.reqId === undefined ? '' : String(row.reqId)
  const title = String(form.title ?? '').trim() || String(row?.title ?? row?.id ?? '')
  const role = String(form.role ?? '').trim() || 'ORCHESTRATOR'
  const revision = row?.record?.rev
  return {
    op: 'create',
    task: {
      title,
      objective: String(row?.text ?? ''),
      role,
      priority: 'normal',
      verification: 'proof',
      ...(reqId === '' ? {} : { reqId, reqIds: [reqId] }),
      constraints: [String(row?.initiative ?? '') + '@rev:' + String(revision ?? '')],
    },
  }
}

export async function startRequirementWork(remote, sessionId, row, form) {
  return runTaskboard(remote, sessionId, taskStartRequest(row, form))
}

/**
 * Save one requirement through the Analysis Record service (DEC-PANEL-1): the patch carries
 * the FULL requirements array because an analysis patch replaces the array, with only the
 * edited requirement changed. expectedRev is the revision the panel read; a refusal keeps
 * its code (revision_conflict, deferral_expires_required, owner_status_forbidden, ...).
 */
export async function editAnalysisRequirement(remote, sessionId, { initiative, expectedRev, requirements, operationId }) {
  if (typeof initiative !== 'string' || initiative === '') return { ok: false, code: 'initiative_required', message: 'the requirement has no plan' }
  if (!Number.isInteger(expectedRev)) return { ok: false, code: 'revision_required', message: 'the record has no revision; re-read it and retry' }
  if (!Array.isArray(requirements)) return { ok: false, code: 'patch_required', message: 'the edit has no requirements to write' }
  return runAnalysisCommand(remote, sessionId, { op: 'upsert', initiative, expectedRev, patch: { requirements }, ...(typeof operationId === 'string' && operationId !== '' ? { operationId } : {}) })
}

/** The full requirements array after one requirement is changed; every other row is kept. */
export function requirementsAfterEdit(record, requirementId, changes) {
  const rows = Array.isArray(record?.requirements) ? record.requirements : []
  return rows.map((row) => (String(row?.id ?? '') === String(requirementId) ? { ...row, ...changes } : row))
}

/**
 * THE CRITERIA KEEP THEIR IDS. A criteria save maps the edited lines back onto the
 * requirement's own ids: a line whose text is unchanged keeps its id, a new or rewritten
 * line takes an unused id in the same style (PA-AC-4 after PA-AC-1..3, AC-4 after AC-1..3),
 * and the id of a line the owner removed is not handed to a new line. The next number is
 * one past the highest live id, so a gap left by a removed line is never filled again.
 */
export function criteriaWithStableIds(criteria, texts) {
  const kept = new Set()
  const rows = texts.map((text) => {
    const at = criteria.findIndex((criterion, index) => !kept.has(index) && String(criterion.text ?? '').trim() === text)
    if (at === -1) return null
    kept.add(at)
    return { id: String(criteria[at].id), text }
  })
  const used = new Set(criteria.map((criterion) => String(criterion.id)))
  let prefix = 'AC-'
  let width = 1
  const first = criteria.find((criterion) => /^(.*?\D)(\d+)$/.test(String(criterion.id)))
  if (first !== undefined) {
    prefix = /^(.*?\D)(\d+)$/.exec(String(first.id))[1]
    const suffixes = criteria
      .map((criterion) => String(criterion.id))
      .filter((id) => id.startsWith(prefix))
      .map((id) => id.slice(prefix.length))
      .filter((suffix) => /^\d+$/.test(suffix))
    width = suffixes.reduce((longest, suffix) => Math.max(longest, suffix.length), 1)
  }
  let next = criteria.reduce((max, criterion) => {
    const id = String(criterion.id)
    if (!id.startsWith(prefix)) return max
    const suffix = id.slice(prefix.length)
    return /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max
  }, 0)
  for (let at = 0; at < rows.length; at += 1) {
    if (rows[at] !== null) continue
    let id
    do {
      next += 1
      id = prefix + String(next).padStart(width, '0')
    } while (used.has(id))
    used.add(id)
    rows[at] = { id, text: texts[at] }
  }
  return rows
}

/** True when two criterion lists do not name the same set of ids. */
export function criterionIdsChanged(before, after) {
  const left = new Set(before.map((criterion) => String(criterion.id)))
  const right = new Set(after.map((criterion) => String(criterion.id)))
  if (left.size !== right.size) return true
  for (const id of left) if (!right.has(id)) return true
  return false
}

/**
 * The change one owner action sends for a requirement, and the warning the owner must see.
 * A criteria edit returns the requirement to unverified by the store's own rule; the card
 * warns before the save, and the rule stays in the writer, not in the panel.
 */
export function requirementEditChanges(row, edit) {
  const raw = row?.raw ?? {}
  const kind = String(edit?.kind ?? '')
  const source = raw.source !== null && typeof raw.source === 'object' ? raw.source : undefined
  if (kind === 'text') {
    const text = String(edit.text ?? '').trim()
    if (text === '') return { ok: false, code: 'text_required', message: 'the requirement text cannot be empty' }
    return { ok: true, changes: { text } }
  }
  if (kind === 'combined') {
    // ONE SAVE FOR THE THREE FIELDS THE INLINE ROW EDITS. The criteria branch is reused so
    // stable ids and the unverified warning stay in one place; text and tier travel in the
    // same patch, so the caller makes one /analysis upsert.
    const text = String(edit.text ?? '').trim()
    if (text === '') return { ok: false, code: 'text_required', message: 'the requirement text cannot be empty' }
    const tier = String(edit.tier ?? '')
    if (!['must', 'normal', 'backlog'].includes(tier)) return { ok: false, code: 'tier_invalid', message: 'weight must be one of: must, normal, backlog' }
    const changes = { text, tier }
    if (edit.capability !== undefined && String(edit.capability).trim() !== String(row.capability ?? '')) changes.capability = String(edit.capability).trim()
    if (row.tier === 'must' && tier === 'backlog') changes.source = { ...(source ?? {}), by: 'owner' }
    let warning = null
    if (edit.criteria !== undefined) {
      const criteriaChange = requirementEditChanges(row, { kind: 'criteria', criteria: edit.criteria })
      if (criteriaChange.ok !== true) return criteriaChange
      Object.assign(changes, criteriaChange.changes)
      warning = criteriaChange.warning ?? null
    }
    return { ok: true, changes, ...(warning === null ? {} : { warning }) }
  }
  if (kind === 'criteria') {
    const texts = (Array.isArray(edit.criteria) ? edit.criteria : []).map((entry) => String(entry)).map((entry) => entry.trim()).filter((entry) => entry !== '')
    if (texts.length === 0) return { ok: false, code: 'criteria_required', message: 'a requirement without acceptance criteria cannot be verified' }
    const before = (Array.isArray(row?.criteria) ? row.criteria : []).map((criterion) => ({ id: String(criterion.id), text: String(criterion.text ?? '') }))
    // The record keeps its own shape: explicit criteria travel with ids, a legacy acceptance
    // list travels as texts and the store numbers it by position.
    const explicit = Array.isArray(raw.criteria)
    const next = explicit
      ? criteriaWithStableIds(before, texts)
      : texts.map((text, at) => ({ id: 'AC-' + (at + 1), text }))
    const warning = row.status === 'proven'
      ? 'Saving the criteria returns this requirement to unverified: the old proof covered the old set.'
      : criterionIdsChanged(before, next)
        ? 'Saving the criteria changes the criterion ids: the requirement returns to unverified and the old proof no longer covers the new set.'
        : null
    const changes = explicit ? { criteria: next, criteriaHash: undefined } : { acceptance: texts, criteriaHash: undefined }
    return { ok: true, changes, ...(warning === null ? {} : { warning }) }
  }
  if (kind === 'tier') {
    const tier = String(edit.tier ?? '')
    if (!['must', 'normal', 'backlog'].includes(tier)) return { ok: false, code: 'tier_invalid', message: 'the weight is one of must, normal, backlog' }
    const changes = { tier }
    if (row.tier === 'must' && tier === 'backlog') changes.source = { ...(source ?? {}), by: 'owner' }
    return { ok: true, changes }
  }
  if (kind === 'defer') {
    const reason = String(edit.reason ?? '').trim()
    const quote = String(edit.quote ?? '').trim()
    const date = String(edit.expiresAt ?? '').trim()
    if (reason === '') return { ok: false, code: 'deferral_reason_required', message: 'a deferral needs the reason it cannot be verified now' }
    if (quote === '') return { ok: false, code: 'deferral_owner_quote_required', message: "a deferral needs the owner's own words" }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { ok: false, code: 'deferral_expires_required', message: 'a deferral needs a date (UTC)' }
    return {
      ok: true,
      changes: {
        status: 'deferred',
        reason,
        expiresAt: date + 'T23:59:59.000Z',
        ownerQuote: quote,
        source: { ...(source ?? {}), by: 'owner', quote },
      },
    }
  }
  if (kind === 'withdraw') {
    const quote = String(edit.quote ?? '').trim()
    if (quote === '') return { ok: false, code: 'withdrawal_owner_only', message: "a withdrawal needs the owner's quote" }
    return { ok: true, changes: { status: 'withdrawn', ownerQuote: quote, source: { ...(source ?? {}), by: 'owner', quote } } }
  }
  if (kind === 'supersede') {
    const quote = String(edit.quote ?? '').trim()
    const replacement = String(edit.replacement ?? '').trim()
    if (quote === '') return { ok: false, code: 'supersession_owner_required', message: "a replacement needs the owner's quote" }
    if (replacement === '' || replacement === row.id) return { ok: false, code: 'supersession_owner_required', message: 'a replacement must name the requirement that replaces this one' }
    const known = (Array.isArray(row.record?.requirements) ? row.record.requirements : []).some((entry) => String(entry?.id ?? '') === replacement)
    if (!known) return { ok: false, code: 'supersession_owner_required', message: 'the replacing requirement ' + replacement + ' is not in this record' }
    return { ok: true, changes: { status: 'superseded', by: replacement, ownerQuote: quote, source: { ...(source ?? {}), by: 'owner', quote } } }
  }
  return { ok: false, code: 'edit_unknown', message: 'the panel does not know this edit' }
}
/**
 * Elapsed time, not a wall clock: a board is read to see what is fresh, and
 * `2026-11-18 18:20` makes the reader do the subtraction. The full timestamp stays in the
 * cell's title, so nothing is lost. Russian units because the owner reads this UI.
 */
