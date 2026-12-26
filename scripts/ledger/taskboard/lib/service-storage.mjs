import { isAbsolute, resolve, join, dirname } from 'node:path'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { SNAPSHOT_EVERY } from './store.mjs'
import { BOARD_VERSION } from './model.mjs'
import { NO_ROW_LIMIT } from './workspace.mjs'
import { STALE_AFTER_MS } from './shell.mjs'
import { LOCK_STALE_MS, LOCK_WAIT_MS, readBoard, withBoardLock } from './disk.mjs'
import { trackBoard } from './track.mjs'
import { writeRowsNow } from './maintenance.mjs'

export function createStorage(fields) {
  const { config, logger, now, hooks, storeFor } = fields
  const file = typeof config.file === 'string' && config.file !== '' ? config.file : '.dsh/taskboard.json'
  // `maxTasks` keeps its name and its default (200) but counts tasks that can still be
  // ACTED ON; `maxRows` bounds the file itself when a workspace asks for that.
  //
  // `0` is UNLIMITED for both, and it has to be spelled `0` for maxTasks: a workspace that
  // does not want a cap on work in flight says so explicitly, while every other unusable
  // value (a negative, a string, `null`, a missing key) still falls back to 200. For maxRows
  // the default IS no limit: the shipped cap fired without the owner's decision and refused
  // new work at 1000 rows, so a missing key now means unlimited and only an explicit positive
  // integer bounds the file.
  const maxTasks = config.maxTasks === 0
    ? Number.POSITIVE_INFINITY
    : (Number.isSafeInteger(config.maxTasks) && config.maxTasks > 0 ? config.maxTasks : 200)
  const maxRows = Number.isSafeInteger(config.maxRows) && config.maxRows > 0 ? config.maxRows : NO_ROW_LIMIT
  const timelineLimit = Number.isSafeInteger(config.timelineLimit) && config.timelineLimit > 0 ? config.timelineLimit : 120
  const staleAfterMs = Number.isSafeInteger(config.staleAfterMs) && config.staleAfterMs > 0 ? config.staleAfterMs : STALE_AFTER_MS
  // The cross-process lock: a writer WAITS for another process for `lockWaitMs`, and a lock
  // directory older than `lockStaleMs` belongs to a process that died holding it.
  const lockWaitMs = Number.isSafeInteger(config.lockWaitMs) && config.lockWaitMs >= 0 ? config.lockWaitMs : LOCK_WAIT_MS
  const lockStaleMs = Number.isSafeInteger(config.lockStaleMs) && config.lockStaleMs > 0 ? config.lockStaleMs : LOCK_STALE_MS
  const linksFile = typeof config.linksFile === 'string' && config.linksFile !== '' ? config.linksFile : join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'taskboard-child-links.json')
  /** Persisted child -> task/workspace links survive a Host or plugin reload. */
  const readLinks = () => {
    if (!existsSync(linksFile)) return {}
    try {
      const value = JSON.parse(readFileSync(linksFile, 'utf8'))
      return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
    } catch (error) {
      logger?.warn?.(`taskboard: could not read child links ${linksFile}: ${error.message}`)
      return {}
    }
  }
  const writeLinks = (map) => {
    try {
      mkdirSync(dirname(linksFile), { recursive: true })
      const temp = `${linksFile}.${process.pid}.tmp`
      writeFileSync(temp, `${JSON.stringify(Object.fromEntries(map), null, 2)}\n`)
      renameSync(temp, linksFile)
    } catch (error) {
      logger?.warn?.(`taskboard: could not write child links ${linksFile}: ${error.message}`)
    }
  }
  const normalizeLinkEntry = (value) => {
    if (Array.isArray(value)) return value.filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.cwd === 'string' && typeof entry.id === 'string')
    return value !== null && typeof value === 'object' && typeof value.cwd === 'string' && typeof value.id === 'string' ? [value] : []
  }
  const childLinks = new Map(Object.entries(readLinks()).map(([childId, value]) => [childId, normalizeLinkEntry(value)]))

  /** Absolute ledger path for a session directory. */
  const pathFor = (cwd) => isAbsolute(file) ? file : resolve(cwd, file)

  /**
   * Read one board, run a synchronous operation, and write it atomically when the operation
   * reports a change.
   *
   * THE READ AND THE WRITE SIT INSIDE ONE LOCK. Serializing only the write keeps a second
   * process's read-then-write pair intact, and that pair is what loses rows: two servers on
   * one workspace each read the whole board, each add a row, and the later rename drops the
   * earlier row. With the
   * lock around both, the second process reads what the first one wrote.
   */
  /**
   * ONE READ AND ONE WRITE PER TOP-LEVEL CALL.
   *
   * `mutate` is reentrant for the SAME board. A batch opens one frame and then calls the very
   * service methods the single tools call (`create`/`update`/`note`/`close`/`cancel`); each of
   * those would otherwise take the lock, read the board again and append its own journal event.
   * A nested call runs against the open frame's board and marks the frame dirty; only the
   * outermost frame appends one event and writes the files. The gates are NOT re-implemented
   * here: the nested calls are the same functions the single tools run, so a batch refuses
   * exactly what a single call refuses (2026-11-27).
   */
  let openFrame = null
  const mutate = (cwd, operation) => {
    const path = pathFor(cwd)
    if (openFrame !== null && openFrame.path === path) {
      const nested = operation(openFrame.tracker.view)
      if (nested?.changed === true) openFrame.changed = true
      return nested?.value ?? nested
    }
    return withBoardLock(path, () => {
      const store = storeFor(path)
      // An old workspace: the export becomes the snapshot and one genesis event, and the export
      // file itself is not rewritten (lib/store.mjs migrate()).
      store.migrate()
      const board = readBoard(path)
      // THE LOADED BOARD IS PRIVATE FROM HERE. The cache serves reads; this operation changes the
      // board in place, and a write that throws after the change must not leave the changed board
      // cached for the next operation. adopt() re-caches on success.
      store.forget()
      const before = board.revision
      const tracker = trackBoard(board)
      const frame = { path, tracker, changed: false }
      openFrame = frame
      let result
      try {
        result = operation(tracker.view)
      } finally {
        openFrame = null
      }
      // B3: EVERY ROW THE VIEW TOUCHED IS A WRITE, even when the operation returns a refusal or
      // omits `changed`. A refused update could still have assigned a field before the refusal;
      // that row was then cached but never recorded, and its next close answered
      // TASK_JOURNAL_MISMATCH. The tracker sees every assignment through the proxy, so its
      // delta, not only the callback's word, decides whether the journal gets a record.
      const delta = tracker.delta(board)
      const changed = frame.changed || board.revision !== before || result?.changed === true
        || delta.rows.length > 0 || delta.removed.length > 0 || delta.agents !== undefined || delta.order !== undefined
      if (changed) {
        board.revision = before + 1
        // THE FIRST CHANGE OF A FRESH BOARD IS ITS GENESIS. Without it the journal alone cannot
        // rebuild the board: a genesis is what replayAll folds from, and a fresh board has no
        // export to migrate from. An OLD journal without a genesis is not a fresh board: it is
        // left as it is (read through its snapshot or its export), never rewritten with a genesis
        // that would claim the export's rows as confirmed.
        const fresh = !existsSync(store.paths.events) || statSync(store.paths.events).size === 0
        store.append({
          at: now(),
          op: fresh ? 'genesis' : 'update',
          ...(fresh ? { version: BOARD_VERSION } : {}),
          revision: board.revision,
          rows: delta.rows,
          removed: delta.removed,
          ...(delta.agents === undefined ? {} : { agents: delta.agents }),
          ...(delta.order === undefined ? {} : { order: delta.order }),
        })
        // THE DERIVED FILES ARE WRITTEN AFTER EVERY CONFIRMED RECORD. Skipping the export past a
        // size threshold (C1 F1) let a row be confirmed in the journal and absent from
        // `.dsh/taskboard.json`, which the case gate reads. The snapshot keeps its event
        // threshold (it is the journal's own base, not a reader's file); the export and the
        // panel projection are rebuilt here on every write.
        const due = store.tailLength() >= SNAPSHOT_EVERY
        // A lost journal starts a new one with this write; the old snapshot covered records that
        // no longer exist, so it must be replaced or the next cold load would find its offset
        // beyond the new journal.
        if (due || fresh || !store.hasSnapshot()) store.writeSnapshot(board)
        store.writeExport(board)
        store.adopt(board)
        // The panel's projection, synchronously: a kill after this write cannot leave a row the
        // journal holds outside the file the panel draws (C1 F2). A projection write that fails
        // is reported, never turned into a refused write the journal already accepted.
        try {
          writeRowsNow(path, board)
        } catch (error) {
          logger?.warn?.(`taskboard: could not write the panel projection beside ${path}: ${error instanceof Error ? error.message : String(error)}`)
        }
      } else {
        // A read-only mutate (the trigger reconcile that found nothing to change) must not drop
        // the warm board cache: without this every following read re-parses the snapshot and
        // journal tail from disk just because a read happened to take the lock.
        store.adopt(board)
      }
      return result?.value ?? result
    }, { waitMs: lockWaitMs, staleMs: lockStaleMs })
  }

  /**
   * Mirror the tasks a lifecycle action just changed. `create`/`update`/`linkChild` already
   * mirror their row; `close`, `cancel`, `pause`, `resume`, `childEnded` and `reconcile` are
   * separate write points and used to leave the register behind (measured: TASK-238/239 read
   * `review` while the board said `done`). A batch reads the changed ids back once.
   */
  const mirrorTasks = (cwd, tasks) => {
    for (const task of Array.isArray(tasks) ? tasks : []) {
      if (task === undefined || task === null) continue
      hooks.mirror?.(cwd, task)
    }
  }
  const mirrorByIds = (cwd, ids) => {
    if (!Array.isArray(ids) || ids.length === 0) return
    const board = readBoard(pathFor(cwd))
    mirrorTasks(cwd, ids.map((id) => board.tasks.find((task) => task.id === id)).filter((task) => task !== undefined))
  }

  /**
   * The chat a task belongs to: the root session recorded at creation, or - for a row
   * written before chats had boards - the session that created it. A row with neither
   * is workspace history that no chat owns.
   */
  const chatOf = (task) => {
    if (typeof task?.chatId === 'string' && task.chatId !== '') return task.chatId
    return typeof task?.parentSessionId === 'string' && task.parentSessionId !== '' ? task.parentSessionId : null
  }

  /**
   * Whether a caller may write a task. An empty chatId is the unscoped path (a child
   * settling, a link the orchestrator makes without a session), the human owns the whole
   * board including rows no chat claims, and an agent owns exactly the chat it works in.
   *
   * `scope: 'workspace'` is the deliberate exception: a ROOT agent may write a task another
   * chat created, because there is ONE ledger per workspace and a chat board is a view of
   * it. Measured 2026-11-12: the orchestrator could READ an old canvas task from another
   * chat and every write on it was refused with `other_chat`, so the directive that task
   * needed could not be attached to the task that owns it. The scope is never inferred from
   * the task - the caller asks for it, the tool layer refuses it for a child session, and
   * the timeline records which chat the write came from.
   */
  const writable = (task, chatId, actor, scope) => {
    if (chatId === '' || actor === 'human') return true
    if (scope === 'workspace') return true
    const owner = chatOf(task)
    return owner !== null && owner === chatId
  }
  const otherChat = (task) => ({ value: { ok: false, code: 'other_chat', chatId: chatOf(task) } })
  const frameOf = (cwd) => (openFrame !== null && openFrame.path === pathFor(cwd) ? openFrame : null)

  return { chatOf, childLinks, file, frameOf, linksFile, lockStaleMs, lockWaitMs, maxRows, maxTasks, mirrorByIds, mirrorTasks, mutate, normalizeLinkEntry, otherChat, pathFor, readLinks, staleAfterMs, timelineLimit, writable, writeLinks }
}
