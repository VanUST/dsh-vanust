import { join } from 'node:path'
import { completionContextFor } from './analysis-completion-context.mjs'
import { consentInput, consentOperationOf, consentReplay, consentValidate, decisionHashOf, requirementVersionOf } from './analysis-basis.mjs'
import { SCHEMA_VERSION, affectedOf, agentReReadyRefusal, architectureHash, asString, asStringArray, bindAuthority, canonical, checkRecord, completionOf, emptyRecord, fingerprintOf, mergePatch, mergePatchByIds, mintOwnerBasis, normalizeRecord, normalizedInitiative, ownerAuthorshipMoved, ownerFieldIn, ownerProposalOf, plainObject, requirementChanges, requirementCriteriaHash, requirementDecisionRefusal, requirementMap, requirementWriteRefusal, traceStatusForRequirement, validateStrict } from '../store.mjs'
export function createServiceWrite(fields, scope) {
  const { historyLimit, config } = fields
  const applyProofRuns = (...args) => scope.applyProofRuns(...args)
  const change = (...args) => scope.change(...args)
  const check = (...args) => scope.check(...args)
  const gate = (...args) => scope.gate(...args)
  const impact = (...args) => scope.impact(...args)
  const independentSemanticFindings = (...args) => scope.independentSemanticFindings(...args)
  const invariant = (...args) => scope.invariant(...args)
  const list = (...args) => scope.list(...args)
  const load = (...args) => scope.load(...args)
  const read = (...args) => scope.read(...args)
  const timestamp = (...args) => scope.timestamp(...args)
  const write = (...args) => scope.write(...args)
  const upsert = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative)
    if (loaded.exists && !loaded.ok) return { ok: false, code: loaded.code, message: loaded.message }
    const exists = loaded.exists === true
    const fingerprintState = loaded.fingerprint ?? { matches: false, legacy: false, version: '' }
    const current = exists ? loaded.record : emptyRecord(initiative, timestamp())
    if (exists) {
      const replay = consentReplay(current, input)
      if (replay !== undefined) return replay
      if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: current.rev, message: `an edit of "${initiative}" needs the expectedRev it read (current rev ${current.rev})` }
      if (input.expectedRev !== current.rev) return { ok: false, code: 'stale', currentRev: current.rev, message: `expected rev ${input.expectedRev}, the record is at rev ${current.rev}` }
    } else if (input.expectedRev !== undefined && input.expectedRev !== null && input.expectedRev !== 0) {
      return { ok: false, code: 'needs_revision', currentRev: 0, message: `"${initiative}" does not exist yet; create it without expectedRev or with 0` }
    }
    // A hand edit must be acknowledged, not silently blessed by the next write. A fingerprint
    // written by a known earlier version is NOT a hand edit: it is recognised as legacy and
    // this write migrates it (history action "migrate").
    if (exists && fingerprintState.matches !== true && input.acceptHandEdit !== true) {
      return {
        ok: false,
        code: 'fingerprint_mismatch',
        currentRev: current.rev,
        message: `"${initiative}" was edited outside analysis_upsert (semantic fingerprint mismatch). Inspect it, then pass acceptHandEdit: true to record the acknowledgement before any other edit.`,
      }
    }
    const patch = input.patch === undefined ? {} : input.patch
    if (!plainObject(patch)) return { ok: false, code: 'invalid_patch', message: 'patch must be an object' }
    // CT-WRITE (ARCH-WRITE-1): AN AGENT CHANGES EXECUTION STATE, NEVER TRUTH. A patch that names an
    // explicit agent origin may touch requirements[].status, trace (with its evidence), the proof
    // runs it passes and the mechanical human layer; any other field is the owner's and the refusal
    // names it. A caller that names no origin is the store's own method or a trusted composition
    // (the panel reaches the store with by:'human'), not an agent door.
    // THE RULE IS ABOUT EDITS: the first write of a record is how a proposal is created, and an
    // agent's owner basis there becomes a proposal plus a draft (W1-T1), so nothing is authored.
    if (exists && input.by === 'agent') {
      // S4: the record status may come back to ready when the write is a re-ready of a reopened
      // record and every impact it resolves is execution state. Any other status value, or a
      // record that was not reopened by an impact, stays the owner's.
      const statusRefusal = patch.status === undefined ? null : agentReReadyRefusal(current, patch.status, input.resolveImpacts)
      if (statusRefusal !== null) return statusRefusal
      const role = typeof input.role === 'string' ? input.role : ''
      const field = ownerFieldIn(patch, { reReady: patch.status !== undefined, current, role })
      if (field !== null) {
        return {
          ok: false,
          code: 'owner_only_field',
          currentRev: current.rev,
          field,
          message: `${field} is owner-authored: an agent writes execution state (requirements[].status, trace, proofRuns, evidence, the human layer) and the architect role may record the plan fields and decisions; the owner writes the requirement text, criteria, basis, approvals and consent from the panel edit. Nothing was written.`,
        }
      }
    }
    const now = timestamp()
    // CT-AUTHORITY / ARCH-AUTH-2: AN OWNER BASIS IS MINTED, NEVER SUBMITTED. The panel names its
    // origin `by: 'human'`; every other caller - the model tool, a plugin, a test - is an agent.
    // A submitted kind:'owner' that is NEW or CHANGED is minted for the human origin, with the hash
    // computed here over the stored quote bytes; the same payload from an agent is stored as a
    // proposal plus a draft, so the record never claims words the owner did not send it.
    // A row whose basis is byte-identical to the stored one is a PASS-THROUGH (confirm and the
    // auto-archive resubmit whole lists, and an editor may resend what it read): demoting it would
    // erase a basis the owner really gave.
    const origin = input.by === 'human' ? 'human' : 'agent'
    // CANONICAL() RETURNS AN OBJECT, SO ITS RESULT CANNOT BE COMPARED WITH !==: every owner basis
    // read as a NEW submission, and a rewrite that resent an unchanged row demoted it to a
    // proposal plus a draft. The stable JSON of the canonical value is the comparison the rule
    // meant: same bytes, same basis, no submission.
    const storedSources = new Map((current.requirements ?? []).map((row) => [asString(row?.id), plainObject(row?.source) ? JSON.stringify(canonical(row.source)) : '']))
    let submitted = patch
    if (Array.isArray(patch.requirements)) {
      const rows = []
      for (let at = 0; at < patch.requirements.length; at += 1) {
        const row = patch.requirements[at]
        const source = plainObject(row) && plainObject(row.source) ? row.source : null
        const isSubmission = source !== null && asString(source.kind) === 'owner' && storedSources.get(asString(row.id)) !== JSON.stringify(canonical(source))
        if (!isSubmission) {
          rows.push(row)
          continue
        }
        if (origin !== 'human') {
          rows.push({ ...row, draft: true, source: ownerProposalOf(source) })
          continue
        }
        const minted = mintOwnerBasis(source, `requirements[${at}].source`, now)
        if (minted.ok !== true) return { ok: false, code: minted.code, currentRev: current.rev, message: minted.message }
        rows.push({ ...row, source: minted.source })
      }
      submitted = { ...patch, requirements: rows }
    }
    const consent = consentInput(current, patch, input, { exists, cwd })
    if (consent.ok === false) return { ...consent, ...(exists ? { currentRev: current.rev } : {}) }
    if (consent.patch !== undefined) submitted = { ...submitted, ...consent.patch }
    let merged
    try {
      merged = mergePatch(current, exists ? mergePatchByIds(submitted, current) : submitted)
    } catch (error) {
      return {
        ok: false,
        code: error?.code ?? 'invalid_record',
        message: error?.message ?? String(error),
        ...(Array.isArray(error?.details?.findings) ? { findings: error.details.findings } : {}),
      }
    }
    // A trace row that omits `tasks` keeps the links it already has: updating a status or a
    // process mapping must not erase the task -> evidence trace as a side effect.
    if (Array.isArray(patch.trace)) {
      const oldTasks = new Map()
      for (const row of current.trace) {
        const list = oldTasks.get(row.requirementId) ?? []
        oldTasks.set(row.requirementId, [...list, ...row.tasks])
      }
      merged.trace = merged.trace.map((row) => {
        if (row === null || typeof row !== 'object' || row.tasks !== undefined) return row
        const inherited = oldTasks.get(row.requirementId)
        return inherited === undefined ? row : { ...row, tasks: inherited }
      })
    }
    merged.id = initiative
    merged.schemaVersion = SCHEMA_VERSION
    merged.rev = current.rev + 1
    merged.createdAt = exists ? current.createdAt || now : now
    merged.updatedAt = now
    merged.updatedBy = input.by === 'human' ? 'human' : 'agent'
    merged.pendingImpacts = current.pendingImpacts
    merged.history = current.history
    if (input.human !== undefined) merged.human = input.human
    const validation = validateStrict(merged)
    if (!validation.ok) {
      // Structural and SEMANTIC findings come back in one response. A semantic finding that
      // sits inside a structurally broken subtree is suppressed: it is a cascade of the same
      // defect, not independent information.
      const findings = [...validation.findings, ...independentSemanticFindings(cwd, merged, validation.findings)]
      return {
        ok: false,
        code: 'invalid_record',
        currentRev: current.rev,
        findings,
        message: `"${initiative}" has ${findings.length} validation finding(s); first: ${findings[0].path}: ${findings[0].message}`,
      }
    }
    let next
    try {
      next = normalizeRecord(merged, initiative)
    } catch (error) {
      return { ok: false, code: error?.code ?? 'invalid_record', message: error?.message ?? String(error) }
    }
    const priorRequirements = new Map((exists ? current.requirements : []).map((requirement) => [requirement.id, requirement]))
    for (const requirement of next.requirements) {
      const before = priorRequirements.get(requirement.id)
      if (before === undefined) { requirement.version = 1; continue }
      const changed = asString(before.kind) !== asString(requirement.kind) || asString(before.text) !== asString(requirement.text)
        || asString(before.capability) !== asString(requirement.capability)
        || requirementCriteriaHash(before) !== requirementCriteriaHash(requirement)
      if (changed) requirement.version = requirementVersionOf(before) + 1
      else if (Number.isSafeInteger(before.version)) requirement.version = before.version
      else delete requirement.version
    }
    next.decisionVersions = (Array.isArray(next.decisions) ? next.decisions : []).map((decision) => ({ decisionId: asString(decision.id), hash: decisionHashOf(decision) }))
    const consentProblem = consentValidate(next, { cwd, previous: exists ? (current.productAcceptances ?? []) : [] })
    if (consentProblem !== null) return { ...consentProblem, ...(exists ? { currentRev: current.rev } : {}) }
    // CT-AUTHORITY: every basis is bound to the text it now carries. A basis added to an existing
    // requirement - or one recorded without a binding - acts from this write on, without a caller
    // computing the hash. A basis that ALREADY carries one is left alone, and that is what keeps
    // an old quote from approving a new text.
    const changes = exists ? requirementChanges(current.requirements, next.requirements) : []
    for (let at = 0; at < next.requirements.length; at += 1) {
      next.requirements[at] = bindAuthority(next.requirements[at])
    }
    // CONTRACT REGISTERS (ARCH-MIGRATION-1 / B19): behaviour is the owner's promise and moves
    // only through the change operation; implementation is internal and moves only through an
    // invariant migration. A silent edit is refused by name.
    if (exists) {
      const before = new Map((current.contracts ?? []).map((entry) => [entry.id, entry]))
      const after = new Map((next.contracts ?? []).map((entry) => [entry.id, entry]))
      const mode = input.mode === 'change' ? 'change' : input.mode === 'invariant' ? 'invariant' : ''
      for (const [id, entry] of after) {
        const old = before.get(id)
        const changed = old === undefined || ['name', 'between', 'change', 'description'].some((key) => JSON.stringify(old[key]) !== JSON.stringify(entry[key]))
        if (!changed) continue
        if (entry.register === 'behaviour' && mode !== 'change') {
          return { ok: false, code: 'contract_register_change_required', message: 'contract "' + id + '" is in the behaviour register: change it through the change operation (mode change), not an upsert' }
        }
        if (entry.register === 'implementation' && mode !== 'invariant') {
          return { ok: false, code: 'contract_register_migration_required', message: 'contract "' + id + '" is in the implementation register: version it with an invariant migration (mode invariant)' }
        }
      }
      for (const id of before.keys()) {
        if (after.has(id)) continue
        const old = before.get(id)
        if (old.register === 'behaviour' && mode !== 'change') return { ok: false, code: 'contract_register_change_required', message: 'contract "' + id + '" is in the behaviour register: removing it is a change, not an upsert' }
      }
    }

    // goalId is a commitment, not a label: a linked record cannot be detached or relinked
    // while it is ready/completed, because that would let goal completion skip the gate.
    if (exists && current.goalId !== next.goalId) {
      if (current.goalId !== '' && (current.status === 'ready' || current.status === 'completed') && patch.status !== 'completed') {
        return {
          ok: false,
          code: 'goal_link_locked',
          currentRev: current.rev,
          message: `"${initiative}" is linked to goal "${current.goalId}" and is ${current.status}; complete it (or reopen it deliberately) before changing goalId.`,
        }
      }
      if (current.goalId !== '') next.goalHistory = [...new Set([...next.goalHistory, current.goalId])].slice(-50)
    }

    // A semantic change on a ready/completed record is a mid-work change: record the impact
    // immediately so the next delegation cannot silently use the old analysis. ADDED and
    // REMOVED requirements count, not only an edited one; so do process/architecture/data/
    // contract/invariant/decision/open-question edits and a moved designRef.
    // CAPABILITY IS CHECKED AT THE WRITE, AGAINST THE STORED RECORD. A status-only patch carries
    // every requirement, so comparing the patch would report a text change that did not happen.
    const capabilityRefusal = requirementWriteRefusal(current, next.requirements, exists ? current.rev : 0)
    if (capabilityRefusal !== undefined) return capabilityRefusal
    // A DEFERRAL, WITHDRAWAL AND REPLACEMENT ARE DECISIONS (ARCH-STATUS-1). Checked here, at the
    // one write path, so the tools, the commands and a script cannot differ.
    const decisionRefusal = requirementDecisionRefusal(current, next.requirements, exists ? current.rev : 0)
    if (decisionRefusal !== undefined) return decisionRefusal
    // CT-INDEPENDENCE: a DIRECT transition to proven is the same proof as a close, written in the
    // same revision. Without admissible proofRuns this refuses and the record is not written, even
    // when the caller offered a waiver. A requirement that was already proven is not re-judged.
    const proof = applyProofRuns(cwd, current, next, input.proofRuns, exists, asString(input.implementerPreset))
    if (proof.ok === false) {
      return { ...proof, ...(exists ? { currentRev: current.rev } : {}) }
    }
    // MOVING THE CRITERIA INVALIDATES THE PROOF. A proven requirement whose criterion set changed
    // returns to unverified; the trace evidence stays as history, and a new admissible run must
    // prove the new set (ARCH-STATUS-1).
    if (exists) {
      const previous = requirementMap(current.requirements)
      for (const requirement of next.requirements) {
        const before = previous.get(requirement.id)
        if (before?.status !== 'proven' || requirement.status !== 'proven') continue
        if (requirementCriteriaHash(before) === requirementCriteriaHash(requirement)) continue
        requirement.status = 'unverified'
        delete requirement.build
        delete requirement.provenAt
      }
    }
    // ONE STATUS FOR THE REQUIREMENT AND ITS TRACE ROW (PR-1). The record and the trace are two
    // halves of the same answer; a status change that leaves the row saying `proven` keeps a proof
    // that no longer stands. A terminal requirement decides the row; an open one leaves the
    // trace-only `in_progress` alone.
    const requirementById = new Map(next.requirements.map((requirement) => [requirement.id, requirement]))
    for (const row of next.trace) {
      const requirement = requirementById.get(row.requirementId)
      if (requirement === undefined) continue
      const wanted = traceStatusForRequirement(requirement.status)
      if (wanted === 'planned' && row.status === 'in_progress') continue
      row.status = wanted
      if (wanted === 'deferred' && asString(row.reason) === '' && asString(requirement.reason) !== '') row.reason = asString(requirement.reason)
    }
    for (const change of changes) {
      if (change.kind !== 'removed') continue
      const tracedTasks = current.trace
        .filter((row) => row.requirementId === change.id)
        .flatMap((row) => row.tasks)
      if (tracedTasks.length > 0) {
        return {
          ok: false,
          code: 'requirement_has_tasks',
          currentRev: current.rev,
          message: `requirement "${change.id}" still has ${tracedTasks.length} traced task(s); removing it would erase the task trace. Mark it rejected or deferred with a reason instead.`,
        }
      }
    }
    // Removing a task link from a ready record is the same kind of erasure as removing a
    // requirement that still has tasks: refuse it, so task_close cannot be re-opened by
    // rewriting the trace.
    const oldTaskIds = new Set(current.trace.flatMap((row) => row.tasks.map((task) => task.taskId)))
    for (const row of next.trace) for (const task of row.tasks) oldTaskIds.delete(task.taskId)
    if (exists && oldTaskIds.size > 0) {
      return {
        ok: false,
        code: 'trace_task_removal',
        currentRev: current.rev,
        message: `the trace still links task(s) ${[...oldTaskIds].join(', ')}; removing a task link from a ${current.status} record is refused. Update the requirement status or evidence instead.`,
      }
    }
    // S4: READINESS IS NOT A SECOND AUTHORING DOOR. An agent may bring the record to ready only
    // when no owner-authored field moved in this write: a text, criterion or basis change waits
    // for the owner. The mask above names fields; this guard reads the result, so a future widening
    // of the mask cannot turn readiness into authorship.
    if (exists && input.by === 'agent' && next.status === 'ready') {
      const moved = ownerAuthorshipMoved(current, next)
      if (moved !== null) {
        return {
          ok: false,
          code: 'owner_confirm_required',
          currentRev: current.rev,
          message: `${moved}; the owner confirms an authorship change from the panel, readiness alone cannot. Nothing was written.`,
        }
      }
    }
    const semanticImpacts = []
    // R-H45: a revised decision is re-verification of ITS affected set, not of the whole record.
    const revisedDecisions = []
    if (exists) {
      const priorDecisions = new Map((current.decisions ?? []).map((decision) => [asString(decision.id), decision]))
      const seenDecisionIds = new Set()
      for (const decision of next.decisions ?? []) {
        const id = asString(decision.id)
        seenDecisionIds.add(id)
        const before = priorDecisions.get(id)
        if (before === undefined || JSON.stringify(canonical(before)) !== JSON.stringify(canonical(decision))) revisedDecisions.push({ id, before, after: decision })
      }
      for (const [id, before] of priorDecisions) if (!seenDecisionIds.has(id)) revisedDecisions.push({ id, before, after: undefined })
    }
    if (exists && (current.status === 'ready' || current.status === 'completed')) {
      for (const revised of revisedDecisions) {
        const row = revised.after ?? revised.before
        const linked = asStringArray(row?.requirementIds).filter((requirementId) => current.requirements.some((requirement) => requirement.id === requirementId))
        let affected
        if (linked.length === 0) {
          affected = affectedOf(current, { kind: 'decision' })
        } else {
          const union = { requirementIds: new Set(), processIds: new Set(), componentIds: new Set(), contractIds: new Set(), dataIds: new Set(), taskIds: new Set(), global: false }
          for (const requirementId of linked) {
            const part = affectedOf(current, { kind: 'requirement', requirementId })
            for (const key of ['requirementIds', 'processIds', 'componentIds', 'contractIds', 'dataIds', 'taskIds']) {
              for (const value of part[key]) union[key].add(value)
            }
          }
          affected = {
            requirementIds: [...union.requirementIds].sort(), processIds: [...union.processIds].sort(), componentIds: [...union.componentIds].sort(),
            contractIds: [...union.contractIds].sort(), dataIds: [...union.dataIds].sort(), taskIds: [...union.taskIds].sort(), global: false,
          }
        }
        semanticImpacts.push({
          kind: 'decision', requirementId: linked[0] ?? '', targetId: revised.id,
          change: `decision "${revised.id}" revised in analysis_upsert after its forecast was compared with fact`,
          affected,
        })
      }
      for (const change of changes) {
        // B1/F1: AN INTAKE DRAFT DOES NOT REOPEN THE RECORD. Appending a draft requirement (the
        // analysis_intake draft, complete with capability, acceptance and its trace row) with
        // contractImpact "none" pushes no pending impact, so the record stays ready. A non-draft
        // requirement still reopens it.
        const addedRow = change.kind === 'added' ? next.requirements.find((row) => row.id === change.id) : undefined
        if (addedRow !== undefined && addedRow.draft === true) continue
        semanticImpacts.push({
          kind: 'requirement',
          requirementId: change.id,
          change: `requirement "${change.id}" ${change.kind} in analysis_upsert`,
          affected: affectedOf(current, { requirementId: change.id }),
        })
      }
      // A draft requirement's own trace row is part of the intake, not an architecture change:
      // compare the architecture shape without the draft rows so the intake does not reopen it.
      const draftIds = new Set(next.requirements.filter((row) => row.draft === true).map((row) => row.id))
      // Decisions are handled above with their own affected set; keep them out of the global shape.
      const shapeOf = (record) => architectureHash({ ...record, decisions: [], trace: record.trace.filter((row) => !draftIds.has(row.requirementId)) })
      if (shapeOf(current) !== shapeOf(next)) {
        semanticImpacts.push({
          kind: 'architecture',
          requirementId: '',
          change: 'semantic shape changed in analysis_upsert (process/business outcome/architecture/data/contracts/invariants/decisions/open questions/sizing)',
          affected: affectedOf(current, { kind: 'architecture' }),
        })
      }
    }
    if (semanticImpacts.length > 0) {
      for (const impact of semanticImpacts) {
        next.pendingImpacts.push({
          id: `impact-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          at: now,
          source: 'upsert',
          by: next.updatedBy,
          kind: impact.kind,
          requirementId: impact.requirementId,
          targetId: impact.targetId ?? '',
          change: impact.change,
          status: 'pending',
          affected: impact.affected,
        })
      }
      if (patch.status === undefined) next.status = 'draft'
    }
    const pendingBefore = next.pendingImpacts.length
    if (input.resolveImpacts !== undefined) {
      if (input.resolveImpacts === 'all') next.pendingImpacts = []
      else if (Array.isArray(input.resolveImpacts)) {
        const ids = new Set(asStringArray(input.resolveImpacts))
        const known = new Set(next.pendingImpacts.map((impact) => impact.id))
        const unknown = [...ids].filter((id) => !known.has(id))
        if (unknown.length > 0) return { ok: false, code: 'unknown_impact', message: `no pending impact with id ${unknown.join(', ')}` }
        next.pendingImpacts = next.pendingImpacts.filter((impact) => !ids.has(impact.id))
      } else {
        return { ok: false, code: 'invalid_resolve', message: "resolveImpacts must be 'all' or an array of impact ids" }
      }
    }
    // THE RESOLVED PATH IS VISIBLE IN THE HISTORY: how many impacts this revision closed, not only
    // that the revision happened.
    const resolvedCount = pendingBefore - next.pendingImpacts.length
    if (next.designRef !== null && next.designRef.at === '') next.designRef.at = now
    const readiness = checkRecord(next, { fingerprintMatches: true })
    // B2/F2: RESOLVING THE LAST IMPACT WITH READINESS OK RE-READIES THE RECORD WITHOUT A STATUS
    // PATCH. The resolve action authors no field: only impacts from execution-state changes
    // (analysis_impact or an agent write) are resolved mechanically, the owner-authored ones
    // still wait for the owner, and a moved owner field still blocks (ownerAuthorshipMoved).
    if (exists && input.by === 'agent' && current.status === 'draft' && patch.status === undefined
        && input.resolveImpacts !== undefined && current.pendingImpacts.length > 0 && next.pendingImpacts.length === 0
        && readiness.ok && ownerAuthorshipMoved(current, next) === null
        && current.pendingImpacts.every((impact) => impact.source === 'analysis_impact' || asString(impact.by) === 'agent')) {
      next.status = 'ready'
    }
    // B1 / ARCH-BUG-2: SEAL THE SAME SHAPE THE READER SEES. The writer mutated the normalized
    // record (status, impacts, proof evidence); normalizing once more before the fingerprint makes
    // the stored hash equal to fingerprintOf(normalizeRecord(read)), so prove/close never reports
    // a false fingerprint_mismatch / analysis_stale.
    try {
      next = normalizeRecord(next, initiative)
    } catch (error) {
      return { ok: false, code: error?.code ?? 'invalid_record', message: error?.message ?? String(error) }
    }
    // the fingerprint covers the record as written, including the mechanical re-ready status
    next.fingerprint = fingerprintOf(next)
    const completion = completionOf(next, readiness, completionContextFor(config, cwd))
    if (next.status === 'ready' && !readiness.ok) {
      return { ok: false, code: 'analysis_incomplete', currentRev: current.rev, findings: readiness.findings, message: `"${initiative}" cannot be ready: ${readiness.errors} error(s), first: ${readiness.findings.find((finding) => finding.severity === 'error')?.message ?? 'unknown'}` }
    }
    if (next.status === 'completed' && !completion.ok) {
      return { ok: false, code: 'completion_blocked', currentRev: current.rev, findings: [...readiness.findings, ...completion.findings], message: `"${initiative}" cannot be completed: ${completion.findings.find((finding) => finding.severity === 'error')?.message ?? completion.message}` }
    }
    const migrating = exists && fingerprintState.legacy === true
    // A re-ready is its own action in the history: the record went back to ready on an impact the
    // orchestrator resolved, not on an edit of the owner's analysis.
    const reReady = exists && input.by === 'agent' && next.status === 'ready' && current.status === 'draft'
    const action = migrating ? 'migrate' : (exists ? (reReady ? 're-ready' : 'upsert') : 'create')
    const notes = [
      migrating
        ? `migrated the ${fingerprintState.version} semantic fingerprint to the current schema${semanticImpacts.length > 0 ? `; impacts: ${semanticImpacts.length}` : ''}`
        : (input.acceptHandEdit === true
          ? 'accepted a hand edit'
          : (changes.length > 0
            ? `requirements: ${changes.map((change) => `${change.id} ${change.kind}`).join(', ')}${semanticImpacts.length > 0 ? `; impacts: ${semanticImpacts.length}` : ''}`
            : (semanticImpacts.length > 0 ? `impacts: ${semanticImpacts.length}` : ''))),
      reReady ? 'the orchestrator resolved every pending impact and returned the record to ready' : '',
      proof.proven === undefined || proof.proven.length === 0 ? '' : `proven: ${proof.proven.join(', ')}`,
      resolvedCount === 0 ? '' : `resolved ${resolvedCount} impact(s)`,
    ].filter((note) => note !== '')
    const requirementHistory = (changes ?? []).map((change) => {
      const before = priorRequirements.get(change.id)
      const after = next.requirements.find((requirement) => requirement.id === change.id)
      const pick = (requirement) => requirement === undefined ? null : {
        kind: requirement.kind, text: requirement.text, capability: requirement.capability, acceptance: requirement.acceptance, status: requirement.status,
        ...(asString(requirement.forecast) === '' ? {} : { forecast: requirement.forecast }),
        ...(asString(requirement.falsification) === '' ? {} : { falsification: requirement.falsification }),
      }
      return { requirementId: change.id, version: after?.version, analysisRev: next.rev, before: pick(before), after: pick(after), reason: String(input.reason ?? '') }
    })
    const decisionHistory = []
    if (exists) {
      const priorDecisions = new Map((current.decisions ?? []).map((decision) => [asString(decision.id), decision]))
      const nextDecisionIds = new Set()
      for (const decision of next.decisions ?? []) {
        const id = asString(decision.id)
        nextDecisionIds.add(id)
        const before = priorDecisions.get(id)
        if (before === undefined || JSON.stringify(canonical(before)) !== JSON.stringify(canonical(decision))) {
          decisionHistory.push({ decisionId: id, before: before ?? null, after: decision, reason: String(input.reason ?? '') })
        }
      }
      for (const [id, before] of priorDecisions) {
        if (!nextDecisionIds.has(id)) decisionHistory.push({ decisionId: id, before, after: null, reason: String(input.reason ?? '') })
      }
    }
    next.history = [...next.history, {
      revision: next.rev,
      at: now,
      editedBy: next.updatedBy,
      action,
      status: next.status,
      summary: notes.join('; '),
      ...(requirementHistory.length === 0 ? {} : { changes: requirementHistory }),
      ...(decisionHistory.length === 0 ? {} : { decisionChanges: decisionHistory }),
    }].slice(-historyLimit)
    const consentOperation = consentOperationOf(input, patch, now, next.rev)
    if (consentOperation !== undefined) next.consentOperations = [...(Array.isArray(next.consentOperations) ? next.consentOperations : []), consentOperation]
    write(loaded.path, next)
    return {
      ok: true,
      created: !exists,
      rev: next.rev,
      record: next,
      readiness: checkRecord(next, { fingerprintMatches: true }),
      check: checkRecord(next, { fingerprintMatches: true }),
      completion: completionOf(next, checkRecord(next, { fingerprintMatches: true }), completionContextFor(config, cwd)),
    }
  }


  /** Requirements that are neither a draft nor auto-archived: the only ones a plan counts. */
  return { upsert }
}
