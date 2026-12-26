import { displayStatus, statusOf } from './model.mjs'
import { acceptanceRefusal, resultOf, validWaiver } from './rules.mjs'
import { dependencyRefusal } from './timeline.mjs'

export function transitionRefusal(task, patch, board) {
  if (patch === null || typeof patch !== 'object') return null
  const from = displayStatus(task.status)
  // A BLANK REASON IS NOT A REASON. On the way into blocked it is a missing reason; on an
  // already-blocked task it would silently erase what the task waits on, which is why this
  // check sits BEFORE the "no transition" early return. An untouched reason (the key absent)
  // keeps the current text.
  const enteringBlocked = patch.status !== undefined && statusOf(patch.status, from) === 'blocked'
  if (typeof patch.reason === 'string' && patch.reason.trim() === '' && (from === 'blocked' || enteringBlocked)) return 'needs_reason'
  if (patch.status === undefined) return null
  const to = statusOf(patch.status, from)
  if (to === from) return null
  if (to === 'paused') return 'use_pause'
  if (to === 'done') return 'use_close'
  if (from === 'paused') return 'use_resume'
  // cancelled is terminal, and done is the one state acceptance reached: neither can be
  // reopened by an edit. That is what makes "done" mean accepted rather than touched last.
  if (from === 'done' || from === 'cancelled') return 'terminal'
  if (to === 'cancelled' && Array.isArray(task.childSessionIds) && task.childSessionIds.length > 0) return 'use_close'
  if (to === 'active') {
    // ORDER IS MECHANICAL, NOT REMEMBERED. A task whose `dependsOn` is not done does not
    // start: "deploy, then measure the deployed build" is a fact on the board, not a note in
    // the orchestrator's head. Checked before the role rule, because a role does not make a
    // task startable - the dependency does.
    if (dependencyRefusal(task, board) !== null) return 'dependency_open'
    // A task that starts moving belongs to somebody: a specialist role with an owner, or
    // inline work the owner does itself. A role without an owner is a task nobody picked up.
    // The assignment may arrive in the same patch (`inline`, `role`, `owner`), which is how
    // a pre-role row is adopted instead of edited in two steps.
    const role = typeof patch.role === 'string' && patch.role.trim() !== '' ? patch.role.trim() : (typeof task.role === 'string' ? task.role.trim() : '')
    const owner = patch.owner !== undefined && patch.owner !== null && typeof patch.owner === 'object' ? patch.owner : (patch.owner === null ? null : task.owner)
    const owned = owner !== null && typeof owner === 'object' && typeof owner.label === 'string' && owner.label.trim() !== ''
    const inline = patch.inline === true || (patch.inline !== false && task.inline === true)
    if (!inline && (role === '' || !owned)) return 'needs_role_or_inline'
  }
  if (to === 'review') {
    // FR15/FR8: the batch gate. A task whose steps are not all done cannot claim review
    // unless an explicit waiver says why.
    const done = Number.isSafeInteger(patch.stepsDone) ? patch.stepsDone : (Number.isSafeInteger(task.stepsDone) ? task.stepsDone : 0)
    if (Array.isArray(task.steps) && task.steps.length > 0 && done < task.steps.length) {
      if (patch.waiver === undefined) return 'steps_incomplete'
      return validWaiver(patch.waiver) ? null : 'waiver_required'
    }
    const result = patch.result !== undefined ? resultOf(patch.result, task.result) : task.result
    const refusal = acceptanceRefusal(result)
    if (refusal !== null) return refusal
  }
  if (to === 'blocked') {
    const reason = typeof patch.reason === 'string' && patch.reason.trim() !== '' ? patch.reason.trim() : (typeof task.reason === 'string' ? task.reason.trim() : '')
    if (reason === '') return 'needs_reason'
  }
  return null
}

/** The statuses a NEW task may start in. Everything else is reached by a transition. */
export const INITIAL_STATUSES = ['open', 'blocked']

/**
 * The statuses a task can still be acted on in. `done` and `cancelled` are history: they are
 * the record of work that finished, and counting them against a cap on WORK IN FLIGHT is
 * what made a 198-row board with almost nothing active refuse a new task.
 */
/** The checkpoint a pause leaves: what is done, the step, what remains and the result. */
/** A structured break: question, options and the executor's recommendation with its reason. */
