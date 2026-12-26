import { BOARD_WIP_LIMIT, computeChangeClass, presetOf, workingDir } from './orch-policy.mjs'
import { PRESET_IDS, changeClassPreview, isAssignedChildOrchestrator, normalizeRole, presetForRole, roleMatches, rootChatIdOf } from './orch-roles.mjs'
import { delegationRoute, isRootAgent } from './orch-route.mjs'
import { premiseReviewOf, promiseReviewOf, scopeConflict } from './orch-brief.mjs'
import { enforcePlanLimits } from './orch-limit.mjs'

export async function delegatePhaseA(fields) {
  const { args, exec, ctx, provider, childProvider, childModel } = fields
      const parent = exec.agent
      if (parent === undefined) throw new Error('delegate_task requires a calling agent')
      // E-W4b: THE CLASS BEFORE THE REST OF THE CALL. classPreview answers with the class the scope
      // would get, the paths that drove it and what the call would need; it creates nothing - no
      // task, no child, no board write - so a caller can write the rest of the delegation knowing
      // the class. The class itself comes from computeChangeClass, the same source the gate uses.
      if (args.classPreview === true) return { ok: true, classPreview: changeClassPreview(args) }
      const role = typeof args.role === 'string' ? args.role.trim() : ''
      if (role === '') throw new Error('delegate_task: role is required (for example BACKEND, UX/UI, RESEARCH, ARCHITECT, DOCS; reuse one role across tasks)')
      // A role names the task, a preset names the tools. Resolve it before any
      // taskboard write: a child started on the wrong composition does work that has
      // to be thrown away, and an explicit preset is the escape hatch for a role
      // outside the nine.
      // AUDIT IS REFUSED AS A NAME, not merely unmapped. Unmapped alone would still let
      // `role: "AUDIT", preset: "reviewer"` through, which is exactly the ambiguity: one label
      // whose tool set depends on the call. The board keeps the rows it already has as
      // history; new work must name the job.
      if (['reviewer', 'review'].includes(normalizeRole(role))) {
        throw new Error(`delegate_task: role "${role}" was removed; review is the architect's job - use ARCHITECT (preset architect).`)
      }
      if (normalizeRole(role) === 'audit') {
        throw new Error(`delegate_task: "AUDIT" is two jobs, not one role. Use ARCHITECT to judge a change (preset architect) or TESTER to measure and attack a running behaviour (preset tester); an AUDIT name already on the board stays there as history.`)
      }
      if (typeof args.preset === 'string' && ['reviewer', 'review'].includes(normalizeRole(args.preset))) {
        throw new Error(`delegate_task: preset "${args.preset}" was removed; review is the architect's job - use ARCHITECT (preset architect).`)
      }
      const preset = typeof args.preset === 'string' && args.preset !== '' ? args.preset : presetForRole(role)
      if (preset === undefined) {
        throw new Error(`delegate_task: role "${role}" names none of the nine tool compositions (${PRESET_IDS.join(', ')}). Reuse one of those role names (QA/TESTER map to the acceptance seat, CONTEXT/GATHERER to reconnaissance), or pass preset explicitly when the role is a genuine specialty.`)
      }
      if (!PRESET_IDS.includes(preset)) {
        throw new Error(`delegate_task: "${preset}" is not one of the role presets (${PRESET_IDS.join(', ')}).`)
      }
      // H12 / ARCH-H-20: the child orchestrator is started ONLY by the root architect, and that
      // root architect delegates only the orchestrator (never a specialist itself). A child
      // orchestrator may not start a second orchestrator or an architect; it delegates the
      // specialists at depth 2. Existing root-orchestrator chats keep their old delegation path.
      const callerRoot = isRootAgent(parent)
      const callerPreset = presetOf(parent, ctx)
      const callerIsChildOrchestrator = isAssignedChildOrchestrator(parent, ctx)
      if (preset === 'orchestrator' && !(callerRoot && callerPreset === 'architect')) {
        return { ok: false, code: 'orchestrator_assignment_required', message: 'delegate_task: only the root architect assigns the child orchestrator; a child orchestrator or another root cannot start one' }
      }
      if (callerRoot && callerPreset === 'architect' && preset !== 'orchestrator') {
        return { ok: false, code: 'architect_assigns_orchestrator_only', message: 'delegate_task: the root architect transfers the approved plan to the child orchestrator; it does not assign specialists or review tasks itself' }
      }
      if (callerIsChildOrchestrator && preset === 'architect') {
        return { ok: false, code: 'child_architect_forbidden', message: 'delegate_task: the child orchestrator does not start another architect; return the question to its parent architect' }
      }
      // Resolve the route before any taskboard write: an unavailable child route
      // must fail the call, not leave a task row that says a child is coming.
      const childRoute = await delegationRoute(ctx, args, { provider: childProvider, model: childModel }, preset)
      const childCwd = typeof args.cwd === 'string' && args.cwd !== '' ? args.cwd : workingDir(parent)
      const taskCwd = workingDir(parent)
      // R-H42: the premises are checked before any task row or child exists. A false premise goes
      // back to the same architect; independent work calls with no premises keep their path.
      const premise = premiseReviewOf(args.premises, taskCwd)
      if (premise !== null && premise.ok === false) return premise
      const premiseReview = premise?.ok === true ? premise.premiseReview : null
      let taskboard
      try {
        taskboard = ctx.get('taskboard')
      } catch {
        taskboard = undefined
      }
      if (taskboard === undefined) throw new Error('delegate_task: the taskboard is reloading; start a new conversation or retry')
      // R-H43 AC-2: the pre-work promise check when the caller supplies the agreed sources.
      if (args.promiseAudit !== null && typeof args.promiseAudit === 'object') {
        const audit = promiseReviewOf(args.promiseAudit)
        if (audit?.ok !== true) return { ...audit, ok: false, code: 'promise_refuted', returnTo: 'ARCHITECT' }
      }
      // R-H31 AC-4: a reached plan limit stops affected work when the next delegation starts.
      try {
        const projectState = ctx.get?.('ccProjectState')
        if (projectState !== undefined && projectState !== null) await enforcePlanLimits({ cwd: taskCwd, projectState, taskboard, now: new Date().toISOString() })
      } catch {
        // A composition without the state service keeps the delegation path.
      }
      // A ROLE BELONGS TO A CHAT, NOT TO THE WORKSPACE.
      // A specialist session is a direct child of the chat that started it: the subagent
      // runtime refuses delivery from any other chat, and the ledger row records its owner in
      // `chatSessionId`. So the role this call may continue is THIS chat's row only. Measured
      // 2026-11-13: a new chat resolved the workspace-global row, treated another chat's
      // sleeping child as a reuse candidate, called `sendMessage` on it, and reported the
      // runtime's refusal as if the role had died - while the same global row also refused a
      // different preset and a similar name that belonged to somebody else's history.
      // Everything below (reuse, preset conflict, legacy refusal, similar-name check) reads
      // this chat's rows; the workspace history stays readable for the human and for
      // carry-forward, which is the one place it is wanted.
      // The board belongs to the ROOT chat. A child orchestrator's parent.id is its own
      // session; tasks and specialist rows must land on the root chat's board instead.
      const chatId = rootChatIdOf(parent, ctx) || parent.id
      // WORK IN FLIGHT HAS A CEILING. A new executor on an already-overfull board does not
      // shorten the queue, it lengthens it; only the checkers can close work someone else
      // built. The count is this chat's board, read through the SAME taskboard.list({ chatId })
      // the devops lane below uses, and done/cancelled rows are not work in flight. An attach
      // (taskId) adds no unclosed work, so it is not refused: the ceiling is on NEW work.
      const attachTaskId = typeof args.taskId === 'string' && args.taskId !== '' ? args.taskId : ''
      // AN INCIDENT BYPASSES THE WORK-IN-FLIGHT CEILING (ARCH-INCIDENT-1). The taskboard owns
      // the owner check and the reserved lane (two incidents, one blocker); here the incident
      // is simply not new in-flight work.
      if (preset !== 'tester' && attachTaskId === '' && args.class !== 'incident') {
        let unclosed = []
        try {
          unclosed = taskboard.list(taskCwd, { chatId }).filter((task) => task !== null && typeof task === 'object'
            && !['done', 'cancelled'].includes(task.status))
        } catch {
          unclosed = []
        }
        const awaitingAcceptance = unclosed.filter((task) => task.status === 'review').length
        // B4/F4: A ROW BLOCKED ON AN OWNER DECISION IS NOT ACTIONABLE WORK. It waits on the owner
        // (the block carries the structured break the owner answers), so it does not count
        // against the ceiling and cannot itself be worked off; only actionable rows do.
        const ownerBlocked = (task) => task.status === 'blocked' && task.break !== undefined && task.break !== null
        const waitingOnOwner = unclosed.filter(ownerBlocked).length
        const actionable = unclosed.length - waitingOnOwner
        if (actionable > BOARD_WIP_LIMIT) {
          throw new Error(`delegate_task: board_limit - this chat's board holds ${unclosed.length} unclosed tasks, more than the limit of ${BOARD_WIP_LIMIT} actionable tasks (${actionable} actionable, ${waitingOnOwner} waiting on the owner), and ${awaitingAcceptance} of them are waiting for acceptance (status review). The limit is about verification debt, not throughput: each change must be proved working before the next one starts (minimal viable change), so more than ${BOARD_WIP_LIMIT} actionable tasks is work piling up unproven, not progress. Rows blocked on an owner decision do not count. While the board is over the limit a NEW task is refused: only the checker may be delegated a new task (TESTER), and attaching to an already open task with taskId is allowed. Finish, prove or close open work with task_close or task_cancel before delegating a new ${role}.`)
        }
      }
      // DEVOPS OWNS THE RUNTIME LANE, AND ONE LANE HOLDS ONE LIVE TASK. The runtime is a
      // shared resource, not a tool: a second deployment restarts or replaces what the
      // open task is still measuring, and the restart ends that task's running child.
      // The refusal keys on the LEDGER's own status of a task whose preset is devops,
      // never on the brief's wording: a word list cannot tell 'restart the stand' from
      // 'read the restart section of the docs', and a wrong refusal is worse than none.
      // Attaching to the open task is how a follow-up brief reaches the same seat, so the
      // attach id is excluded; a task in review is settled work awaiting acceptance and
      // does not hold the lane.
      if (preset === 'devops') {
        const attachId = typeof args.taskId === 'string' && args.taskId !== '' ? args.taskId : ''
        const live = (() => {
          try {
            return taskboard.list(taskCwd, { chatId }).filter((task) => task !== null && typeof task === 'object'
              && task.preset === 'devops'
              && task.id !== attachId
              && ['open', 'active', 'blocked', 'paused'].includes(task.status))
          } catch {
            return []
          }
        })()
        if (live.length > 0) {
          const named = live.slice(0, 3).map((task) => String(task.id) + ' (' + String(task.status) + ', ' + String(task.role ?? 'DEVOPS') + '): ' + String(task.title ?? 'untitled')).join('; ')
          throw new Error('delegate_task: devops_lane_busy - the runtime lane runs ONE live deployment task per chat, and the board still holds ' + (live.length === 1 ? 'one' : String(live.length)) + ': ' + named + '. A second deployment would restart or replace the runtime the open task is measuring and end its running child. Attach to it with taskId, or accept and close it with task_close, before delegating the next deployment. Delegations to other roles are unaffected.')
        }
      }
      // SCOPE IS THE CLAIM, AND TWO LIVE TASKS CANNOT CLAIM ONE FILE. The scope list is not
      // only a brief field: it is the file or directory the child is about to touch. A second
      // child whose scope names the same file (or a directory that contains it) is refused
      // BEFORE its row or its child exists, so the collision cannot be discovered by the two
      // children overwriting each other. Only an active task holds a claim: open rows are plans,
      // review rows are settled work, and a batch creates several open rows for one seat.
      const activeScopeHolders = () => {
        let rows = []
        try {
          rows = taskboard.list(taskCwd, { chatId })
        } catch {
          rows = []
        }
        const holders = []
        for (const row of Array.isArray(rows) ? rows : []) {
          if (row === null || typeof row !== 'object' || row.status !== 'active') continue
          let full
          try {
            full = taskboard.get(taskCwd, row.id)
          } catch {
            full = undefined
          }
          const scope = Array.isArray(full?.scope) ? full.scope : []
          if (scope.length === 0) continue
          holders.push({ id: row.id, role: row.role ?? '', title: full?.title ?? row.title ?? '', scope })
        }
        return holders
      }
      const refuseScopeCollision = (scope, selfId) => {
        const holders = activeScopeHolders().filter((holder) => holder.id !== selfId)
        const clash = scopeConflict(scope, holders, taskCwd)
        if (clash === undefined) return
        throw new Error(`delegate_task: scope_overlap - task "${clash.task.id}" (${clash.task.role || 'role unknown'}) is active and already claims "${clash.claim}"; this task's scope claims "${clash.path}", and two subagents cannot work on one file. Narrow this task's scope, close "${clash.task.id}" first, or attach to it with taskId.`)
      }
      // A fresh chat does not know the ledger, so the model invents AUDIT where BACKEND
      // already exists. Refusing before a task exists is a correction; the catalog in the
      // policy section is the choice it should have seen. forceRole is the escape hatch.
      const knownAgent = (() => {
        try {
          return taskboard.findAgent(taskCwd, role, chatId)
        } catch {
          return undefined
        }
      })()
      // A ROLE LABEL KEEPS ONE TOOL SET, AND A LEGACY ROW IS NOT A ROLE.
      // Two measured lies this closes, both from ~/tasks/autolabel_pipeline (2026-11-11):
      //   - `AUDIT` was delegated once as a reviewer and once as a critic; the second
      //     registration rewrote the row's preset, so the catalog offered one role where two
      //     specialties had worked and the next reviewer brief landed on critic tools.
      //   - `DASHBOARD`/`BRIDGE`/`CORRECTIONS`/`FPS` rows predate presets, and continuing them
      //     re-created the name on a composition nobody chose.
      // Both are refused before a task row exists; forceRole is the explicit escape hatch.
      const knownPreset = typeof knownAgent?.preset === 'string' ? knownAgent.preset.trim() : ''
      if (knownAgent !== undefined && knownPreset === '' && args.forceRole !== true) {
        throw new Error(`delegate_task: role "${knownAgent.role}" is a legacy row from before role presets - its child's tool set is unknown, so it cannot be reused. Name this work with one of the nine roles (${PRESET_IDS.join(', ')}), or pass forceRole: true with an explicit preset to re-compose it deliberately.`)
      }
      if (knownAgent !== undefined && knownPreset !== '' && knownPreset !== preset && args.forceRole !== true) {
        throw new Error(`delegate_task: role "${knownAgent.role}" is already the [${knownPreset}] role in this workspace, and a role label keeps one tool set. Pass forceRole: true only to deliberately re-compose the role.`)
      }
      if (knownAgent === undefined && args.forceRole !== true) {
        let agents = []
        try {
          // This chat's names only: a role another chat already uses is not a reason to refuse
          // the name here - its specialist is unreachable from this chat, so the name is
          // reused for a NEW child, and only a name this chat itself uses is "written
          // differently".
          agents = taskboard.agents(taskCwd, chatId)
        } catch {
          agents = []
        }
        const similar = agents.filter((agent) => roleMatches(agent.role, role))
        if (similar.length > 0) {
          const names = similar.map((agent) => `"${agent.role}"`).join(', ')
          throw new Error(`delegate_task: "${role}" is ${names} written differently. Reuse that exact role name; pass forceRole: true only if this is a genuinely different specialty.`)
        }
      }

      // THE ARCHITECT IS ONE PER CHAT. A busy architect is not replaced by a second child:
      // wait with task_wait or attach to the same task; a different architect needs an explicit
      // owner decision (forceRole is the documented escape hatch).
      const busyArchitect = preset === 'architect' && knownAgent !== undefined && args.forceRole !== true
        && typeof knownAgent.currentTaskId === 'string' && knownAgent.currentTaskId !== ''
        && knownAgent.currentTaskId !== attachTaskId
        && knownAgent.status === 'active'
      if (busyArchitect) {
        throw new Error(`delegate_task: architect_busy - the architect for this chat is already working on task "${knownAgent.currentTaskId}"; wait for it with task_wait or attach to that task, because a second architect is created only by an explicit owner decision.`)
      }
      // A legacy attach is an EXPLICIT declaration for a task that predates the analysis
      // contour. It is never inferred from omitted arguments or from a timestamp; the root
      // must say legacyAttach: true on the attach call.
      const attachId = typeof args.taskId === 'string' ? args.taskId.trim() : ''
      const explicitAttach = args.changeClass !== undefined
        || args.analysisId !== undefined
        || args.requirementIds !== undefined
        || args.architectureImpact === true
      const legacyAttach = attachId !== '' && args.legacyAttach === true && !explicitAttach
      // ANALYSIS BEFORE DECOMPOSITION, AND ONLY WHEN THE SERVICE IS MOUNTED.
      // The analysis row is deliberately NOT in `inject`: a composition without it must keep
      // the legacy delegation behaviour, so the gate is looked up here and skipped when absent.
      // A refusal happens BEFORE any taskboard write: "no task row and no child" is the only
      // answer that cannot leave work in flight. L0 is answered by the gate without reading a
      // record, which is what keeps a local fix proportional.
      // THE CLASS IS COUNTED BEFORE THE GATE READS A RECORD, AND A CLASS MAY BE RAISED, NEVER
      // LOWERED - the same rule task_close applies. A declaration heavier than the diff only adds
      // gates (an owner may always be stricter); a lighter one hides them, and it is named with the
      // class the diff answers. The computed class itself never changes.
      const computedClass = computeChangeClass({ scope: args.scope, architectureImpact: args.architectureImpact === true })
      const scopeNamesPaths = Array.isArray(args.scope) && args.scope.some((entry) => typeof entry === 'string' && entry.trim() !== '' && !entry.trim().includes(' '))
      const CLASS_WEIGHT = { L0: 0, L1: 1, L2: 2 }
      const declaredClass = typeof args.changeClass === 'string' ? args.changeClass : ''
      const lowered = scopeNamesPaths && declaredClass !== ''
        && (CLASS_WEIGHT[declaredClass] ?? 0) < CLASS_WEIGHT[computedClass]
      if (lowered) {
        return {
          ok: false,
          code: 'change_class_mismatch',
          message: `delegate_task: the declared changeClass ${declaredClass} is lighter than the diff: ${computedClass}. A class may be raised, never lowered: declare ${computedClass} (or a heavier class). ` +
            (computedClass === 'L2'
              ? 'The scope touches a contract, the architecture or data; declare L2 and carry an Analysis Record.'
              : computedClass === 'L0'
                ? 'A single local file with no contract or data change is L0: one task and a proof run, no record.'
                : 'The scope is contained work: declare L1.'),
          declared: declaredClass,
          computed: computedClass,
          computedClass,
          acceptedChangeClass: computedClass,
        }
      }
      let analysisGate
      let analysisService
      try {
        analysisService = ctx.get('analysis')
      } catch {
        analysisService = undefined
      }
  return { __seam: true, analysisGate, analysisService, attachId, chatId, childCwd, childRoute, knownAgent, legacyAttach, parent, preset, premiseReview, refuseScopeCollision, role, taskCwd, taskboard }
}
