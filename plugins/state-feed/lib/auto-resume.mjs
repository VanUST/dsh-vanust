/**
 * PURPOSE
 *   Wake a chat's root session once after a harness reload when that chat still has unclosed
 *   tasks whose linked worker sessions are not running, so the orchestrator continues the
 *   interrupted work without the owner writing to it first.
 *
 * WHY ONE NOTICE PER CHAT PER BOOT
 *   The detector runs at application readiness and again when a root session is created (a
 *   persisted chat can be resumed after readiness). Each root is remembered in a Set once a
 *   notice is delivered, so a second trigger in the same boot sends nothing. It never writes
 *   the board and never re-attaches a task: the notice only names the waiting tasks.
 *
 * HOW THE ROOT IS WOKEN
 *   Same path as lib/child-stopped.mjs: a running root takes the notice at its next step
 *   (`steer`); an idle root gets `followup`, which opens a turn and wakes the driver.
 */
import { randomUUID } from 'node:crypto'
import { CLOSED_STATUSES } from './feed.mjs'
import { noticeSummary } from './child-stopped.mjs'

/** A task is waiting when it is unclosed and no linked worker is running or completed. */
export function isWaitingTask(task, isRunning) {
  if (task === null || typeof task !== 'object') return false
  if (CLOSED_STATUSES.includes(task.status)) return false
  if (Array.isArray(task.runningChildSessionIds) && task.runningChildSessionIds.length > 0) return false
  const children = Array.isArray(task.children) ? task.children : []
  if (children.some((child) => child?.running === true)) return false
  const linked = Array.isArray(task.childSessionIds) ? task.childSessionIds : []
  const childIds = [...new Set([...linked, ...children.map((child) => child?.sessionId).filter((id) => typeof id === 'string' && id !== '')])]
  if (typeof isRunning === 'function') {
    for (const id of childIds) {
      try {
        if (isRunning(id) === true) return false
      } catch {
        // An unanswerable runtime does not prove the child is running.
      }
    }
  }
  if (linked.length > 0) {
    const completed = linked.every((id) => {
      const child = children.find((entry) => entry?.sessionId === id)
      return child !== undefined && child.stopReason === 'completed' && child.returnedMessage === true
    })
    if (completed) return false
  }
  return true
}

/** The linked executors a reload interrupted: every linked child that had not completed. */
function executorSessionIds(task) {
  const children = Array.isArray(task.children) ? task.children : []
  const linked = Array.isArray(task.childSessionIds) ? task.childSessionIds : []
  const ids = [...new Set([...linked, ...children.map((child) => child?.sessionId).filter((id) => typeof id === 'string' && id !== '')])]
  return ids.filter((id) => {
    const child = children.find((entry) => entry?.sessionId === id)
    return !(child !== undefined && child.stopReason === 'completed' && child.returnedMessage === true)
  })
}

/** The message an interrupted executor gets after the root notice: continue its task. */
function continueMessage(task) {
  const text = `продолжить: ${String(task.id)} — ${String(task.title ?? '')}`
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source: { kind: 'state-feed', form: 'notice', summary: noticeSummary(text) },
  }
}

/** One notice naming the waiting task ids and titles and telling the root to continue them. */
export function waitingTasksMessage(tasks, unavailable = new Map()) {
  const rows = tasks.map((task) => {
    const owner = typeof task.owner === 'string' && task.owner.trim() !== ''
      ? task.owner.trim()
      : typeof task.role === 'string' && task.role.trim() !== '' ? task.role.trim() : ''
    const missing = Array.isArray(unavailable?.get?.(task.id)) ? unavailable.get(task.id) : []
    return `- ${String(task.id)}: ${String(task.title ?? '')}${owner === '' ? '' : ` (owner: ${owner})`}${missing.length === 0 ? '' : ` (executor session unavailable: ${missing.join(', ')})`}`
  })
  const lead = `${tasks.length} task${tasks.length === 1 ? '' : 's'} waiting after the reload with no running worker. Continue them:`
  const text = [lead, ...rows].join('\n')
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source: { kind: 'state-feed', form: 'notice', summary: noticeSummary(lead) },
  }
}

/**
 * Register the boot-time auto-resume notice.
 *
 * @param ctx - host context; needs `on`, `get('agents')` and `get('taskboard')`.
 * @param isRootAgent - lineage test, the same one the feed uses.
 * @returns the scan function, for one explicit trigger.
 */
export function watchAutoResume(ctx, isRootAgent) {
  const noticed = new Set()
  const checkRoot = (root) => {
    try {
      if (!isRootAgent(root)) return
      const chatId = root?.id
      if (typeof chatId !== 'string' || chatId === '' || noticed.has(chatId)) return
      const cwd = root?.session?.header?.cwd
      if (typeof cwd !== 'string' || cwd === '') return
      const taskboard = ctx.get?.('taskboard')
      if (typeof taskboard?.list !== 'function') return
      const tasks = taskboard.list(cwd, { chatId })
      const agents = ctx.get?.('agents')
      const isRunning = (id) => {
        try {
          return agents?.get?.(id)?.status === 'running'
        } catch {
          return false
        }
      }
      const waiting = (Array.isArray(tasks) ? tasks : []).filter((task) => isWaitingTask(task, isRunning))
      if (waiting.length === 0) return
      // R-AUTORESUME AC-3: every interrupted executor gets the continue message; one whose
      // session the runtime no longer holds is named in the root notice and its task stays active.
      const unavailable = new Map()
      const executors = []
      for (const task of waiting) {
        const missing = []
        for (const id of executorSessionIds(task)) {
          let agent
          try {
            agent = agents?.get?.(id)
          } catch {
            agent = undefined
          }
          if (agent !== undefined && agent !== null && (typeof agent.followup === 'function' || typeof agent.steer === 'function')) {
            executors.push({ agent, task })
          } else {
            missing.push(id)
          }
        }
        if (missing.length > 0) unavailable.set(task.id, missing)
      }
      noticed.add(chatId)
      const notice = waitingTasksMessage(waiting, unavailable)
      if (root.status === 'running') root.steer(notice)
      else root.followup(notice)
      for (const { agent, task } of executors) {
        try {
          const message = continueMessage(task)
          if (agent.status === 'running' && typeof agent.steer === 'function') agent.steer(message)
          else if (typeof agent.followup === 'function') agent.followup(message)
          else agent.steer(message)
        } catch {
          // One unavailable executor must not stop the others or the root notice.
        }
      }
    } catch {
      // A notice must never break readiness or a session creation.
    }
  }
  const scan = () => {
    try {
      const agents = ctx.get?.('agents')
      if (typeof agents?.list !== 'function') return
      for (const root of agents.list()) checkRoot(root)
    } catch {
      // Readiness without the registry stays quiet.
    }
  }
  // Readiness is the feed's single registration in index.mjs; apply invokes this scan there.
  ctx.on?.('agent/created', ({ agent } = {}) => checkRoot(agent))
  return scan
}
