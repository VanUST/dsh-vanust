import { join } from 'node:path'
import { CHANGE_CLASSES, CLOSED_REQUIREMENT_STATUSES, OPEN_REQUIREMENT_STATUSES, REQUIREMENT_TASK_LIMIT, asString, asStringArray, checkRecord, completionOf, criteriaOf, normalizedInitiative } from '../store.mjs'
import { completionContextFor } from './analysis-completion-context.mjs'
import { decisionHashOf } from './analysis-basis.mjs'
export function createServiceGates(fields, scope) {
  const { config = {} } = fields
  const admitCloseRuns = (...args) => scope.admitCloseRuns(...args)
  const change = (...args) => scope.change(...args)
  const check = (...args) => scope.check(...args)
  const impact = (...args) => scope.impact(...args)
  const load = (...args) => scope.load(...args)
  const loadAll = (...args) => scope.loadAll(...args)
  const read = (...args) => scope.read(...args)
  const storeDir = (...args) => scope.storeDir(...args)
  const timestamp = (...args) => scope.timestamp(...args)
  const write = (...args) => scope.write(...args)
  const taskCloseRefusal = (cwd, taskId, options = {}) => {
    const id = asString(taskId)
    if (id === '') return { ok: false, code: 'invalid_task', message: 'task_close needs a task id the Analysis Record can be checked against' }
    const { records, malformed } = loadAll(cwd)
    for (const entry of malformed) {
      if (entry.text.includes(id)) {
        return { ok: false, code: 'analysis_stale', message: `task "${id}" may be traced in the unreadable record "${entry.initiative}" (${entry.code}); repair the record before closing the task` }
      }
    }
    const closing = asStringArray(options.closingIds)
    const closingIds = new Set(closing.length > 0 ? closing : [id])
    const isOpenTask = typeof options.isOpenTask === 'function' ? options.isOpenTask : () => true
    const runs = Array.isArray(options.runs) ? options.runs : []
    const found = []
    for (const { initiative, record, fingerprint, ambiguousOwnership } of records) {
      for (const row of record.trace) {
        const task = row.tasks.find((entry) => entry.taskId === id)
        if (task !== undefined) found.push({ initiative, record, fingerprint, ambiguousOwnership, row, task })
      }
    }
    if (found.length === 0) return { ok: true, traced: false }
    for (const { initiative, record, fingerprint, ambiguousOwnership, row, task } of found) {
      if (record.status === 'completed') continue
      if (fingerprint?.matches !== true) {
        return { ok: false, code: 'analysis_stale', message: `task "${id}" is traced to "${initiative}", whose record was edited outside analysis_upsert; repair it before closing the task` }
      }
      if (ambiguousOwnership === true) {
        return { ok: false, code: 'analysis_stale', message: `task "${id}" is traced to "${initiative}", whose legacy data ownership is ambiguous; resolve data[].ownerComponentId before closing the task` }
      }
      if (record.pendingImpacts.length > 0) {
        // R-H45: an impact blocks only the tasks in its affected set. An unchanged task waits for
        // nothing while a revision of a decision that does not name its requirement is resolved.
        const blocking = record.pendingImpacts.filter((impact) => {
          const affected = impact?.affected
          if (affected === null || typeof affected !== 'object') return true
          if (affected.global === true) return true
          const requirementIds = Array.isArray(affected.requirementIds) ? affected.requirementIds : []
          const taskIds = Array.isArray(affected.taskIds) ? affected.taskIds : []
          return taskIds.includes(id) || requirementIds.includes(row.requirementId)
        })
        if (blocking.length > 0) {
          return { ok: false, code: 'analysis_stale', message: `task "${id}" is traced to "${initiative}", which has ${blocking.length} unresolved impact(s) on it; resolve them before closing the task` }
        }
      }
      if (record.status !== 'ready') {
        return { ok: false, code: 'analysis_required', message: `task "${id}" is traced to "${initiative}", whose record is ${record.status}, not ready` }
      }
      const requirement = record.requirements.find((entry) => entry.id === row.requirementId)
      if (requirement === undefined) {
        return { ok: false, code: 'analysis_required', message: `task "${id}" is traced to a requirement that "${initiative}" no longer holds` }
      }
      if (requirement.draft === true) continue
      const siblingCriteria = new Set()
      for (const entry of record.trace) {
        if (!Array.isArray(entry.tasks) || !entry.tasks.some((task) => task.taskId === id)) continue
        const sibling = record.requirements.find((candidate) => candidate.id === entry.requirementId)
        if (sibling !== undefined) for (const criterion of criteriaOf(sibling)) siblingCriteria.add(sibling.id + '#' + criterion.id)
      }
      const admitted = admitCloseRuns(cwd, { requirement, initiative, taskId: id, runs, siblingCriteria })
      if (admitted.fatal !== undefined) return admitted.fatal
      const provesNow = admitted.provenEntry !== null && OPEN_REQUIREMENT_STATUSES.has(requirement.status)
      if (CLOSED_REQUIREMENT_STATUSES.has(requirement.status) || provesNow) continue
      if (requirement.status !== 'proven') {
        const stillOpen = record.trace
          .filter((entry) => entry.requirementId === requirement.id)
          .flatMap((entry) => entry.tasks)
          .some((entry) => entry.taskId !== id && !closingIds.has(entry.taskId) && isOpenTask(entry.taskId))
        if (!stillOpen) {
          return { ok: false, code: 'analysis_incomplete', message: `task "${id}" is the last outstanding task for requirement "${requirement.id}" in "${initiative}", which is still ${requirement.status}; prove it with one admissible run or defer/withdraw it explicitly before closing the task` }
        }
        continue
      }
    }
    return { ok: true, traced: true, records: found.map((entry) => entry.initiative) }
  }

  /**
   * Can `update_goal action:"complete"` accept this goal? Only when every record that links
   * the goal (now or in its history) is completed. An unlinked goal is allowed.
   */
  const goalRefusal = (cwd, goalId) => {
    const id = asString(goalId)
    if (id === '') return { ok: true, linked: false }
    const { records, malformed } = loadAll(cwd)
    for (const entry of malformed) {
      if (entry.text.includes(id)) {
        return { ok: false, code: 'analysis_stale', message: `goal "${id}" may be linked in the unreadable record "${entry.initiative}" (${entry.code}); repair the record before completing the goal` }
      }
    }
    for (const { initiative, record, fingerprint, ambiguousOwnership } of records) {
      if (record.goalId !== id && !record.goalHistory.includes(id)) continue
      if (fingerprint?.matches !== true) {
        return { ok: false, code: 'analysis_stale', message: `goal "${id}" is linked to "${initiative}", whose record was edited outside analysis_upsert` }
      }
      if (ambiguousOwnership === true) {
        return { ok: false, code: 'analysis_stale', message: `goal "${id}" is linked to "${initiative}", whose legacy data ownership is ambiguous; resolve data[].ownerComponentId before completing the goal` }
      }
      if (record.pendingImpacts.length > 0) {
        return { ok: false, code: 'analysis_stale', message: `goal "${id}" is linked to "${initiative}", which has ${record.pendingImpacts.length} unresolved impact(s)` }
      }
      if (record.status !== 'completed') {
        const completion = completionOf(record, checkRecord(record, { fingerprintMatches: true }), completionContextFor(config, cwd))
        return { ok: false, code: 'analysis_incomplete', message: `goal "${id}" is linked to "${initiative}", which is ${record.status} (${completion.counts.proven} proven, ${completion.counts.planned} planned); complete the analysis before completing the goal` }
      }
    }
    return { ok: true, linked: true }
  }

  /**
   * The delegation gate. Proportional by construction: L0 is answered before a record is
   * read; L1/L2 need a ready record whose requirements exist and whose semantic contents
   * have not moved.
   */
  const gate = (cwd, input = {}) => {
    const klass = input.changeClass
    // READ-ONLY WORK IS EXEMPT. A research/review/gatherer child reads and reports; it
    // changes no product bytes, so it must not require the heavy document. The orchestrator
    // passes the resolved role and preset; an unrecognised name stays gated (fail closed). The
    // exemption is the composition, not the label: `gatherer` has no write or edit tool at all.
    const readOnly = new Set(['research', 'reviewer', 'gatherer'])
    const explicit = klass !== undefined
      || asString(input.initiative) !== ''
      || asStringArray(input.requirementIds).length > 0
      || input.architectureImpact === true
    // The exemption is the RESOLVED PRESET, never the role label: a write-capable preset
    // behind a read-only-sounding role is still gated. An explicit class/record opts in.
    if (readOnly.has(asString(input.preset).toLowerCase()) && !explicit) {
      return { ok: true, class: klass ?? 'L0', analysisRequired: false, readOnly: true, message: 'read-only preset: no Analysis Record is required' }
    }
    // A pre-existing task may be continued without retrofitting a record, but only through
    // an EXPLICIT legacyAttach:true declaration by the root. No timestamp is inferred.
    if (input.legacyAttach === true) {
      if (explicit) return { ok: false, code: 'legacy_attach_refused', message: 'legacyAttach cannot bypass the analysis contour: the call carries a class, record or requirements; attach through the analysis gate' }
      return { ok: true, class: 'legacy', analysisRequired: false, legacy: true, message: 'legacy task attach: no Analysis Record is required' }
    }
    if (klass === 'L0') return { ok: true, class: 'L0', analysisRequired: false, message: 'L0: a question or local fix needs no Analysis Record' }
    // E1 / B-27: A MANIFEST VERSION BUMP IS NOT A CONTRACT CHANGE. A repack or a restore moves
    // bytes and versions without changing a contract, an architecture or data, so demanding an
    // Analysis Record for it was the class error, not a missing document.
    if (klass === 'ops') return { ok: true, class: 'ops', analysisRequired: false, message: 'ops: a manifest version bump (repack, restore) changes no contract and needs no Analysis Record' }
    if (klass !== undefined && klass !== 'L1' && klass !== 'L2') {
      return { ok: false, code: 'analysis_required', message: `changeClass must be ${CHANGE_CLASSES.join(', ')}; got ${JSON.stringify(klass)}` }
    }
    const effective = klass ?? 'L1'
    let initiative = asString(input.initiative)
    const requirementIds = asStringArray(input.requirementIds)
    if (initiative === '' && input.resolveRequirementRecord === true && requirementIds.length > 0) {
      const { records } = loadAll(cwd)
      const holders = records.filter(({ record }) => requirementIds.every((id) => record.requirements.some((requirement) => requirement.id === id)))
      if (holders.length === 0) return { ok: false, code: 'analysis_required', message: `no Analysis Record in ${storeDir(cwd)} holds requirement ${requirementIds.join(', ')}; add it with analysis_upsert before delegating` }
      if (holders.length > 1) return { ok: false, code: 'analysis_required', message: `requirement ${requirementIds.join(', ')} is held by more than one Analysis Record (${holders.map(({ initiative: name }) => name).join(', ')}); pass analysisId explicitly to choose` }
      initiative = holders[0].initiative
    }
    if (initiative === '') {
      return { ok: false, code: 'analysis_required', message: `an ${effective} delegation needs analysisId naming the Analysis Record in docs/analysis/ (L0 and ops are the classes that skip it)` }
    }
    let normalized
    try {
      normalized = normalizedInitiative(initiative)
    } catch (error) {
      return { ok: false, code: 'analysis_required', message: error.message }
    }
    const loaded = load(cwd, normalized)
    if (!loaded.ok) return { ok: false, code: 'analysis_required', message: `the Analysis Record "${normalized}" is ${loaded.code}: ${loaded.message}` }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: `no Analysis Record "${normalized}" in ${storeDir(cwd)}; write one with analysis_upsert before delegating ${effective} work` }
    const record = loaded.record
    const fingerprintState = loaded.fingerprint ?? { matches: false }
    if (fingerprintState.matches !== true) {
      return { ok: false, code: 'analysis_stale', rev: record.rev, message: `the Analysis Record "${normalized}" no longer matches its semantic fingerprint; re-run analysis_upsert after inspecting the hand edit` }
    }
    // An older record may READ with ambiguous legacy ownership, but a delegation cannot start
    // against it: the canonical owner is unknown, so the gate fails closed until it is resolved.
    if (loaded.ambiguousOwnership === true) {
      return {
        ok: false,
        code: 'analysis_stale',
        rev: record.rev,
        message: `the Analysis Record "${normalized}" has unresolved legacy data ownership (data without data[].ownerComponentId owned by several components); read is compatible, but resolve the canonical owner before delegating`,
      }
    }
    if (record.pendingImpacts.length > 0) {
      return {
        ok: false,
        code: 'analysis_stale',
        rev: record.rev,
        findings: record.pendingImpacts.map((impact) => ({ code: 'pending_impact', severity: 'error', path: impact.id, message: impact.change })),
        message: `the Analysis Record "${normalized}" is stale: ${record.pendingImpacts.map((impact) => impact.change || impact.id).join('; ')}. Update it, call analysis_upsert with resolveImpacts, and try again.`,
      }
    }
    if (record.status !== 'ready') {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `the Analysis Record "${normalized}" is ${record.status}, not ready; an ${effective} delegation cannot start against it` }
    }
    if (requirementIds.length === 0) {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `an ${effective} delegation must name the requirementIds it implements; the Analysis Record holds ${record.requirements.map((requirement) => requirement.id).join(', ')}. Three exits: attach the work to one of those requirements (reqIds), record it as side work with a reason (chore:true with choreReason), or add a new requirement with capability and newRequirementWhy through analysis_upsert.` }
    }
    const known = new Set(record.requirements.map((requirement) => requirement.id))
    const unknown = requirementIds.filter((id) => !known.has(id))
    if (unknown.length > 0) {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `the Analysis Record "${normalized}" has no requirement ${unknown.join(', ')}; add it and trace it before delegating` }
    }
    const unavailable = requirementIds.filter((id) => {
      const status = record.requirements.find((requirement) => requirement.id === id)?.status
      return CLOSED_REQUIREMENT_STATUSES.has(status)
    })
    if (unavailable.length > 0) {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `requirement ${unavailable.join(', ')} is closed by a recorded decision in "${normalized}"; reopen it with analysis_upsert before delegating implementation` }
    }
    // A dependent task may start only after the owner approved the architecture decision that
    // names its requirement, bound to the decision text the record still carries. Acceptance of a
    // product version (productAcceptances) is a different act and is not checked here.
    const linkedDecisions = record.decisions.filter((decision) => (Array.isArray(decision.requirementIds) ? decision.requirementIds : []).some((requirementId) => requirementIds.includes(requirementId)))
    if (linkedDecisions.length > 0) {
      const versions = Array.isArray(record.decisionVersions) ? record.decisionVersions : []
      const approvals = Array.isArray(record.approvals) ? record.approvals : []
      for (const decision of linkedDecisions) {
        const hash = decisionHashOf(decision)
        const version = versions.find((row) => asString(row?.decisionId) === asString(decision.id))
        const approved = approvals.some((row) => row !== null && typeof row === 'object'
          && asString(row.kind) === 'architecture' && asString(row.decision) === 'approved' && asString(row.by) === 'owner'
          && asString(row.decisionId) === asString(decision.id) && asString(row.hash) === hash)
        if (version === undefined || asString(version.hash) !== hash || !approved) {
          return { ok: false, code: 'analysis_decision_required', rev: record.rev, decisionId: asString(decision.id), message: 'decision "' + asString(decision.id) + '" names requirement ' + requirementIds.join(', ') + ' and has no owner-approved architecture version; the owner approves the decision before dependent work starts' }
        }
      }
    }
    // A REQUIREMENT WITH MORE THAN TEN TRACED TASKS IS A SHELF, NOT A REQUIREMENT (OV-5). New
    // work attaches to a requirement whose capability it implements; one requirement collecting
    // every task is the abstraction the owner cannot see. The count is the record's own trace,
    // never the board: the board knows lifecycle rows and not which requirement they serve. The
    // refusal comes before any write, so no task row and no trace entry exist for it.
    const traced = new Map()
    for (const row of record.trace) {
      if (!requirementIds.includes(row.requirementId)) continue
      const tasks = Array.isArray(row.tasks) ? row.tasks : []
      for (const task of tasks) {
        const id = asString(task?.taskId)
        if (id === '') continue
        if (!traced.has(row.requirementId)) traced.set(row.requirementId, new Set())
        traced.get(row.requirementId).add(id)
      }
    }
    const overloaded = requirementIds
      .map((id) => ({ id, tasks: traced.has(id) ? traced.get(id).size : 0 }))
      .filter((entry) => entry.tasks > REQUIREMENT_TASK_LIMIT)
    if (overloaded.length > 0) {
      const named = overloaded.map((entry) => '"' + entry.id + '" (' + entry.tasks + ' traced tasks)').join(', ')
      const waiver = input.waiver
      if (waiver !== undefined) {
        const reason = waiver !== null && typeof waiver === 'object' ? asString(waiver.reason) : ''
        const by = waiver !== null && typeof waiver === 'object' ? asString(waiver.by).toLowerCase() : ''
        if (reason === '' || by !== 'human') {
          return { ok: false, code: 'waiver_required', rev: record.rev, requirements: overloaded, message: `requirement_task_limit is waived only with waiver {reason, by: "human"}; both fields are required and only the owner can waive, so no task was created` }
        }
      } else {
        return {
          ok: false,
          code: 'requirement_task_limit',
          rev: record.rev,
          requirements: overloaded,
          message: `requirement_task_limit: ${named} is over the limit of ${REQUIREMENT_TASK_LIMIT} traced tasks in "${normalized}", so a new task is not attached to it. Three exits: add a new requirement for this work (capability and newRequirementWhy through analysis_upsert), attach the task to a narrower requirement whose capability it implements, or ask the owner to waive this one delegation with waiver {reason, by: "human"}. No task was created and no child was started.`,
        }
      }
    }
    if (input.architectureImpact === true && record.architecture.components.length === 0) {
      return { ok: false, code: 'analysis_required', rev: record.rev, message: `architectureImpact was declared but "${normalized}" names no component` }
    }
    const readiness = checkRecord(record, { fingerprintMatches: true })
    if (!readiness.ok) {
      return {
        ok: false,
        code: 'analysis_stale',
        rev: record.rev,
        findings: readiness.findings,
        message: `the Analysis Record "${normalized}" is ready but no longer complete: ${readiness.findings.find((finding) => finding.severity === 'error')?.message ?? 'see findings'}`,
      }
    }
    return {
      ok: true,
      class: effective,
      analysisRequired: true,
      initiative: normalized,
      rev: record.rev,
      requirements: requirementIds.map((id) => record.requirements.find((requirement) => requirement.id === id)),
      designRef: record.designRef,
      check: readiness,
    }
  }

  /**
   * The D1 deferral migration (ARCH-STATUS-1): every existing deferral gets a deadline of the
   * deployment time + 14 days, and a must requirement is flagged for the owner's review. A
   * missing owner quote is NOT invented: `ownerReview: true` says the record still needs it.
   * This is a one-off transition, not a new deferral; it writes through the same atomic path
   * and is a no-op on a slice that holds no deferral.
   */
  return { gate, goalRefusal, taskCloseRefusal }
}
