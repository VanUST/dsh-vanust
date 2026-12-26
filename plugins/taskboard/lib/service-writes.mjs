import { CHANGE_CLASSES, batchRefusal, caseIdsOf, criteriaOf, displayStatus, now, reviewedTaskIdsOf, statusOf, taskId, verificationOf } from './model.mjs'
import { createBudget, updateBudget } from './budget.mjs'
import { readBoard } from './disk.mjs'
import { acceptance, classByOf, classOf, incidentRefusal, itemLimitRefusal, priorityOf, resultOf, severityOf, strings, validWaiver, waiverRefusal } from './rules.mjs'
import { INITIAL_STATUSES, transitionRefusal } from './transitions.mjs'
import { ACTIVE_STATUSES, routeOf, startBase } from './workspace.mjs'
import { dependencyRefusal, timeline } from './timeline.mjs'
export function createWrites(fields) {
  const { chatOf, file, hooks, maxRows, maxTasks, mutate, otherChat, pathFor, timelineLimit, writable } = fields
  return {
    /** Create a task; returns the full record, or a named refusal. */
    create(cwd, input, actor = 'orchestrator') {
      const title = typeof input?.title === 'string' ? input.title.trim() : ''
      if (title === '') throw new Error('taskboard: a task needs a non-empty title')
      // ONE INVESTIGATION PER CONFIRMED CAUSE. The causeId is the only link to the case
      // library's affected measurements; a second task with the same cause returns the first,
      // including a closed one, so recovery does not erase the investigation or start a twin.
      const causeId = typeof input?.causeId === 'string' ? input.causeId.trim().slice(0, 200) : ''
      if (causeId !== '') {
        const existing = (readBoard(pathFor(cwd)).tasks ?? []).find((task) => task?.causeId === causeId)
        if (existing !== undefined) return existing
      }
      const itemsRefusal = itemLimitRefusal(input)
      if (itemsRefusal !== null) return itemsRefusal
      // P2.1: a review batch names 2-8 tasks that must exist on this board.
      const batch = reviewedTaskIdsOf(input?.reviewedTaskIds)
      const batchProblem = batchRefusal(batch)
      if (batchProblem !== null) return { ok: false, code: batchProblem }
      if (batch !== null && batch.length > 0) {
        const known = new Map((readBoard(pathFor(cwd)).tasks ?? []).map((entry) => [entry.id, entry]))
        const missing = batch.filter((id) => !known.has(id))
        if (missing.length > 0) return { ok: false, code: 'review_batch_unknown', missing }
      }
      // NO ROLE-LESS TASK. A task belongs to a specialist role (which carries the preset
      // its child runs with) or it is explicitly inline work the owner does itself. The
      // refusal is here rather than in the panel because `delegate_task`, `task_create`
      // and the UI all reach this one function.
      const role = typeof input?.role === 'string' ? input.role.trim().slice(0, 80) : ''
      const inline = role === '' && input?.inline === true
      if (role === '' && !inline) return { ok: false, code: 'needs_role_or_inline' }
      // THE REQUIREMENT GATE (FR10). A task implements a REQ or is an explicitly justified
      // chore; with a project-state core mounted there is no third option. A composition
      // without the core keeps the old behaviour (proof scripts exercise that path directly).
      const reqId = typeof input?.reqId === 'string' ? input.reqId.trim() : ''
      // FR15: a task is the unit of acceptance and may cover SEVERAL requirements; `reqIds`
      // is the batch, `reqId` the first one for the single-requirement callers and the mirror.
      const reqIds = [...new Set([...(Array.isArray(input?.reqIds) ? input.reqIds.map((id) => String(id).trim()) : []), ...(reqId === '' ? [] : [reqId])])].filter((id) => id !== '').slice(0, 10)
      const steps = strings(input?.steps).slice(0, 20)
      const chore = input?.chore === true
      const choreReason = typeof input?.choreReason === 'string' ? input.choreReason.trim() : ''
      if (typeof hooks.mirrorActive === 'function' && hooks.mirrorActive() && reqIds.length === 0 && !(chore && choreReason !== '')) {
        if (input?.waiver === undefined) return { ok: false, code: 'req_required', message: 'a task needs reqIds (the REQs it covers) or reqId (one REQ); or chore:true with a non-empty choreReason (side work); or a new requirement with capability and newRequirementWhy through analysis_upsert. Three exits: attach to an existing requirement, record side work with a reason, or justify the new requirement. An explicit waiver {reason, by: "human"} is the last resort.' }
        const waived = waiverRefusal('req_required', input.waiver)
        if (waived !== null) return waived
        if (validWaiver(input?.waiver) && typeof hooks.waive === 'function') hooks.waive(cwd, 'req_required', input.waiver, { title })
      }
      // A TASK IS BORN OPEN. `done` means accepted and `cancelled` means abandoned: neither can
      // be a starting point, and `paused`/`active`/`review` each claim something that has not
      // happened yet. Only `blocked` is a real starting state, and only with its reason.
      const initial = input?.status === undefined ? 'open' : displayStatus(input.status)
      if (!INITIAL_STATUSES.includes(initial)) return { ok: false, code: 'initial_status', status: initial, allowed: INITIAL_STATUSES }
      // The caller may pass the resolved chat, or only the session that asked; the hook
      // walks that session to its root so a child's Task lands on the parent's board.
      const chatId = typeof input?.chatId === 'string' && input.chatId !== ''
        ? input.chatId
        : (typeof input?.parentSessionId === 'string' && input.parentSessionId !== '' && typeof hooks.rootOf === 'function' ? hooks.rootOf(input.parentSessionId) : '')
      const created = mutate(cwd, (board) => {
        const time = now()
        // THE CAP IS ON WORK IN FLIGHT, NOT ON HISTORY. A board that finished 190 tasks and
        // has 5 open ones is not full; it is healthy. Two separate limits, two codes:
        //   board_full      - too much work is open, paused, waiting for review or blocked
        //   board_rows_full - the ledger file is at a row limit the WORKSPACE asked for;
        //                     nothing is ever deleted or rewritten to make room.
        //   maxTasks: 0 is UNLIMITED, so the work-in-flight check is skipped entirely rather
        //   than compared against Infinity: a ledger with 400 actionable rows must accept a
        //   401st. maxRows has NO default: the row guard below fires only when the workspace
        //   named a positive limit, because the shipped 1000-row default refused new work the
        //   owner had asked for.
        // INCIDENTS ARE NOT WORK IN FLIGHT (ARCH-INCIDENT-1): the reserved lane bypasses the
        // work-in-flight cap, but the lane itself is capped below.
        const active = board.tasks.filter((task) => ACTIVE_STATUSES.includes(displayStatus(task?.status)) && classOf(task?.class, 'committed') !== 'incident').length
        if (Number.isFinite(maxTasks) && active >= maxTasks && input?.class !== 'incident') {
          return { value: { ok: false, code: 'board_full', active, cap: maxTasks, message: `${active} of ${maxTasks} tasks can still be acted on; close or cancel what is finished, or raise maxTasks` } }
        }
        if (Number.isFinite(maxRows) && board.tasks.length >= maxRows) {
          return { value: { ok: false, code: 'board_rows_full', rows: board.tasks.length, cap: maxRows, message: `the ledger holds ${board.tasks.length} rows (limit ${maxRows}); the file, not the work, is full - nothing is deleted automatically, so raise maxRows or remove it` } }
        }
        const className = classOf(input?.class)
        const severity = severityOf(input?.severity)
        const classBy = classByOf(input?.classBy)
        const lane = incidentRefusal(board, { className, severity, classBy }), budget = createBudget(input, strings(input?.scope))
        if (lane !== null) return { value: lane }
        if (budget.ok === false) return { value: budget }
        const task = {
          id: taskId(),
          revision: 1,
          title: title.slice(0, 200),
          ...(input?.human === undefined ? {} : { human: input.human }),
          class: className,
          ...(severity === undefined ? {} : { severity }),
          ...(classBy === null ? {} : { classBy }),
          objective: typeof input?.objective === 'string' ? input.objective : '',
          ...budget.fields,
          nonScope: strings(input?.nonScope),
          acceptance: acceptance(input?.acceptance),
          status: initial,
          priority: priorityOf(input?.priority),
          ...(role === '' ? {} : { role }),
          // The role IS the owner until a specialist session links: it says who the work
          // belongs to, which is what open -> active requires.
          ...(role === '' ? {} : { owner: { kind: 'agent', label: role } }),
          ...(inline ? { inline: true } : {}),
          ...(role !== '' && typeof input.preset === 'string' && input.preset.trim() !== '' ? { preset: input.preset.trim().slice(0, 80) } : {}),
          // A NEW task always states its links, even when it has none: an absent field is the
          // legacy shape ("scan the library"), and a fresh task must not inherit that ambiguity.
          caseIds: caseIdsOf(input?.caseIds),
          // P2: the contract the task is accepted against. A level with no criteria is a claim
          // nobody can check, and the close refuses it by name (see beforeClose).
          ...(verificationOf(input?.verification) === '' ? {} : { verification: verificationOf(input?.verification) }),
          ...(CHANGE_CLASSES.includes(input?.changeClass) ? { changeClass: input.changeClass } : {}),
          criteria: criteriaOf(input?.criteria),
          ...(batch !== null && batch.length > 0 ? { reviewedTaskIds: batch } : {}),
          ...(strings(input?.constraints).length === 0 ? {} : { constraints: strings(input?.constraints) }),
          ...(typeof input?.reason === 'string' && input.reason.trim() !== '' ? { reason: input.reason.trim() } : {}),
          ...(causeId === '' ? {} : { causeId }),
          ...(reqId === '' ? {} : { reqId: reqId.slice(0, 80) }),
          ...(reqIds.length === 0 ? {} : { reqIds: reqIds.map((id) => id.slice(0, 80)) }),
          ...(steps.length === 0 ? {} : { steps }),
          ...(steps.length > 0 && Number.isSafeInteger(input?.stepsDone) ? { stepsDone: Math.max(0, Math.min(steps.length, input.stepsDone)) } : {}),
          ...(chore ? { chore: true } : {}),
          ...(choreReason === '' ? {} : { choreReason }),
          ...(validWaiver(input?.waiver) ? { waiver: { reason: String(input.waiver.reason), by: 'human' } } : {}),
          // THE BASE OF THE CLOSE DIFF. Recorded when the row is created: HEAD at that moment,
          // so later commits (including another agent's) are not attributed to this task.
          ...startBase(cwd),
          ...(chatId === '' ? {} : { chatId }),
          ...(typeof input?.parentSessionId === 'string' && input.parentSessionId !== '' ? { parentSessionId: input.parentSessionId } : {}),
          ...(typeof input?.parentId === 'string' && input.parentId !== '' ? { parentId: input.parentId } : {}),
          dependsOn: strings(input?.dependsOn),
          childSessionIds: [],
          children: [],
          ...(resultOf(input?.result) === undefined ? {} : { result: resultOf(input?.result) }),
          timeline: [],
          createdAt: time,
          updatedAt: time,
        }
        // A row may be created straight into blocked only with the reason it is blocked on.
        if (displayStatus(task.status) === 'blocked' && task.reason === undefined) return { value: { ok: false, code: 'needs_reason' } }
        timeline(task, 'created', actor, `Created: ${task.title}`, {}, timelineLimit)
        board.tasks.push(task)
        return { changed: true, value: task }
      })
      if (created !== undefined && created?.ok !== false) {
        // The create's own record carries the row's verification hash (lib/store.mjs checkOf):
        // no second journal is written for a new change.
        hooks.mirror?.(cwd, created)
      }
      return created
    },
    /** Compare-and-set update; a stale revision returns the current task untouched. */
    update(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const expected = Number.isSafeInteger(input?.expectedRevision) ? input.expectedRevision : null
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const itemsRefusal = itemLimitRefusal(input) ?? itemLimitRefusal(input?.patch)
      if (itemsRefusal !== null) return itemsRefusal
      const updated = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        if (expected !== null && task.revision !== expected) {
          return { value: { ok: false, code: 'stale', task } }
        }
        const patch = input?.patch !== null && typeof input?.patch === 'object' ? input.patch : input, budgetRefusal = updateBudget(task, patch)
        if (budgetRefusal !== null) return { value: { ...budgetRefusal, task } }
        if (patch.human !== undefined) task.human = patch.human
        const refusal = transitionRefusal(task, patch, board)
        if (refusal !== null) {
          // dependency_open NAMES THE TASK IT WAITS FOR. A code alone sends the caller
          // hunting the board for a row it was never told about.
          const dependency = refusal === 'dependency_open' ? dependencyRefusal(task, board) : null
          return { value: { ok: false, code: refusal, task, ...(dependency === null ? {} : { waitingOn: dependency.waitingOn, message: dependency.message }) } }
        }
        if (validWaiver(patch.waiver) && typeof hooks.waive === 'function') hooks.waive(cwd, 'steps_incomplete', patch.waiver, { id })
        if (typeof patch.title === 'string' && patch.title.trim() === '') return { value: { ok: false, code: 'empty_title', task } }
        // The status a legacy row MEANS. A patch that names it is not a transition, so the
        // row's bytes are left alone rather than normalized by an unrelated save.
        const current = displayStatus(task.status), target = patch.status === undefined ? undefined : statusOf(patch.status, current), before = JSON.stringify(task)
        if (typeof patch.title === 'string' && patch.title.trim() !== '') task.title = patch.title.trim().slice(0, 200)
        if (typeof patch.objective === 'string') task.objective = patch.objective
        if (Array.isArray(patch.scope)) task.scope = strings(patch.scope)
        if (Array.isArray(patch.nonScope)) task.nonScope = strings(patch.nonScope)
        if (Array.isArray(patch.acceptance)) task.acceptance = acceptance(patch.acceptance, task.acceptance)
        if (target !== undefined && target !== current) task.status = target
        // R-H10 AC-1: a local blocker stops only the tasks that depend on it, never independent work.
        if (target === 'blocked' && current !== 'blocked') {
          for (const other of Array.isArray(board.tasks) ? board.tasks : []) {
            if (other === null || typeof other !== 'object' || other.id === task.id) continue
            if (!Array.isArray(other.dependsOn) || !other.dependsOn.includes(task.id)) continue
            const status = displayStatus(other.status)
            if (!['open', 'active', 'review'].includes(status)) continue
            other.status = 'blocked'
            other.reason = `dependency "${task.id}" is blocked`
            other.revision = (Number.isSafeInteger(other.revision) ? other.revision : 1) + 1
            other.updatedAt = now()
            timeline(other, 'blocked', 'orchestrator', `Blocked because dependency "${task.id}" is blocked`, { dependency: task.id }, timelineLimit)
          }
        }
        if (patch.priority !== undefined) task.priority = priorityOf(patch.priority)
        // THE INCIDENT LANE IS THE OWNER'S (ARCH-INCIDENT-1). Only the owner, or an agent
        // carrying the owner's verbatim words, may set class incident or severity; the lane
        // stays at two unclosed incidents and one blocker.
        if (patch.class !== undefined || patch.severity !== undefined || patch.classBy !== undefined) {
          const nextClass = patch.class !== undefined ? classOf(patch.class) : classOf(task.class)
          const nextSeverity = patch.severity !== undefined ? severityOf(patch.severity) : severityOf(task.severity)
          const nextClassBy = patch.classBy !== undefined ? classByOf(patch.classBy) : (classByOf(task.classBy) ?? null)
          const lane = incidentRefusal(board, { className: nextClass, severity: nextSeverity, classBy: nextClassBy }, task.id)
          if (lane !== null) return { value: { ...lane, task } }
          task.class = nextClass
          if (nextSeverity === undefined) delete task.severity
          else task.severity = nextSeverity
          if (nextClassBy === null) delete task.classBy
          else task.classBy = nextClassBy
          if (nextClass !== 'incident') delete task.severity
        }
        // Attaching a delegation to an existing task sets its role: the task was created
        // inline (or without one), and the specialist that takes it defines the specialty.
        // A task carries a role OR is inline, never both.
        if (typeof patch.role === 'string' && patch.role.trim() !== '') {
          task.role = patch.role.trim().slice(0, 80)
          delete task.inline
        }
        // The assignment the human makes in the panel: inline work (no specialist) or a role.
        // A task carries a role OR is inline, never both.
        if (patch.inline === true) {
          task.inline = true
          delete task.role
          delete task.preset
        } else if (patch.inline === false) {
          delete task.inline
        }
        if (typeof patch.preset === 'string' && patch.preset.trim() !== '') task.preset = patch.preset.trim().slice(0, 80)
        // THE ROUTE IS WRITTEN BY THE SESSION FEED, NOT BY A FORM. The caller must SAY it
        // measured (`measured: true`, passed by the orchestrator's `request/header` listener):
        // `task_update` does not copy the key, and the command/batch path forces the flag off,
        // so a model or a hand-built command cannot claim a route the machine never ran. A value
        // that is not a route clears the row back to "not measured" instead of half a route.
        if (patch.route !== undefined && input?.measured === true) {
          const route = routeOf(patch.route)
          if (route === null) delete task.route
          else task.route = route
        }
        // The link between a row and its cases. An empty list is a real value: it says the task
        // owes no case, which is different from a row written before the field existed.
        if (patch.caseIds !== undefined) task.caseIds = caseIdsOf(patch.caseIds)
      if (patch.verification !== undefined) {
        const level = verificationOf(patch.verification)
        if (level === '') delete task.verification
        else task.verification = level
      }
      if (patch.criteria !== undefined) task.criteria = criteriaOf(patch.criteria)
      // THE DECLARED CLASS IS EDITABLE. The close recomputes it; a row that declared the wrong
      // class needs the ordinary update path to repair the declaration, not a new row.
      if (patch.changeClass !== undefined) {
        const next = String(patch.changeClass ?? '').trim()
        if (!CHANGE_CLASSES.includes(next)) return { value: { ok: false, code: 'change_class_invalid', task } }
        task.changeClass = next
      }
      if (patch.reviewedTaskIds !== undefined) {
        const ids = reviewedTaskIdsOf(patch.reviewedTaskIds)
        const problem = batchRefusal(ids, task.id)
        if (problem !== null) return { value: { ok: false, code: problem, task } }
        const missing = ids.filter((entry) => !board.tasks.some((other) => other.id === entry))
        if (missing.length > 0) return { value: { ok: false, code: 'review_batch_unknown', missing, task } }
        if (ids.length === 0) delete task.reviewedTaskIds
        else task.reviewedTaskIds = ids
      }
      // P2.1: the verdict per reviewed task. Every id exactly once; the close of the reviewed rows
      // is the orchestrator's, so this is a REPORT on the review row, not an action.
      if (patch.reviewResults !== undefined) {
        const list = Array.isArray(patch.reviewResults) ? patch.reviewResults : []
        const wanted = Array.isArray(task.reviewedTaskIds) ? task.reviewedTaskIds : []
        const got = list.map((entry) => (entry !== null && typeof entry === 'object' && typeof entry.taskId === 'string' ? entry.taskId.trim() : ''))
        const verdicts = list.map((entry) => (entry !== null && typeof entry === 'object' && (entry.verdict === 'pass' || entry.verdict === 'fail') ? entry.verdict : ''))
        const missing = wanted.filter((id) => !got.includes(id))
        const unknown = got.filter((id) => !wanted.includes(id))
        if (verdicts.includes('') || missing.length > 0 || unknown.length > 0 || got.length !== wanted.length) {
          return { value: { ok: false, code: 'review_results_incomplete', missing, unknown, task } }
        }
        task.reviewResults = list.map((entry) => ({
          taskId: entry.taskId.trim(),
          verdict: entry.verdict,
          findings: strings(entry.findings),
          evidence: strings(entry.evidence),
        }))
      }
      if (patch.constraints !== undefined) {
        const constraints = strings(patch.constraints)
        if (constraints.length === 0) delete task.constraints
        else task.constraints = constraints
      }
        if (typeof patch.reason === 'string') {
          if (patch.reason.trim() === '') delete task.reason
          else task.reason = patch.reason.trim()
        }
        // The requirement reference can be set or cleared after creation; the gate itself is
        // enforced on create, where a task gets its identity.
        if (typeof patch.reqId === 'string') {
          if (patch.reqId.trim() === '') delete task.reqId
          else task.reqId = patch.reqId.trim().slice(0, 80)
        }
        if (Array.isArray(patch.reqIds)) {
          const ids = [...new Set(patch.reqIds.map((id) => String(id).trim()))].filter((id) => id !== '').slice(0, 10)
          if (ids.length === 0) delete task.reqIds
          else task.reqIds = ids
        }
        if (Array.isArray(patch.steps)) {
          const list = strings(patch.steps).slice(0, 20)
          if (list.length === 0) { delete task.steps; delete task.stepsDone }
          else { task.steps = list; if (Number.isSafeInteger(patch.stepsDone)) task.stepsDone = Math.max(0, Math.min(list.length, patch.stepsDone)) }
        } else if (Number.isSafeInteger(patch.stepsDone) && Array.isArray(task.steps)) {
          task.stepsDone = Math.max(0, Math.min(task.steps.length, patch.stepsDone))
        }
        if (patch.chore === true) task.chore = true
        if (patch.choreReason !== undefined) {
          if (String(patch.choreReason).trim() === '') delete task.choreReason
          else task.choreReason = String(patch.choreReason).trim()
        }
        // The reason describes why the task is blocked; leaving blocked clears it, and the
        // timeline keeps what it said.
        if (target !== undefined && target !== 'blocked' && current === 'blocked') delete task.reason
        if (patch.owner === null) delete task.owner
        else if (patch.owner !== undefined && typeof patch.owner === 'object') {
          task.owner = {
            kind: patch.owner.kind === 'human' ? 'human' : 'agent',
            label: typeof patch.owner.label === 'string' && patch.owner.label !== '' ? patch.owner.label.slice(0, 200) : 'agent',
            ...(typeof patch.owner.sessionId === 'string' ? { sessionId: patch.owner.sessionId } : {}),
          }
        }
        if (patch.result !== undefined) {
          const result = resultOf(patch.result, task.result)
          if (result === undefined) delete task.result
          else task.result = result
        }
        if (Array.isArray(patch.dependsOn)) task.dependsOn = strings(patch.dependsOn)
        if (JSON.stringify(task) === before) return { value: { ok: true, task } }
        task.revision += 1
        task.updatedAt = now()
        const editedOrigin = input?.scope === 'workspace' && chatId !== '' && chatOf(task) !== chatId ? ` (from chat ${chatId})` : ''
        timeline(task, 'edited', input?.actor === 'human' ? 'human' : 'orchestrator', 'Task edited' + editedOrigin, {}, timelineLimit)
        return { changed: true, value: { ok: true, task } }
      })
      if (updated !== undefined && updated?.ok !== false) {
        hooks.mirror?.(cwd, updated.task)
      }
      return updated
    },
    /** Save a child's result or last observed state without changing the task status. */
    saveOutcome(cwd, input = {}) {
      const id = typeof input?.id === 'string' ? input.id : ''
      if (id === '') return { ok: false, code: 'task_required' }
      const saved = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (input.result !== undefined) {
          const result = resultOf(input.result, task.result)
          if (result === undefined) delete task.result
          else task.result = result
        } else if (typeof input.resultSummary === 'string' && input.resultSummary !== '') {
          task.result = { ...(task.result?.summary === undefined ? {} : { summary: task.result.summary }), ...task.result, summary: input.resultSummary }
        }
        if (typeof input.status === 'string' && input.status !== '') {
          task.lastState = { status: input.status, at: now(), ...(Array.isArray(input.children) ? { children: input.children } : {}) }
        }
        task.revision = (Number.isSafeInteger(task.revision) ? task.revision : 1) + 1
        task.updatedAt = now()
        timeline(task, 'outcome_saved', 'child', 'Intermediate outcome saved', {}, timelineLimit)
        return { changed: true, value: { ok: true, task } }
      })
      if (saved?.ok === true && saved.task !== undefined) hooks.mirror?.(cwd, saved.task)
      return saved
    },
  }
}
