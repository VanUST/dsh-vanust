import { closeRefusal } from './rules.mjs'
import { displayStatus, now, taskId } from './model.mjs'
import { readBoard } from './disk.mjs'
import { annotateAgents } from './maintenance.mjs'
import { normalizeAgentRole } from './shell.mjs'

export function createReads(fields) {
  const { chatOf, file, logger, mutate, pathFor, restoredPaths, sessionStartedAtOf, staleAfterMs, summary, sweepOnLoad, withLiveChildren } = fields
  return {
    file,
    pathFor,
    /** The close rule over a task-shaped row, without writing; see `closeRefusal`. */
    closeRefusal: (task) => closeRefusal(task),
    /** One chat's board, or the whole workspace with `all`. */
    /**
     * THE CURRENT RUN OF EVERY LINKED CHILD, keyed by session id (OV-4, 2026-12-09).
     *
     * The panel used to have no run to show: it drew the TASK's own updatedAt, which says when
     * the row last changed - the owner read it as "6 hours" of work that had just started. A
     * child's `startedAt` is written when the session LINKED to this task, so a reused role
     * session carries the start of THIS run; `sessionStartedAt` carries when the session itself
     * was created (OV-4 follow-up, 2026-12-10), because those are two different ages.
     *
     * `working` is a child the runtime reports running now; `waiting` is a child that ended on a
     * task in review, the owner's «ждёт приёмки». Only those two states are reported: a task
     * whose child is idle and that is not in review has no run to draw, and the panel falls back
     * to its updated time.
     */
    runs(cwd) {
      const runs = {}
      for (const task of readBoard(pathFor(cwd)).tasks) {
        const live = withLiveChildren(task)
        const review = displayStatus(task.status) === 'review'
        for (const child of Array.isArray(live.children) ? live.children : []) {
          if (child === null || typeof child !== 'object' || typeof child.sessionId !== 'string' || child.sessionId === '') continue
          const startedAt = typeof child.startedAt === 'string' && child.startedAt !== '' ? child.startedAt : ''
          // BOTH MARKS, AND THEY ARE DIFFERENT FACTS: startedAt is this run on the task (the
          // link), sessionStartedAt is when the session was created. A reused role session
          // makes the two diverge, and a row that showed only the first read as younger than
          // the session the orchestrator reports on (OV-4 follow-up, 2026-12-10). The child row
          // keeps the capture, so the mark survives the runtime dropping the session; the hook
          // refreshes it for a row linked before the capture existed.
          const sessionStartedAt = typeof child.sessionStartedAt === 'string' && child.sessionStartedAt !== ''
            ? child.sessionStartedAt
            : sessionStartedAtOf(child.sessionId)
          const marks = {
            ...(startedAt === '' ? {} : { startedAt }),
            ...(sessionStartedAt === undefined ? {} : { sessionStartedAt }),
          }
          if (child.running === true) {
            runs[child.sessionId] = { state: 'working', task: task.id, ...marks }
            continue
          }
          const endedAt = typeof child.endedAt === 'string' && child.endedAt !== '' ? child.endedAt : ''
          if (review && endedAt !== '') runs[child.sessionId] = { state: 'waiting', task: task.id, ...marks, endedAt }
        }
      }
      return { ok: true, runs }
    },
    list(cwd, options = {}) {
      sweepOnLoad(cwd)
      const chatId = typeof options?.chatId === 'string' ? options.chatId : ''
      const all = options?.all === true
      return readBoard(pathFor(cwd)).tasks
        .filter((task) => all || chatId === '' || chatOf(task) === chatId)
        .map(summary)
    },
    /**
     * Wait for the load-time restore of this workspace, starting the load pass if this process
     * has not loaded the board yet. The panel's first action after a lost board must find the
     * row the journal still holds instead of `not_found`, so the `/taskboard` command awaits
     * this before it applies its operation; a read-only caller may keep the synchronous read
     * and see the restored rows on its next poll.
     */
    async whenRestored(cwd) {
      try {
        sweepOnLoad(cwd)
        const pending = restoredPaths.get(pathFor(cwd))
        if (pending !== undefined) await pending
      } catch (error) {
        logger?.warn?.(`taskboard: waiting for the journal restore failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    },
    /** Persistent specialists for one workspace, with stale/orphan flags. */
    /**
     * The roster, optionally for one chat.
     *
     * A specialist session belongs to the chat that started it (`chatSessionId`), so a caller
     * that is about to continue a role must read only its own chat's rows: another chat's
     * sleeping child is unreachable (the subagent runtime delivers to direct children only).
     * Omitting `chatId` keeps the whole-board read the panel and the catalog use.
     */
    agents(cwd, chatId) {
      sweepOnLoad(cwd)
      const rows = annotateAgents(readBoard(pathFor(cwd)), staleAfterMs)
      if (typeof chatId !== 'string' || chatId === '') return rows
      return rows.filter((agent) => (typeof agent.chatSessionId === 'string' ? agent.chatSessionId : '') === chatId)
    },
    /**
     * Find one persistent specialist by role (case-insensitive), scoped to a chat when given.
     *
     * With a `chatId`, only a row that records THAT chat matches: a workspace-global lookup
     * used to hand a new chat another chat's sleeping child as a reuse target, and the row's
     * preset then refused the new chat's own composition.
     */
    findAgent(cwd, role, chatId) {
      const wanted = typeof role === 'string' ? role.trim().toLowerCase() : ''
      if (wanted === '') return undefined
      // THE DELEGATION IS A LOAD TOO. A delegation can be the first read of a board in a fresh
      // process, and the row it reads decides reuse: without the sweep a dead child's row still
      // reads busy and the delegator is told to wait for a session that will never speak again.
      // The sweep is once per process and path, so this costs one write at most.
      sweepOnLoad(cwd)
      const rows = annotateAgents(readBoard(pathFor(cwd)), staleAfterMs)
      const scoped = typeof chatId === 'string' && chatId !== ''
      return rows.find((agent) => agent.role.trim().toLowerCase() === wanted
        && (!scoped || (typeof agent.chatSessionId === 'string' ? agent.chatSessionId : '') === chatId))
    },
    /** Create or update a persistent specialist role and its child session. */
    registerAgent(cwd, input) {
      const role = typeof input?.role === 'string' ? input.role.trim().slice(0, 80) : ''
      const sessionId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      if (role === '' || sessionId === '') return { ok: false, code: 'invalid_agent' }
      const label = typeof input?.label === 'string' && input.label !== '' ? input.label.slice(0, 200) : role
      const chatSessionId = typeof input?.chatSessionId === 'string' && input.chatSessionId !== '' ? input.chatSessionId : ''
      // The preset the child was actually started with. Reuse is only safe against the same
      // tool set, so the row records it; a row from before presets has no value and is
      // treated as a mismatch by the delegator rather than assumed compatible.
      const preset = typeof input?.preset === 'string' && input.preset !== '' ? input.preset.slice(0, 80) : ''
      const force = input?.force === true
      return mutate(cwd, (board) => {
        const agents = Array.isArray(board.agents) ? board.agents : []
        // ONE ROW PER (NAME, CHAT). A specialist session is a direct child of the chat that
        // started it, so the chat is part of a role's identity, not a property of it: the same
        // name in chat B is a DIFFERENT specialist with its own session, its own preset and its
        // own history. Matching by label alone made the second chat collide with the first -
        // `preset_conflict` for a composition the first chat had chosen, or a repointed row
        // that made the first chat's child unreachable. A caller that passes no chat (older
        // tooling) keeps the old whole-board match.
        const sameChat = (agent) => (typeof agent.chatSessionId === 'string' ? agent.chatSessionId : '') === chatSessionId
        const existing = chatSessionId === ''
          ? agents.find((agent) => normalizeAgentRole(agent.role) === normalizeAgentRole(role))
          : agents.find((agent) => normalizeAgentRole(agent.role) === normalizeAgentRole(role) && sameChat(agent))
        const time = now()
        // A ROLE LABEL OWNS ONE TOOL SET - WITHIN ONE CHAT. Reusing the label with another
        // preset used to overwrite the recorded composition in place, so `AUDIT [reviewer]`
        // became `AUDIT [critic]` between two delegations and the catalog showed one role where
        // two specialties had been used - measured in ~/tasks/autolabel_pipeline (2026-11-11,
        // revision 1906): a reviewer row and a critic row collapsed into `AUDIT [critic]`.
        // The ledger keeps ONE row per label per chat and refuses the switch inside it;
        // splitting the label (REVIEWER / CRITIC, or a genuinely new name) is the caller's
        // decision, and `force` is the recorded exception for correcting a row that was wrong.
        // Another chat's row for the same label never blocks this chat: that row is history
        // here, and its preset is that chat's choice.
        const recorded = typeof existing?.preset === 'string' ? existing.preset.trim() : ''
        if (existing !== undefined && recorded !== '' && preset !== '' && recorded !== preset && !force) {
          return { value: { ok: false, code: 'preset_conflict', role: existing.role, recorded, requested: preset } }
        }
        if (existing === undefined) {
          agents.push({
            role,
            label,
            sessionId,
            status: 'active',
            taskCount: 1,
            lastTaskId: input?.taskId ?? null,
            currentTaskId: input?.taskId ?? null,
            generation: 1,
            history: [],
            ...(preset === '' ? {} : { preset }),
            ...(chatSessionId === '' ? {} : { chatSessionId }),
            ...(input?.route !== null && typeof input?.route === 'object' ? { route: input.route } : {}),
            ...(input?.pendingQuestion !== undefined ? { pendingQuestion: input.pendingQuestion } : {}),
            ...(Array.isArray(input?.messages) ? { messages: input.messages.slice(-100) } : {}),
            createdAt: time,
            updatedAt: time,
          })
        } else {
          // A role is durable, the agent behind it is not: a fresh child (another chat, or the
          // same chat after a busy session) is a NEW session, and this row - the row of ITS
          // chat - is repointed. Keeping the superseded ids in the history array is what makes
          // that visible; silently overwriting the field is how the ledger used to claim a
          // persistence the subagent runtime refuses.
          if (existing.sessionId !== sessionId) {
            const history = Array.isArray(existing.history) ? existing.history : []
            existing.history = [
              ...history,
              {
                sessionId: existing.sessionId,
                chatSessionId: typeof existing.chatSessionId === 'string' ? existing.chatSessionId : null,
                replacedAt: time,
              },
            ].slice(-8)
            existing.generation = (Number.isSafeInteger(existing.generation) ? existing.generation : 1) + 1
          }
          existing.label = label
          existing.sessionId = sessionId
          if (preset !== '') {
            // A row from before presets has no composition to switch away from: adopting one
            // the caller passed explicitly is the upgrade, and it is written down so a reader
            // can tell an adopted role from one that was born with its tool set.
            if (recorded === '') {
              const history = Array.isArray(existing.history) ? existing.history : []
              existing.history = [...history, { preset, adoptedAt: time, from: null }].slice(-8)
            } else if (recorded !== preset && force) {
              const history = Array.isArray(existing.history) ? existing.history : []
              existing.history = [...history, { preset, replacedPreset: recorded, replacedAt: time, forced: true }].slice(-8)
            }
            existing.preset = preset
          }
          if (chatSessionId !== '') existing.chatSessionId = chatSessionId
          if (input?.route !== null && typeof input?.route === 'object') existing.route = input.route
          if (input?.pendingQuestion !== undefined) {
            if (input.pendingQuestion === null) delete existing.pendingQuestion
            else existing.pendingQuestion = input.pendingQuestion
          }
          if (Array.isArray(input?.messages)) existing.messages = input.messages.slice(-100)
          existing.status = 'active'
          existing.updatedAt = time
          if (typeof input?.taskId === 'string' && input.taskId !== '' && input.taskId !== existing.lastTaskId) {
            existing.lastTaskId = input.taskId
            existing.taskCount = Number.isSafeInteger(existing.taskCount) ? existing.taskCount + 1 : 1
          }
        }
        board.agents = agents
        return { changed: true, value: { ok: true, agent: agents.find((agent) => normalizeAgentRole(agent.role) === normalizeAgentRole(role)) } }
      })
    },
    /** Update one specialist by session id. */
    touchAgent(cwd, input) {
      const sessionId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      if (sessionId === '') return { ok: false, code: 'invalid_agent' }
      return mutate(cwd, (board) => {
        const agent = (board.agents ?? []).find((entry) => entry.sessionId === sessionId)
        if (agent === undefined) return { value: { ok: false, code: 'not_found' } }
        if (typeof input.status === 'string') agent.status = input.status
        if (typeof input?.taskId === 'string' && input.taskId !== '' && input.taskId !== agent.lastTaskId) {
          agent.lastTaskId = input.taskId
          agent.taskCount = Number.isSafeInteger(agent.taskCount) ? agent.taskCount + 1 : 1
        }
        agent.updatedAt = now()
        return { changed: true, value: { ok: true, agent } }
      })
    },
    /** One full task, or undefined. */
    get(cwd, id) {
      sweepOnLoad(cwd)
      const task = readBoard(pathFor(cwd)).tasks.find((entry) => entry.id === id)
      return task === undefined ? undefined : withLiveChildren(task)
    },
  }
}
