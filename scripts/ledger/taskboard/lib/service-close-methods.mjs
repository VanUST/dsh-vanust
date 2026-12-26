import { MAX_BATCH } from './workspace.mjs'
import { readBoard } from './disk.mjs'
import { closeRowRefusal, resolveShellRecord, shellResolutionRefusal, shellViolationRefusal } from './shell.mjs'
import { STATUSES, displayStatus, now, taskId } from './model.mjs'
import { timeline } from './timeline.mjs'

export function createCloseMethods(fields) {
  const { batchIds, cancelOne, closeOne, file, frameOf, hooks, interruptChildren, logger, markChildren, mirrorByIds, mirrorTasks, mutate, otherChat, pathFor, perTaskResults, storeFor, summary, timelineLimit, writable } = fields
  return {
    cancel(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const reason = typeof input?.reason === 'string' ? input.reason.trim() : ''
      const cancelled = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        const outcome = cancelOne(board, task, input, reason)
        if (outcome.ok === false) return { value: outcome }
        return {
          changed: outcome.changed === true,
          value: { ok: true, task: outcome.task, interrupted: outcome.interrupted, errors: outcome.errors, ...(Array.isArray(outcome.skipped) && outcome.skipped.length === 0 ? {} : { skipped: outcome.skipped }), note: outcome.note },
        }
      })
      if (cancelled?.ok === true) mirrorTasks(cwd, [cancelled.task])
      return cancelled
    },
    /**
     * Cancel a batch of tasks in one ledger write, interrupting every linked child first.
     *
     * The batch is partial by design: one task that refuses (wrong chat, terminal, a child that
     * will not stop) is reported in its own row and leaves the other rows' cancellations in
     * place. The caller reads the per-task results; a whole batch is never reported as done
     * when one row was refused.
     */
    cancelMany(cwd, input) {
      const ids = batchIds(input)
      if (ids.length === 0) return { ok: false, code: 'invalid', message: 'pass id or ids' }
      if (ids.length > MAX_BATCH) return { ok: false, code: 'batch_too_large', max: MAX_BATCH }
      const reason = typeof input?.reason === 'string' ? input.reason.trim() : ''
      const batch = mutate(cwd, (board) => {
        const items = []
        let changed = false
        for (const id of ids) {
          const task = board.tasks.find((entry) => entry.id === id)
          if (task === undefined) { items.push({ id, ok: false, code: 'not_found' }); continue }
          const outcome = cancelOne(board, task, input, reason)
          if (outcome.ok === false) {
            items.push({ id, ok: false, code: outcome.code, status: outcome.task?.status, revision: outcome.task?.revision, interrupted: outcome.interrupted, errors: outcome.errors })
            continue
          }
          if (outcome.changed === true) changed = true
          items.push({ id, ok: true, status: outcome.task.status, revision: outcome.task.revision, interrupted: outcome.interrupted, errors: outcome.errors, note: outcome.note })
        }
        const failed = items.filter((entry) => entry.ok === false).length
        return { changed, value: { ok: failed === 0, requested: ids.length, cancelled: items.length - failed, failed, results: items } }
      })
      if (batch?.ok === true) mirrorByIds(cwd, batch.results.filter((entry) => entry.ok === true).map((entry) => entry.id))
      return batch
    },
    /** Close a task as done and interrupt its linked children; fail closed. */
    close(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      // P2.1: THE REVIEWER REPORTS, THE ORCHESTRATOR CLOSES. A child that runs one batch review
      // names several tasks; none of them is its to close, or "reviewed" would mean "accepted by
      // the reviewer" and the orchestrator's per-task acceptance would be a formality.
      const child = typeof input?.parentSessionId === 'string' ? input.parentSessionId : ''
      // SHELL AUDIT (P1 residual): a scoped role's shell is NOT sandboxed; when the audit recorded a
      // product change for a session that worked THIS row, the row is not accepted on its own word.
      // The sessions are the row's own: every child it linked, plus the closing session when it is
      // the row's parent. Checking only the closing session let a row closed by the orchestrator
      // walk past a violation its CHILD recorded.
      // ONE READ OF THE BOARD FOR THE WHOLE CLOSE. The shell audit, the batch-review owner and the
      // journal row check ask the same question of the same document, and each used to parse the
      // whole ledger: three reads of a 12.7 MB board (137 ms each) per close. Nothing writes
      // between them - the close's own write is the `mutate` below, which re-reads under the file
      // lock and still checks the revision (CAS), so this snapshot decides only the REFUSALS.
      const boardSnapshot = readBoard(pathFor(cwd))
      // THE SHELL-AUDIT GATE, hashed: it refuses while the file still carries the content the
      // command left, and stops refusing once the file is back (proof-guard-resolution AC-1).
      const shellRow = boardSnapshot.tasks.find((entry) => entry.id === id)
      const shell = shellViolationRefusal(cwd, shellRow, child)
      let shellResolution
      if (shell !== null) {
        if (input?.shellResolution !== undefined && input.shellResolution !== null) {
          const callerSessionId = typeof input?.parentSessionId === 'string' ? input.parentSessionId : ''
          const rowParentSessionId = typeof shellRow?.parentSessionId === 'string' ? shellRow.parentSessionId : ''
          const problem = shellResolutionRefusal(shell.files, input.shellResolution, input.actorPreset, input.actor, callerSessionId, rowParentSessionId)
          if (problem !== null) return problem
          shellResolution = { reason: String(input.shellResolution.reason).trim(), by: String(input.shellResolution.by).trim().toLowerCase(), files: shell.files, at: now() }
        } else {
          return {
            ok: false,
            code: 'product_shell_violation',
            message: `the shell driven by session ${shell.entry.sessionId} left product file(s) that this role may not edit (${shell.files.slice(0, 5).join(', ')}) and the content is still there; revert it to HEAD, or the owner of the area (DOCS for docs/, BACKEND for plugins/) resolves the record with a reason - the row cannot be accepted on the tester's word`,
            files: shell.files,
          }
        }
      }
      if (child !== '' && id !== '') {
        const board = boardSnapshot
        const owner = (board.tasks ?? []).find((task) => Array.isArray(task.reviewedTaskIds)
          && task.reviewedTaskIds.includes(id)
          && Array.isArray(task.childSessionIds)
          && task.childSessionIds.includes(child)
          && task.status !== 'done'
          && task.status !== 'cancelled')
        if (owner !== undefined) {
          return {
            ok: false,
            code: 'reviewed_task_close',
            message: `task ${id} is reviewed in batch ${owner.id}; a reviewer reports a verdict per task, and the orchestrator closes each reviewed task itself`,
          }
        }
      }
      // THE CASE GATE. An optional consumer: a workspace without the test-cases row keeps the
      // legacy close. A linked AUTOMATED case that is not verified stops the acceptance, and the
      // refusal names it, so a red case cannot be closed away.
      // THE JOURNAL, WHEN THE BOARD HAS ONE. A row the journal has seen must still be the row it
      // saw. The verification record is the change event itself (lib/store.mjs): every legitimate
      // write - child completion, link, note, pause, owner status - carries its row's hash and the
      // chain, so a row a child completion changed is not mistaken for a hand edit. A row with no
      // record in the change journal falls back to the legacy row journal, and a row with neither
      // is legacy and closes normally. A damaged complete record or a broken chain refuses.
      // INSIDE AN OPEN FRAME the journal on disk is one batch behind by design: the row this frame
      // changed gets its record when the outermost frame closes, so it is accepted on that pending
      // record while every other row is still compared with the journal (observed 2026-11-27:
      // update then close in one batch was refused while the same two calls one by one succeeded).
      const boardPath = pathFor(cwd)
      const journalStore = storeFor(boardPath)
      const journalState = journalStore.load()
      const frame = frameOf(cwd)
      const insideFrame = frame !== null
      let journalRow
      if (insideFrame) {
        journalRow = frame.tracker.view.tasks.find((entry) => entry.id === id)
      } else {
        journalRow = boardSnapshot.tasks.find((entry) => entry.id === id)
      }
      if (journalRow !== undefined) {
        const frameOwnsRow = insideFrame && frame.tracker.changedIds().has(id)
        const refusal = closeRowRefusal(cwd, boardPath, journalRow, frameOwnsRow)
        if (refusal !== null) return { ok: false, code: 'TASK_JOURNAL_MISMATCH', message: refusal }
      }
      // THE CASE GATE IS closeOne's, NOT THIS DOOR'S: it is one of several findings the close
      // returns together, and a gate answered here would hide the class and the run behind it.
      const closed = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        // A batch review closes with a verdict for EVERY task it names: a review of three tasks
        // that reports two verdicts is not a review, it is a partial pass dressed as one.
        if (Array.isArray(task.reviewedTaskIds) && task.reviewedTaskIds.length > 0) {
          const reported = Array.isArray(task.reviewResults) ? task.reviewResults.map((entry) => entry?.taskId) : []
          const missing = task.reviewedTaskIds.filter((id) => !reported.includes(id))
          if (missing.length > 0) {
            return { value: { ok: false, code: 'review_results_missing', missing, task } }
          }
        }
        const outcome = closeOne(cwd, board, task, shellResolution === undefined ? input : { ...input, shellResolution }, input?.result)
        if (outcome.ok === false) return { value: outcome }
        return {
          changed: outcome.changed === true,
          value: {
            ok: true,
            task: outcome.task,
            interrupted: outcome.interrupted,
            errors: outcome.errors,
            ...(Array.isArray(outcome.skipped) && outcome.skipped.length === 0 ? {} : { skipped: outcome.skipped }),
            ...(Array.isArray(outcome.gone) && outcome.gone.length === 0 ? {} : { gone: outcome.gone }),
            ...(outcome.note === undefined ? {} : { note: outcome.note }),
            ...(outcome.resultRecorded === true ? { resultRecorded: true } : {}), ...(outcome.economyReview === true ? { economyReview: true, call: outcome.call } : {}),
          },
        }
      })
      if (closed?.ok === true) {
        // THE RECORD IS REMOVED WITH THE ROW, NOT BEFORE IT. A refused close leaves the guard
        // record open; only the accepted close marks it resolved, with the reason the caller gave.
        // ONLY `root` REMOVES THE RECORD. The area owner's resolution signs off THIS row and
        // leaves the record for the row's other rows (the existing row-scoped rule); the parent
        // session is the one saying the record itself is false or stale, so it is the one that
        // marks it resolved, with its reason, and the other rows of that session stop refusing.
        if (shellResolution !== undefined && shell !== null && shellResolution.by === 'root') {
          resolveShellRecord(cwd, { sessionId: shell.entry.sessionId, files: shell.files, by: shellResolution.by, reason: shellResolution.reason })
        }
        mirrorTasks(cwd, [closed.task])
      }
      return closed
    },
    /**
     * THE OWNER'S OWN STATUS CHANGE (`/taskboard` op `owner-status`).
     *
     * The lifecycle above is a rule for the AGENT, and the owner asked to be able to overrule it
     * from the Project state panel. So this door takes any status and skips `transitionRefusal`
     * entirely: `open -> done` and `open -> review` are allowed here and refused to a tool call.
     * It is reachable only from a command (a human submit or the panel), never from a model tool,
     * and every write leaves two trails:
     *   - the task's own timeline: kind `status`, actor `human`, `open -> done` and the reason;
     *   - the state journal: a `waiver` event with code `owner_status_override`, the statuses
     *     before/after, the reason, the board id and the TASK id (the mirror runs first so the
     *     TASK id exists when the event is written).
     * A terminal or held target (`done`, `cancelled`, `paused`) stops the linked children through
     * the same lease-aware interrupt as close/cancel; a child that will not stop fails the whole
     * change, so history cannot land above running work. The compare-and-set is the command
     * path's, not this method's: `applyOp` refuses without `expectedRevision` and reports `stale`.
     *
     * @param cwd - workspace root.
     * @param input - `{ id, status, reason?, chatId?, parentSessionId?, actor? }`.
     * @returns `{ ok, task, from, to, interrupted?, errors?, unchanged? }` or a named refusal.
     */
    async setStatusOwner(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const wanted = typeof input?.status === 'string' ? input.status.trim() : ''
      if (id === '') return { ok: false, code: 'invalid', message: 'owner-status needs the board task id' }
      if (!STATUSES.includes(wanted)) return { ok: false, code: 'status_invalid', message: `status "${wanted}" is not one of ${STATUSES.join(', ')}` }
      const reason = typeof input?.reason === 'string' ? input.reason.trim() : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const outcome = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        const from = displayStatus(task.status)
        if (from === wanted) return { value: { ok: true, unchanged: true, task, from, to: wanted, interrupted: [], errors: [] } }
        // No work may outlive a status that says "nothing is running here".
        const held = wanted === 'done' || wanted === 'cancelled' || wanted === 'paused'
        const stop = held ? interruptChildren(task, input?.parentSessionId, board) : { interrupted: [], errors: [], skipped: [], gone: [] }
        if (stop.errors.length > 0) return { value: { ok: false, code: 'interrupt_failed', task, interrupted: stop.interrupted, errors: stop.errors } }
        if (held) markChildren(board, task, 'sleeping', 'sleeping')
        task.status = wanted
        // The blocked reason belongs to blocked: leaving it behind would let a done row read as
        // waiting on something, and a non-blocked row has nothing to explain.
        if (wanted === 'blocked') task.reason = reason
        else delete task.reason
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'status', 'human', `Owner set the status ${from} -> ${wanted}${reason === '' ? '' : `: ${reason}`}`, { from, to: wanted, ...(reason === '' ? {} : { reason }) }, timelineLimit)
        return { changed: true, value: { ok: true, task, from, to: wanted, interrupted: stop.interrupted, errors: stop.errors, ...(Array.isArray(stop.skipped) && stop.skipped.length === 0 ? {} : { skipped: stop.skipped }), ...(Array.isArray(stop.gone) && stop.gone.length === 0 ? {} : { gone: stop.gone }) } }
      })
      if (outcome === undefined || outcome.ok === false) return outcome ?? { ok: false, code: 'write_failed', message: 'the board write did not report a result' }
      if (outcome.unchanged === true) return outcome
      // MIRROR FIRST: the journal event names the TASK id, and the projections must agree with
      // the board before the command reports success.
      let mirrored
      try {
        const pending = hooks.mirror?.(cwd, outcome.task)
        mirrored = pending !== undefined && typeof pending.then === 'function' ? await pending : pending
      } catch (error) {
        logger?.warn?.(`taskboard: owner status mirrored nothing: ${error instanceof Error ? error.message : String(error)}`)
      }
      if (typeof hooks.recordOwnerStatus === 'function') {
        try {
          await hooks.recordOwnerStatus(cwd, {
            from: outcome.from,
            to: outcome.to,
            reason,
            boardId: outcome.task.id,
            ...(typeof mirrored?.taskId === 'string' ? { taskId: mirrored.taskId } : {}),
          })
        } catch (error) {
          logger?.warn?.(`taskboard: owner status journal failed: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
      return outcome
    },
    /**
     * Accept a batch of review tasks in one ledger write, filling missing results from the
     * supplied shared or per-task result.
     *
     * The batch is partial by design: a row still missing a summary/evidence, a row that is not
     * in review, or a row whose child will not stop is reported in its own entry and leaves the
     * other rows' acceptances in place. It is never reported as a whole-batch success when one
     * row was refused.
     */
    closeMany(cwd, input) {
      const ids = batchIds(input)
      if (ids.length === 0) return { ok: false, code: 'invalid', message: 'pass id or ids' }
      if (ids.length > MAX_BATCH) return { ok: false, code: 'batch_too_large', max: MAX_BATCH }
      const perTask = perTaskResults(input)
      // The guard records to mark resolved AFTER the accepted rows are written: a refused row
      // must not lose its record, and the record write must not run inside the board lock.
      const shellResolutions = []
      const batch = mutate(cwd, (board) => {
        const items = []
        let changed = false
        for (const id of ids) {
          const task = board.tasks.find((entry) => entry.id === id)
          if (task === undefined) { items.push({ id, ok: false, code: 'not_found' }); continue }
          // THE JOURNAL GATE IS NOT close()'s ALONE. This batch closes through closeOne inside one
          // frame; without this check a hand-edited row (or a damaged record) was closed here while
          // the single close refused it.
          const batchFrame = frameOf(cwd)
          const frameOwnsRow = batchFrame !== null && batchFrame.tracker.changedIds().has(id)
          const refusal = closeRowRefusal(cwd, pathFor(cwd), task, frameOwnsRow)
          if (refusal !== null) { items.push({ id, ok: false, code: 'TASK_JOURNAL_MISMATCH', message: refusal }); continue }
          // THE SHELL-AUDIT GATE IS NOT close()'s ALONE: this batch closes through closeOne inside
          // one frame, so a surviving product edit must refuse here too.
          const shell = shellViolationRefusal(cwd, task, typeof input?.parentSessionId === 'string' ? input.parentSessionId : '')
          let rowShellResolution
          if (shell !== null) {
            if (input?.shellResolution !== undefined && input.shellResolution !== null) {
              const callerSessionId = typeof input?.parentSessionId === 'string' ? input.parentSessionId : ''
              const rowParentSessionId = typeof task?.parentSessionId === 'string' ? task.parentSessionId : ''
              const problem = shellResolutionRefusal(shell.files, input.shellResolution, input.actorPreset, input.actor, callerSessionId, rowParentSessionId)
              if (problem !== null) {
                items.push({ id, ok: false, code: problem.code, message: problem.message, files: shell.files })
                continue
              }
              rowShellResolution = { reason: String(input.shellResolution.reason).trim(), by: String(input.shellResolution.by).trim().toLowerCase(), files: shell.files, at: now() }
            } else {
              items.push({ id, ok: false, code: 'product_shell_violation', files: shell.files, message: `the shell driven by session ${shell.entry.sessionId} left product file(s) that this role may not edit (${shell.files.slice(0, 5).join(', ')}) and the content is still there` })
              continue
            }
          }
          // THE CASE GATE IS closeOne's HERE TOO: the row's gate is one finding among the class,
          // the run and the result, and all of them come back in the row's own answer.
          const outcome = closeOne(cwd, board, task, rowShellResolution === undefined ? input : { ...input, shellResolution: rowShellResolution }, perTask.has(id) ? perTask.get(id) : input?.result)
          if (outcome.ok === false) {
            const { task: refused, ...refusal } = outcome
            items.push({ id, ...refusal, status: refused?.status, revision: refused?.revision })
            continue
          }
          if (rowShellResolution !== undefined && rowShellResolution.by === 'root' && shell !== null) shellResolutions.push({ sessionId: shell.entry.sessionId, files: shell.files, by: rowShellResolution.by, reason: rowShellResolution.reason })
          if (outcome.changed === true) changed = true
          items.push({
            id,
            ok: true,
            status: outcome.task.status,
            revision: outcome.task.revision,
            interrupted: outcome.interrupted,
            errors: outcome.errors,
            ...(outcome.note === undefined ? {} : { note: outcome.note }),
            ...(outcome.resultRecorded === true ? { resultRecorded: true } : {}), ...(outcome.economyReview === true ? { economyReview: true, call: outcome.call } : {}),
          })
        }
        const failed = items.filter((entry) => entry.ok === false).length
        return { changed, value: { ok: failed === 0, requested: ids.length, closed: items.length - failed, failed, results: items } }
      })
      for (const record of shellResolutions) resolveShellRecord(cwd, record)
      if (batch?.ok === true) mirrorByIds(cwd, batch.results.filter((entry) => entry.ok === true).map((entry) => entry.id))
      return batch
    },
    /**
     * RESOLVE A FALSE SHELL-AUDIT RECORD.
     *
     * The shell audit sees the COMMAND WINDOW, not the author: a file another process wrote while
     * a role's shell ran is recorded against the role's session, even though the role never wrote
     * it (measured: the orchestrator's edit of docs/adr/BOARD-JOURNAL-AND-SNAPSHOT.md landed in
     * the tester's record). Nothing removed such a record, so the row could never be closed again.
     *
     * The owner of the file's area removes it: DOCS for docs/, BACKEND for plugins/. The reason
     * and who resolved it are written into the record itself, which is the violation ledger
     * (.dsh/proof-guard-violations.json), and a resolved record never refuses. A file that still
     * carries the recorded edit is NOT resolved by this call: it keeps refusing until it is
     * reverted to HEAD (the record's hash no longer matches, proof-guard-resolution AC-1), or the
     * owner decides the edit belongs to another role - which is exactly this call, with a reason.
     *
     * @returns `{ok, resolved, files}` or a refusal code: reason_required, invalid, area_not_owned,
     *   not_found.
     */
  }
}
