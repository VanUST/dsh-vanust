import { appendFileSync, readFileSync, readdirSync, unlinkSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { REQUIREMENT_ARCHIVE_DAYS, asString, authorityOf, capabilityActionOf, fingerprintOf, mintOwnerBasis, normalizedInitiative, plainObject, requirementBasisHash, validateStrict } from '../store.mjs'
export function createServiceActions(fields, scope) {
  const { historyLimit } = fields
  const gate = (...args) => scope.gate(...args)
  const impact = (...args) => scope.impact(...args)
  const load = (...args) => scope.load(...args)
  const read = (...args) => scope.read(...args)
  const resolveAuthorityMessage = (...args) => scope.resolveAuthorityMessage(...args)
  const storeDir = (...args) => scope.storeDir(...args)
  const timestamp = (...args) => scope.timestamp(...args)
  const upsert = (...args) => scope.upsert(...args)
  const write = (...args) => scope.write(...args)
  const activeRequirements = (record) => (record.requirements ?? []).filter((requirement) => requirement.draft !== true && requirement.archivedAt === undefined)
  /**
   * The intake: one owner message becomes a DRAFT requirement with the verbatim quote. A draft
   * is a flag on the record, not a status, so every existing gate keeps its status vocabulary.
   */
  const draftRequirement = (cwd, input = {}) => {
    const quote = asString(input.quote).trim()
    if (quote === '') return { ok: false, code: 'intake_quote_required', message: 'a draft requirement needs the owner\'s verbatim quote; quote is empty' }
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative)
    if (!loaded.exists || !loaded.ok) return { ok: false, code: 'analysis_required', message: 'write the Analysis Record first with analysis_upsert' }
    const text = asString(input.text).trim()
    if (text === '') return { ok: false, code: 'intake_text_required', message: 'a draft requirement needs the owner\'s message text' }
    // B1/F1: A COMPLETE DRAFT. Capability and acceptance travel with the intake; a half
    // requirement (no capability, no criterion) is refused before anything is written, so the
    // record is not reopened by an intake that could never be confirmed.
    const capability = asString(input.capability).trim()
    if (capability === '') return { ok: false, code: 'intake_capability_required', message: 'the intake needs capability: what the user or caller gets and what stays true after the code is reworked; nothing was written' }
    const action = capabilityActionOf(capability) || capabilityActionOf(text)
    if (action !== '') return { ok: false, code: 'intake_capability_action', message: `the intake names "${action}" in its capability or text: a requirement states product behaviour only, and a file, command, tool or library is an implementation choice. That choice is architecture: send it to the architect instead of recording it as a requirement; nothing was written` }
    const acceptance = (Array.isArray(input.acceptance) ? input.acceptance : []).filter((value) => typeof value === 'string' && value.trim() !== '').map((value) => value.trim())
    if (acceptance.length === 0) return { ok: false, code: 'intake_acceptance_required', message: 'the intake needs acceptance: at least one criterion that says what is checked; nothing was written' }
    const current = loaded.record
    const wanted = asString(input.id).trim()
    const id = wanted !== '' ? wanted : 'REQ-' + String(current.requirements.length + 1).padStart(3, '0')
    if (current.requirements.some((requirement) => requirement.id === id)) return { ok: false, code: 'intake_id_exists', message: 'requirement ' + id + ' already exists' }
    const now = timestamp()
    // CT-AUTHORITY: the draft carries the basis it was taken from. Without one it is the agent's
    // proposal quoting the owner - readable, never an approval on its own.
    const basis = plainObject(input.source) ? { by: 'owner', quote, ...input.source } : { by: 'owner', quote, kind: 'proposal' }
    const requirement = { id, kind: 'FR', text, acceptance, capability, status: 'unverified', source: basis, draft: true, updatedAt: now }
    // THE TRACE ROW IS CREATED WITH THE REQUIREMENT (B1/F1): one write, one complete draft the
    // orchestrator can delegate against without a second edit that would reopen the record.
    const processId = asString(current.process?.current?.[0]?.id) || asString(current.process?.target?.[0]?.id)
    const componentId = asString(current.architecture?.components?.[0]?.id)
    const trace = [...current.trace, { requirementId: id, processId, componentId, status: 'planned', tasks: [] }]
    // The origin travels with the draft: the panel's own submission can mint an owner basis, the
    // agent tool cannot (ARCH-AUTH-2).
    return upsert(cwd, { initiative, expectedRev: current.rev, patch: { requirements: [...current.requirements, requirement], trace }, human: input.human, by: input.by })
  }

  /**
   * Confirmation: one operation removes the draft flag, keeps the quote, and lets the mirror run.
   * It is the OWNER's act (CT-WRITE): an explicit agent origin is refused before anything is read
   * or written, so the panel is the only door that confirms a draft.
   */
  const confirmRequirement = (cwd, input = {}) => {
    if (input.by === 'agent') {
      return { ok: false, code: 'human_origin_required', message: 'confirm is the owner action: the panel confirms a draft, an agent cannot; nothing was written' }
    }
    const initiative = normalizedInitiative(input.initiative)
    const id = asString(input.id).trim()
    if (id === '') return { ok: false, code: 'intake_id_required', message: 'confirm needs the draft requirement id' }
    const loaded = load(cwd, initiative)
    if (!loaded.exists || !loaded.ok) return { ok: false, code: 'analysis_required', message: 'the Analysis Record does not exist' }
    const current = loaded.record
    if (input.by === 'human' && !Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: current.rev, message: 'confirm needs the revision the owner reviewed' }
    if (input.expectedRev !== undefined) {
      if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: current.rev, message: 'confirm needs the revision the owner reviewed' }
      if (input.expectedRev !== current.rev) return { ok: false, code: 'stale', currentRev: current.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + current.rev + '; the confirmation was read from an old view and was not written' }
    }
    const draft = current.requirements.find((requirement) => requirement.id === id)
    if (draft === undefined) return { ok: false, code: 'intake_requirement_missing', message: 'requirement ' + id + ' does not exist' }
    if (draft.draft !== true) return { ok: false, code: 'intake_not_draft', message: 'requirement ' + id + ' is not a draft' }
    const now = timestamp()
    const approvalMessage = plainObject(input.approval) && plainObject(input.approval.message) ? input.approval.message : undefined
    // A HUMAN CONFIRMATION IS THE OWNER'S ACT ON THE WORDS THEY GAVE (CT-AUTHORITY). The agent's
    // draft carries the owner's verbatim quote as a proposal, which has no separate approval
    // message to resolve; leaving it a proposal made every draft unconfirmable
    // (authority_approval_required). The human door mints the owner basis from that quote here.
    // An explicit agent origin never reaches this point (refused above), and a proposal that
    // already carries the owner's approval keeps the approval path instead of being rewritten.
    let nextSource = plainObject(draft.source) ? draft.source : undefined
    if (input.by === 'human' && asString(nextSource?.kind) === 'proposal' && approvalMessage === undefined && !plainObject(nextSource?.approval)) {
      const minted = mintOwnerBasis(nextSource, `requirements[${id}].source`, now)
      if (minted.ok !== true) return { ok: false, code: minted.code, currentRev: current.rev, message: minted.message }
      nextSource = minted.source
    }
    const requirements = current.requirements.map((requirement) => {
      if (requirement.id !== id) return requirement
      const next = { ...requirement, draft: false, updatedAt: now }
      if (nextSource !== undefined) next.source = nextSource
      // AN APPROVAL OF A PROPOSAL IS A SEPARATE OWNER MESSAGE, BOUND TO THIS TEXT (CT-AUTHORITY).
      // It is attached here, not inferred from the edit; the agent stays the author.
      if (asString(requirement.source?.kind) === 'proposal' && approvalMessage !== undefined) {
        next.source = { ...requirement.source, approval: { message: approvalMessage, specHash: requirementBasisHash(requirement) } }
      }
      return next
    })
    // CONFIRMATION NEEDS A BASIS THE RECORD CAN CHECK. A proposal without a resolvable approval, a
    // message the history cannot resolve, a document whose bytes moved: the draft stays a draft.
    const target = requirements.find((requirement) => requirement.id === id)
    const authority = authorityOf(target, { cwd, resolveMessage: (row, message) => resolveAuthorityMessage(cwd, row, message) })
    if (authority.approved !== true) {
      return { ok: false, code: 'authority_required', message: `requirement "${id}" stays a draft: its basis is not an approval (${authority.code}). Record the owner's message, the document with its sha256 and section, or an approval bound to this text and its criteria` }
    }
    // THE ORIGIN TRAVELS WITH THE WRITE. Without it the minted owner basis reached upsert as an
    // agent submission and was demoted back to a proposal plus a draft in the same call.
    return upsert(cwd, { initiative, expectedRev: input.expectedRev ?? current.rev, patch: { requirements }, human: input.human, by: input.by })
  }


  /**
   * Auto-archive: a planned requirement that did not move for REQUIREMENT_ARCHIVE_DAYS is marked
   * archivedAt/archiveReason. The status stays planned and the row stays in the record, so the
   * history and the REQ mirror keep it; proven, violated, drafts and fresh rows are untouched.
   */
  const archiveStale = (cwd, now = new Date()) => {
    const cutoff = new Date(now.getTime() - REQUIREMENT_ARCHIVE_DAYS * 86400000).toISOString()
    const archived = []
    const dir = storeDir(cwd)
    if (!existsSync(dir)) return { ok: true, archived, records: 0 }
    for (const name of readdirSync(dir).filter((entry) => entry.endsWith('.json')).sort()) {
      const initiative = name.slice(0, -'.json'.length)
      const loaded = load(cwd, initiative)
      if (!loaded.exists || !loaded.ok) continue
      const current = loaded.record
      let changed = false
      const requirements = current.requirements.map((requirement) => {
        if (requirement.status !== 'planned' || requirement.draft === true || requirement.archivedAt !== undefined) return requirement
        const moved = requirement.updatedAt ?? current.updatedAt
        if (typeof moved !== 'string' || moved >= cutoff) return requirement
        changed = true
        const reason = 'автоархив: planned без движения с ' + moved + ' (порог ' + REQUIREMENT_ARCHIVE_DAYS + ' дней)'
        archived.push({ initiative, id: requirement.id, at: now.toISOString(), reason })
        return { ...requirement, archivedAt: now.toISOString(), archiveReason: reason }
      })
      if (changed) upsert(cwd, { initiative, expectedRev: current.rev, patch: { requirements } })
    }
    return { ok: true, archived, records: archived.length }
  }

  /**
   * THE OWNER REMOVES A REQUIREMENT FROM THE PLAN (MC-1). The row stays in the record and the
   * trace stays with it: `archivedAt` takes it out of `activeRequirements` (the plan and its
   * counters), while the record, its history entry and the trace keep the text and the evidence.
   * An explicit confirmation and a reason are required; a missing requirement is a refusal,
   * never a silent no-op.
   */
  const archiveRequirement = (cwd, input = {}) => {
    if (input.confirm !== true) return { ok: false, code: 'confirmation_required', message: 'removing a requirement from the plan needs confirm: true' }
    const initiative = normalizedInitiative(input.initiative)
    const requirementId = asString(input.requirementId)
    if (requirementId === '') return { ok: false, code: 'requirement_required', message: 'removing a requirement from the plan needs requirementId' }
    const reason = asString(input.reason)
    if (reason === '') return { ok: false, code: 'reason_required', message: 'removing a requirement from the plan needs a reason; it is recorded with the requirement' }
    const loaded = load(cwd, initiative)
    if (loaded.ok !== true) return { ok: false, code: loaded.code, message: loaded.message }
    if (loaded.exists !== true) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" in ' + storeDir(cwd) }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: loaded.record.rev, message: 'removing a requirement needs the expectedRev it read (current rev ' + loaded.record.rev + ')' }
    if (input.expectedRev !== loaded.record.rev) return { ok: false, code: 'stale', currentRev: loaded.record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + loaded.record.rev }
    const requirement = loaded.record.requirements.find((row) => row.id === requirementId)
    if (requirement === undefined) return { ok: false, code: 'requirement_missing', message: 'requirement "' + requirementId + '" is not in record "' + initiative + '"' }
    const at = timestamp()
    const result = upsert(cwd, {
      initiative,
      expectedRev: input.expectedRev,
      patch: { requirements: [{ id: requirementId, archivedAt: at, archiveReason: reason }] },
      human: input.human,
      by: 'human',
    })
    if (result?.ok === false) return result
    return { ok: true, rev: result.rev, initiative, requirementId, archivedAt: at, archiveReason: reason, requirement: (result.record?.requirements ?? []).find((row) => row.id === requirementId) ?? null, record: result.record }
  }

  /**
   * THE OWNER CLOSES A REQUIREMENT BY DECISION (MC-4): deferred or rejected with a reason and
   * the owner's own words. The store's own status rules still fire (a deferral needs a date and
   * a quote, a must-tier deferral is the owner's alone); this method only builds the row.
   */
  const decideRequirement = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const requirementId = asString(input.requirementId)
    if (requirementId === '') return { ok: false, code: 'requirement_required', message: 'closing a requirement by decision needs requirementId' }
    const status = asString(input.status).toLowerCase()
    if (!['deferred', 'rejected'].includes(status)) return { ok: false, code: 'status_invalid', message: 'a decision closes a requirement as deferred or rejected; got "' + status + '"' }
    const reason = asString(input.reason)
    if (reason === '') return { ok: false, code: 'reason_required', message: 'closing a requirement by decision needs a reason; it is written to the journal' }
    const quote = asString(input.ownerQuote) || reason
    const loaded = load(cwd, initiative)
    if (loaded.ok !== true) return { ok: false, code: loaded.code, message: loaded.message }
    if (loaded.exists !== true) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" in ' + storeDir(cwd) }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: loaded.record.rev, message: 'a decision needs the expectedRev it read (current rev ' + loaded.record.rev + ')' }
    if (input.expectedRev !== loaded.record.rev) return { ok: false, code: 'stale', currentRev: loaded.record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + loaded.record.rev }
    if (!loaded.record.requirements.some((row) => row.id === requirementId)) return { ok: false, code: 'requirement_missing', message: 'requirement "' + requirementId + '" is not in record "' + initiative + '"' }
    const row = {
      id: requirementId,
      status,
      reason,
      ownerQuote: quote,
      source: { by: 'owner', quote },
      ...(status === 'deferred' ? { expiresAt: asString(input.expiresAt) } : {}),
    }
    const result = upsert(cwd, {
      initiative,
      expectedRev: input.expectedRev,
      patch: { requirements: [row] },
      human: input.human,
      by: 'human',
    })
    if (result?.ok === false) return result
    return { ok: true, rev: result.rev, initiative, requirementId, status, reason, ownerQuote: quote, requirement: (result.record?.requirements ?? []).find((entry) => entry.id === requirementId) ?? null, record: result.record }
  }

  /**
   * THE OWNER OPENS AN INITIATIVE FROM THE PANEL (MC-3): a title and the owner's human layer are
   * enough for a record the owner then formulates. Everything else keeps the store's defaults.
   */
  const createInitiative = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const title = asString(input.title)
    if (title === '') return { ok: false, code: 'title_required', message: 'a new initiative needs a title' }
    const result = upsert(cwd, {
      initiative,
      expectedRev: 0,
      patch: { title, ...(plainObject(input.patch) ? input.patch : {}) },
      human: input.human,
      by: 'human',
    })
    return result
  }

  /**
   * THE ONE EVIDENCE RULE BOTH DELETES ASK. A slice of a record carries proof when a requirement
   * is proven or violated, or a trace task recorded an evidence entry. removeInitiative asks it
   * about the whole record; deleteRequirement asks it about the one requirement and its trace row,
   * so a single delete cannot drop what the initiative delete already protects.
   */
  const carriesEvidence = (requirements, trace) =>
    requirements.some((requirement) => requirement.status === 'proven' || requirement.status === 'violated')
    || trace.some((row) => (Array.isArray(row.tasks) ? row.tasks : []).some((task) => Array.isArray(task.evidence) && task.evidence.length > 0))

  /**
   * THE OWNER REMOVES AN INITIATIVE FROM THE PLAN (MC-3). Confirmation and a reason are required;
   * a record that carries evidence is refused, because deleting it would delete the proof. The
   * whole record is written to `docs/analysis/.removed.jsonl` before the file is unlinked, so
   * the decision leaves a trail; the plan and counters stop counting it.
   */
  const removeInitiative = (cwd, input = {}) => {
    if (input.confirm !== true) return { ok: false, code: 'confirmation_required', message: 'removing an initiative from the plan needs confirm: true' }
    const reason = asString(input.reason)
    if (reason === '') return { ok: false, code: 'reason_required', message: 'removing an initiative from the plan needs a reason; it is written to the journal' }
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative)
    if (loaded.ok !== true) return { ok: false, code: loaded.code, message: loaded.message }
    if (loaded.exists !== true) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" in ' + storeDir(cwd) }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: loaded.record.rev, message: 'removing an initiative needs the expectedRev it read (current rev ' + loaded.record.rev + ')' }
    if (input.expectedRev !== loaded.record.rev) return { ok: false, code: 'stale', currentRev: loaded.record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + loaded.record.rev }
    const record = loaded.record
    const evidence = carriesEvidence(record.requirements, record.trace)
    if (evidence) {
      return { ok: false, code: 'initiative_has_evidence', currentRev: record.rev, message: 'initiative "' + initiative + '" carries proven requirements or recorded evidence; close or defer them first, because removing the record would delete the proof' }
    }
    const at = timestamp()
    const path = join(storeDir(cwd), initiative + '.json')
    appendFileSync(join(storeDir(cwd), '.removed.jsonl'), JSON.stringify({ at, by: 'human', reason, initiative, rev: record.rev, record }) + '\n')
    unlinkSync(path)
    return { ok: true, initiative, rev: record.rev, removedAt: at, tombstone: '.removed.jsonl' }
  }


  /**
   * THE OWNER DELETES ONE REQUIREMENT (W8-T2 / R-CONTROL), and the record stays whole.
   *
   * NEVER A SECOND WRITER: each component closes what it owns. The taskboard closes its own rows
   * through the closeTask adapter BEFORE the record changes; the case library marks its own cases
   * through orphanCase and the cases are REPORTED, never deleted here; the state core appends the
   * plan event through journal. The record itself removes its own requirement row and its trace
   * row, then writes a tombstone line in the same file and envelope as removeInitiative
   * (docs/analysis/.removed.jsonl) so the removal explains itself to a reader of the history.
   *
   * The call requires the revision it read, a reason, and the owner origin: a delete is a
   * decision, not an edit an agent makes mid-task.
   */
  const deleteRequirement = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const id = asString(input.id)
    const reason = asString(input.reason)
    if (id === '') return { ok: false, code: 'requirement_id_required', message: 'deleteRequirement needs the requirement id' }
    if (reason === '') return { ok: false, code: 'reason_required', message: 'deleting a requirement needs a reason; it is written to the tombstone and the plan journal' }
    if (asString(input.by) !== 'human') return { ok: false, code: 'owner_required', message: 'deleting a requirement is the owner action: pass by:"human" from the panel; an agent retires a requirement by status or reports the defect' }
    const loaded = load(cwd, initiative)
    if (loaded.ok !== true) return { ok: false, code: loaded.code, message: loaded.message }
    if (loaded.exists !== true) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" in ' + storeDir(cwd) }
    const record = loaded.record
    const operationId = asString(input.operationId) || randomUUID()
    const journal = typeof input.journal === 'function' ? input.journal : null
    // A partial failure leaves the tombstone but no journal event. The same operationId resumes
    // the link without deleting the requirement a second time.
    if (!record.requirements.some((row) => row.id === id)) {
      let recovered = null
      try {
        const text = readFileSync(join(storeDir(cwd), '.removed.jsonl'), 'utf8')
        for (const line of text.split('\n')) {
          if (line.trim() === '') continue
          const entry = JSON.parse(line)
          if (asString(entry.operationId) === operationId && asString(entry.requirementId) === id && asString(entry.initiative) === initiative) { recovered = entry; break }
        }
      } catch { /* no tombstone */ }
      if (recovered !== null) {
        let journaled = false
        if (journal !== null) {
          try { journaled = journal({ kind: 'requirement-removed', operationId, initiative, requirementId: id, rev: record.rev, reason: recovered.reason, at: recovered.at, requirement: recovered.requirement, change: { reason: recovered.reason, origin: 'human', previousEid: null, initiative, requirementId: id, requirementVersion: recovered.requirement?.version, analysisRev: record.rev } }) === true } catch { journaled = false }
        }
        return { ok: true, recovered: true, initiative, rev: record.rev, requirementId: id, operationId, journaled, tombstone: '.removed.jsonl' }
      }
    }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: record.rev, message: 'deleting a requirement needs the expectedRev it read (current rev ' + record.rev + ')' }
    if (input.expectedRev !== record.rev) return { ok: false, code: 'stale', currentRev: record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + record.rev }
    const requirement = record.requirements.find((row) => row.id === id)
    if (requirement === undefined) return { ok: false, code: 'requirement_not_found', currentRev: record.rev, message: 'no requirement "' + id + '" in "' + initiative + '"' }
    const traceRow = record.trace.find((row) => row.requirementId === id)
    // THE EVIDENCE GUARD DECIDES FIRST: a proven or violated requirement, or one whose trace
    // recorded evidence, is the proof the initiative delete already refuses to drop. The orphaned
    // cases below stay information; this refusal happens before the board closes or cases are
    // marked, so a refused delete leaves every component as it was.
    if (carriesEvidence([requirement], traceRow === undefined ? [] : [traceRow])) {
      return {
        ok: false,
        code: 'requirement_has_evidence',
        currentRev: record.rev,
        requirementId: id,
        message: 'requirement "' + id + '" carries a proven status or recorded evidence; the initiative delete refuses the same proof (initiative_has_evidence), because removing the row would delete it. Retire the requirement by status (deferred or rejected with a reason) instead.',
      }
    }
    const taskIds = [...new Set((traceRow?.tasks ?? []).map((task) => asString(task.taskId)).filter((taskId) => taskId !== ''))]
    const caseIds = [...new Set((traceRow?.tasks ?? [])
      .flatMap((task) => (Array.isArray(task.evidence) ? task.evidence : []))
      .map((entry) => asString(entry?.caseId))
      .filter((caseId) => caseId !== ''))]
    const closeTask = typeof input.closeTask === 'function' ? input.closeTask : null
    if (taskIds.length > 0 && closeTask === null) {
      return {
        ok: false,
        code: 'board_door_required',
        currentRev: record.rev,
        tasks: taskIds,
        message: 'requirement "' + id + '" is traced to ' + taskIds.length + ' task(s) (' + taskIds.join(', ') + '); close each through the taskboard first and pass closeTask - this writer does not edit another component\'s rows',
      }
    }
    // THE BOARD CLOSES ITS OWN ROWS FIRST.
    const closedTasks = []
    for (const taskId of taskIds) {
      const closed = closeTask(taskId, { initiative, requirementId: id })
      if (closed?.ok !== true) {
        return {
          ok: false,
          code: 'board_close_failed',
          currentRev: record.rev,
          taskId,
          closedTasks,
          message: 'the taskboard refused to close "' + taskId + '" (' + asString(closed?.code) + ': ' + asString(closed?.message) + '); nothing was deleted',
        }
      }
      closedTasks.push(taskId)
    }
    // THE CASE LIBRARY MARKS ITS OWN CASES; THE RECORD ONLY REPORTS THEM.
    const orphanCase = typeof input.orphanCase === 'function' ? input.orphanCase : null
    const orphanedCases = []
    const orphanErrors = []
    for (const caseId of caseIds) {
      if (orphanCase === null) {
        orphanedCases.push({ caseId, marked: false, reason: 'the case adapter was not passed, so nothing in docs/cases was touched' })
        continue
      }
      try {
        const marked = orphanCase(caseId, { initiative, requirementId: id })
        if (marked?.ok === true) orphanedCases.push({ caseId, marked: true })
        else {
          orphanedCases.push({ caseId, marked: false })
          orphanErrors.push({ caseId, code: asString(marked?.code) || 'refused', message: asString(marked?.message) })
        }
      } catch (error) {
        orphanedCases.push({ caseId, marked: false })
        orphanErrors.push({ caseId, code: 'threw', message: String(error).slice(0, 200) })
      }
    }
    // THE RECORD REMOVES ITS OWN REQUIREMENT AND ITS TRACE ROW.
    const now = timestamp()
    const next = JSON.parse(JSON.stringify(record))
    next.requirements = record.requirements.filter((row) => row.id !== id)
    next.trace = record.trace.filter((row) => row.requirementId !== id)
    // NO ROW MAY POINT AT A REQUIREMENT THAT IS GONE: a decision that named it loses the link,
    // and a pending impact that described it is dropped with the row it described.
    next.decisions = record.decisions.map((decision) => ({
      ...decision,
      requirementIds: (Array.isArray(decision.requirementIds) ? decision.requirementIds : []).filter((requirementId) => requirementId !== id),
    }))
    next.pendingImpacts = (record.pendingImpacts ?? [])
      .filter((impact) => asString(impact?.requirementId) !== id)
      .map((impact) => (plainObject(impact?.affected)
        ? { ...impact, affected: { ...impact.affected, requirementIds: (Array.isArray(impact.affected.requirementIds) ? impact.affected.requirementIds : []).filter((requirementId) => requirementId !== id) } }
        : impact))
    next.rev = record.rev + 1
    next.updatedAt = now
    next.updatedBy = 'human'
    next.history = [...record.history, {
      revision: next.rev,
      at: now,
      editedBy: 'human',
      action: 'delete-requirement',
      status: record.status,
      summary: 'deleted requirement ' + id + ': ' + reason,
    }].slice(-historyLimit)
    const validation = validateStrict(next)
    if (!validation.ok) {
      return {
        ok: false,
        code: 'invalid_record',
        currentRev: record.rev,
        findings: validation.findings,
        message: 'removing "' + id + '" would leave ' + validation.findings.length + ' finding(s); first: ' + validation.findings[0].path + ': ' + validation.findings[0].message,
      }
    }
    next.fingerprint = fingerprintOf(next)
    write(loaded.path, next)
    // THE TOMBSTONE, in the same file and envelope as the initiative removal.
    let tombstoneWritten = true
    let tombstoneError
    try {
      appendFileSync(join(storeDir(cwd), '.removed.jsonl'), JSON.stringify({ at: now, by: 'human', operationId, reason, initiative, rev: next.rev, requirementId: id, requirement, requirementVersion: requirement.version, tasks: taskIds, cases: caseIds }) + '\n')
    } catch (error) {
      tombstoneWritten = false
      tombstoneError = error.message
    }
    // THE PLAN TOMBSTONE IS THE STATE CORE'S, through its own door: this store writes no state file.
    let journaled = false
    let journalError
    if (journal !== null) {
      try {
        journaled = journal({ kind: 'requirement-removed', operationId, initiative, requirementId: id, rev: next.rev, reason, at: now, requirement, change: { reason, origin: 'human', previousEid: null, initiative, requirementId: id, requirementVersion: requirement.version, analysisRev: next.rev } }) === true
      } catch (error) {
        journalError = error.message
      }
    }
    return {
      ok: true,
      initiative,
      rev: next.rev,
      requirementId: id,
      operationId,
      tombstone: '.removed.jsonl',
      tombstoneWritten,
      ...(tombstoneError === undefined ? {} : { tombstoneError }),
      closedTasks,
      orphanedCases,
      ...(orphanErrors.length === 0 ? {} : { orphanErrors }),
      journaled,
      ...(journalError === undefined ? {} : { journalError }),
    }
  }

  /** One clarity observation: an address and the owner's verbatim quote; no record is edited. */
  return { activeRequirements, archiveRequirement, archiveStale, carriesEvidence, confirmRequirement, createInitiative, decideRequirement, deleteRequirement, draftRequirement, removeInitiative }
}
