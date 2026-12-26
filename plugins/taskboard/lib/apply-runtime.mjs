import { mirrorTask, registerStatus } from '../mirror.mjs'
import { resolve } from 'node:path'
import { now } from './model.mjs'

export function createApplyRuntime(fields) {
  const { ctx, logger } = fields
  const rootOf = (sessionId) => {
    if (typeof sessionId !== 'string' || sessionId === '') return ''
    let id = sessionId
    for (let hop = 0; hop < 8; hop += 1) {
      const parent = ctx.get('agents')?.get(id)?.session?.header?.parentSession
      if (typeof parent !== 'string' || parent === '') break
      id = parent
    }
    return id
  }
  // THE PROJECT STATE CORE IS OPTIONAL. When `ccProjectState` is mounted, every created or
  // updated task is mirrored into `state/task/` (found again by `boardId`), the requirement
  // gate is enforced, and the projections are regenerated. Without the core the taskboard
  // keeps its old behaviour (the proof scripts exercise that path).
  /**
   * VIEW REBUILDS COALESCE.
   *
   * A rebuild regenerates every projection under `state/views/` and hashes each one: 513 ms on
   * the 941-file state of ~/tasks/autolabel_pipeline (2026-11-27), and the plugin ran one after
   * EVERY mirrored task, so ten closes paid ten rebuilds for the same bytes. A task write now
   * marks the workspace dirty and at most ONE rebuild is scheduled per `VIEW_REBUILD_MS`; the
   * timer is unref'd, so it never keeps the process alive. `flushMirror(cwd, {views: true})`
   * (the default, and what the plugin tests drain with) still rebuilds immediately, so a caller
   * that asks for fresh projections gets them; the model tools pass `views: false` because a
   * few seconds of staleness is what the panel's 5 s poll already tolerates.
   */
  const VIEW_REBUILD_MS = 3000
  const viewRebuilds = new Map()
  const rebuildNow = async (core, cwd) => {
    const entry = viewRebuilds.get(cwd)
    if (entry !== undefined) {
      entry.dirty = false
      entry.lastAt = Date.now()
      if (entry.timer !== null) {
        clearTimeout(entry.timer)
        entry.timer = null
      }
    }
    try {
      const state = typeof core.open === 'function' ? core.open(cwd) : core
      if (state !== null && state !== undefined && typeof state.regenerateViews === 'function') await state.regenerateViews()
    } catch (error) {
      ctx.logger?.warn?.(`taskboard: could not regenerate views: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  /**
   * Mark the projections stale; at most one rebuild per window, trailing.
   *
   * @param core - The state core.
   * @param cwd - Workspace root.
   * @param id - The task whose mirror asked for it, for the log line only.
   */
  const scheduleViews = (core, cwd, id) => {
    let entry = viewRebuilds.get(cwd)
    if (entry === undefined) {
      entry = { dirty: false, lastAt: 0, timer: null }
      viewRebuilds.set(cwd, entry)
    }
    entry.dirty = true
    if (entry.timer !== null) return entry.timer
    const wait = Math.max(0, entry.lastAt + VIEW_REBUILD_MS - Date.now())
    if (wait === 0) {
      const run = rebuildNow(core, cwd)
      entry.timer = null
      return run
    }
    entry.timer = setTimeout(() => {
      entry.timer = null
      rebuildNow(core, cwd).catch(() => {})
    }, wait)
    if (typeof entry.timer.unref === 'function') entry.timer.unref()
    ctx.logger?.info?.(`taskboard: views of ${id} rebuild after ${wait} ms`)
    return undefined
  }
  /** Rebuild the projections of one workspace now if a task write left them stale. */
  const flushViews = async (cwd) => {
    const entry = viewRebuilds.get(cwd)
    const core = coreOf()
    if (entry === undefined || entry.dirty !== true || core === undefined || core === null) return
    await rebuildNow(core, cwd)
  }

  const mirrorQueue = new Map()
  const mirrorResults = new Map()
  const coreOf = () => {
    try {
      return ctx.get?.('ccProjectState')
    } catch {
      return undefined
    }
  }
  /**
   * A MIRROR FAILURE IS RETRIED. The register write can fail for a reason that goes away on
   * its own - the state file is being replaced, another process holds its CAS revision, the
   * view regeneration was mid-flight - and the old code answered with one `warn` line, so the
   * board and the register diverged until someone noticed (§4.7 of the review: "the panel
   * shows an old status"). Each attempt waits longer than the last; the failure is reported
   * only after the last one, and `flushMirror` still resolves when the queue drains.
   */
  const MIRROR_ATTEMPTS = 4
  const MIRROR_BACKOFF_MS = 250
  /** Refusals the register makes on PURPOSE: every retry gets the same answer. */
  const PERMANENT_MIRROR_REFUSALS = new Set(['req_required'])
  const delay = (ms) => new Promise((done) => {
    const timer = setTimeout(done, ms)
    if (typeof timer.unref === 'function') timer.unref()
  })
  const mirrorOnce = async (core, cwd, task) => {
    try {
      return await mirrorTask(core, { cwd, task })
    } catch (error) {
      return { ok: false, code: 'mirror_failed', message: error instanceof Error ? error.message : String(error) }
    }
  }
  const scheduleMirror = (cwd, task) => {
    const core = coreOf()
    if (core === undefined || core === null || task === undefined || task === null) return undefined
    const run = async () => {
      let result
      for (let attempt = 1; attempt <= MIRROR_ATTEMPTS; attempt += 1) {
        result = await mirrorOnce(core, cwd, task)
        if (result?.ok !== false) break
        if (PERMANENT_MIRROR_REFUSALS.has(result.code)) break
        if (attempt < MIRROR_ATTEMPTS) await delay(MIRROR_BACKOFF_MS * 2 ** (attempt - 1))
      }
      mirrorResults.set(cwd, result)
      if (result?.ok === false) {
        ctx.logger?.warn?.(`taskboard: TASK mirror for ${task.id} failed after ${MIRROR_ATTEMPTS} attempt(s): ${result.code ?? 'unknown'} ${result.message ?? ''}`.trim())
        return result
      }
      // NOT awaited: the mirror is done, and the projections of a burst of writes rebuild once.
      scheduleViews(core, cwd, task.id)
      return result
    }
    const previous = mirrorQueue.get(cwd) ?? Promise.resolve()
    mirrorQueue.set(cwd, previous.then(run, run))
    return mirrorQueue.get(cwd)
  }

  /**
   * THE STARTUP CHECK OF THE REGISTER. The retry above heals a write that failed; this heals
   * a row that failed while the process was not running (a crash between the board write and
   * the mirror, or a mirror that ran in a process that then died). It compares the board's
   * status with its TASK row by `boardId` and re-mirrors only the rows that disagree, once
   * per process and workspace, on the first board read.
   *
   * @returns `{checked, repaired}`, or `{checked: 0, repaired: 0, skipped}` when the core or
   *   its task listing is unavailable.
   */
  const mirrorCheck = async (cwd) => {
    const core = coreOf()
    if (core === undefined || core === null) return { checked: 0, repaired: 0, skipped: 'no-core' }
    const state = typeof core.open === 'function' ? core.open(cwd) : core
    if (state === null || state === undefined || typeof state.list !== 'function') return { checked: 0, repaired: 0, skipped: 'no-state' }
    let rows = []
    try {
      const listed = await state.list('task')
      rows = Array.isArray(listed?.rows) ? listed.rows : []
    } catch (error) {
      return { checked: 0, repaired: 0, skipped: 'unreadable' }
    }
    const byBoard = new Map()
    for (const row of rows) {
      if (typeof row?.boardId === 'string' && row.boardId !== '') byBoard.set(row.boardId, row)
    }
    let checked = 0
    let repaired = 0
    for (const row of service.list(cwd, { all: true })) {
      const register = byBoard.get(row.id)
      if (register === undefined) continue
      checked += 1
      if (register.status === registerStatus(row.status)) continue
      const task = service.get(cwd, row.id)
      if (task === undefined) continue
      await scheduleMirror(cwd, task)
      repaired += 1
    }
    if (repaired > 0) ctx.logger?.info?.(`taskboard: the startup register check re-mirrored ${repaired} of ${checked} task row(s)`)
    return { checked, repaired }
  }
  return { MIRROR_ATTEMPTS, MIRROR_BACKOFF_MS, PERMANENT_MIRROR_REFUSALS, VIEW_REBUILD_MS, coreOf, delay, flushViews, mirrorCheck, mirrorOnce, mirrorQueue, mirrorResults, rebuildNow, rootOf, scheduleMirror, scheduleViews, viewRebuilds }
}
