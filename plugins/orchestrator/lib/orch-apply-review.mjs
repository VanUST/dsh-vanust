import { defineTool } from '@deepseek-ai/dsh-tools'
import { name, presetOf, workingDir } from './orch-policy.mjs'
import { isAssignedChildOrchestrator } from './orch-roles.mjs'
import { isRootAgent } from './orch-route.mjs'

export function createReviewTool({ ctx, definition, blockOf }) {
  const reviewTool = defineTool({
    name: 'delegate_review',
    description: 'Review SEVERAL tasks with ONE architect. Pass 2-8 task ids of tasks waiting in review; this creates ONE review task, starts ONE ARCHITECT child (role ARCHITECT, preset architect) and renders every reviewed task (title, objective, scope, non-scope, acceptance, verification level, criteria, the result and the evidence the implementer reported) into its brief. The child answers with a verdict per task - pass or fail, findings and evidence - and closes NONE of them: the reviewed tasks stay in review and you close each one yourself with task_close when its verdict and your own reading agree, so a failed task goes back to active while its neighbours are unaffected. Use delegate_task with ARCHITECT for a single task. This is not a merge of TESTER and ARCHITECT: the acceptance case still belongs to the tester, and the architect judges the change. With economy:true the batch may hold 1-8 ids and a task already closed as done is accepted only when its result.scopeUsage.excess is true; a closed task without excess stays refused, and a normal review still requires every task in review.',
    parameters: {
      taskIds: { type: 'array', items: { type: 'string' }, required: true, description: 'The 1-8 task ids one architect covers (2-8 without economy:true). Every task must exist and be in review, or closed as done with result.scopeUsage.excess === true under economy:true.' },
      focus: { type: 'string', description: 'Optional shared focus for the batch (for example "the CLI contract only"); per-task scope stays its own.' },
      title: { type: 'string', description: 'Optional title for the review task.' },
      timebox: { type: 'string', description: 'Optional timebox or stopping condition for the architect.' },
      economy: { type: 'boolean', description: 'True when the economy gate flags the batch (excess net lines, a new file, a new dependency, a duplicate variant): the review runs on the architect route the role-model declares, with one question - what here should not exist? - and the local Review mode "What to cut" charter. A closed task is accepted in this mode only when scopeUsage.excess === true, and one id is enough.' },
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    async execute(args, exec) {
      // H12: the child orchestrator does not start another architect, and the root architect
      // does not run batch review itself. The old root orchestrator keeps its review path.
      const caller = exec?.agent
      const callerIsChildOrchestrator = isAssignedChildOrchestrator(caller, ctx)
      const callerIsRootArchitect = isRootAgent(caller) && presetOf(caller, ctx) === 'architect'
      if (callerIsChildOrchestrator || callerIsRootArchitect) {
        return { ok: false, code: 'architect_review_forbidden', message: 'delegate_review: this seat does not start another architect; the child orchestrator returns the review request to its parent architect, and the root architect judges it itself' }
      }
      const raw = Array.isArray(args?.taskIds) ? args.taskIds : []
      const ids = [...new Set(raw.filter((entry) => typeof entry === 'string' && entry.trim() !== '').map((entry) => entry.trim()))]
      const economy = args?.economy === true
      if (ids.length < (economy ? 1 : 2) || ids.length > 8) throw new Error(`delegate_review: pass ${economy ? '1-8' : '2-8'} task ids, got ${ids.length}. One task is a normal review - use delegate_task with ARCHITECT`)
      let taskboard
      try { taskboard = ctx.get('taskboard') } catch { taskboard = undefined }
      if (taskboard === undefined || taskboard === null) throw new Error('delegate_review: the taskboard service is not mounted, so the reviewed tasks cannot be read')
      const cwd = workingDir(exec.agent)
      const tasks = ids.map((id) => taskboard.get(cwd, id))
      const missing = ids.filter((id, index) => tasks[index] === undefined)
      if (missing.length > 0) throw new Error(`delegate_review: no such task: ${missing.join(', ')}`)
      const notInReview = tasks.filter((task) => task.status !== 'review' && !(economy && task.status === 'done' && task.result?.scopeUsage?.excess === true)).map((task) => `${task.id} (${task.status})`)
      if (notInReview.length > 0) throw new Error(`delegate_review: a batch review judges tasks that are in review; not ready: ${notInReview.join(', ')}`)
      const already = []
      for (const task of (taskboard.list(cwd, { all: true }) ?? [])) {
        if (task?.status === 'done' || task?.status === 'cancelled') continue
        if (Array.isArray(task?.reviewedTaskIds) && task.reviewedTaskIds.some((id) => ids.includes(id))) already.push(task.id)
      }
      if (already.length > 0) throw new Error(`delegate_review: these tasks are already covered by an open batch review: ${already.join(', ')}`)
      const blocks = tasks.map(blockOf)
      const focus = typeof args?.focus === 'string' && args.focus.trim() !== '' ? args.focus.trim() : ''
      let economyRoute
      if (economy) {
        let roleModel
        try { roleModel = ctx.get('roleModel') } catch { roleModel = undefined }
        const route = roleModel?.primaryRouteFor?.('architect')
        if (route === null || route === undefined || typeof route.provider !== 'string' || typeof route.model !== 'string') {
          throw new Error('delegate_review: the economy pass needs the architect route from role-model, but role-model declares no architect route')
        }
        economyRoute = { provider: route.provider, model: route.model }
      }
      const result = await definition.execute({
        title: typeof args?.title === 'string' && args.title.trim() !== '' ? args.title.trim() : `Batch review: ${ids.length} tasks`,
        role: 'ARCHITECT',
        preset: 'architect',
        objective: economy
          ? `Economy review of ${ids.length} tasks: answer one question - what here should not exist? - against their own contracts in one pass: ${ids.join(', ')}. Report a verdict per task and close none of them.`
          : `Judge ${ids.length} tasks against their own contracts in one pass: ${ids.join(', ')}. Report a verdict per task and close none of them.`,
        scope: blocks,
        nonScope: ['Do not close any reviewed task: the orchestrator closes each one itself', 'Do not edit product code', 'Do not author or edit acceptance cases: the tester owns them'],
        acceptance: [
          `One entry per reviewed task in \`results\`: {taskId, verdict: "pass" | "fail", findings: [...], evidence: [...]}`,
          'A fail names the defect and the command or file that shows it; a pass names what you ran',
          'No reviewed task is closed from this session',
          ...(economy ? ['The economy pass answers "what here should not exist?" and names what to cut, not a restatement of the charter'] : []),
        ],
        inputs: [
          `Focus for the batch: ${focus === '' ? '(each task\'s own contract)' : focus}`,
          ...(economy ? ['Economy pass: use the local `## Review mode` -> "What to cut" group in `plugins/skills/skills/ponytail.md` as the charter; do not restate or copy that section.'] : []),
        ],
        chore: true,
        choreReason: `batch review of ${ids.length} tasks by one architect`,
        // A review reads and reports: it changes no product bytes and needs no Analysis Record.
        changeClass: 'L0',
        ...(typeof args?.timebox === 'string' && args.timebox !== '' ? { timebox: args.timebox } : {}),
        ...(economyRoute === undefined ? {} : { provider: economyRoute.provider, model: economyRoute.model }),
      }, exec)
      if (result === undefined || result === null || result.ok === false) return result
      const reviewTaskId = result.task?.id ?? result.id
      if (typeof reviewTaskId !== 'string' || reviewTaskId === '') return result
      const patched = taskboard.update(cwd, { id: reviewTaskId, patch: { reviewedTaskIds: ids } })
      return { ...result, reviewedTaskIds: ids, ...(patched?.ok === true ? { reviewTask: patched.task } : {}) }
    },
  })

  /**
   * THE ROUTE OF THE CHILD THAT ACTUALLY RAN, WRITTEN WHERE THE PANEL DRAWS IT.
   *
   * `delegate_task` asks for a route; the child's recorded request is what ran. The taskboard row
   * is the panel's source (its small projection is the rows file), so each `request/header` of a
   * session linked to a task writes the MEASURED route onto that row. A later route change is
   * another header, another confirmed row write - the panel's poll shows it without a reload.
   * A row with no header (an old task, or a child that has not requested yet) keeps no route and
   * reads "not measured" instead of repeating what `delegationRoute` asked for.
   *
   * BEST EFFORT, NEVER LOUD. The feed is shared with every session; a board that cannot write is
   * retried by the next header and must not throw into the harness.
   */
  return { reviewTool }
}
