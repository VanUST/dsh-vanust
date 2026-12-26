import { assignmentOf, routeOf } from './workspace.mjs'
import { CHANGE_CLASSES, RESTORABLE_STATUSES, displayStatus } from './model.mjs'
import { classOf } from './rules.mjs'
import { reconcileTasks, releaseGoneAgents, writeRowsNow } from './maintenance.mjs'
import { readBoard, withBoardLock } from './disk.mjs'
import { restoredTask } from './timeline.mjs'
import { storeFor } from './store.mjs'

export function createRestore(fields) {
  const { chatOf, file, hooks, logger, lockStaleMs, lockWaitMs, mirrorByIds, mutate, pathFor, storeFor, timelineLimit, withLiveChildren } = fields
  /** Compact list row; the board UI uses the full task document. */
  const summary = (task) => {
    const assignment = assignmentOf(task)
    const live = withLiveChildren(task)
    const route = routeOf(task.route)
    return {
      id: task.id,
      chatId: chatOf(task),
      title: task.title,
      // The projection, never the stored value: a reader of a pre-merge row sees the
      // state the board means, and the file keeps the bytes it had.
      status: displayStatus(task.status),
      role: assignment.role,
      preset: assignment.preset,
      inline: assignment.inline,
      priority: task.priority,
      class: classOf(task.class),
      ...(CHANGE_CLASSES.includes(task.changeClass) ? { changeClass: task.changeClass } : {}),
      ...(typeof task.baseCommit === 'string' && task.baseCommit !== '' ? { baseCommit: task.baseCommit } : {}),
      ...(task.severity === undefined ? {} : { severity: task.severity }),
      ...(task.classBy === undefined ? {} : { classBy: task.classBy }),
      ...(task.checkpoint === undefined ? {} : { checkpoint: task.checkpoint }),
      ...(task.break === undefined ? {} : { break: task.break }),
      // The route last measured from the child's request header; absent on a row that never
      // had one, which the panel draws as "not measured" rather than as a guess.
      ...(route === null ? {} : { route }),
      owner: task.owner?.label ?? null,
      reason: typeof task.reason === 'string' && task.reason !== '' ? task.reason : null,
      childSessionIds: task.childSessionIds ?? [],
      children: live.children,
      runningChildSessionIds: live.runningChildSessionIds,
      revision: task.revision,
      updatedAt: task.updatedAt,
    }
  }

  /**
   * Does the RUNTIME prove it holds no such child?
   *
   * `false` means "not proven", never "alive": a composition without the liveness hook keeps
   * the old fail-closed rules, and a runtime that cannot answer is not asked twice.
   */
  const runtimeGone = (childId) => {
    if (typeof hooks.childLiveness !== 'function') return false
    try {
      return hooks.childLiveness(childId) === 'gone'
    } catch {
      return false
    }
  }

  /** Settle `active` rows whose children have finished or disappeared, and mirror what it changed. */
  const reconcileBoard = (cwd) => {
    const out = mutate(cwd, (board) => {
      const result = reconcileTasks(board, timelineLimit, { gone: runtimeGone })
      // THE ROLE ROW IS THE LEASE, NOT A HISTORY NOTE. `reconcileTasks` settles the TASK; the
      // row that leased the dead child keeps `currentTaskId` and reads as a busy socket to the
      // next delegation, so the same load releases it with the same runtime proof.
      const released = releaseGoneAgents(board, runtimeGone)
      return { changed: result.fixed > 0 || released.length > 0, value: { ok: true, ...result, released } }
    })
    if (out?.ok === true && Array.isArray(out.ids) && out.ids.length > 0) mirrorByIds(cwd, out.ids)
    return out
  }

  /**
   * THE JOURNAL RESTORE. The journal is durable and the board is its view, so a TASK the journal
   * still holds open while the board has no row is brought back on the load pass (CT-RESTORE in
   * docs/ARCHITECTURE.md). `hooks.journalTasks` lists the journal's TASK summaries and
   * `hooks.journalTask` reads the fields of one; the board WRITES nothing back to the journal.
   *
   * ONLY MISSING ROWS ARE ADDED, in ONE mutate under the board lock: a row the board already has
   * is neither overwritten nor resurrected when the journal later says done/cancelled, a TASK
   * with no `boardId` never had a board row, and done/cancelled TASKs are closed by their own
   * status. The full record of each missing row is read BEFORE the lock (the journal read is
   * async and the board lock must not be held across it); inside the lock the presence check is
   * repeated, so two processes restoring the same workspace add the row once.
   *
   * NOTHING TO RESTORE WRITES NOTHING: an empty board stays absent and a second load over a
   * restored board takes no lock at all.
   */
  const restoredPaths = new Map()
  const restoreOnLoad = (cwd) => {
    let path
    try {
      path = pathFor(cwd)
    } catch {
      return undefined
    }
    const pending = restoredPaths.get(path)
    if (pending !== undefined) return pending
    const run = async () => {
      let rows = []
      try {
        const listed = await hooks.journalTasks?.(cwd)
        rows = Array.isArray(listed) ? listed : []
      } catch (error) {
        logger?.warn?.(`taskboard: could not read the project journal for ${path}: ${error instanceof Error ? error.message : String(error)}`)
        return { restored: 0 }
      }
      const candidates = rows.filter((row) => typeof row?.boardId === 'string' && row.boardId !== '' && RESTORABLE_STATUSES.includes(row.status))
      if (candidates.length === 0) return { restored: 0 }
      const present = new Set(readBoard(path).tasks.map((task) => task?.id))
      const missing = candidates.filter((row) => !present.has(row.boardId))
      if (missing.length === 0) return { restored: 0 }
      const records = []
      for (const row of missing) {
        const record = await hooks.journalTask?.(cwd, row.id)
        // A record read after the board key moved is not the row that was listed.
        if (record === null || record === undefined || record.frontmatter?.boardId !== row.boardId) continue
        records.push(record)
      }
      if (records.length === 0) return { restored: 0 }
      const result = mutate(cwd, (board) => {
        const known = new Set(board.tasks.map((task) => task?.id))
        let added = 0
        for (const record of records) {
          const task = restoredTask(record)
          if (task.id === '' || known.has(task.id)) continue
          known.add(task.id)
          board.tasks.push(task)
          added += 1
        }
        return { changed: added > 0, value: { restored: added } }
      })
      const restored = Number.isSafeInteger(result?.restored) ? result.restored : 0
      if (restored > 0) logger?.info?.(`taskboard: restored ${restored} open task row(s) from the project journal into ${path}`)
      return { restored }
    }
    const promise = run().catch((error) => {
      logger?.warn?.(`taskboard: the journal restore of ${path} failed: ${error instanceof Error ? error.message : String(error)}`)
      return { restored: 0 }
    })
    restoredPaths.set(path, promise)
    return promise
  }

  /**
   * THE LOAD-TIME SWEEP. A board is swept once per process: the first read of a workspace
   * records the children a restart left behind (the child's `subagent/end` never arrived in
   * THIS process) and moves a row to review only with a recorded completed end and message.
   * Once per process and path, because a read that writes on every call would turn the panel's
   * polling into a write loop; a refusal is logged and the board is left exactly as it was.
   */
  const swept = new Set()
  // A read is a trigger only for work the RUNTIME proves gone. Taking the board lock and
  // invalidating the cache on every read turned each panel poll into a disk reload of the whole
  // journal; the cheap cached check below is the same proof without that cost.
  const triggerNeeded = (cwd) => {
    let board
    try {
      board = readBoard(pathFor(cwd))
    } catch {
      return true
    }
    for (const task of Array.isArray(board.tasks) ? board.tasks : []) {
      if (displayStatus(task?.status) !== 'active') continue
      const linked = Array.isArray(task.childSessionIds) ? task.childSessionIds : []
      if (linked.some((id) => typeof id === 'string' && id !== '' && runtimeGone(id))) return true
    }
    for (const agent of Array.isArray(board.agents) ? board.agents : []) {
      if (agent === null || typeof agent !== 'object') continue
      const sessionId = typeof agent.sessionId === 'string' ? agent.sessionId : ''
      if (sessionId === '') continue
      const taskId = typeof agent.currentTaskId === 'string' ? agent.currentTaskId : ''
      if (agent.status === 'active' || taskId !== '') {
        if (runtimeGone(sessionId)) return true
      }
    }
    return false
  }
  const sweepOnLoad = (cwd) => {
    let path
    try {
      path = pathFor(cwd)
    } catch {
      return
    }
    if (swept.has(path)) {
      // A read is a trigger: a child that disappeared after the load pass must not leave its task active.
      try {
        if (triggerNeeded(cwd)) reconcileBoard(cwd)
      } catch (error) { logger?.warn?.(`taskboard: the trigger reconcile of ${path} failed: ${error instanceof Error ? error.message : String(error)}`) }
      return
    }
    swept.add(path)
    // THE DERIVED FILES ARE REBUILT FROM THE JOURNAL ON LOAD (C1 F1/F2). A process killed in the
    // old timer window, or an export skipped past the size threshold, leaves the export and the
    // panel projection behind the journal; the next reader must not inherit that. The rebuild
    // runs under the board lock, and a damaged/unchained journal is left alone so the last
    // readable board is never overwritten by a short one.
    try {
      withBoardLock(path, () => {
        const store = storeFor(path)
        const state = store.load()
        if (state.board === null || state.source === 'empty' || state.damaged || state.chainOk === false) return
        store.writeExport(state.board)
        writeRowsNow(path, state.board)
      }, { waitMs: lockWaitMs, staleMs: lockStaleMs })
    } catch (error) {
      logger?.warn?.('taskboard: the load-time rebuild of the derived files for ' + path + ' failed: ' + (error instanceof Error ? error.message : String(error)))
    }
    try {
      reconcileBoard(cwd)
      // The restore and the register check ride the same once-per-process load: together they
      // heal a board that lost rows and a TASK whose last write never reached the journal.
      restoreOnLoad(cwd)
      hooks.onLoad?.(cwd)
    } catch (error) {
      logger?.warn?.(`taskboard: the load-time sweep of ${path} failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  return { reconcileBoard, restoreOnLoad, restoredPaths, runtimeGone, summary, sweepOnLoad, swept }
}
