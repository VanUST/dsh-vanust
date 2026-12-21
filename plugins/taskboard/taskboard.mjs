/**
 * PURPOSE
 *   A workspace task ledger with the fields the subagent catalog never had:
 *   objective, scope, non-scope, acceptance, status, owner, results and a timeline.
 *   The ledger is one JSON file in the session workspace (`.dsh/taskboard.json`),
 *   so it survives a Host restart, travels with the checkout, and is readable by
 *   the browser through the existing `workspaceFiles` Remote. The model writes it
 *   through tools; the browser writes it through the `/taskboard` command; both go
 *   through the same service, so there is one schema and one compare-and-set rule.
 *
 *   A CHAT HAS ITS OWN BOARD. Every task records the chat it belongs to (`chatId`,
 *   the root session of its lineage), reads default to that chat, and a task created
 *   by a delegated child lands on the parent chat's board. The file still holds the
 *   whole workspace history: `task_list` with the workspace scope reads it on
 *   request, and the panel has an explicit toggle. Fresh chat, fresh board, nothing
 *   lost - the two requirements pull in opposite directions, and one file with a chat
 *   column satisfies both without a second store to drift.
 *
 * INPUTS
 *   Config (all optional):
 *     file     ledger path relative to the session workspace. Default `.dsh/taskboard.json`.
 *     maxTasks tasks that can still be acted on (open, active, paused, review, blocked).
 *              Default 200. Terminal rows (done, cancelled) do not count against it.
 *              `0` is UNLIMITED (explicitly: no work-in-flight cap at all); a negative,
 *              a string or a missing value keeps the 200 default.
 *     maxRows  hard row limit for the ledger file itself. NO DEFAULT: without this key the
 *              board has no row limit. A positive integer is a limit (a create past it is
 *              refused with `board_rows_full`), `0` is the explicit spelling of no limit, and
 *              nothing is ever evicted. A limit that fires without the owner asking for it
 *              stopped a real workspace at 1000 rows, which is why the default is "none".
 *     timelineLimit maximum timeline entries per task. Default 120.
 *     staleAfterMs  how old an untouched role row must be to report `stale`.
 *                   Default 86400000 (one day).
 *     lockWaitMs    how long a writer waits for another process's board lock before it
 *                   refuses by name. Default 10000.
 *     lockStaleMs   last-resort age at which an ownerless or unknown-host lock is taken over.
 *                   A lock whose recorded owner pid is gone is taken over at once. Default 30000.
 *
 * OUTPUTS
 *   A `taskboard` service (ctx.provide) used by the orchestrator's `delegate_task`
 *   and by these tools: task_create, task_get, task_list, task_update, task_note,
 *   task_link. A `/taskboard` command applies one JSON operation for the UI.
 *   No prompt section and no session event; the file is application state, not
 *   model history.
 * KEYWORDS
 *   tasks, taskboard, ledger, scope, non-scope, results, timeline, delegation
 * BEHAVIOUR ON EDGE CASES
 *   - A missing ledger is an empty board, not an error.
 *   - A malformed ledger fails the operation loudly; silently replacing it would
 *     lose the human's edits.
 *   - A write is temp-file + rename, so a crash cannot leave half a JSON document.
 *   - Every read-modify-write holds a directory lock next to the file (<file>.lock, created
 *     with mkdir, which is O_EXCL on the filesystem). The holder records {pid, host, at} inside
 *     it; a second process WAITS instead of overwriting the first process's rows, and a lock
 *     whose owner pid is provably gone is taken over at once (lockStaleMs is the last resort).
 *   - The export and the panel projection are derived: rebuilt from the journal after every
 *     confirmed write and on load, so a reader's file cannot lag behind the journal.
 *   - A stale `expectedRevision` returns `stale` with the current task; it never
 *     overwrites the newer value.
 *   - A child start/end with no linked task is ignored; the orchestrator can link
 *     it later with `task_link`.
 *   - Writes are serialized inside one process by the synchronous mutate() and across
 *     processes by the file lock; the file stays the authority for both.
 *   - Role rows are annotated when read, never rewritten by a read: `orphan: true` when
 *     the row's lastTaskId is no longer in the board, `stale: true` when it has not been
 *     touched for staleAfterMs. Both mean "nothing is running behind this role" - measured
 *     2026-10-30: a row read `active` for four days after its chat died, and the panel
 *     counted it as a subagent.
 *   - Removing a task clears agent rows that point at it through lastTaskId, not only
 *     those reachable through the removed task's childSessionIds (a delegation that
 *     registered its role but never linked the task was invisible to that cleanup).
 *   - A task created by a delegated child belongs to the parent chat: `chatId` is the
 *     root of the session lineage (`parentSession`), found by walking the live agents,
 *     so a child's rows land on the board the human is looking at.
 *   - A task with no chat at all (legacy row, hand-written ledger) is visible in the
 *     workspace scope and writable only by the human. No chat can claim it, so no agent
 *     rewrites history it cannot see.
 *   - A write from another chat is refused with `other_chat` rather than landing on a
 *     board the caller cannot read; `task_get` still reads any task by id, because
 *     knowing the id is the reason to look. A ROOT agent may widen a note or an edit to
 *     another chat's task on purpose with `scope: 'workspace'` - one ledger per workspace,
 *     a chat board is a view of it - and the timeline records which chat the write came
 *     from. A child session cannot widen.
 *   - ONE CHILD SERVES ONE TASK. `linkChild` transfers the lease: every other task loses
 *     the id, its child row becomes `moved`, and the transfer is on that task's timeline.
 *     The role row keeps `currentTaskId`; `interruptChildren` stops a child only when THIS
 *     task holds its lease and reports the ones it left alone as `skipped`. Measured
 *     2026-11-12: two tasks listed one child, and closing the first stopped the work the
 *     second had been given.
 *   - A task is BORN OPEN (or blocked with a reason): `create` refuses any other starting
 *     status with `initial_status`, so `done` cannot be minted without an acceptance.
 *   - `task_cancel` is a lifecycle action, not a transition: it interrupts the children and
 *     then writes `cancelled`, which is the only door for a paused task and for a task that
 *     still has children (the transition table refuses a bare edit into those states).
 *   - `task_close` needs the result summary somebody wrote before it accepts; a linked child
 *     settling still moves the task to review, but "the child finished" is not an acceptance.
 *   - The command path (`/taskboard`, the human's panel) is a COMPARE-AND-SET like the tools:
 *     every mutating op needs the `expectedRevision` it read (`needs_revision` otherwise,
 *     `stale` when it moved). The model tools carry the revision in their schema; agents use
 *     the tools, the client uses the command.
 *   - The lifecycle is enforced HERE, in one function (`transitionRefusal`), because the
 *     model tools and the human's panel reach the same service. `open -> active` needs a
 *     specialist role AND an owner, or `inline: true` (`needs_role_or_inline`); `-> review`
 *     needs a result summary (`needs_result`) and one evidence item (`needs_evidence`);
 *     `-> blocked` needs a reason (`needs_reason`); paused and done are lifecycle tools
 *     (`use_pause`, `use_close`) and leaving paused is `use_resume`; done and cancelled are
 *     terminal (`terminal`); `task_close` accepts only a task in review (`needs_review`).
 *     A refusal is a value, not a throw: the caller quotes the code.
 *   - THE OWNER'S DOOR IS THE COMMAND ONLY. `op: "owner-status"` writes any status without
 *     `transitionRefusal` (the owner's own decision, asked for on 2026-11-19), stops the
 *     children of a terminal or held target, writes a `status` timeline entry with actor
 *     `human` and a `waiver` journal event with code `owner_status_override` carrying
 *     from/to/reason/boardId/taskId. No model tool exposes it: an agent stays under the
 *     lifecycle, and the human is the only caller that can mint an acceptance.
 *   - THE BOARD HAS NO ROW LIMIT UNLESS THE WORKSPACE ASKS. `maxRows` has no default; the
 *     shipped 1000-row guard refused new work on a real 1000-row board, and a limit that
 *     fires without the owner's decision is the defect, not the safety. Nothing is evicted.
 *   - A row with `proposed` or `ready` was written before those two names were merged into
 *     `open`. It is DISPLAY-MAPPED on read (`displayStatus`) and never rewritten by a read:
 *     a save that does not change the state leaves the stored value alone. The board
 *     version therefore stays 1.
 *   - A task is never role-less: it carries a `role` (with the `preset` its child runs with)
 *     or `inline: true` for work the owner does itself. `create` refuses the third case with
 *     `needs_role_or_inline`; the panel labels a pre-rule row `unassigned` instead of
 *     pretending it has one.
 *   - The chat scope is resolved once per call from the live agent tree. A session
 *     whose parent is no longer loaded stops at the id it can prove, which is that
 *     session's own chat - never an invented root.
 * ACCEPTS: R-LIFECYCLE R-WAIT R-CONTROL
 * PROOF: node scripts/taskboard-role-proof.mjs
 */

import { setStoreLogger, storeFor } from './lib/store.mjs'
import { CHANGE_CLASSES, REVIEW_BATCH_MAX, REVIEW_BATCH_MIN, TASK_CLASSES, TASK_SEVERITIES, TASK_UPDATE_FIELDS, VERIFICATION_LEVELS, inject, name, now, workingDir } from './lib/model.mjs'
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
import { createApplyRuntime } from './lib/apply-runtime.mjs'
import { createApplyState } from './lib/apply-state.mjs'
import { registerApplyTools } from './lib/apply-tools.mjs'
import { registerApplyCommand } from './lib/apply-command.mjs'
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

/**
 * Register the service, tools and command.
 *
 * @param ctx - Cordis context.
 * @param config - Raw plugin config.
 */
export function apply(ctx, config = {}) {
  const runtime = createApplyRuntime({ ctx, logger: ctx.logger })
  const state = createApplyState({ createService, ctx, config, logger: ctx.logger, coreOf: runtime.coreOf, flushViews: runtime.flushViews, mirrorCheck: runtime.mirrorCheck, mirrorQueue: runtime.mirrorQueue, mirrorResults: runtime.mirrorResults, rootOf: runtime.rootOf, scheduleMirror: runtime.scheduleMirror })
  const { service, out, workspaceScope } = state
  registerApplyTools({ ctx, service, out, workspaceScope, rootOf: runtime.rootOf })
  registerApplyCommand({ ctx, service, rootOf: runtime.rootOf })
}

export { workingDir, name, inject, VERIFICATION_LEVELS, REVIEW_BATCH_MIN, REVIEW_BATCH_MAX, TASK_UPDATE_FIELDS, CHANGE_CLASSES, TASK_CLASSES, TASK_SEVERITIES, closeRefusal, validWaiver, waiverRefusal, INITIAL_STATUSES, shellAreaOwner, shellFilesForTask, reconcileTasks, releaseGoneAgents }
export { createService, readBoard, writeBoard }
export { MUTATING_OPS, storeFor } from './lib/store.mjs'
if (process.argv[1] !== undefined && process.argv[1] === import.meta.filename) process.exit(runRepairRefs({ createService, readBoard, argv: process.argv.slice(2) }))
