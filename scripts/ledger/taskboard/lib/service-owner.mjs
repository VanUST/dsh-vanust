import { dirname, join } from 'node:path'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { displayStatus, now, taskId } from './model.mjs'
import { readBoard } from './disk.mjs'
import { timeline } from './timeline.mjs'
import { MAX_BATCH } from './workspace.mjs'
import { MUTATING_OPS } from './store.mjs'
/** One compact row per operation: its outcome, status and revision - never the whole task. */
export function compact(row, value) {
  if (value === undefined || value === null) { row.ok = false; row.code = 'failed'; return row }
  if (value.ok === false) {
    row.ok = false
    if (typeof value.code === 'string') row.code = value.code
    if (typeof value.message === 'string' && value.message !== '') row.message = value.message
  } else row.ok = true
  const status = value.status ?? value.task?.status
  if (typeof status === 'string' && status !== '') row.status = status
  const revision = value.revision ?? value.task?.revision
  if (Number.isSafeInteger(revision)) row.revision = revision
  if (value.ok === true && typeof value.id === 'string' && value.id !== '') row.id = value.id
  if (value.economyReview === true) { row.economyReview = true; if (typeof value.call === 'string') row.call = value.call }
  return row
}

export function createOwner(fields) {
  const { chatOf, childLinks, closeOne, file, hooks, logger, mutate, otherChat, pathFor, summary, timelineLimit, writable, writeLinks } = fields
  return {
    resolveShellViolation(cwd, input) {
      const sessionId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      const reason = typeof input?.reason === 'string' ? input.reason.trim() : ''
      const role = typeof input?.role === 'string' ? input.role.trim().toUpperCase() : ''
      const files = Array.isArray(input?.files) ? input.files.filter((file) => typeof file === 'string' && file !== '') : []
      const ownerOf = (file) => (file.startsWith('docs/') ? 'DOCS' : file.startsWith('plugins/') ? 'BACKEND' : '')
      if (reason === '') return { ok: false, code: 'reason_required', message: 'resolving a shell-audit record needs a reason' }
      if (sessionId === '' || files.length === 0) return { ok: false, code: 'invalid', message: 'pass sessionId and the files to resolve' }
      const foreign = files.filter((file) => ownerOf(file) !== role)
      if (foreign.length > 0 || (role !== 'DOCS' && role !== 'BACKEND')) {
        return {
          ok: false,
          code: 'area_not_owned',
          files: foreign,
          message: 'a shell-audit record is resolved by the owner of the file area: DOCS for docs/, BACKEND for plugins/',
        }
      }
      const path = join(cwd, '.dsh', 'proof-guard-violations.json')
      let records
      try {
        records = JSON.parse(readFileSync(path, 'utf8'))
      } catch {
        return { ok: false, code: 'not_found', message: 'no shell-audit record file' }
      }
      if (!Array.isArray(records)) return { ok: false, code: 'not_found', message: 'the shell-audit record file is not a list' }
      const at = now()
      let resolved = 0
      for (const entry of records) {
        if (entry === null || typeof entry !== 'object' || entry.sessionId !== sessionId) continue
        if (entry.resolved !== undefined && entry.resolved !== null) continue
        const overlap = (Array.isArray(entry.files) ? entry.files : []).filter((file) => files.includes(file))
        if (overlap.length === 0) continue
        entry.resolved = { at, by: role, reason, files: overlap }
        resolved += 1
      }
      if (resolved === 0) return { ok: false, code: 'not_found', message: 'no open record for that session names those files' }
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, JSON.stringify(records, null, 2) + '\n')
      return { ok: true, resolved, files }
    },

    /**
     * Force-stop linked children without changing a task's lifecycle.
     *
     * This is the explicit stop primitive the orchestrator and the human panel both use: it
     * takes a task id (all its linked children) or one session id, interrupts each through the
     * subagent runtime, records why on every task that links one of them, and leaves the task
     * status to the runtime's settle event. A child that has already settled is an accepted
     * no-op at the runtime; a child the caller does not own is reported in errors.
     */
    stop(cwd, input) {
      const taskId = typeof input?.id === 'string' ? input.id : ''
      const sessionId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const reason = typeof input?.reason === 'string' ? input.reason.trim() : ''
      if (taskId === '' && sessionId === '') return { ok: false, code: 'invalid', message: 'pass id or sessionId' }
      const board = readBoard(pathFor(cwd))
      const tasks = []
      const targets = []
      const addTarget = (id) => {
        if (typeof id === 'string' && id !== '' && !targets.includes(id)) targets.push(id)
      }
      if (taskId !== '') {
        const task = board.tasks.find((entry) => entry.id === taskId)
        if (task === undefined) return { ok: false, code: 'not_found' }
        if (!writable(task, chatId, input?.actor, input?.scope)) return { ok: false, code: 'other_chat', chatId: chatOf(task) }
        tasks.push(task)
        for (const childId of Array.isArray(task.childSessionIds) ? task.childSessionIds : []) addTarget(childId)
      }
      if (sessionId !== '') {
        addTarget(sessionId)
        for (const task of board.tasks) {
          // A sessionId-only stop still must not write another chat's timeline. The runtime's
          // ancestor check is the authority for the stop itself; the ledger write is scoped.
          if (!writable(task, chatId, input?.actor, input?.scope)) continue
          if (Array.isArray(task.childSessionIds) && task.childSessionIds.includes(sessionId) && !tasks.includes(task)) tasks.push(task)
        }
      }
      if (targets.length === 0) return { ok: false, code: 'no_child', task: tasks[0] }
      const parentFor = new Map()
      for (const task of tasks) {
        const parent = typeof task.parentSessionId === 'string' && task.parentSessionId !== ''
          ? task.parentSessionId
          : (typeof input?.parentSessionId === 'string' ? input.parentSessionId : '')
        for (const childId of Array.isArray(task.childSessionIds) ? task.childSessionIds : []) {
          if (targets.includes(childId) && !parentFor.has(childId)) parentFor.set(childId, parent)
        }
      }
      const stopped = []
      const errors = []
      for (const childId of targets) {
        const parent = parentFor.get(childId) || (typeof input?.parentSessionId === 'string' ? input.parentSessionId : '')
        if (typeof hooks.interrupt !== 'function') { errors.push(childId + ': subagent service is unavailable'); continue }
        try {
          hooks.interrupt(childId, parent)
          stopped.push(childId)
        } catch (error) {
          errors.push(childId + ': ' + (error instanceof Error ? error.message : String(error)))
        }
      }
      if (tasks.length > 0) {
        mutate(cwd, (current) => {
          let changed = false
          for (const task of tasks) {
            const row = current.tasks.find((entry) => entry.id === task.id)
            if (row === undefined) continue
            row.revision += 1
            row.updatedAt = now()
            const text = 'Stop requested for ' + (stopped.length > 0 ? stopped.join(', ') : 'no live child')
              + (reason === '' ? '' : ': ' + reason)
              + (errors.length === 0 ? '' : '; errors: ' + errors.join('; '))
            timeline(row, 'stop_requested', input?.actor === 'human' ? 'human' : 'orchestrator', text, { sessionIds: stopped }, timelineLimit)
            changed = true
          }
          return { changed, value: { ok: true } }
        })
      }
      return { ok: errors.length === 0, stopped, errors, ...(errors.length === 0 ? {} : { code: 'interrupt_failed' }) }
    },
    /**
     * Remove a task from the ledger; linked child sessions keep running.
     *
     * THE JOURNAL ROW IS CLOSED FIRST. The board is a view of the journal, and the journal has no
     * deletion - a status is its only vocabulary for the end of a task. Removing only the board
     * row would make the next load restore the row as if the work were still open. So the TASK
     * that mirrors this row is written to a terminal status before the row leaves the board: the
     * row's own `done` when it was accepted, `cancelled` when it is dropped. A TASK that is
     * already terminal is not rewritten, and a TASK with no open row is nothing to close. A
     * refused mirror refuses the removal, because removing anyway would resurrect the row.
     */
    async remove(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const current = readBoard(pathFor(cwd)).tasks.find((entry) => entry?.id === id)
      if (current === undefined) return { ok: false, code: 'not_found' }
      if (!writable(current, chatId, input?.actor, input?.scope)) return { ok: false, code: 'other_chat', chatId: chatOf(current) }
      if (typeof hooks.journalTasks === 'function' && typeof hooks.mirror === 'function') {
        let open = []
        try {
          open = await hooks.journalTasks(cwd)
        } catch (error) {
          // The journal decides whether a TASK is still open; when it cannot be read the removal
          // cannot prove the row is closed, so the failure is reported rather than hidden.
          logger?.warn?.(`taskboard: could not read the project journal before removing ${id}: ${error instanceof Error ? error.message : String(error)}`)
          open = []
        }
        const register = (Array.isArray(open) ? open : []).find((row) => row?.boardId === id)
        if (register !== undefined) {
          const closed = { ...current, status: displayStatus(current.status) === 'done' ? 'done' : 'cancelled' }
          const mirrored = await hooks.mirror(cwd, closed)
          if (mirrored !== undefined && mirrored !== null && mirrored.ok === false) {
            return {
              ok: false,
              code: mirrored.code ?? 'mirror_failed',
              message: `the TASK ${String(register.id ?? '')} could not be closed in the project journal; the task is not removed`,
              task: current,
            }
          }
        }
      }
      return mutate(cwd, (board) => {
        const index = board.tasks.findIndex((entry) => entry.id === id)
        if (index === -1) return { value: { ok: false, code: 'not_found' } }
        if (!writable(board.tasks[index], chatId, input?.actor, input?.scope)) return otherChat(board.tasks[index])
        const [task] = board.tasks.splice(index, 1)
        for (const childId of task.childSessionIds ?? []) {
          const links = (childLinks.get(childId) ?? []).filter((entry) => !(entry.cwd === cwd && entry.id === id))
          if (links.length === 0) childLinks.delete(childId)
          else childLinks.set(childId, links)
        }
        writeLinks(childLinks)
        // A delegation that registered its role but never linked the task leaves an agent
        // row reachable only through lastTaskId - measured 2026-10-30: such a row stayed
        // `active` for four days after its chat died and counted as a running subagent.
        for (const agent of board.agents ?? []) {
          if (agent.lastTaskId !== id) continue
          agent.status = 'sleeping'
          agent.lastTaskId = null
          agent.updatedAt = now()
        }
        return { changed: true, value: { ok: true, removed: true, id, task } }
      })
    },
    /**
     * The one operation shape the UI command uses. `actorSessionId` is the chat the
     * command ran in; it is resolved to the chat id here so every write from the panel
     * is attributed and guarded the same way a tool call is.
     */
    applyOp(cwd, op, actor = 'human', actorSessionId = '') {
      if (op === null || typeof op !== 'object') return { ok: false, code: 'invalid' }
      const kind = op.op
      const chatId = typeof hooks.rootOf === 'function' ? hooks.rootOf(actorSessionId) : actorSessionId
      if (kind === 'create') {
        const created = this.create(cwd, { ...(op.task ?? op), parentSessionId: actorSessionId, chatId }, actor)
        return created?.ok === false ? created : { ok: true, task: created }
      }
      // EVERY COMMAND-PATH WRITE IS A COMPARE-AND-SET. The panel reads a task, edits it and
      // writes it back; without the revision it read, a concurrent edit (another panel, a
      // child settling, the orchestrator) is silently overwritten. A model tool has the
      // revision in its schema; the command has only what the client sends, so the check is
      // here - once, for every mutation - since this is the human/client path.
      if (MUTATING_OPS.includes(kind)) {
        if (!Number.isSafeInteger(op.expectedRevision)) return { ok: false, code: 'needs_revision' }
        const current = this.get(cwd, op.id)
        if (current === undefined) return { ok: false, code: 'not_found' }
        if (current.revision !== op.expectedRevision) return { ok: false, code: 'stale', task: current }
      }
      // THE ROUTE IS A MEASUREMENT, NOT AN OP FIELD. A batch/command op is caller-authored JSON,
      // so the flag that unlocks a route write is forced off here: only the orchestrator's
      // session listener (a direct service call) may claim one.
      if (kind === 'update') return this.update(cwd, { ...op, chatId, actor, measured: false })
      if (kind === 'note') return this.note(cwd, { ...op, chatId, actor })
      if (kind === 'link') return this.linkChild(cwd, { ...op, chatId, actor })
      if (kind === 'pause') return this.pause(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      if (kind === 'resume') return this.resume(cwd, { ...op, chatId, actor })
      if (kind === 'close') return this.close(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      if (kind === 'cancel') return this.cancel(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      // THE OWNER'S DOOR: any status, no lifecycle gate, and a journal event. Reachable from
      // the command only (the Project state panel's status control), never from a model tool.
      if (kind === 'owner-status') return this.setStatusOwner(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      // A forced stop is a timeline action, not a status transition: it takes no revision
      // (it changes no task field) and leaves the status to the runtime's settle event.
      if (kind === 'stop') return this.stop(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      if (kind === 'remove') return this.remove(cwd, { ...op, chatId, actor })
      // A GET FOR AN ABSENT ROW IS A REFUSAL, NOT A SUCCESS WITH NO PAYLOAD. It used to answer
      // `{ok:true}` with the task key dropped by JSON, and every caller then read the missing
      // field as its own problem: the Project state panel blamed a row with "no revision" for a
      // row that is not on the board at all (2026-11-28). The CAS path above already answers
      // `not_found` for the same fact; `get` says the same thing in the same shape.
      if (kind === 'get') {
        const task = this.get(cwd, op.id)
        if (task === undefined) return { ok: false, code: 'not_found', message: `no board row ${String(op.id ?? '')}` }
        return { ok: true, task }
      }
      if (kind === 'list') return { ok: true, tasks: this.list(cwd, { chatId, all: op.all === true }) }
      // The panel's run column: one small read of the children that are working or waiting,
      // instead of the whole board list on every open (OV-4).
      if (kind === 'runs') return this.runs(cwd)
      if (kind === 'agents') return { ok: true, agents: this.agents(cwd) }
      // Board-level, so it takes no revision: it acts only on rows whose own children are all
      // settled, and it is idempotent (a reconciled row is no longer `active`).
      if (kind === 'reconcile') return this.reconcile(cwd)
      return { ok: false, code: 'unknown_op' }
    },
    /**
     * Apply a batch of task operations in the order given, with ONE board read and ONE board
     * write.
     *
     * WHY: one tool call is one agent step, and a step of a long session costs ~400 k prompt
     * tokens and 8-13 s of model time (measured 2026-11-27). Closing five tasks with a note each
     * used to be ten steps. Every operation runs through the same service method the single
     * tool runs (`create`, `update`, `note`, `close`, `cancel`), so the requirement basis, the
     * `dependsOn` order, the refusal reason and the proof-at-close gate are the ones the single
     * tools enforce - not a second copy of them.
     *
     * PARTIAL BY DESIGN: a refused operation is reported in its own row with its code and the
     * operations before it stay applied; nothing is rolled back silently.
     *
     * @returns {{ok: boolean, requested: number, applied: number, failed: number, results: object[]}}
     */
    applyMany(cwd, ops, actor = 'orchestrator', actorSessionId = '') {
      const list = Array.isArray(ops) ? ops : []
      if (list.length === 0) return { ok: false, code: 'invalid', message: 'pass operations: [{op: "close", id: "TASK-1"}, ...]' }
      if (list.length > MAX_BATCH) return { ok: false, code: 'batch_too_large', max: MAX_BATCH, requested: list.length }
      const context = {
        chatId: typeof hooks.rootOf === 'function' && typeof actorSessionId === 'string' && actorSessionId !== ''
          ? hooks.rootOf(actorSessionId)
          : actorSessionId,
        parentSessionId: actorSessionId,
        actor,
      }
      /**
       * The result fields as the SINGLE tools take them: task_close and task_update both fold
       * `resultSummary`/`resultEvidence`/`resultArtifacts`/`resultDecisions`/`resultRisks` into
       * `result`. A batch that passed them flat was refused with `needs_result` on a close and
       * on an update to review, although the single tool accepted the same call.
       */
      const resultFields = (op) => {
        const result = {}
        for (const key of ['summary', 'evidence', 'artifacts', 'decisions', 'risks', 'runs']) {
          const source = 'result' + key.slice(0, 1).toUpperCase() + key.slice(1)
          if (op[source] !== undefined) result[key] = op[source]
        }
        return Object.keys(result).length === 0 ? null : result
      }
      const report = mutate(cwd, () => {
        const rows = []
        for (const [index, op] of list.entries()) {
          const kind = typeof op?.op === 'string' ? op.op : ''
          const row = { index, op: kind === '' ? 'unknown' : kind }
          if (typeof op?.id === 'string' && op.id !== '') row.id = op.id
          if (kind === 'create') {
            const created = this.create(cwd, { ...op, ...context }, actor)
            rows.push(compact(row, created))
            if (created !== undefined && created?.ok !== false && typeof created.id === 'string') row.id = created.id
            continue
          }
          if (kind === 'update') {
            // task_update takes the result flat and folds it into `patch.result`; the batch
            // must fold it the same way, or an update to `review` is refused with needs_result.
            const extra = resultFields(op)
            const patch = extra === null ? op.patch : { ...(op.patch ?? {}), result: { ...(op.patch?.result ?? {}), ...extra } }
            rows.push(compact(row, this.update(cwd, { ...op, patch, ...context })))
            continue
          }
          if (kind === 'note') {
            rows.push(compact(row, this.note(cwd, { ...op, ...context })))
            continue
          }
          if (kind === 'close') {
            // The result travels the way the single tool sends it: task_close folds the flat
            // result fields into `result`, and closeOne reads `input.result`.
            const result = resultFields(op)
            const input = result === null ? op : { ...op, result }
            rows.push(compact(row, this.close(cwd, { ...input, ...context })))
            continue
          }
          if (kind === 'cancel') {
            rows.push(compact(row, this.cancel(cwd, { ...op, ...context })))
            continue
          }
          row.ok = false
          row.code = 'unknown_op'
          rows.push(row)
        }
        const failed = rows.filter((row) => row.ok === false).length
        return { value: { ok: failed === 0, requested: list.length, applied: rows.length - failed, failed, results: rows } }
      })
      return report
    },
    /** Register a child without a task (used by the command path). */
    trackChild(childId, cwd, id) {
      const links = childLinks.get(childId) ?? []
      if (!links.some((entry) => entry.cwd === cwd && entry.id === id)) links.push({ cwd, id })
      childLinks.set(childId, links)
      writeLinks(childLinks)
    },
  }
}
