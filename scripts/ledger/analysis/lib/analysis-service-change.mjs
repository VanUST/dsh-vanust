import { criteriaHashOf } from '../mirror.mjs'
import { DEFERRAL_DAYS, affectedOf, asString, asStringArray, criteriaOf, decidedByOf, fingerprintOf, normalizeCriteria, normalizedInitiative, ownerQuoteOf, plainObject, requirementCriteriaHash, tierOf } from '../store.mjs'

export function createServiceChange(fields, scope) {
  const { historyLimit } = fields
  const admitCloseRuns = (...args) => scope.admitCloseRuns(...args)
  const gate = (...args) => scope.gate(...args)
  const impact = (...args) => scope.impact(...args)
  const load = (...args) => scope.load(...args)
  const loadAll = (...args) => scope.loadAll(...args)
  const read = (...args) => scope.read(...args)
  const recordPath = (...args) => scope.recordPath(...args)
  const timestamp = (...args) => scope.timestamp(...args)
  const upsert = (...args) => scope.upsert(...args)
  const write = (...args) => scope.write(...args)
  const migrateDeferrals = (cwd, input = {}) => {
    const at = asString(input.at) || timestamp()
    if (Number.isNaN(Date.parse(at))) return { ok: false, code: 'invalid_time', message: `migration time must be an ISO timestamp, got ${JSON.stringify(input.at)}` }
    const expiresAt = new Date(Date.parse(at) + DEFERRAL_DAYS * 24 * 60 * 60 * 1000).toISOString()
    const dryRun = input.dryRun === true
    const { records, malformed } = loadAll(cwd)
    if (malformed.length > 0) {
      return { ok: false, code: 'analysis_stale', message: `the migration cannot read ${malformed.map((entry) => entry.initiative).join(', ')}; repair the record(s) before migrating` }
    }
    const changed = []
    for (const { initiative, record } of records) {
      const next = JSON.parse(JSON.stringify(record))
      let touched = false
      for (const requirement of next.requirements) {
        if (requirement.status !== 'deferred') continue
        let requirementChanged = false
        if (asString(requirement.expiresAt) === '') {
          requirement.expiresAt = expiresAt
          requirementChanged = true
        }
        if (tierOf(requirement) === 'must' && requirement.ownerReview !== true) {
          requirement.ownerReview = true
          requirementChanged = true
        }
        if (ownerQuoteOf(requirement) === '' || decidedByOf(requirement) !== 'owner') {
          if (requirement.ownerReview !== true) {
            requirement.ownerReview = true
            requirementChanged = true
          }
        }
        if (!requirementChanged) continue
        touched = true
        changed.push({
          initiative,
          requirementId: requirement.id,
          expiresAt: requirement.expiresAt,
          ownerReview: requirement.ownerReview === true,
          ...(ownerQuoteOf(requirement) === '' ? { quoteMissing: true } : {}),
        })
      }
      if (!touched) continue
      const now = timestamp()
      next.rev = record.rev + 1
      next.updatedAt = now
      next.updatedBy = 'agent'
      next.fingerprint = fingerprintOf(next)
      next.history = [...next.history, {
        revision: next.rev,
        at: now,
        editedBy: 'agent',
        action: 'deferral-migration',
        status: next.status,
        summary: `deferral migration: expiresAt ${expiresAt}; ${changed.filter((entry) => entry.initiative === initiative).length} requirement(s)`,
      }].slice(-historyLimit)
      if (!dryRun) write(recordPath(cwd, initiative), next)
    }
    return { ok: true, dryRun, at, expiresAt, changed }
  }

  /**
   * ONE ATOMIC REQUIREMENT CHANGE (ARCH-CHANGE-1 / B17). Text, criteria and status travel in a
   * single upsert with the owner's verbatim quote; the caller gets the impact report before the
   * write is acknowledged. If any validation or the upsert refuses, nothing is written.
   */
  const change = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const requirementId = asString(input.requirementId)
    const quote = asString(input.ownerQuote).trim()
    if (quote === '') return { ok: false, code: 'owner_quote_required', message: 'a requirement change needs the owner\'s verbatim quote (ownerQuote)' }
    const loaded = load(cwd, initiative)
    if (!loaded.ok) return { ok: false, code: 'analysis_required', message: loaded.message }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: 'no Analysis Record "' + initiative + '" to change' }
    const record = loaded.record
    if ((loaded.fingerprint ?? { matches: false }).matches !== true) return { ok: false, code: 'fingerprint_mismatch', currentRev: record.rev, message: 'the record was edited outside analysis_upsert; repair it before a change' }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: record.rev, message: 'analysis_change needs the expectedRev it read (current rev ' + record.rev + ')' }
    if (input.expectedRev !== record.rev) return { ok: false, code: 'stale', currentRev: record.rev, message: 'expected rev ' + input.expectedRev + ', the record is at rev ' + record.rev }
    const current = record.requirements.find((entry) => entry.id === requirementId)
    if (current === undefined) return { ok: false, code: 'analysis_required', message: 'the record has no requirement "' + requirementId + '"' }
    if (input.status === 'proven' || input.status === 'violated') return { ok: false, code: 'owner_status_forbidden', message: 'proven and violated are written by accepted runs, not by a hand change' }
    const oldCriteria = criteriaOf(current)
    const nextText = input.text === undefined ? current.text : asString(input.text)
    if (nextText.trim() === '') return { ok: false, code: 'text_required', message: 'the changed requirement text cannot be empty' }
    const nextCriteria = input.criteria === undefined ? oldCriteria : normalizeCriteria(input.criteria, 'criteria')
    const oldById = new Map(oldCriteria.map((criterion) => [criterion.id, criterion.text]))
    const newById = new Map(nextCriteria.map((criterion) => [criterion.id, criterion.text]))
    const gone = [...oldById.keys()].filter((id) => !newById.has(id) || newById.get(id) !== oldById.get(id)).sort()
    const criteriaChanged = gone.length > 0 || [...newById.keys()].some((id) => !oldById.has(id))
    const mode = input.mode === 'refactor' ? 'refactor' : input.mode === 'invariant' ? 'invariant' : 'change'
    let refactorReport = null
    let invariantReport = null
    if (mode === 'invariant') {
      // AN INVARIANT MIGRATION PROVES THE PROMISE STILL HOLDS (ARCH-MIGRATION-1 / B19): the
      // criterion set and its hash do not move, and the affected requirement has a MEASURED
      // green case before the migration starts. An empty library is a named refusal.
      if (criteriaChanged) {
        return { ok: false, code: 'invariant_criteria_changed', message: 'an invariant migration keeps the criterion set and criteriaHash: a changed criterion is a change, use mode change' }
      }
      const greenBefore = record.trace
        .filter((row) => row.requirementId === requirementId)
        .flatMap((row) => row.tasks.flatMap((task) => Array.isArray(task.evidence) ? task.evidence : []))
        .filter((entry) => plainObject(entry) && entry.exitCode === 0 && asString(entry.caseId) !== '')
      if (greenBefore.length === 0) {
        return { ok: false, code: 'invariant_unproven', message: 'an invariant migration needs a measured green case for the affected requirement before it starts; the library has none (run the case first)' }
      }
      invariantReport = { greenBefore: greenBefore.length, criteriaHash: criteriaHashOf(criteriaOf(current).map((criterion) => criterion.text)) }
    }

    if (mode === 'refactor') {
      // REFACTORING IS NOT RESPECIFICATION (ARCH-CHANGE-1 / B18): the criterion set must be
      // identical, and the requirement must have a green run before and a green run after.
      // A changed criterion is refused here; it belongs to the change (respecification) path.
      if (criteriaChanged) {
        return { ok: false, code: 'refactor_criteria_changed', message: 'refactoring keeps the criterion set: a changed criterion is a respecification, use mode change (analysis_change) with the owner quote' }
      }
      const traceRows = record.trace.filter((row) => row.requirementId === requirementId)
      const evidenceBefore = traceRows.flatMap((row) => row.tasks.flatMap((task) => Array.isArray(task.evidence) ? task.evidence : []))
        .filter((entry) => plainObject(entry) && entry.exitCode === 0)
      if (evidenceBefore.length === 0) {
        return { ok: false, code: 'refactor_green_before_required', message: 'refactoring needs a green case run recorded before the change; run the case first' }
      }
      const taskId = asString(input.taskId) || (traceRows.flatMap((row) => row.tasks).find((task) => Array.isArray(task.evidence) && task.evidence.length > 0)?.taskId ?? '')
      const afterRuns = Array.isArray(input.afterRuns) ? input.afterRuns.filter((run) => plainObject(run)) : []
      if (taskId === '' || afterRuns.length === 0) {
        return { ok: false, code: 'refactor_green_after_required', message: 'refactoring needs a green case run after the change: pass afterRuns [{caseId, runId, coveredCriterionIds}]' }
      }
      const admitted = admitCloseRuns(cwd, { requirement: current, initiative: record.id, taskId, runs: afterRuns })
      if (admitted.fatal !== undefined) return admitted.fatal
      const greenAfter = admitted.entries.filter((entry) => entry.evidence.exitCode === 0)
      if (greenAfter.length === 0) {
        return { ok: false, code: 'refactor_green_after_required', message: 'refactoring needs a passing green run after the change; the afterRuns did not admit a green run on the current bytes' }
      }
      refactorReport = { greenBefore: evidenceBefore.length, greenAfter: greenAfter.length, afterEvidence: greenAfter.map((entry) => entry.evidence) }
    }
    const affected = affectedOf(record, { kind: 'requirement', requirementId })
    const cases = []
    const runs = []
    for (const row of record.trace) {
      if (row.requirementId !== requirementId) continue
      for (const task of row.tasks) {
        for (const evidence of Array.isArray(task.evidence) ? task.evidence : []) {
          if (asString(evidence.caseId) !== '') cases.push(asString(evidence.caseId))
          if (asString(evidence.runId) !== '') runs.push(asString(evidence.runId))
          const covered = Array.isArray(evidence.coveredCriterionIds) ? evidence.coveredCriterionIds.map(String) : []
          if (covered.some((id) => gone.includes(id))) cases.push(asString(evidence.caseId) + '#' + gone.find((id) => covered.includes(id)))
        }
      }
    }
    const next = JSON.parse(JSON.stringify(record))
    const requirement = next.requirements.find((entry) => entry.id === requirementId)
    requirement.text = nextText
    if (input.criteria !== undefined) {
      requirement.criteria = nextCriteria
      requirement.acceptance = nextCriteria.map((criterion) => criterion.text)
    }
    const nextStatus = criteriaChanged ? 'unverified' : (input.status === undefined ? current.status : input.status)
    requirement.status = nextStatus
    requirement.source = { by: 'owner', quote }
    if (criteriaChanged) {
      requirement.criteriaHash = requirementCriteriaHash(requirement)
      for (const row of next.trace) {
        if (row.requirementId !== requirementId) continue
        for (const task of row.tasks) {
          if (!Array.isArray(task.evidence)) continue
          task.evidence = task.evidence.filter((evidence) => {
            const covered = Array.isArray(evidence.coveredCriterionIds) ? evidence.coveredCriterionIds.map(String) : []
            return !covered.some((id) => gone.includes(id))
          })
        }
      }
    }
    if (refactorReport !== null) {
      for (const row of next.trace) {
        if (row.requirementId !== requirementId) continue
        for (const task of row.tasks) {
          if (!Array.isArray(task.evidence)) continue
          for (const evidence of refactorReport.afterEvidence) {
            if (task.evidence.some((existing) => asString(existing?.caseId) === evidence.caseId && asString(existing?.runId) === evidence.runId)) continue
            task.evidence.push(evidence)
          }
        }
      }
    }
    const written = upsert(cwd, {
      initiative,
      expectedRev: input.expectedRev,
      patch: { requirements: next.requirements, trace: next.trace },
      by: 'human',
    })
    if (written?.ok === false) return written
    const ownerPackage = {
      observation: asString(input.observation),
      options: asStringArray(input.options).map((option) => option.trim()).filter((option) => option !== ''),
      price: asString(input.price),
      recommendation: asString(input.recommendation),
    }
    const hasOwnerPackage = ownerPackage.observation !== '' || ownerPackage.options.length > 0 || ownerPackage.price !== '' || ownerPackage.recommendation !== ''
    return {
      ok: true,
      rev: written.rev,
      requirementId,
      status: nextStatus,
      mode,
      ...(hasOwnerPackage ? { ownerPackage } : {}),
      ...(refactorReport === null ? {} : { greenBefore: refactorReport.greenBefore, greenAfter: refactorReport.greenAfter }),
      ...(invariantReport === null ? {} : { invariant: invariantReport }),
      impact: {
        mode,
        criteriaChanged,
        requirementIds: affected.requirementIds,
        taskIds: affected.taskIds,
        caseIds: [...new Set(cases)].sort(),
        runIds: [...new Set(runs)].sort(),
        changedCriteria: gone,
        invalidatedCases: [...new Set(cases.filter((entry) => entry.includes('#')))].sort(),
        willBecomeUnverified: criteriaChanged ? [requirementId] : [],
      },
    }
  }

  /**
   * The invariant gate (ARCH-MIGRATION-1 / B19): an invariant migration starts only when the
   * affected requirements have a MEASURED green case. No record or no green evidence is a named
   * refusal, never a silent assumption.
   */
  const invariant = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const ids = (Array.isArray(input.requirementIds) ? input.requirementIds : []).map(String).filter((id) => id !== '')
    const loaded = load(cwd, initiative)
    if (!loaded.ok || !loaded.exists) return { ok: false, code: 'invariant_unproven', message: 'an invariant migration needs an Analysis Record with measured green cases; none was found' }
    const record = loaded.record
    const green = []
    for (const row of record.trace) {
      if (ids.length > 0 && !ids.includes(row.requirementId)) continue
      for (const task of row.tasks) {
        for (const evidence of Array.isArray(task.evidence) ? task.evidence : []) {
          if (plainObject(evidence) && evidence.exitCode === 0 && asString(evidence.caseId) !== '') green.push({ requirementId: row.requirementId, caseId: evidence.caseId, runId: evidence.runId })
        }
      }
    }
    if (green.length === 0) return { ok: false, code: 'invariant_unproven', message: 'an invariant migration needs a measured green case for the affected requirements before it starts; the library has none (run the case first)' }
    return { ok: true, green: green.length, requirements: [...new Set(green.map((entry) => entry.requirementId))] }
  }

  return { change, invariant, migrateDeferrals }
}
