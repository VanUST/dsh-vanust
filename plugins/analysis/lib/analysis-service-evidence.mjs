import { join, resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { closeVerdictFatal } from './analysis-verdict-gate.mjs'
import { ACTIVE_CASE_STATUSES, OPEN_REQUIREMENT_STATUSES, asString, asStringArray, authorityOf, criteriaOf, fingerprintOf, plainObject, requirementCriteriaHash, requirementMap } from '../store.mjs'
export function createServiceEvidence(fields, scope) {
    const { config, historyLimit } = fields
  const caseRecordOf = (...args) => scope.caseRecordOf(...args)
  const check = (...args) => scope.check(...args)
  const fileHashOf = (...args) => scope.fileHashOf(...args)
  const gate = (...args) => scope.gate(...args)
  const list = (...args) => scope.list(...args)
  const loadAll = (...args) => scope.loadAll(...args)
  const read = (...args) => scope.read(...args)
  const recordPath = (...args) => scope.recordPath(...args)
  const resolveAuthorityMessage = (...args) => scope.resolveAuthorityMessage(...args)
  const timestamp = (...args) => scope.timestamp(...args)
  const treeBuildOf = (...args) => scope.treeBuildOf(...args)
  const write = (...args) => scope.write(...args)
  const admitCloseRuns = (cwd, { requirement, initiative = '', taskId, runs, requireIndependent = false, implementerPreset = '', siblingCriteria = new Set() }) => {
    // CT-EVIDENCE (B2): a criterion inside a requirement has the identity requirementId#AC-n.
    // Bare positional AC-n ids from old cases are qualified only for the requirement the case
    // itself names (case.reqId), so R-1#AC-1 can never cover R-2#AC-1.
    const currentBare = new Set(criteriaOf(requirement).map((criterion) => criterion.id))
    const current = new Set([...currentBare].map((id) => requirement.id + '#' + id))
    const entries = []
    const seen = new Set()
    const verdicts = new Map()
    const verdictOf = (caseId, runId) => {
      const key = `${caseId}|${runId}`
      if (verdicts.has(key)) return verdicts.get(key)
      let verdict
      if (typeof config.independence === 'function') {
        try {
          verdict = config.independence(cwd, { taskId, caseId, runId, ...(implementerPreset === '' ? {} : { implementerPreset }) })
        } catch {
          verdict = undefined
        }
      }
      const answer = plainObject(verdict) && verdict.ok !== false
        ? verdict
        : { ok: true, independent: false, code: 'independent_evidence_required' }
      verdicts.set(key, answer)
      return answer
    }
    // WHY A NAMED RUN WAS NOT ADMITTED. A caller that named a run has to learn what the record
    // saw - a re-run, the task link, the basis - not a generic "no proofRun is independent".
    const refused = []
    for (const run of Array.isArray(runs) ? runs : []) {
      if (!plainObject(run)) {
        refused.push('a run reference that is not an object')
        continue
      }
      const caseId = asString(run.caseId)
      const runId = asString(run.runId)
      if (caseId === '' || runId === '') {
        refused.push('a run reference without caseId and runId')
        continue
      }
      const caseRecord = caseRecordOf(cwd, caseId)
      if (caseRecord === null || asString(caseRecord.id) !== caseId) {
        refused.push(`case "${caseId}" is not in docs/cases`)
        continue
      }
      if (!ACTIVE_CASE_STATUSES.has(asString(caseRecord.status))) {
        refused.push(`case "${caseId}" is ${asString(caseRecord.status) || 'without a status'}, not active or verified`)
        continue
      }
      const criterionId = asString(caseRecord.criterionId)
      // A run that names its requirement is admitted only to that requirement.
      const runRequirement = asString(run.requirementId)
      if (runRequirement !== '' && runRequirement !== requirement.id) {
        refused.push(`run "${runId}" of case "${caseId}" names requirement "${runRequirement}", not "${requirement.id}"`)
        continue
      }
      // THE CASE MEASURED THE CRITERIA, NOT THE CALLER. coveredCriterionIds is what the case
      // record declares; a caller-supplied set cannot widen a one-criterion case to a proof.
      const measured = Array.isArray(caseRecord.coveredCriterionIds)
        ? asStringArray(caseRecord.coveredCriterionIds)
        : criterionId === '' ? [] : [criterionId]
      const rawCovered = measured.length > 0 ? measured : criterionId === '' ? [] : [criterionId]
      const caseRequirement = asString(caseRecord.reqId ?? caseRecord.requirementId ?? '')
      const qualify = (id) => id.includes('#') ? id : (caseRequirement === '' || caseRequirement === requirement.id ? requirement.id + '#' + id : id)
      const covered = rawCovered.map(qualify)
      const qualifiedCriterion = qualify(criterionId)
      const namesThisRequirement = current.has(qualifiedCriterion) || covered.some((id) => current.has(id))
      const linkedTask = asString(caseRecord.linkedTaskId)
      // THE CASE MAY NAME THE REQUIREMENT'S CRITERION IN coveredCriterionIds while its primary
      // criterionId belongs to another requirement. criterionId stays the first for old readers;
      // any named covered criterion admits the run (the taskboard already reads both fields).
      if (!namesThisRequirement) {
        // A CASE LINKED TO THIS TASK MAY PROVE A SIBLING REQUIREMENT. One task is often traced to
        // several requirements, and its close carries one run per requirement; the run for R-2
        // names no R-1 criterion and is not a broken link. Skip it here and let R-2's own run prove
        // R-2; refuse only a case that names no criterion of ANY requirement of this task.
        if (linkedTask !== taskId) {
          refused.push(`case "${caseId}" names no criterion of "${requirement.id}" and is linked to task "${linkedTask || 'none'}", not "${taskId}"`)
          continue
        }
        if (siblingCriteria.has(qualifiedCriterion) || siblingCriteria.has(criterionId) || covered.some((id) => siblingCriteria.has(id))) {
          refused.push(`case "${caseId}" measures a sibling requirement, not "${requirement.id}"`)
          continue
        }
        return {
          entries,
          refused,
          fatal: {
            ok: false,
            code: 'case_criterion_required',
            message: `case "${caseId}" names no current criterion of requirement "${requirement.id}" (current: ${[...current].join(', ')}); a case that is not linked to a criterion cannot write evidence`,
          },
          provenEntry: null,
        }
      }
      if (linkedTask !== '' && linkedTask !== taskId) {
        refused.push(`case "${caseId}" is linked to task "${linkedTask}", not "${taskId}"`)
        continue
      }
      const runRow = (Array.isArray(caseRecord.runs) ? caseRecord.runs : [])
        .find((entry) => plainObject(entry) && asString(entry.runId) === runId)
      if (runRow === undefined || asString(runRow.mode) !== 'green') {
        refused.push(`case "${caseId}" has no green run "${runId}"`)
        continue
      }
      let artifact
      try {
        artifact = JSON.parse(readFileSync(resolve(cwd, 'docs', 'cases', 'runs', caseId, runId, 'run.json'), 'utf8'))
      } catch {
        refused.push(`run "${runId}" of case "${caseId}" has no run.json artifact`)
        continue
      }
      if (!plainObject(artifact) || asString(artifact.runId) !== runId) {
        refused.push(`run "${runId}" of case "${caseId}" has an artifact that names another run`)
        continue
      }
      const finishedAt = asString(artifact.at) || asString(runRow.at)
      if (finishedAt === '' || Number.isNaN(Date.parse(finishedAt))) {
        refused.push(`run "${runId}" of case "${caseId}" records no usable timestamp`)
        continue
      }
      const build = treeBuildOf(caseRecord, artifact)
      // THE BYTES MUST STILL BE THE ONES THE RUN MEASURED. A code or test file that changed
      // between the run and the close makes the evidence inadmissible instead of silently green.
      if (build !== undefined && Array.isArray(build.surfaceFiles)) {
        const drifted = build.testHash === undefined || build.testHash === null
          || build.surfaceFiles.some((entry) => fileHashOf(cwd, entry.path) !== entry.sha256)
        if (drifted) {
          return { entries, refused, fatal: { ok: false, code: 'evidence_drift', message: `case "${caseId}" run "${runId}" measures bytes that changed before this close; re-run the case against the current tree` }, provenEntry: null, violatedEntry: null }
        }
      }
      if (artifact.exitCode !== 0 || artifact.passed !== true) {
        // A live green-mode run that FAILED is a measured refusal of the criterion: it makes the
        // requirement violated, never proven and never a silent skip.
        if (namesThisRequirement && build !== undefined) {
          entries.push({ caseRecord, evidence: { runId, build: { kind: build.kind, hash: build.hash }, finishedAt, exitCode: artifact.exitCode, caseId, coveredCriterionIds: covered } })
        }
        continue
      }
      if (build === undefined) {
        refused.push(`run "${runId}" of case "${caseId}" records no build or surface hashes`)
        continue
      }
      // SELF-CHECK AND UNKNOWN PROVENANCE ARE NOT EVIDENCE (CT-INDEPENDENCE). Such a run is not
      // written to the trace at all, so it cannot prove the requirement later either.
      if (requireIndependent) {
        const verdict = verdictOf(caseId, runId)
        if (verdict.independent !== true) {
          const codes = [...new Set([verdict.code, ...(Array.isArray(verdict.reasons) ? verdict.reasons : [])].filter((code) => typeof code === 'string' && code !== ''))]
          refused.push(`run "${runId}" of case "${caseId}" is not independent evidence (${codes.join(', ') || 'unknown provenance'})`)
          continue
        }
      }
      const key = `${caseId}|${runId}`
      if (seen.has(key)) continue
      seen.add(key)
      entries.push({
        caseRecord,
        evidence: {
          runId,
          build: { kind: build.kind, hash: build.hash },
          finishedAt,
          exitCode: 0,
          caseId,
          coveredCriterionIds: covered,
        },
      })
    }
    // ONE run must cover EVERY current criterion, and its case must carry the control refusal
    // measured on the previous version. Two partial runs never add up to a proof.
    let provenEntry = null
    for (const entry of entries) {
      if (entry.evidence.exitCode !== 0) continue
      const covered = new Set(entry.evidence.coveredCriterionIds)
      const absent = [...current].filter((id) => !covered.has(id))
      if (absent.length > 0) {
        refused.push(`run "${entry.evidence.runId}" covers ${covered.size} criterion(s) of this requirement and not ${absent.join(', ')}`)
        continue
      }
      if (!plainObject(entry.caseRecord.redFirst)) {
        refused.push(`case "${entry.evidence.caseId}" records no control refusal on the wrong product (redFirst)`)
        continue
      }
      // A PROOF NEEDS A BASIS THE RECORD CAN ACT ON (CT-AUTHORITY): an independent run over an
      // unapproved proposal proves nothing, and a legacy quote stays unknown authorship.
      if (requireIndependent) {
        const authority = authorityOf(requirement, { cwd, resolveMessage: (row, message) => resolveAuthorityMessage(cwd, row, message) })
        if (authority.approved !== true) {
          refused.push(`requirement "${requirement.id}" has no basis the record can act on (${authority.code ?? 'authority_missing'}), so an independent run over it proves nothing`)
          continue
        }
      }
      const fatal = closeVerdictFatal(config, cwd, initiative, requirement.id, taskId, entry.evidence)
      if (fatal !== null) return { entries, refused, provenEntry: null, violatedEntry: null, fatal }
      provenEntry = entry
      break
    }
    const violatedEntry = entries.find((entry) => entry.evidence.exitCode !== 0) ?? null
    return { entries, fatal: undefined, provenEntry, violatedEntry, refused }
  }

  /** Push one admitted evidence object onto the trace task that carries the requirement, once. */
  const attachEvidence = (record, requirementId, taskId, evidence) => {
    for (const row of record.trace) {
      if (row.requirementId !== requirementId) continue
      for (const task of row.tasks) {
        if (task.taskId !== taskId) continue
        const duplicate = task.evidence.some((existing) => plainObject(existing)
          && asString(existing.caseId) === asString(evidence.caseId)
          && asString(existing.runId) === asString(evidence.runId))
        if (!duplicate) task.evidence.push(evidence)
      }
    }
  }

  /**
   * CT-INDEPENDENCE: the direct door. `proofRuns: [{requirementId, taskId, caseId, runId}]` NAMES
   * the requirement each run proves and asks the SAME admission a close asks - an admissible
   * independent run with its control refusal on the wrong product, covering every current
   * criterion, on a task already traced to the requirement, over a basis the record can act on.
   * The evidence and the status are written in the one revision. Anything else is
   * `independent_evidence_required` with the reason the record saw, and no byte of the record
   * changes; a waiver cannot carry this transition, and a proofRun that proves nothing is never
   * answered with `ok`.
   */
  const applyProofRuns = (cwd, current, next, refs, exists, implementerPreset = '') => {
    const previous = requirementMap(current.requirements)
    const list = Array.isArray(refs) ? refs.filter((entry) => plainObject(entry)) : []
    // EVERY REFUSAL IS COLLECTED BEFORE ANYTHING IS WRITTEN: one bad run in one requirement used
    // to hide the reasons the other requirements saw. The caller gets one answer listing all of
    // them; no check is relaxed, and a refused proof leaves the record untouched.
    const reasons = []
    const fatalCodes = []
    const fail = (reason) => { reasons.push(reason) }
    // A PROOFRUN IS THE TRANSITION, NOT A SECOND FIELD THE CALLER MUST ALSO SET. The reference
    // names the requirement it proves, so a requirement still open becomes the transition here;
    // the status in the patch is a consequence of the run, never the evidence for it.
    for (const id of new Set(list.map((entry) => asString(entry.requirementId)).filter((id) => id !== ''))) {
      const requirement = next.requirements.find((entry) => entry.id === id)
      if (requirement === undefined) {
        fail(`a proofRun names requirement "${id}", which this record does not hold`)
        continue
      }
      if (requirement.status === 'proven') continue
      if (!OPEN_REQUIREMENT_STATUSES.has(requirement.status)) {
        fail(`requirement "${id}" is ${requirement.status}; only an open requirement is proven by a run (reopen it first)`)
        continue
      }
      requirement.status = 'proven'
    }
    const transitions = next.requirements.filter((requirement) => requirement.status === 'proven'
      && (!exists || previous.get(requirement.id)?.status !== 'proven'))
    if (transitions.length === 0 && reasons.length === 0) return { ok: true, proven: [] }
    const chosen = []
    for (const requirement of transitions) {
      const wanted = list.filter((entry) => asString(entry.requirementId) === requirement.id)
      if (wanted.length === 0) {
        fail(`requirement "${requirement.id}" cannot be marked proven by this write: pass proofRuns [{requirementId, taskId, caseId, runId}] naming an independent measured run; a status alone is not evidence`)
        continue
      }
      let picked
      let refused = []
      let blocked = false
      for (const ref of wanted) {
        const taskId = asString(ref.taskId)
        const traced = next.trace.some((row) => row.requirementId === requirement.id && row.tasks.some((task) => task.taskId === taskId))
        if (taskId === '' || !traced) {
          refused.push(`proof run ${asString(ref.caseId)}/${asString(ref.runId)} for "${requirement.id}" names task "${taskId}", which is not traced to that requirement; attach the task first`)
          blocked = true
          continue
        }
        const admitted = admitCloseRuns(cwd, {
          requirement,
          initiative: next.id,
          taskId,
          runs: [{ caseId: ref.caseId, runId: ref.runId }],
          requireIndependent: true,
          ...(implementerPreset === '' ? {} : { implementerPreset }),
        })
        if (admitted.fatal !== undefined) {
          refused.push(admitted.fatal.message)
          fatalCodes.push(admitted.fatal.code)
          blocked = true
          continue
        }
        if (admitted.provenEntry !== null) {
          picked = { taskId, entry: admitted.provenEntry }
          break
        }
        refused = [...refused, ...admitted.refused]
      }
      if (picked !== undefined && !blocked) {
        chosen.push({ requirement, ...picked })
        continue
      }
      if (picked !== undefined && blocked) refused.push(`requirement "${requirement.id}" was not marked proven: another proofRun for it was refused`)
      const detail = refused.length > 0 ? refused.join('; ') : 'no proofRun names an independent measured green run with its control refusal on the wrong product covering every current criterion; self-check and unknown provenance are not evidence'
      fail(`requirement "${requirement.id}" cannot be marked proven: ${detail}`)
    }
    if (reasons.length > 0) {
      // A single fatal verdict refusal keeps its own code; a collection still lists every reason.
      return { ok: false, code: fatalCodes.length > 0 ? fatalCodes[0] : 'independent_evidence_required', message: reasons.join('; '), reasons }
    }
    for (const { requirement, taskId, entry } of chosen) {
      attachEvidence(next, requirement.id, taskId, entry.evidence)
      requirement.status = 'proven'
      requirement.build = { ...entry.evidence.build }
      requirement.provenAt = entry.evidence.finishedAt
      requirement.criteriaHash = requirementCriteriaHash(requirement)
      for (const row of next.trace) if (row.requirementId === requirement.id) row.status = 'proven'
    }
    return { ok: true, proven: chosen.map((entry) => entry.requirement.id) }
  }

  /**
   * Write the evidence a close carries into trace[].tasks[].evidence — the ONLY writer of that
   * field (ARCH-EVIDENCE-1). The taskboard passes run references, never text; a run it cannot
   * admit is not written and proves nothing, and a case with no link to a current criterion
   * refuses the close. A repeat is idempotent by (requirement, task, caseId, runId).
   *
   * `dryRun: true` answers the same refusals without writing, so the board can ask before it
   * changes a row and a refused close writes nothing.
   */
  const recordEvidence = (cwd, input = {}) => {
    const taskId = asString(input.taskId)
    if (taskId === '') return { ok: false, code: 'invalid_task', message: 'recordEvidence needs the task id whose close carries the runs' }
    const runs = Array.isArray(input.runs) ? input.runs.filter((run) => plainObject(run)) : []
    if (runs.length === 0) return { ok: true, written: 0, proven: [], entries: [], dryRun: input.dryRun === true }
    const dryRun = input.dryRun === true
    const { records, malformed } = loadAll(cwd)
    for (const entry of malformed) {
      if (!entry.text.includes(taskId)) continue
      return { ok: false, code: 'analysis_stale', message: `task "${taskId}" may be traced in the unreadable record "${entry.initiative}" (${entry.code}); repair the record before writing evidence` }
    }
    const written = []
    const proven = []
    const violated = []
    // B3/F3: A RUN THAT MEASURED EVERY CRITERION BUT COULD NOT PROVE THE REQUIREMENT (its basis is
    // a proposal without the owner's approval) IS STILL EVIDENCE THE CLOSE CARRIES. The requirement
    // stays unverified and names the reason; only the proven transition demands the owner basis.
    const unproven = []
    for (const { initiative, record, fingerprint } of records) {
      const targets = []
      record.trace.forEach((row, rowAt) => row.tasks.forEach((task, taskAt) => {
        if (task.taskId === taskId) targets.push({ rowAt, taskAt })
      }))
      if (targets.length === 0) continue
      if (fingerprint?.matches !== true) {
        return { ok: false, code: 'analysis_stale', message: `task "${taskId}" is traced to "${initiative}", whose record was edited outside analysis_upsert; repair it before writing evidence` }
      }
      const next = JSON.parse(JSON.stringify(record))
      let changed = false
      const siblingCriteria = new Set()
      for (const row of next.trace) {
        if (!Array.isArray(row.tasks) || !row.tasks.some((entry) => entry.taskId === taskId)) continue
        const sibling = next.requirements.find((candidate) => candidate.id === row.requirementId)
        if (sibling !== undefined) for (const criterion of criteriaOf(sibling)) siblingCriteria.add(criterion.id)
      }
      for (const { rowAt, taskAt } of targets) {
        const row = next.trace[rowAt]
        const task = row.tasks[taskAt]
        const requirement = next.requirements.find((entry) => entry.id === row.requirementId)
        if (requirement === undefined) continue
        // A CLOSE WRITES ONLY PROVENANCE-BACKED RUNS (CT-INDEPENDENCE): the taskboard names the
        // recorded implementer of the task, the case library answers on this exact run. A
        // self-check or an unknown run is neither an admission nor a refusal of the close.
        const admitted = admitCloseRuns(cwd, {
          requirement,
          initiative,
          taskId,
          runs,
          siblingCriteria,
          requireIndependent: true,
          ...(asString(input.implementerPreset) === '' ? {} : { implementerPreset: asString(input.implementerPreset) }),
        })
        if (admitted.fatal !== undefined) return admitted.fatal
        for (const entry of admitted.entries) {
          const duplicate = task.evidence.some((existing) => plainObject(existing)
            && asString(existing.caseId) === entry.evidence.caseId
            && asString(existing.runId) === entry.evidence.runId)
          if (duplicate) continue
          task.evidence.push(entry.evidence)
          written.push({ initiative, requirementId: requirement.id, caseId: entry.evidence.caseId, runId: entry.evidence.runId, exitCode: entry.evidence.exitCode })
          changed = true
        }
        if (admitted.violatedEntry !== null && OPEN_REQUIREMENT_STATUSES.has(requirement.status)) {
          requirement.status = 'violated'
          requirement.build = { ...admitted.violatedEntry.evidence.build }
          requirement.criteriaHash = requirementCriteriaHash(requirement)
          // THE TRACE ROW KEEPS A LEGAL WORK STATUS. Its vocabulary is planned|in_progress|proven|
          // deferred|rejected: a measured late refusal is the REQUIREMENT's outcome (status
          // "violated"), and the failing evidence entry (exitCode != 0, with its runId) is what
          // tells it from a control refusal or a run that never started and wrote no entry.
          violated.push(`${initiative}/${requirement.id}`)
          changed = true
        } else if (admitted.provenEntry !== null && OPEN_REQUIREMENT_STATUSES.has(requirement.status)) {
          requirement.status = 'proven'
          requirement.build = { ...admitted.provenEntry.evidence.build }
          requirement.provenAt = admitted.provenEntry.evidence.finishedAt
          requirement.criteriaHash = requirementCriteriaHash(requirement)
          row.status = 'proven'
          proven.push(`${initiative}/${requirement.id}`)
          changed = true
        }
        // A RUN THAT MEASURED THE WHOLE REQUIREMENT AND STILL DID NOT PROVE IT IS NOT A QUIET
        // SUCCESS. The record accepted it as evidence, so the close looked like proof; the caller
        // now hears why it cannot promote the requirement (a basis without an approval, a case
        // without the wrong-product control) instead of a close that passed with it still open.
        // A PARTIAL run keeps the old contract: it is evidence the case measured, and only the
        // taskboard's coverage gate decides whether the task may close on it.
        if (admitted.provenEntry === null && admitted.violatedEntry === null && OPEN_REQUIREMENT_STATUSES.has(requirement.status)) {
          const current = new Set(criteriaOf(requirement).map((criterion) => requirement.id + '#' + criterion.id))
          const green = admitted.entries.find((entry) => entry.evidence.exitCode === 0
            && [...current].every((id) => new Set(entry.evidence.coveredCriterionIds).has(id)))
          if (green !== undefined) {
            const authority = authorityOf(requirement, { cwd, resolveMessage: (row, message) => resolveAuthorityMessage(cwd, row, message) })
            if (authority.approved !== true) {
              unproven.push({ initiative, requirementId: requirement.id, caseId: green.evidence.caseId, runId: green.evidence.runId, code: authority.code ?? 'authority_approval_required', reason: `requirement "${requirement.id}" stays ${requirement.status}: its basis is not an approval (${authority.code ?? 'authority_approval_required'}), so an independent run over it cannot move it to proven` })
              changed = true
            } else {
              return {
                ok: false,
                code: 'independent_evidence_required',
                ...(dryRun ? { dryRun: true } : {}),
                message: `task "${taskId}" carries ${green.evidence.caseId}/${green.evidence.runId}, which measures every criterion of "${initiative}/${requirement.id}", but the record cannot prove the requirement with it: ${admitted.refused[0] ?? 'no admissible proof'}`,
              }
            }
          }
        }
      }
      if (!changed) continue
      const now = timestamp()
      next.rev = record.rev + 1
      next.updatedAt = now
      next.updatedBy = 'agent'
      next.fingerprint = fingerprintOf(next)
      next.history = [...next.history, {
        revision: next.rev,
        at: now,
        editedBy: 'agent',
        action: 'evidence',
        status: next.status,
        summary: `evidence: ${written.map((entry) => `${entry.caseId}/${entry.runId} -> ${entry.requirementId}${entry.exitCode === 0 ? '' : ' (failed)'}`).join(', ') || 'no new run'}${proven.length === 0 ? '' : `; proven: ${proven.join(', ')}`}${violated.length === 0 ? '' : `; violated: ${violated.join(', ')}`}`,
      }].slice(-historyLimit)
      if (!dryRun) write(recordPath(cwd, initiative), next)
    }
    return { ok: true, dryRun, written: written.length, proven, violated, unproven, entries: written }
  }

  /**
   * Can `task_close` accept this task? A traced task may close only when the record is
   * completed, the requirement is proven with evidence, the requirement is explicitly
   * deferred/withdrawn/superseded, the close carries one admissible run that proves it, or
   * another open task still carries the unproven requirement (this is not the last
   * outstanding task). Untraced tasks (L0, read-only, legacy) are allowed.
   */
  return { admitCloseRuns, applyProofRuns, attachEvidence, recordEvidence }
}
