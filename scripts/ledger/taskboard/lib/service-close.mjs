import { join } from 'node:path'
import { CHANGE_CLASSES, displayStatus, implementerPresetOf, now, taskId } from './model.mjs'
import { caseGateFinding, closeBlocked, closeCorrections, closeFinding, closeRefusal, fillResult, resultOf } from './rules.mjs'
import { timeline } from './timeline.mjs'
import { recordScopeUsage } from './budget.mjs'
export function createCloseOps(fields) {
  const { chatOf, hooks, interruptChildren, markChildren, summary, timelineLimit, writable } = fields
  /** The batch ids a close/cancel tool was given, deduplicated and bounded. */
  const batchIds = (input) => {
    const raw = Array.isArray(input?.ids) ? input.ids : (typeof input?.id === 'string' && input.id !== '' ? [input.id] : [])
    const ids = []
    for (const value of raw) {
      if (typeof value !== 'string' || value.trim() === '') continue
      const id = value.trim()
      if (!ids.includes(id)) ids.push(id)
    }
    return ids
  }

  /** Per-task result entries, keyed by task id. */
  const perTaskResults = (input) => {
    const map = new Map()
    if (!Array.isArray(input?.results)) return map
    for (const entry of input.results) {
      if (entry !== null && typeof entry === 'object' && typeof entry.id === 'string' && entry.id !== '') map.set(entry.id, entry)
    }
    return map
  }

  /**
   * Cancel one task after its children stop. Returns a plain outcome so the single tool and a
   * batch share one rule: a refused interrupt cancels nothing, and a task already cancelled is
   * an accepted no-op.
   */
  const cancelOne = (board, task, input, reason) => {
    const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
    if (!writable(task, chatId, input?.actor, input?.scope)) return { ok: false, code: 'other_chat', chatId: chatOf(task) }
    const from = displayStatus(task.status)
    if (from === 'cancelled') return { ok: true, task, interrupted: [], errors: [], note: 'already cancelled' }
    if (from === 'done') return { ok: false, code: 'terminal', task }
    // FORCE IS FOR ARTIFACT CLEANUP: a row whose linked sessions belong to a process that no
    // longer exists cannot be interrupted, and a fail-closed cancel would leave it in review
    // forever. The owner asserts the work is dropped; children are marked settled, not stopped.
    const forced = input?.force === true
    const { interrupted, errors, skipped, gone } = forced
      ? { interrupted: [], errors: [], skipped: [], gone: [] }
      : interruptChildren(task, input?.parentSessionId, board)
    if (errors.length > 0) return { ok: false, code: 'interrupt_failed', task, interrupted, errors }
    markChildren(board, task, 'sleeping', 'sleeping')
    task.status = 'cancelled'
    const note = reason === '' ? 'Cancelled with no reason given' : 'Cancelled: ' + reason
    const result = resultOf({ decisions: [note] }, task.result)
    if (result !== undefined) task.result = result
    task.revision += 1
    task.updatedAt = now()
    timeline(task, 'cancelled', input?.actor === 'human' ? 'human' : 'orchestrator', note, { sessionIds: interrupted }, timelineLimit)
    return { ok: true, task, interrupted, errors, skipped, gone, note, changed: true }
  }

  /**
   * Accept one task after checking its result. The result supplied at acceptance fills only
   * missing fields; a summary already recorded is never rewritten. No board mutation happens
   * until the result gate and the child stop both pass, so a batch can persist other rows
   * without persisting a half-accepted one.
   */
  const closeOne = (cwd, board, task, input, incoming) => {
    const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
    const from = displayStatus(task.status)
    if (from === 'done') return { ok: true, task, interrupted: [], errors: [], note: 'already done' }
    // THE CORRECTIONS THE CALLER BRINGS: a close may state its own row's class, criteria and
    // level, and every gate below is measured on the corrected row.
    const corrected = closeCorrections(task, input, incoming)
    const row = corrected.row
    const findings = [...corrected.findings]
    // EVERY GATE ANSWERS INTO ONE LIST. A missing criterion, a class the diff actually needs and
    // a run the close lacks are three different fixes; discovering them one call at a time is
    // what this list removes. The first finding still decides the refusal's code.
    if (!writable(task, chatId, input?.actor, input?.scope)) {
      findings.push(closeFinding('other_chat', 'task "' + task.id + '" belongs to another chat', 'pass scope: "workspace" from a root session', { chatId: chatOf(task) }))
    }
    if (from === 'cancelled') {
      findings.push(closeFinding('cancelled', 'task "' + task.id + '" is cancelled and cannot be closed as done', 'open a new task for the work'))
    }
    // THE CASE GATE, WHEN THE TEST-CASES ROW IS MOUNTED. It judges the row AS IT WILL BE WRITTEN,
    // so the criteria supplied with this close are the ones the independent level counts.
    const gate = typeof hooks.beforeClose === 'function' ? hooks.beforeClose(cwd, task.id, row) : undefined
    if (gate !== undefined && gate !== null && gate.ok === false) findings.push(caseGateFinding(gate))
    // THE DECLARED CLASS IS RECHECKED AGAINST THE ACTUAL DIFF (ARCH-LANE-1 / B20): a declared
    // class lighter than the classifier's answer would hide a contract/data change behind L0/L1.
    const declaredClass = CHANGE_CLASSES.includes(row.changeClass) ? row.changeClass : ''
    if (declaredClass !== '') {
      const measured = typeof hooks.classifyChange === 'function' ? hooks.classifyChange(row, cwd) : undefined
      // A MEASUREMENT THAT REFUSES TO GUESS IS A REFUSAL, NOT A CLASS. An empty scope names
      // itself here instead of being turned into a heavier class read off the whole tree.
      if (measured?.refusal !== undefined) {
        findings.push({ ...measured.refusal, declared: declaredClass, actual: measured.class, source: measured.source, baseCommit: measured.baseCommit ?? null, files: measured.files ?? [], action: 'declare the task scope with task_update scope, then close' })
      } else {
        const actualClass = measured?.class
        const rank = (value) => CHANGE_CLASSES.indexOf(value)
        if (CHANGE_CLASSES.includes(actualClass) && rank(actualClass) > rank(declaredClass)) {
          findings.push(closeFinding('class_mismatch', 'task "' + task.id + '" declared changeClass ' + declaredClass + ' but the actual diff is ' + actualClass + ' (measured by ' + measured.source + '); declare the heavier class before closing', 'pass changeClass: "' + actualClass + '" with this close, or record it with task_update changeClass', { declared: declaredClass, actual: actualClass, source: measured.source, baseCommit: measured.baseCommit ?? null, files: measured.files ?? [] }))
        }
      }
    }
    const next = fillResult(task.result, incoming), budgetUsage = recordScopeUsage(row, hooks, cwd, next)
    const refusal = closeRefusal({ status: from, result: next })
    if (refusal === 'needs_review') findings.push(closeFinding(refusal, 'task "' + task.id + '" is ' + from + '; only a task in review can be accepted', 'move the task to review with task_update status first'))
    else if (refusal === 'needs_result') findings.push(closeFinding(refusal, 'task "' + task.id + '" has no result summary to accept', 'pass resultSummary with this close'))
    else if (refusal === 'needs_evidence') findings.push(closeFinding(refusal, 'task "' + task.id + '" has no result evidence to accept', 'pass resultEvidence with this close'))
    // A TASK THAT COVERS A REQUIREMENT CLOSES ONLY WITH A RUN (PR-2). The summary and the
    // evidence list are the closer's word; the requirement's proof is the measured run the
    // Analysis Record admits. The refusal comes before any write, so the row and the trace are
    // left exactly as they were.
    const runs = Array.isArray(next.runs) ? next.runs : []
    let requirements = (Array.isArray(task.reqIds) ? task.reqIds : [])
      .filter((id) => typeof id === 'string' && id.trim() !== '')
    // B2: a deferred or otherwise closed requirement owes no run; the gate is about the work
    // that still has to be proven, not about every id the task once named.
    if (requirements.length > 0 && typeof hooks.requirementStatuses === 'function') {
      let statuses
      try { statuses = hooks.requirementStatuses(cwd, requirements) } catch { statuses = undefined }
      if (statuses !== undefined && statuses !== null && typeof statuses === 'object') {
        const settled = new Set(['proven', 'deferred', 'withdrawn', 'superseded', 'rejected'])
        requirements = requirements.filter((id) => !settled.has(statuses[id]))
      }
    }
    if (requirements.length > 0 && runs.length === 0) {
      findings.push(closeFinding('needs_run', 'task "' + task.id + '" covers ' + requirements.join(', ') + ': a close needs the accepted run that proves it - pass resultRuns [{caseId, runId, coveredCriterionIds}] from the case library; a result summary and evidence text are not a run', 'pass resultRuns with the measured run of each criterion with this close', { requirements }))
    }
    // THE EVIDENCE IS THE RUNS, NOT THE TEXT. The analysis record owns the trace write; the
    // board only carries the references and asks first whether they would be refused, so a
    // refused close changes neither the record nor the row.
    const analysis = typeof hooks.recordEvidence === 'function' ? hooks.recordEvidence : undefined
    // THE IMPLEMENTER TRAVELS WITH THE RUNS (CT-INDEPENDENCE): the record needs to know which
    // preset did the work, and the row is the only place that fact is recorded.
    const implementerPreset = implementerPresetOf(task)
    if (analysis !== undefined && runs.length > 0) {
      const admission = analysis(cwd, { taskId: task.id, runs, implementerPreset, dryRun: true })
      if (admission !== undefined && admission.ok === false) {
        findings.push({ ...admission, action: 'pass resultRuns naming a run the Analysis Record admits: its message says what it could not accept' })
      }
    }
    if (findings.length > 0) return closeBlocked(findings, task)
    const { interrupted, errors, skipped, gone } = interruptChildren(task, input?.parentSessionId, board)
    if (errors.length > 0) return { ok: false, code: 'interrupt_failed', task, interrupted, errors }
    // WRITE THE TRACE BEFORE THE ROW SAYS DONE. A crash between the two leaves the task open
    // with its evidence already recorded, and the retry applies the same closure (idempotent by
    // requirement, task, caseId and runId) instead of losing the proof.
    let evidence
    if (analysis !== undefined && runs.length > 0) {
      evidence = analysis(cwd, { taskId: task.id, runs, implementerPreset })
      if (evidence !== undefined && evidence.ok === false) return { ...evidence, task }
    }
    // THE CORRECTIONS ARE WRITTEN WITH THE CLOSE, never before it: every refusal above (including
    // a child that would not stop and a trace the record would not accept) left the row as it was.
    for (const key of Object.keys(corrected.fields)) task[key] = corrected.fields[key]
    const recorded = JSON.stringify(next) !== JSON.stringify(task.result ?? {})
    task.result = Object.keys(next).length > 0 ? next : undefined
    // THE OWNER'S RESOLUTION IS PART OF THIS ROW'S RECORD (B6-FIX): it names the area owner, the
    // reason and the files it covers, and it is written to the row's journal event with the
    // close. Another row's violation is not touched: nothing global is marked resolved.
    if (input?.shellResolution !== undefined && input.shellResolution !== null) {
      task.shellResolution = {
        reason: String(input.shellResolution.reason).trim(),
        by: String(input.shellResolution.by).trim().toLowerCase(),
        files: Array.isArray(input.shellResolution.files) ? input.shellResolution.files.slice() : [],
        at: input.shellResolution.at ?? now(),
      }
      timeline(task, 'shell_resolution', task.shellResolution.by, 'Shell violation resolved: ' + task.shellResolution.reason, { files: task.shellResolution.files }, timelineLimit)
    }
    markChildren(board, task, 'sleeping', 'sleeping')
    task.status = 'done'
    task.revision += 1
    task.updatedAt = now()
    // A CLOSE THAT RAN WITH A DISAPPEARED CHILD SAYS SO in the timeline: the owner reads the
    // same record the tool returned, and "the child was gone" is the fact that made the close
    // possible without a force flag.
    const settledNote = gone.length > 0 ? `; child ${gone.map((entry) => entry.childId).join(', ')} had disappeared (${gone[0].state})` : ''
    // A CORRECTION THAT CLOSED THE ROW IS ON ITS RECORD: the owner reads what was declared at
    // the close, not only the fields the row happens to carry afterwards.
    const correctedNote = Object.keys(corrected.fields).length > 0 ? '; declared at close: ' + Object.keys(corrected.fields).join(', ') : ''
    timeline(task, 'closed', input?.actor === 'human' ? 'human' : 'orchestrator', 'Closed as done' + (recorded ? '; result recorded at acceptance' : '') + correctedNote + settledNote, { sessionIds: interrupted }, timelineLimit)
    return { ok: true, task, interrupted, errors, skipped, gone, changed: true, resultRecorded: recorded, ...(evidence === undefined ? {} : { evidence }), ...(budgetUsage?.excess === true ? { economyReview: true, call: 'delegate_review(ids, economy:true)' } : {}) }
  }

  /**
   * The LIVE state of a task's children. The ledger's `children[].status` is written at link
   * and settle time, so a child that is still linked reads `active` even when its turn ended
   * between those writes; only the runtime knows who is working NOW. `running: true` comes
   * from the agents service, `running: false` from a known-idle session, and an unresolved id
   * keeps the field absent rather than claiming either.
   */
  return { batchIds, cancelOne, closeOne, perTaskResults }
}
