import { syncRoleSurfaceFor } from './analysis-schema.mjs'
import { name, workingDir } from './analysis-core.mjs'

export function createApplyGuards(fields) {
  const { changeTool, checkTool, clarityTool, config, ctx, debtTool, deltaTool, impactTool, intakeTool, metaTool, readTool, schemaTool, service, upsertTool } = fields
  const tools = [readTool, metaTool, debtTool, schemaTool, upsertTool, deltaTool, intakeTool, clarityTool, checkTool, impactTool, changeTool]
  const roleSurfaces = new WeakMap()
  const syncRoleSurface = syncRoleSurfaceFor(ctx, tools, config, roleSurfaces)
  ctx.on('agent/created', ({ agent }) => {
    // COMPLETION GUARDS RUN FOR EVERY AGENT. A task_close or a goal completion is a
    // lifecycle action, not a root tool: a child must not be able to close traced work
    // either. The guard is monotonic (tools.guard), so no later listener can re-allow it.
    agent.ctx.tools.guard((exec) => {
      if (exec === null || exec === undefined) return undefined
      const args = exec.arguments !== null && typeof exec.arguments === 'object' ? exec.arguments : {}
      const cwd = workingDir(exec.agent ?? agent)
      try {
        if (exec.name === 'task_close') {
          const ids = []
          if (typeof args.id === 'string' && args.id !== '') ids.push(args.id)
          if (Array.isArray(args.ids)) for (const id of args.ids) if (typeof id === 'string' && id !== '') ids.push(id)
          let taskboard
          try { taskboard = ctx.get('taskboard') } catch { taskboard = undefined }
          const statusOf = (taskId) => {
            try { return taskboard?.get?.(cwd, taskId)?.status } catch { return undefined }
          }
          const isOpenTask = (taskId) => {
            const status = statusOf(taskId)
            return status !== 'done' && status !== 'cancelled'
          }
          // THE RUNS THE CLOSE CARRIES. The guard runs before the tool, so the requirement is
          // still unproven here; an admissible full run would prove it in the same close and
          // must not be refused as "the last task of an unproven requirement".
          const sharedRuns = Array.isArray(args.resultRuns)
            ? args.resultRuns
            : (Array.isArray(args.result?.runs) ? args.result.runs : [])
          // A BATCH CARRIES EACH TASK'S RUNS IN ITS OWN ENTRY. The taskboard hands closeOne the
          // task's results[].runs when it has that entry and the shared result otherwise; the
          // precheck reads the same pair, so a batch is not refused as "the last unproven task"
          // while its own runs would prove the requirement in the same close.
          const perTaskRuns = new Map()
          if (Array.isArray(args.results)) {
            for (const entry of args.results) {
              if (entry !== null && typeof entry === 'object' && typeof entry.id === 'string' && entry.id !== '') {
                perTaskRuns.set(entry.id, Array.isArray(entry.runs) ? entry.runs : [])
              }
            }
          }
          for (const id of ids) {
            const status = statusOf(id)
            if (status === 'done' || status === 'cancelled') continue
            const runs = perTaskRuns.has(id) ? perTaskRuns.get(id) : sharedRuns
            const refusal = service.taskCloseRefusal(cwd, id, { isOpenTask, closingIds: ids, ...(runs.length === 0 ? {} : { runs }) })
            if (refusal.ok !== true) {
              // E-W5a: ONLY THE LAST-OUTSTANDING-TASK REFUSAL GOES. A traced row closes on its own
              // measured criteria while its requirement stays unverified, so the requirement keeps
              // its status and its debt and the next row is not deadlocked. The run the close carries
              // was already judged by the store's admission: a case that names no criterion of the
              // requirement is refused there as case_criterion_required, and every other refusal
              // (analysis_stale, evidence drift, independence) is kept unchanged. A close with no run
              // still gets the last-task refusal.
              const lastTask = refusal.code === 'analysis_incomplete'
                && String(refusal.message).includes('is the last outstanding task for requirement')
              if (!(lastTask && runs.length > 0)) return `analysis: ${refusal.message}`
            }
          }
        }
        if (exec.name === 'update_goal' && (args.action === 'complete' || args.status === 'complete')) {
          const refusal = service.goalRefusal(cwd, typeof args.goal_id === 'string' ? args.goal_id : '')
          if (refusal.ok !== true) return `analysis: ${refusal.message}`
        }
      } catch (error) {
        return `analysis: could not verify the Analysis Record for ${exec.name} (${error instanceof Error ? error.message : String(error)}); retry before completing`
      }
      return undefined
    })
    // THE ROLE'S PRESET DECIDES, NOT THE DEPTH (D-4). A delegated architect child owns the
    // analysis write as much as a root does; a child of a role whose allow row has no analysis_*
    // tool is offered none by the surface filter below, exactly like a root of that role.
    syncRoleSurface(agent)
  })

  ctx.on('agent/pre-step', (payload, next) => {
    // THE LAST LINE OF DEFENCE. A seat picked on a blank session is committed as
    // `agent-preset/selected` after the agent exists, and the first request header is derived
    // after pre-step: this is the last point where the surface can still follow the seat.
    syncRoleSurface(payload?.agent)
    return next()
  }, { prepend: true })
  return { roleSurfaces, syncRoleSurface, tools }
}
