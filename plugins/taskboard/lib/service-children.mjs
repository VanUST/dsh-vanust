import { displayStatus, now, taskId } from './model.mjs'

export function createChildren(fields) {
  const { hooks } = fields

  /**
   * The task a child session currently serves.
   *
   * THE LEASE IS ON THE ROLE ROW, not on the task lists, because one child session can be
   * handed to a second task while the first still names it. Measured 2026-11-12: a role's
   * session was reused for a second brief (delegate_task returned `reused: true`), both
   * tasks listed the same child, and closing the FIRST task stopped the child that was by
   * then working the second one. `linkChild` now transfers the lease and rewrites both
   * lists; this lookup is the authority for the interrupt path, with a newest-link fallback
   * for rows written before the lease existed.
   */
  const leaseOf = (board, childId) => {
    const agent = (board.agents ?? []).find((entry) => entry.sessionId === childId)
    const taskId = typeof agent?.currentTaskId === 'string' ? agent.currentTaskId : ''
    if (taskId !== '') return taskId
    const owners = (board.tasks ?? []).filter((entry) => Array.isArray(entry.childSessionIds) && entry.childSessionIds.includes(childId))
    if (owners.length === 0) return ''
    return owners.reduce((newest, entry) => (String(entry.updatedAt ?? '') >= String(newest.updatedAt ?? '') ? entry : newest)).id
  }

  /**
   * Interrupt the linked children this task actually OWNS and report per-child outcomes.
   *
   * The hook is the only path to the subagent runtime; it throws when the child cannot be
   * stopped, and the caller fails closed (the task keeps its previous status). Nothing is
   * mutated here: a batch that writes other rows must not persist a half-stopped task. A
   * child whose lease belongs to another task is SKIPPED and reported, never stopped: the
   * stop exists to end work on THIS task, and killing a child that has since been handed
   * another one is the 2026-11-12 defect that aborted a frame-deletion child when an
   * unrelated schema task was closed.
   *
   * LIVENESS COMES FROM THE RUNTIME, NOT FROM `subagent/end`. The end event exists only in
   * the process that saw the child settle: a child that died with its process, or whose Host
   * was restarted, leaves the ledger saying `active` and sends nothing. Asking the runtime
   * for the child (`hooks.childLiveness`) is the only honest answer, and it changes the
   * outcome: a child the runtime still runs is interrupted as before, while a child it no
   * longer holds is SETTLED - reported in `gone`, never attempted. Attempting it is what
   * broke acceptance: the runtime dereferences the target it no longer has and throws
   * (measured: `Cannot read properties of undefined (reading 'id')` on a task with a linked
   * child), so every such close returned `interrupt_failed` and the only way out was to
   * cancel the task and lose its acceptance. An `idle` child has no running turn to stop, so
   * it is settled too. When the runtime cannot answer (no roster to prove absence from, or an
   * error), the old fail-closed interrupt runs unchanged: an unproven child is never silently
   * declared dead.
   */
  const interruptChildren = (task, requestedParent, board) => {
    const parentSessionId = typeof task.parentSessionId === 'string' && task.parentSessionId !== ''
      ? task.parentSessionId
      : (typeof requestedParent === 'string' ? requestedParent : '')
    const interrupted = []
    const errors = []
    const skipped = []
    const gone = []
    const liveness = typeof hooks.childLiveness === 'function' ? hooks.childLiveness : () => undefined
    for (const childId of Array.isArray(task.childSessionIds) ? task.childSessionIds : []) {
      const lease = leaseOf(board, childId)
      if (lease !== '' && lease !== task.id) {
        skipped.push({ childId, taskId: lease })
        continue
      }
      // THE ROW ALREADY RECORDS THE RUNTIME'S END. childEnded marks the child sleeping with an
      // endedAt when subagent/end arrives; that child has no running turn, so a close without the
      // subagent service (a restarted Host, a proof, a second process) must not be refused as
      // interrupt_failed. linkChild resets the row to active, so a re-linked child is interrupted
      // as before.
      const known = (Array.isArray(task.children) ? task.children : []).find((entry) => entry?.sessionId === childId)
      const settled = known !== undefined && known.status !== 'active' && known.status !== 'paused' && (known.endedAt !== undefined && known.endedAt !== null)
      if (settled) {
        gone.push({ childId, state: 'settled' })
        continue
      }
      let live
      try {
        live = liveness(childId)
      } catch {
        live = undefined
      }
      if (live === 'gone' || live === 'idle') {
        gone.push({ childId, state: live })
        continue
      }
      if (typeof hooks.interrupt !== 'function') {
        errors.push(childId + ': subagent service is unavailable')
        continue
      }
      try {
        hooks.interrupt(childId, parentSessionId)
        interrupted.push(childId)
      } catch (error) {
        errors.push(childId + ': ' + (error instanceof Error ? error.message : String(error)))
      }
    }
    return { parentSessionId, interrupted, errors, skipped, gone }
  }

  /** Record a committed stop on the task's child rows and the workspace role rows. */
  const markChildren = (board, task, childStatus, agentStatus) => {
    const children = Array.isArray(task.children) ? task.children : []
    for (const childId of Array.isArray(task.childSessionIds) ? task.childSessionIds : []) {
      const child = children.find((entry) => entry.sessionId === childId)
      if (child !== undefined) child.status = childStatus
      const agent = (board.agents ?? []).find((entry) => entry.sessionId === childId)
      if (agent !== undefined) {
        agent.status = agentStatus
        // A stopped child owns no task. Leaving currentTaskId behind would keep the role
        // "busy" forever and force a fresh session on every later delegation.
        agent.currentTaskId = null
        agent.updatedAt = now()
      }
    }
    task.children = children
  }

  const liveSession = typeof hooks.liveSession === 'function' ? hooks.liveSession : () => undefined
  /**
   * WHEN THE SESSION ITSELF WAS CREATED, when the runtime still holds it. startedAt is when the
   * session was LINKED to this task, and a role session is reused: its own start says how old
   * the session is, the link says how long THIS run has been going (OV-4 follow-up,
   * 2026-12-10). A session the runtime no longer holds answers nothing and the board keeps the
   * value it captured when the link wrote the child row.
   */
  const sessionStartedAtOf = (childId) => {
    try {
      const value = typeof hooks.sessionStartedAt === 'function' ? hooks.sessionStartedAt(childId) : undefined
      return typeof value === 'string' && value !== '' ? value : undefined
    } catch {
      return undefined
    }
  }
  const withLiveChildren = (task) => {
    // A CLOSED TASK CANNOT BE WORKING: its session may be running for a DIFFERENT task (a
    // role session is reused), so liveness is reported only on `active` rows. A review/done
    // child is history, never "1 running" on the finished card.
    const liveAllowed = displayStatus(task?.status) === 'active'
    const children = (Array.isArray(task?.children) ? task.children : []).map((child) => {
      if (child === null || typeof child !== 'object' || typeof child.sessionId !== 'string') return child
      let running
      try {
        running = liveAllowed ? liveSession(child.sessionId) : false
      } catch {
        running = undefined
      }
      return running === true || running === false ? { ...child, running } : child
    })
    const runningChildSessionIds = children
      .filter((child) => child !== null && typeof child === 'object' && child.running === true && typeof child.sessionId === 'string')
      .map((child) => child.sessionId)
    return { ...task, children, runningChildSessionIds }
  }
  return { interruptChildren, leaseOf, liveSession, markChildren, sessionStartedAtOf, withLiveChildren }
}
