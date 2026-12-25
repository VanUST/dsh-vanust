import { join } from 'node:path'
import { criteriaOf, displayStatus, now } from './model.mjs'
import { returnRouteOf } from './rules.mjs'
import { dependencyRefusal, timeline } from './timeline.mjs'
import { FAILED_STOP_REASONS, INTERRUPTED_STOP_REASONS } from './shell.mjs'
import { breakOf, checkpointOf } from './workspace.mjs'

export function createLifecycle(fields) {
  const { chatOf, childLinks, hooks, interruptChildren, markChildren, mirrorTasks, mutate, otherChat, reconcileBoard, sessionStartedAtOf, timelineLimit, writable, writeLinks } = fields
  return {
    /** Append a note without changing the structured fields. */
    note(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const text = typeof input?.text === 'string' ? input.text.trim() : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      if (text === '') return { ok: false, code: 'empty' }
      return mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        task.revision += 1
        task.updatedAt = now()
        const origin = input?.scope === 'workspace' && chatId !== '' && chatOf(task) !== chatId ? `[from chat ${chatId}] ` : ''
        timeline(task, 'note', input?.actor === 'human' ? 'human' : 'orchestrator', origin + text, {}, timelineLimit)
        // A NOTE CONFIRMS ITSELF, NOT THE WHOLE ROW. The full task (history, baseline, every field)
        // is what task_get is for; answering with it made one note cost 1.8 MB on a long row.
        return {
          changed: true,
          value: { ok: true, id: task.id, revision: task.revision, status: task.status, updatedAt: task.updatedAt, note: text },
        }
      })
    },
    /** Link one child session and move the task active. */
    linkChild(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const childId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      if (childId === '') return { ok: false, code: 'empty' }
      const linked = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        // ONE CHILD SERVES ONE TASK. Linking a session that another task still lists would
        // leave the old task able to interrupt work it no longer owns - the 2026-11-12
        // frame-deletion abort. The link is therefore a LEASE TRANSFER: every other task
        // loses the id, its child row is closed as `moved`, and the move is on its timeline
        // so the old task does not read as "still delegated" with no visible reason.
        // THE OTHER DOOR INTO active. delegate_task creates the row open and starts the child,
        // so a dependency rule that lived only in the status patch would let a delegated task
        // run beside the step it consumes. Refused BEFORE the child id is recorded: a refused
        // link leaves no session on the row.
        const dependency = dependencyRefusal(task, board)
        if (dependency !== null && !['done', 'cancelled', 'paused'].includes(displayStatus(task.status))) {
          return { value: { ok: false, code: dependency.code, task, waitingOn: dependency.waitingOn, message: dependency.message } }
        }
        const movedFrom = []
        for (const other of board.tasks) {
          if (other.id === task.id) continue
          if (!Array.isArray(other.childSessionIds) || !other.childSessionIds.includes(childId)) continue
          other.childSessionIds = other.childSessionIds.filter((value) => value !== childId)
          // The donor no longer owns the child, so it must not keep naming it as the owner
          // either; the label stays, the session address goes.
          if (other.owner !== null && typeof other.owner === 'object' && other.owner.sessionId === childId) {
            const { sessionId: _moved, ...owner } = other.owner
            other.owner = owner
          }
          const otherChildren = Array.isArray(other.children) ? other.children : []
          const moved = otherChildren.find((child) => child.sessionId === childId)
          if (moved !== undefined) Object.assign(moved, { status: 'moved', endedAt: now() })
          other.children = otherChildren
          other.revision += 1
          other.updatedAt = now()
          timeline(other, 'note', 'orchestrator', `Child session ${childId} was handed to task ${task.id}; this task no longer owns it and cannot stop it`, { sessionId: childId }, timelineLimit)
          movedFrom.push(other.id)
        }
        // A ROUTE DESCRIBES ONE CHILD SESSION. A task that now runs a different child has
        // measured nothing about the new one yet; keeping the old model on the row would claim
        // a route nobody ran. Re-linking the SAME session keeps it: that route is still its own.
        if (!task.childSessionIds.includes(childId) && task.route !== undefined) delete task.route
        if (!task.childSessionIds.includes(childId)) task.childSessionIds.push(childId)
        const agent = (board.agents ?? []).find((entry) => entry.sessionId === childId)
        if (agent !== undefined) {
          agent.currentTaskId = task.id
          agent.status = 'active'
          agent.updatedAt = now()
        }
        const label = typeof input?.label === 'string' && input.label !== '' ? input.label.slice(0, 200) : (agent?.label ?? 'child')
        const role = typeof input?.role === 'string' && input.role !== '' ? input.role.slice(0, 200) : (agent?.role ?? label)
        // A linked child IS the assignment. A task created inline stops being inline when a
        // specialist takes it: a task carries a role or is inline, never both.
        if (task.inline === true) delete task.inline
        if (typeof task.role !== 'string' || task.role === '') task.role = role.slice(0, 80)
        if (typeof task.preset !== 'string' && typeof agent?.preset === 'string' && agent.preset !== '') task.preset = agent.preset
        const children = Array.isArray(task.children) ? task.children : []
        const existing = children.find((child) => child.sessionId === childId)
        // THE SESSION'S OWN START IS CAPTURED AT THE LINK, from the runtime header: after the
        // process that held the session is gone the header is no longer reachable here, and the
        // board would lose the only fact that tells a reused session from a fresh one.
        const sessionStartedAt = sessionStartedAtOf(childId)
        if (existing === undefined) children.push({ sessionId: childId, label, role, status: 'active', startedAt: now(), endedAt: null, stopReason: null, returnedMessage: false, ...(sessionStartedAt === undefined ? {} : { sessionStartedAt }) })
        // A LINK IS THE START OF A RUN, AND A ROLE SESSION IS REUSED. Keeping the first link's
        // `startedAt` on the second link made the row report the age of the session's FIRST run
        // (the owner read "6 hours" on work that had just begun); the run this row shows starts
        // now (OV-4, 2026-12-09).
        else Object.assign(existing, { label, role, status: 'active', startedAt: now(), endedAt: null, stopReason: null, returnedMessage: false, ...(sessionStartedAt === undefined ? {} : { sessionStartedAt }) })
        task.children = children
        task.owner = { kind: 'agent', label, sessionId: childId }
        if (!['done', 'cancelled', 'paused'].includes(displayStatus(task.status))) task.status = 'active'
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'child_started', 'child', `Delegated to ${label}`, { sessionId: childId }, timelineLimit)
        const links = childLinks.get(childId) ?? []
        if (!links.some((entry) => entry.cwd === cwd && entry.id === id)) links.push({ cwd, id })
        childLinks.set(childId, links)
        writeLinks(childLinks)
        const movedFromTasks = movedFrom.map((otherId) => board.tasks.find((entry) => entry.id === otherId)).filter((entry) => entry !== undefined)
        return { changed: true, value: { ok: true, task, movedFrom, movedFromTasks } }
      })
      // THE LINK IS THE FACT THE STATE PANEL NEEDS: without mirroring here, a delegated task
      // reaches the register one update too late and its card cannot open the child session.
      // THE DONOR TASKS ARE MIRRORED TOO: the lease moved the child away from them, and a
      // stale donor row kept offering a session another task owns.
      if (linked !== undefined && linked?.ok === true && linked.task !== undefined) {
        hooks.mirror?.(cwd, linked.task)
        mirrorTasks(cwd, linked.movedFromTasks)
      }
      return linked
    },
    /** A linked child settled: review only after `completed` with a returned message. */
    childEnded(childId, info) {
      const links = childLinks.get(childId) ?? []
      if (links.length === 0) return undefined
      childLinks.delete(childId)
      writeLinks(childLinks)
      const blocks = Array.isArray(info?.lastAssistantMessage) ? info.lastAssistantMessage : []
      const output = blocks.filter((block) => block?.type === 'text' && typeof block.text === 'string').map((block) => block.text).join(' ').trim().slice(0, 800)
      const returned = output !== ''
      const reason = String(info?.stopReason ?? '').toLowerCase()
      const failed = FAILED_STOP_REASONS.includes(reason)
      const interrupted = INTERRUPTED_STOP_REASONS.includes(reason)
      let last
      for (const link of links) {
        const result = mutate(link.cwd, (board) => {
          const task = board.tasks.find((entry) => entry.id === link.id)
          if (task === undefined) return { value: undefined }
          const children = Array.isArray(task.children) ? task.children : []
          const child = children.find((entry) => entry.sessionId === childId)
          const sessionStartedAt = sessionStartedAtOf(childId)
          if (child === undefined) children.push({ sessionId: childId, label: task.owner?.label ?? 'child', role: task.owner?.label ?? 'child', status: 'sleeping', startedAt: now(), endedAt: now(), stopReason: info?.stopReason ?? null, returnedMessage: returned, ...(sessionStartedAt === undefined ? {} : { sessionStartedAt }) })
          else Object.assign(child, { status: 'sleeping', endedAt: now(), stopReason: info?.stopReason ?? null, returnedMessage: returned, ...(child.sessionStartedAt === undefined && sessionStartedAt !== undefined ? { sessionStartedAt } : {}) })
          task.children = children
          const stillRunning = children.some((entry) => entry.status === 'active' || entry.status === 'paused')
          // Review claims the work finished: only a normal end that returned a message earns it.
          // A stop by hand or a missing message stays active; a hard failure still blocks.
          const nowStatus = displayStatus(task.status)
          task.status = ['cancelled', 'paused', 'done'].includes(nowStatus)
            ? task.status
            : stillRunning ? 'active'
              : failed ? 'blocked'
                : reason === 'completed' && returned ? 'review' : 'active'
          if (!stillRunning && failed && nowStatus !== 'blocked') {
            task.reason = `child ${childId} ended with ${String(info?.stopReason ?? 'error')}`
          }
          const agent = (board.agents ?? []).find((entry) => entry.sessionId === childId)
          if (agent !== undefined) {
            agent.status = 'sleeping'
            // The child is free again; a settled child that kept a lease would force a new session.
            agent.currentTaskId = null
            agent.updatedAt = now()
          }
          task.revision += 1
          task.updatedAt = now()
          const label = failed && !stillRunning ? 'Child failed' : interrupted ? 'Child stopped' : reason === 'completed' && returned ? 'Child settled' : 'Child ended without a returned message'
          timeline(task, failed && !stillRunning ? 'child_failed' : 'child_finished', 'child', `${label} (${info?.stopReason ?? 'unknown'})${output === '' ? '' : `: ${output}`}`, { sessionId: childId }, timelineLimit)
          return { changed: true, value: { ok: true, task } }
        })
        if (result !== undefined) {
          last = result
          if (result?.ok === true) mirrorTasks(link.cwd, [result.task])
        }
      }
      return last
    },
    /**
     * Settle `active` rows the ledger can prove have no running child.
     *
     * Board-level by design: it is not a transition of one task, so it takes no revision and
     * never writes a task whose children are still running (see reconcileTasks). `changed`
     * comes from the result, because the helper bumps the per-task revision, not the board's.
     * A child the runtime proves it no longer holds counts as settled, exactly as the
     * load-time sweep does.
     */
    reconcile(cwd) {
      return reconcileBoard(cwd)
    },
    /** Pause a task and interrupt its linked children; fail closed on interrupt errors. */
    /**
     * A STRUCTURED BREAK (EX-3 / REQ-013). The executor stopped instead of choosing for the
     * owner: the row carries the question, the options and its recommendation, and the status
     * becomes blocked so the projection and the panel read "waits for a decision".
     */
    break(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const planned = breakOf(input)
      if (planned === null) return { ok: false, code: 'break_incomplete', message: 'a break needs a question, at least one option and the executor\'s recommendation' }
      const result = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        if (['done', 'cancelled'].includes(displayStatus(task.status))) return { value: { ok: false, code: 'closed', task } }
        task.break = { ...planned, at: now(), sessionId: typeof input?.parentSessionId === 'string' ? input.parentSessionId : null }
        task.status = 'blocked'
        task.reason = planned.question
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'break', 'executor', 'Waits for the owner: ' + planned.question, { options: planned.options, recommendation: planned.recommendation }, timelineLimit)
        return { changed: true, value: { ok: true, task } }
      })
      if (result?.ok === true) mirrorTasks(cwd, [result.task])
      return result
    },
    pause(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const requestedParent = typeof input?.parentSessionId === 'string' && input.parentSessionId !== '' ? input.parentSessionId : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const paused = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        if (['done', 'cancelled'].includes(displayStatus(task.status))) return { value: { ok: false, code: 'closed', task } }
        const { interrupted, errors, skipped, gone } = interruptChildren(task, requestedParent, board)
        if (errors.length > 0) return { value: { ok: false, code: 'interrupt_failed', task, interrupted, errors } }
        const reason = typeof input?.reason === 'string' ? input.reason.trim() : ''
        task.checkpoint = checkpointOf(task)
        markChildren(board, task, 'paused', 'paused')
        task.status = 'paused'
        task.revision += 1
        task.updatedAt = now()
        const why = reason === '' ? '' : `: ${reason}`
        timeline(task, 'paused', input?.actor === 'human' ? 'human' : 'orchestrator', `Paused${interrupted.length === 0 ? '' : `; interrupted ${interrupted.length} child session(s)`}; checkpoint at step ${task.checkpoint.step}/${task.checkpoint.total}${why}`, { sessionIds: interrupted, ...(reason === '' ? {} : { reason }) }, timelineLimit)
        return { changed: true, value: { ok: true, task, interrupted, errors, skipped, gone } }
      })
      if (paused?.ok === true) mirrorTasks(cwd, [paused.task])
      return paused
    },
    /** R-H45: return one task to the addressee named by its reason; the owner route carries the package. */
    routeReturn(cwd, input = {}) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const route = returnRouteOf(input?.returnReason)
      if (route === null) return { ok: false, code: 'invalid_return_reason', message: 'returnReason names no return route; use the reason that says what went wrong' }
      const observation = typeof input?.observation === 'string' ? input.observation.trim() : ''
      const options = Array.isArray(input?.options) ? input.options.filter((option) => typeof option === 'string' && option.trim() !== '').map((option) => option.trim()) : []
      const recommendation = typeof input?.recommendation === 'string' ? input.recommendation.trim() : ''
      const price = typeof input?.price === 'string' ? input.price.trim() : ''
      if (route === 'owner' && (observation === '' || options.length < 2 || recommendation === '' || price === '')) {
        return { ok: false, code: 'owner_package_incomplete', message: 'an owner return needs observation, at least two options, recommendation and price' }
      }
      const expected = Number.isSafeInteger(input?.expectedRevision) ? input.expectedRevision : null
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      return mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        if (expected !== null && task.revision !== expected) return { value: { ok: false, code: 'stale', task } }
        const ownerPackage = route === 'owner' ? { observation, options, recommendation, price } : null
        const returnReason = typeof input?.returnReason === 'string' ? input.returnReason.trim() : ''
        task.returnRoute = route
        task.returnReason = returnReason
        if (ownerPackage !== null) task.ownerPackage = ownerPackage
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'return', 'orchestrator', 'Returned to ' + route + ': ' + returnReason, { route, ...(ownerPackage === null ? {} : { ownerPackage }) }, timelineLimit)
        return { changed: true, value: { ok: true, id: task.id, revision: task.revision, route, task, ...(ownerPackage === null ? {} : { ownerPackage }) } }
      })
    },
    /** R-H45: after the answer to the current requirement version, resume only the dependent tasks with the new criteria. */
    resumeAfterRequirementChange(cwd, input = {}) {
      const requirementId = typeof input?.requirementId === 'string' ? input.requirementId.trim() : ''
      const criteria = criteriaOf(input?.criteria)
      if (requirementId === '' || criteria.length === 0) {
        return { ok: false, code: 'requirement_resume_incomplete', message: 'resuming after a requirement change needs the requirementId and the new criteria' }
      }
      const resumed = mutate(cwd, (board) => {
        const targets = board.tasks.filter((task) => displayStatus(task.status) === 'needs-rebrief' && Array.isArray(task.reqIds) && task.reqIds.includes(requirementId))
        for (const task of targets) {
          task.criteria = criteria
          task.acceptance = criteria.map((criterion) => criterion.text)
          task.status = 'active'
          task.revision += 1
          task.updatedAt = now()
          timeline(task, 'resumed', 'orchestrator', 'Requirement ' + requirementId + ' changed; resumed with the new criteria', { requirementId }, timelineLimit)
        }
        return { changed: targets.length > 0, value: { ok: true, resumed: targets.length, requirementId, tasks: targets } }
      })
      if (resumed?.ok === true && Array.isArray(resumed.tasks) && resumed.tasks.length > 0) mirrorTasks(cwd, resumed.tasks)
      return resumed
    },
    /** Resume tracking a paused task. Child sessions are not auto-prompted. */
    resume(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const resumed = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        if (displayStatus(task.status) !== 'paused') return { value: { ok: false, code: 'not_paused', task } }
        task.status = 'active'
        const children = Array.isArray(task.children) ? task.children : []
        for (const child of children) if (child.status === 'paused') child.status = 'sleeping'
        for (const agent of board.agents ?? []) if (agent.status === 'paused') agent.status = 'sleeping'
        task.children = children
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'resumed', input?.actor === 'human' ? 'human' : 'orchestrator', 'Resumed; linked children must be reopened to continue their turn', {}, timelineLimit)
        return { changed: true, value: { ok: true, task } }
      })
      if (resumed?.ok === true) mirrorTasks(cwd, [resumed.task])
      return resumed
    },
    /**
     * Cancel a task and interrupt its linked children; fail closed.
     *
     * WHY THIS IS A LIFECYCLE ACTION AND NOT A TRANSITION. `update` refuses a move out of
     * `paused` (use_resume) and a cancel of a task that still has children (use_close), so
     * before this method existed a paused task and a child-bearing task could never be
     * abandoned - the table had no door for them. Cancelling MEANS interrupting the children,
     * exactly as pausing does, so the interrupt lives here and the transition table keeps
     * refusing a bare edit into `cancelled`.
     *
     * @returns `{ok, task, interrupted, errors, note}`; a refused interrupt cancels nothing.
     */
  }
}
