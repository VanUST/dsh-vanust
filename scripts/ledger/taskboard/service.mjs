import { setStoreLogger, storeFor } from './lib/store.mjs'
import { CHANGE_CLASSES, REVIEW_BATCH_MAX, REVIEW_BATCH_MIN, TASK_CLASSES, TASK_SEVERITIES, TASK_UPDATE_FIELDS, VERIFICATION_LEVELS, now, workingDir } from './lib/model.mjs'
import { closeRefusal, validWaiver, waiverRefusal } from './lib/rules.mjs'
import { INITIAL_STATUSES } from './lib/transitions.mjs'
import { readBoard, writeBoard } from './lib/disk.mjs'
import { hashOfFile } from './lib/workspace.mjs'
import { createHash } from 'node:crypto'
import { shellAreaOwner, shellFilesForTask } from './lib/shell.mjs'
import { reconcileTasks, releaseGoneAgents } from './lib/maintenance.mjs'
import { createStorage } from './lib/service-storage.mjs'
import { createChildren } from './lib/service-children.mjs'
import { createCloseOps } from './lib/service-close.mjs'
import { createRestore } from './lib/service-restore.mjs'
import { createReads } from './lib/service-reads.mjs'
import { createWrites } from './lib/service-writes.mjs'
import { createLifecycle } from './lib/service-lifecycle.mjs'
import { createCloseMethods } from './lib/service-close-methods.mjs'
import { createOwner } from './lib/service-owner.mjs'
import { createApplyRuntime } from './lib/runtime.mjs'
import { createApplyState } from './lib/state.mjs'
import { runRepairRefs } from './repair-refs.mjs'

/**
 * A board read through the store: snapshot plus journal tail. The export is DERIVED and may lag,
 * so it never decides the row a close verifies or the row a caller reads; a workspace with
 * neither snapshot nor journal still reads its export exactly as before (store.mjs readExport).
 *
 * @param path - Absolute ledger path.
 * @returns The folded board.
 */

/**
 * Build the ledger service.
 *
 * @param config - Raw plugin config.
 * @param logger - Cordis logger, for the one warning the service emits.
 * @returns The service placed on `ctx.taskboard`.
 */
function createService(config, logger, hooks = {}) {
  setStoreLogger(logger)
  const storage = createStorage({ config, logger, now, hooks, storeFor })
  const { chatOf, childLinks, file, frameOf, linksFile, lockStaleMs, lockWaitMs, maxRows, maxTasks, mirrorByIds, mirrorTasks, mutate, normalizeLinkEntry, otherChat, pathFor, readLinks, staleAfterMs, timelineLimit, writable, writeLinks } = storage
  const children = createChildren({ hooks })
  const { interruptChildren, leaseOf, liveSession, markChildren, sessionStartedAtOf, withLiveChildren } = children
  const restore = createRestore({ chatOf, file, hooks, logger, lockStaleMs, lockWaitMs, mirrorByIds, mutate, pathFor, storeFor, timelineLimit, withLiveChildren })
  const { reconcileBoard, restoreOnLoad, restoredPaths, runtimeGone, summary, sweepOnLoad, swept } = restore
  const closeOps = createCloseOps({ chatOf, hooks, interruptChildren, markChildren, summary, timelineLimit, writable })
  const { batchIds, cancelOne, closeOne, perTaskResults } = closeOps
  const readsService = createReads({ chatOf, file, logger, mutate, pathFor, restoredPaths, sessionStartedAtOf, staleAfterMs, summary, sweepOnLoad, withLiveChildren })
  const writesService = createWrites({ chatOf, file, hooks, maxRows, maxTasks, mutate, otherChat, pathFor, timelineLimit, writable })
  const lifecycleService = createLifecycle({ chatOf, childLinks, hooks, interruptChildren, markChildren, mirrorTasks, mutate, otherChat, reconcileBoard, sessionStartedAtOf, timelineLimit, writable, writeLinks })
  const closeService = createCloseMethods({ batchIds, cancelOne, closeOne, file, frameOf, hooks, logger, interruptChildren, markChildren, mirrorByIds, mirrorTasks, mutate, otherChat, pathFor, perTaskResults, storeFor, summary, timelineLimit, writable })
  const ownerService = createOwner({ chatOf, childLinks, closeOne, file, hooks, logger, mutate, otherChat, pathFor, summary, timelineLimit, writable, writeLinks })
  return {
    ...readsService, ...writesService, ...lifecycleService, ...closeService, ...ownerService,
    /** Measure the actual worktree difference of one task by the existing scope mechanism. */
    measureReview(cwd, task) {
      if (task === null || typeof task !== 'object') return { ok: false, code: 'review_task_required' }
      const measured = typeof hooks.classifyChange === 'function' ? hooks.classifyChange(task, cwd) : undefined
      if (measured === undefined || measured === null || !Array.isArray(measured.files)) return { ok: false, code: 'review_measure_unavailable' }
      const changed = measured.files.map((path) => ({ path, version: hashOfFile(cwd, path) })).filter((row) => row.path !== '')
      const baseCommit = typeof measured.baseCommit === 'string' && measured.baseCommit !== '' ? measured.baseCommit : (typeof task.baseCommit === 'string' ? task.baseCommit : null)
      if (baseCommit === null) return { ok: false, code: 'review_base_required' }
      const scopeHash = createHash('sha256').update(JSON.stringify(Array.isArray(task.scope) ? task.scope : [])).digest('hex')
      const diffHash = createHash('sha256').update(JSON.stringify(changed)).digest('hex')
      return { ok: true, changed, baseCommit, scopeHash, diffHash }
    },
    /** Record one architect review/reply through the mounted project-state journal. */
    recordReview(cwd, event) {
      if (typeof hooks.recordReview === 'function') return hooks.recordReview(cwd, event)
      return { ok: false, code: 'review_journal_unavailable' }
    },
  }
}

// Bind the close, evidence and locking hooks without registering any harness tools.
export function bindBoard(ctx, config) {
  const runtime = createApplyRuntime({ ctx, logger: ctx.logger })
  const state = createApplyState({ createService, ctx, config, logger: ctx.logger, coreOf: runtime.coreOf, flushViews: runtime.flushViews, mirrorCheck: runtime.mirrorCheck, mirrorQueue: runtime.mirrorQueue, mirrorResults: runtime.mirrorResults, rootOf: runtime.rootOf, scheduleMirror: runtime.scheduleMirror })
  return { ...state, rootOf: runtime.rootOf }
}

export { workingDir, VERIFICATION_LEVELS, REVIEW_BATCH_MIN, REVIEW_BATCH_MAX, TASK_UPDATE_FIELDS, CHANGE_CLASSES, TASK_CLASSES, TASK_SEVERITIES, closeRefusal, validWaiver, waiverRefusal, INITIAL_STATUSES, shellAreaOwner, shellFilesForTask, reconcileTasks, releaseGoneAgents }
export { createService, readBoard, writeBoard }
export { MUTATING_OPS, storeFor } from './lib/store.mjs'
if (process.argv[1] !== undefined && process.argv[1] === import.meta.filename) process.exit(runRepairRefs({ createService, readBoard, argv: process.argv.slice(2) }))
