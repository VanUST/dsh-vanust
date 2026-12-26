import { displayStatus, now } from './model.mjs'
import { acceptance, strings } from './rules.mjs'

export function timeline(task, kind, actor, text, extra = {}, limit = 120) {
  const entry = { at: now(), kind, actor, text: String(text), ...extra }
  task.timeline = [...(Array.isArray(task.timeline) ? task.timeline : []), entry].slice(-limit)
}

/**
 * THE ROW ONE OPEN JOURNAL TASK RESTORES.
 *
 * The journal is durable and the board is its view (CT-RESTORE in docs/ARCHITECTURE.md), so a
 * TASK opened before the board lost its file is brought back with the journal's own title,
 * status, objective and task fields. Two fields are the board's, not the journal's: `revision`
 * is 1 - the board's own write counter, so the panel's compare-and-set still converges because
 * it re-reads before writing, while a copied journal revision would claim writes this board
 * never made - and the chat is absent because the journal does not store one, so the row shows
 * in the workspace scope and only the root (`scope: "workspace"`) or the human (panel) writes it.
 *
 * The timeline carries the restore itself: exactly one record per restored row, so the panel and
 * the owner can see where the row came from. Nothing else is invented: a field the journal omits
 * keeps the board's empty shape.
 */
export function restoredTask(record) {
  const frontmatter = record?.frontmatter ?? {}
  const at = typeof frontmatter.updatedAt === 'string' && frontmatter.updatedAt !== '' ? frontmatter.updatedAt : now()
  const createdAt = typeof frontmatter.createdAt === 'string' && frontmatter.createdAt !== '' ? frontmatter.createdAt : at
  const role = typeof frontmatter.role === 'string' ? frontmatter.role.trim() : ''
  const owner = frontmatter.owner !== null && typeof frontmatter.owner === 'object' && typeof frontmatter.owner.label === 'string' && frontmatter.owner.label.trim() !== ''
    ? {
        kind: frontmatter.owner.kind === 'human' ? 'human' : 'agent',
        label: frontmatter.owner.label.trim(),
        ...(typeof frontmatter.owner.sessionId === 'string' && frontmatter.owner.sessionId !== '' ? { sessionId: frontmatter.owner.sessionId } : {}),
      }
    : (role === '' ? undefined : { kind: 'agent', label: role })
  const result = {
    ...(typeof frontmatter.resultSummary === 'string' && frontmatter.resultSummary.trim() !== '' ? { summary: frontmatter.resultSummary } : {}),
    ...(strings(frontmatter.resultEvidence).length === 0 ? {} : { evidence: strings(frontmatter.resultEvidence) }),
    ...(strings(frontmatter.resultArtifacts).length === 0 ? {} : { artifacts: strings(frontmatter.resultArtifacts) }),
  }
  const steps = strings(frontmatter.steps, 20)
  const task = {
    id: String(frontmatter.boardId),
    revision: 1,
    title: String(frontmatter.title ?? '').slice(0, 200),
    objective: String(record?.body ?? ''),
    scope: strings(frontmatter.scope),
    nonScope: strings(frontmatter.nonScope),
    acceptance: acceptance(frontmatter.acceptance),
    status: String(frontmatter.status),
    priority: 'normal',
    ...(role === '' ? {} : { role }),
    ...(owner === undefined ? {} : { owner }),
    ...(frontmatter.inline === true ? { inline: true } : {}),
    ...(role !== '' && typeof frontmatter.preset === 'string' && frontmatter.preset !== '' ? { preset: frontmatter.preset } : {}),
    caseIds: [],
    ...(typeof frontmatter.reqId === 'string' && frontmatter.reqId !== '' ? { reqId: frontmatter.reqId } : {}),
    ...(strings(frontmatter.reqIds, 10).length === 0 ? {} : { reqIds: strings(frontmatter.reqIds, 10) }),
    ...(steps.length === 0 ? {} : { steps }),
    ...(steps.length > 0 && Number.isSafeInteger(frontmatter.stepsDone) ? { stepsDone: Math.max(0, Math.min(steps.length, frontmatter.stepsDone)) } : {}),
    ...(frontmatter.chore === true ? { chore: true } : {}),
    ...(typeof frontmatter.choreReason === 'string' && frontmatter.choreReason !== '' ? { choreReason: frontmatter.choreReason } : {}),
    dependsOn: [],
    childSessionIds: [],
    children: [],
    ...(Object.keys(result).length === 0 ? {} : { result }),
    timeline: [],
    createdAt,
    updatedAt: at,
  }
  timeline(task, 'restored', 'orchestrator', `Restored from the project journal (${String(frontmatter.id ?? frontmatter.boardId ?? '')})`)
  return task
}

/**
 * The ids this task declares in `dependsOn` that are not accepted yet.
 *
 * A missing row counts as open: a dependency this board cannot show as done is not a
 * dependency anybody can prove is finished, and starting the work on that assumption is
 * the failure the field exists to prevent.
 */
export function openDependencies(task, board) {
  const declared = Array.isArray(task?.dependsOn) ? task.dependsOn.filter((id) => typeof id === 'string' && id !== '') : []
  if (declared.length === 0) return []
  const tasks = Array.isArray(board?.tasks) ? board.tasks : []
  const byId = new Map(tasks.map((entry) => [entry.id, entry]))
  return declared.filter((id) => {
    const dependency = byId.get(id)
    return dependency === undefined || displayStatus(dependency.status) !== 'done'
  })
}

/**
 * Why this task may not become active yet, or null. THE ONE RULE both doors read: the status
 * patch (transitionRefusal) and the child link (linkChild, which is how delegate_task starts
 * a task). A rule kept in one of them only would let a delegated task run beside the step it
 * consumes - a tester measuring half the old build - with every gate green.
 */
export function dependencyRefusal(task, board) {
  const waitingOn = openDependencies(task, board)
  if (waitingOn.length === 0) return null
  return {
    code: 'dependency_open',
    waitingOn,
    message: `dependency_open: "${task.id}" waits for ${waitingOn.map((id) => `"${id}"`).join(', ')}; a task starts only after the work whose output it consumes is done`,
  }
}

/**
 * Why one status change is refused, or null when the Host accepts it.
 *
 * The rules live HERE, not in the panel. A model tool and the human's panel go through
 * the same service, so a UI that forgot a rule cannot write a board the Host would have
 * refused; every refusal names itself with a code the caller can quote.
 *
 *   needs_role_or_inline  open -> active without a specialist role AND owner, and not inline
 *   needs_result          -> review without a result summary, or task_close without one
 *   needs_evidence        -> review without one evidence item
 *   needs_reason          -> blocked without a reason, or a BLANK reason on a blocked task
 *   initial_status        task_create with any status other than open (or blocked with a reason)
 *   needs_revision        a command-path write without the revision it read (the CAS)
 *   use_pause             -> paused through an ordinary update
 *   use_close             -> done through an ordinary update
 *   use_resume            any move out of paused through an ordinary update
 *   terminal              any move out of done or cancelled
 *   needs_review          task_close on a task that is not in review
 *   dependency_open       -> active while a task it depends on is not done (the refusal
 *                         names those tasks; see dependencyRefusal)
 *
 * @param task - The stored task.
 * @param patch - The requested patch.
 * @param board - The stored board, for the dependency check. Omitted by a caller that has
 *   only the row; a task that declares no dependency is decided the same either way.
 * @returns The refusal code, or null.
 */
