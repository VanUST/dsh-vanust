import { isRootAgent, measuredRouteOf } from './orch-route.mjs'
import { destructiveToolDenial } from '../destructive-guard.mjs'
import { ARCHITECT_ROOT_POLICY, CHILD_ORCHESTRATOR_POLICY, CHILD_POLICY, ROOT_COMMON_POLICY, ROOT_POLICY, name, presetOf, workingDir } from './orch-policy.mjs'
import { freezePerTurn, isAssignedChildOrchestrator, rootChatIdOf } from './orch-roles.mjs'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { deliverWaitMessage, waitForTask, waitValue } from './child-wait.mjs'

export function installApplyHandlers({ ctx, definition, reviewTool, provider, policyFor, promptSections }) {
  const sessionFeed = ctx.root ?? ctx
  if (typeof sessionFeed?.on === 'function') {
    sessionFeed.on('session/event', (session, event) => {
      if (event?.type !== 'request/header') return
      try {
        const header = session?.header
        const childId = typeof session?.id === 'string' ? session.id : ''
        const parentId = typeof header?.parentSession === 'string' ? header.parentSession : ''
        if (childId === '' || (parentId === '' && header?.origin !== 'subagent')) return
        const route = measuredRouteOf(event?.data?.header)
        if (route === null) return
        let taskboard
        try { taskboard = ctx.get('taskboard') } catch { return }
        if (typeof taskboard?.list !== 'function' || typeof taskboard?.update !== 'function') return
        // The task lives on the PARENT's board: a delegation may run the child in another
        // directory, while `delegate_task` wrote the row in the chat's workspace.
        let parentCwd
        try { parentCwd = ctx.get?.('agents')?.get?.(parentId)?.session?.header?.cwd } catch { parentCwd = undefined }
        const cwd = typeof parentCwd === 'string' && parentCwd !== '' ? parentCwd : (typeof header?.cwd === 'string' ? header.cwd : '')
        if (cwd === '') return
        for (let attempt = 0; attempt < 2; attempt += 1) {
          const task = taskboard.list(cwd, { all: true }).find((entry) => Array.isArray(entry.childSessionIds) && entry.childSessionIds.includes(childId))
          // A closed row has no executing child; every other row may still run one.
          if (task === undefined || task.status === 'done' || task.status === 'cancelled') return
          const stored = task.route
          if (stored !== null && typeof stored === 'object' && stored.provider === route.provider && stored.model === route.model && stored.reasoningEffort === route.reasoningEffort) return
          const written = taskboard.update(cwd, { id: task.id, expectedRevision: task.revision, measured: true, patch: { route } })
          if (written?.ok === true || written?.code !== 'stale') return
        }
      } catch {
        // See above: the next request header is the retry.
      }
    })
  }

  ctx.on('agent/created', ({ agent }) => {
    // Every agent, root or child: a destructive call is refused by argument, not by role.
    agent.ctx.tools.guard(destructiveToolDenial)
    // Lineage, not depth alone: a subagent child can report depth 0 and still name its
    // parent (see isRootAgent).
    const isRoot = isRootAgent(agent)
    const isChildOrchestrator = isAssignedChildOrchestrator(agent, ctx)
    // The catalog is read once per turn, not once per request: a role created a minute
    // ago appears on the next turn, and every step of one turn shares one system prompt,
    // so the board writes those steps make cannot invalidate the provider's prefix cache
    // for the conversation. See freezePerTurn.
    const rootText = freezePerTurn(() => {
      try {
        const cwd = workingDir(agent)
        // The role catalog is another chat's roster until this chat splits it: the names are
        // the workspace's, but only this chat's rows are sessions the policy may promise to
        // continue. renderRoleCatalog does that split from the chatId.
        const chatId = agent?.session?.header?.id ?? agent?.id ?? ''
        // NFR1: the system message is an INVARIANT of the session. The role catalog is a
        // static configuration of the deployment (the nine roles below), and the board debt
        // travels through state-feed (L1 digest/snapshot, L2 delta) instead of being rerendered
        // into the prompt on every turn. Only the preset claim may vary, and it is fixed per
        // session.
        const preset = presetOf(agent, ctx)
        return [ROOT_COMMON_POLICY, policyFor(agent).described ? ROOT_POLICY : (isRoot && preset === 'architect' ? ARCHITECT_ROOT_POLICY : ''), policyFor(agent).claim].filter((part) => part !== '').join('\n\n')
      } catch {
        return ROOT_COMMON_POLICY
      }
    })
    if (isRoot) {
      // A turn boundary is the only point the block refreshes.
      agent.ctx.on('session/event', (session, event) => {
        if (session === agent.session && event?.type === 'turn/start') rootText.freeze()
      })
    }
    if (promptSections) {
      const base = ctx.systemPrompt.getSectionOrder('SUBAGENT_DELEGATION')
      agent.ctx.systemPrompt.section({
        name: isChildOrchestrator ? 'deployment:child-orchestrator-policy' : (isRoot ? 'deployment:orchestrator-policy' : 'deployment:specialist-policy'),
        order: Number.isFinite(base) ? base + (isRoot ? 1 : 2) : (isRoot ? 121 : 122),
        // The common working policy goes to every root; the orchestration part is added when
        // the session runs POLICY_PRESET. The decision is taken when the prompt is assembled
        // (inside rootText), not when the section is registered; see POLICY_PRESET.
        text: isRoot ? () => rootText.text() : (isChildOrchestrator ? CHILD_ORCHESTRATOR_POLICY : CHILD_POLICY),
      })
    }
    if (isChildOrchestrator) {
      agent.ctx.tools.guard((exec) => {
        if (exec?.name !== 'ask_user_question') return undefined
        return 'Refused: the child orchestrator works internally and never asks the human. Send the question or objection to your parent root architect.'
      })
    }
    if (isRoot || isChildOrchestrator) {
      // THE ROLE GAP, CLOSED AT THE WIRE. `delegate_task` starts a child through
      // `startActivation`, which carries the role's agent preset (persona + tool
      // composition) and refuses a provider without preset capability. The generic
      // `subagent`/`subagent_fork` tools do neither: a root that calls them directly
      // creates a child with no preset, no role persona and the ROOT tool set, while the
      // taskboard label still says BACKEND (measured 2026-11-11: sessions a89c91e0,
      // 92a56489, 63ee9c52 were generic subagent children with no agent-preset/selected
      // event; two of them were task_link-ed as BACKEND). task_link only records metadata;
      // it cannot start or reconfigure a session, and a prompt that says "use
      // delegate_task" is not enforcement. This per-agent guard runs in the monotonic
      // `tools.guard` seam after `tools/pre-execute`, so no later listener can force-allow
      // the call; it is registered on `agent.ctx`, so it binds the root only and leaves a
      // specialist's own subagent capability (when its preset has one) untouched.
      // `delegate_task` does not pass through a tool call at all - it calls the subagents
      // service directly - so the legitimate path is unaffected.
      agent.ctx.tools.guard((exec) => {
        if (exec?.name !== 'subagent' && exec?.name !== 'subagent_fork') return undefined
        return [
          `Refused: ${exec.name} is disabled for the root agent of this deployment.`,
          'A child started here has no agent preset, no role persona and the root tool set, even if the task looks like a BACKEND/ARCHITECT task.',
          'Use delegate_task with a role (BACKEND, UX/UI, RESEARCH, ARCHITECT, TESTER, DOCS, or your own catalog role) so the child starts on its role preset, gets its persona and restricted tools, and is linked to its task.',
          'For an existing task, pass taskId; for a one-shot answer, do the work inline.',
        ].join(' ')
      })
      const waitTool = defineTool({
        name: 'task_wait',
        description: 'Wait for a delegated task to finish in ONE bounded call, instead of reading the board again and again (every task_list poll is a full model step and does not make the child faster). Returns the task state and, when the work is done, the child result with its evidence; ALSO returns when any other task on this chat\'s board changes (a status transition or a result appearing), naming in `changed` which task changed and how, while the named task keeps its state and result. On timeout, or when this call is interrupted, it returns the current state without an error, and an interrupted wait does NOT stop the child (only task_stop and task_cancel do). Pass message to deliver one line of steering to the child that is working the task before the wait continues: an empty message is refused (message_required) and a task without a working child is refused (no_running_child), and a refusal sends nothing and starts nobody. Ending the turn is the other correct move: the child report also arrives as an event. From run_code, keep timeoutSeconds at most timeoutMs/1000 - 10 seconds (90 at 120000 ms, 540 at 600000 ms): the default 120000 aborts a longer wait.',
        parameters: {
          taskId: { type: 'string', required: true, description: 'The task the child works on - the id delegate_task returned.' },
          timeoutSeconds: { type: 'number', description: 'Hard ceiling for this call in seconds (default 120, maximum 600).' },
          message: { type: 'string', description: 'Optional message for the child that is working this task: delivered once, before the wait continues, to the same child - never a second specialist. An empty message is refused (message_required); a task with no working child is refused (no_running_child).' },
        },
        output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
        async execute(args, exec) {
          const taskId = typeof args?.taskId === 'string' ? args.taskId.trim() : ''
          if (taskId === '') throw new Error('task_wait: pass the task id delegate_task returned')
          let taskboard
          try { taskboard = ctx.get('taskboard') } catch { taskboard = undefined }
          if (taskboard === undefined || taskboard === null) throw new Error('task_wait: the taskboard service is not mounted, so there is nothing to wait for')
          const cwd = workingDir(exec.agent)
          const seconds = Number(args?.timeoutSeconds)
          const timeoutMs = Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 600000) : 120000
          // A MESSAGE GOES TO THE CHILD THAT IS WORKING, BEFORE THE WAIT. The delivery is the same
          // `sendMessage` the delegation uses, so it steers that child instead of starting another;
          // the fact of the send is a taskboard `note` - the writer `task_note` uses - so the history
          // has ONE path and the message is a timeline event, never the task's result.
          const chatId = rootChatIdOf(exec.agent, ctx)
          if (args?.message !== undefined && args?.message !== null) {
            const delivered = await deliverWaitMessage({
              task: taskboard.get(cwd, taskId),
              message: args.message,
              send: (sessionId, text) => ctx.subagents.sendMessage(exec.agent, sessionId, [{ type: 'text', text }], { signal: exec.signal }),
              note: (sessionId, text) => taskboard.note(cwd, { id: taskId, chatId, text: `task_wait: message to ${sessionId}: ${text}` }),
            })
            if (delivered.ok !== true) {
              const reason = delivered.code === 'message_required'
                ? 'the message is empty after trim'
                : delivered.code === 'no_running_child'
                  ? `task "${taskId}" has no child that is working right now`
                  : delivered.delivered === true
                    ? `the message reached ${delivered.sessionId}, but the taskboard refused the history note (${delivered.code})`
                    : `the runtime refused the message to ${delivered.sessionId} (${delivered.code}${delivered.detail === undefined ? '' : ': ' + delivered.detail})`
              return {
                ok: false,
                code: delivered.code,
                message: delivered.delivered === true
                  ? `task_wait: ${reason}; the wait did not continue.`
                  : `task_wait: ${reason}; nothing was sent, no child was started and the wait did not continue.`,
              }
            }
          }
          // THE WAIT WAKES ON ANY TASK OF THIS CHAT'S BOARD, not only the named row: a neighbour
          // finishing while the orchestrator waits on a slow task is a result it needs. The board
          // is read through the same taskboard.list({ chatId }) the panel uses (the filter is
          // chatOf(task) === chatId), and each listed id is read whole because the list summary
          // carries no result; the wait itself only compares the rows, it never writes.
          const boardRows = () => (taskboard.list(cwd, chatId === '' ? {} : { chatId }) ?? [])
            .map((row) => taskboard.get(cwd, row?.id))
            .filter((row) => row !== undefined && row !== null)
          let lastSaved = ''
          const save = async (value) => {
            if (typeof taskboard.saveOutcome !== 'function') return
            const result = typeof value?.result === 'string' ? value.result : ''
            // B3: the observed state is saved even before a result exists, so a later interrupted
            // wait (and the panel) still has the last state of the running child.
            const key = `${typeof value?.status === 'string' ? value.status : ''}|${result}`
            if (key === lastSaved) return
            const saved = await taskboard.saveOutcome(cwd, { id: value.taskId, ...(result === '' ? {} : { resultSummary: result }), status: value.status, children: value.children })
            if (saved?.ok === true) lastSaved = key
          }
          const outcome = await waitForTask({ get: (id) => taskboard.get(cwd, id), list: boardRows, taskId, timeoutMs, signal: exec.signal, save })
          // THE HARNESS TAKES THIS VALUE AS LOSSLESS JSON. waitValue leaves out every field that has
          // no value, so a finished task carries result and evidence and a timeout carries no
          // result property at all instead of `result: undefined` (which the harness rejected).
          return waitValue(outcome)
        },
      })
      agent.ctx.tools.register(definition)
      agent.ctx.tools.register(reviewTool)
      agent.ctx.tools.register(waitTool)
    }
  })
}

export const WAIT_TOOL_NAME = 'task_wait'
