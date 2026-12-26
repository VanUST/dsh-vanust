import { workingDir } from './model.mjs'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { resolve } from 'node:path'
import { CHANGE_CLASSES, EDITABLE_STATUSES, PRIORITIES, TASK_CLASSES, TASK_SEVERITIES, TASK_UPDATE_FIELDS, VERIFICATION_LEVELS, humanFieldProblem, name, taskId } from './model.mjs'
import { acceptance } from './rules.mjs'
import { executorPreset } from './shell.mjs'
import { compact } from './service-owner.mjs'
import { BUDGET_PARAMETERS } from './budget.mjs'
import { askArchitect, overdueOf } from './apply-command.mjs'
export function registerApplyTools(fields) {
  const { ctx, out, rootOf, service, workspaceScope } = fields
  ctx.tools.register(defineTool({
    name: 'task_create',
    description: 'Create one workspace task with an objective, scope, non-scope and acceptance. The taskboard is the workspace ledger for work in flight: open a task for EVERY change you make, whether you do it inline or delegate it, and keep it moving through open/active/review/done. Delegation is one way to run a task, not the reason to create one. Every task carries a specialist role (with its preset) or is inline: pass role, or inline: true when you do the work yourself; a task with neither is refused with needs_role_or_inline. Returns the full task, including its id and revision.',
    parameters: {
      title: { type: 'string', required: true, description: 'Short task title.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer required on a new task or a change of a task that has it: {what, why, status, fromYou}; at most 500 characters together; linted against the generated language rules.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
      objective: { type: 'string', description: 'The outcome in one paragraph.' },
      scope: { type: 'array', items: { type: 'string' }, description: 'What the work may touch.' },
      nonScope: { type: 'array', items: { type: 'string' }, description: 'What the work must not touch, with the reason.' }, ...BUDGET_PARAMETERS,
      acceptance: { type: 'array', items: { type: 'string' }, description: 'How the orchestrator will judge the result.' },
      role: { type: 'string', description: 'Specialist role that owns the task (e.g. BACKEND, REVIEWER). Required unless inline is true.' },
      preset: { type: 'string', description: 'The role preset id the child will run with, when it is already known.' },
      inline: { type: 'boolean', description: 'true when the caller does this work itself, with no specialist role. Required unless role is given.' },
      parentId: { type: 'string', description: 'Optional parent task id.' },
      priority: { type: 'string', enum: PRIORITIES, description: 'low | normal | high.' },
      class: { type: 'string', enum: TASK_CLASSES, description: 'incident | committed | improvement | invariant. incident bypasses board_limit and holds the reserved lane; only the owner (classBy.by owner) or an agent with the owner\'s verbatim quote may set it.' },
      causeId: { type: 'string', description: 'The confirmed cause shared with affected case measurements. Creating a task with an existing causeId returns the existing task, closed or not, and starts no second investigation.' },
      severity: { type: 'string', enum: TASK_SEVERITIES, description: 'blocker | major | minor; only with class incident, and only one unclosed blocker may hold the lane.' },
      classBy: { type: 'object', additionalProperties: false, description: 'Who set the class: {by: "owner"} or {by: "agent", quote: <the owner\'s verbatim words>}.', properties: { by: { type: 'string', enum: ['owner', 'agent'] }, quote: { type: 'string' } } },
      reqId: { type: 'string', description: 'The REQ this task implements (REQ-001). Required with the project-state core, unless reqIds or chore+choreReason is given.' },
      reqIds: { type: 'array', items: { type: 'string' }, description: 'Several REQs this one task covers (a batch). The requirement gate accepts a non-empty reqIds.' },
      waiver: { type: 'object', additionalProperties: false, description: 'Explicit waiver of a lifecycle gate: {reason, by: "human"}. Both fields are required; the waiver is written to the state journal.', properties: { reason: { type: 'string' }, by: { type: 'string' } } },
      steps: { type: 'array', items: { type: 'string' }, description: 'The steps of the batch, in order; the board shows how many are done.' },
      stepsDone: { type: 'integer', description: 'How many of steps are done (0..steps.length).' },
      verification: { type: 'string', enum: ['proof', 'case', 'independent'], description: 'P2 verification level. proof: run the product and quote it (L0 local edit, no case, no tester). case: proof plus one case when the behaviour is worth pinning (L1). independent: another preset writes and runs the acceptance case against a wrong-product red, and EVERY criterion must be covered by a case (L2, or a risk trigger: contract, data, architecture, security, money, migration, concurrency). Omit it only for a row that predates P2.' },
      changeClass: { type: 'string', enum: CHANGE_CLASSES, description: 'The declared change class L0/ops/L1/L2 (ops: a manifest version bump, no Analysis Record needed). The close recomputes it from the task scope and refuses class_mismatch when the declared class is lighter than the actual one.' },
      criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string', description: 'Stable id, for example AC-1 or REQ-12-C01.' }, text: { type: 'string', description: 'One checkable sentence.' } }, additionalProperties: false, description: 'Acceptance criteria with stable ids. A bare string gets AC-n. A case names one by criterionId, and an independent task closes only when every criterion has an acceptable case.' } },
      constraints: { type: 'array', items: { type: 'string' }, description: 'Standing rules the work must obey (no new dependency, no schema change, keep the public CLI).' },
      reviewedTaskIds: { type: 'array', items: { type: 'string' }, description: 'Batch review: the 2-8 task ids ONE review task covers. The reviewer returns a verdict per id and closes none of them; the orchestrator closes each one itself.' },
      dependsOn: { type: 'array', items: { type: 'string' }, description: 'The task ids whose OUTPUT this work consumes: it cannot become active until every one of them is done (refused with dependency_open, which names them). Use it instead of remembering an order: deploy, then measure the deployed build.' },
      caseIds: { type: 'array', items: { type: 'string' }, description: 'The cases this task owes for acceptance (their ids). case_record attaches them automatically; set them here to attach or repair by hand. An empty list means the task owes no case.' },
      chore: { type: 'boolean', description: 'true when the work is justified housekeeping rather than a requirement; needs a non-empty choreReason.' },
      choreReason: { type: 'string', description: 'Why this chore is needed; required with chore:true.' },
    },
    output: out(),
    async execute(args, exec) {
      const cwd = workingDir(exec.agent)
      const human = humanFieldProblem(args.human, cwd)
      if (!human.ok) return human
      const task = service.create(cwd, { ...args, parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id) }, 'orchestrator')
      if (task !== undefined && task?.ok !== false) {
        const taskMirror = await service.flushMirror(cwd, { views: false })
        // B4: task_create returns acceptance in the one string form delegate_task accepts.
        const acceptanceText = Array.isArray(task.acceptance) ? task.acceptance.map((entry) => (typeof entry === 'string' ? entry : String(entry?.text ?? ''))).filter((entry) => entry !== '') : task.acceptance
        return { ...task, acceptance: acceptanceText, ...(taskMirror === null ? {} : { taskMirror }) }
      }
      return task
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_get',
    description: 'Read one task in full: objective, scope, non-scope, acceptance, status, result and timeline. Its linked child sessions carry `running` (true/false from the runtime, absent when unknown) and `runningChildSessionIds` names who is working NOW; a task can be active with an idle child, so read these fields rather than inferring activity from the status.',
    parameters: { id: { type: 'string', required: true, description: 'Task id.' } },
    output: out(),
    execute(args, exec) {
      const task = service.get(workingDir(exec.agent), args.id)
      return Promise.resolve(task ?? { ok: false, code: 'not_found' })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_list',
    description: 'List tasks in compact form, one page at a time. The default scope is THIS CHAT only: every chat starts with its own empty board. Pass scope "workspace" to read the workspace history, including other chats and rows from before boards were per-chat - use it when the user asks what has been done before, or before reusing a role name. A workspace list is PAGED because the whole history is tens of thousands of characters: page one carries counts by status, the first `limit` rows and a `next` cursor; ask for the next page with limit/offset instead of reading everything into the step. Each task carries its linked child sessions; children[].running and runningChildSessionIds say which subagents are working NOW (from the runtime), which is NOT the same as the task being active: a task stays active until it is accepted, while its child may be idle or gone.',
    parameters: {
      scope: { type: 'string', enum: ['chat', 'workspace'], description: 'chat (default) lists this chat only; workspace lists the whole workspace history, one page at a time.' },
      status: { type: 'string', description: 'Optional status filter: open | active | review | blocked | paused | done | cancelled.' },
      limit: { type: 'integer', description: 'Rows per page. Default 25 (workspace) or 50 (chat); capped at 200.' },
      offset: { type: 'integer', description: 'Rows to skip; use the next.offset of the previous page.' },
    },
    output: out(),
    execute(args, exec) {
      const all = args.scope === 'workspace'
      const tasks = service.list(workingDir(exec.agent), {
        chatId: rootOf(exec.agent?.id),
        all,
      })
      const status = typeof args.status === 'string' && args.status !== '' ? args.status : ''
      const filtered = status === '' ? tasks : tasks.filter((task) => task.status === status)
      const limit = Math.min(200, Math.max(1, Number.isSafeInteger(args.limit) && args.limit > 0 ? args.limit : (all ? 25 : 50)))
      const offset = Number.isSafeInteger(args.offset) && args.offset > 0 ? args.offset : 0
      const counts = {}
      for (const task of tasks) counts[task.status] = (counts[task.status] ?? 0) + 1
      const page = filtered.slice(offset, offset + limit)
      const nextOffset = offset + page.length
      return Promise.resolve({
        ok: true,
        scope: all ? 'workspace' : 'chat',
        ...(status === '' ? {} : { status }),
        total: filtered.length,
        counts,
        tasks: page,
        ...(nextOffset < filtered.length ? { next: { limit, offset: nextOffset } } : {}),
        ...(nextOffset < filtered.length ? { hint: 'More rows exist; call task_list again with next.limit and next.offset instead of reading everything.' } : {}),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_update',
    description: 'Compare-and-set one task. Pass the revision you read; a stale revision is rejected with the current task. This is how a human or the orchestrator changes status, scope, non-scope, acceptance or the result summary. Answers with a compact confirmation (id, revision, status), not the whole task: read the full row with task_get when you need it. With the project-state core mounted the updated task is mirrored into state/task/ and the projections are regenerated.',
    parameters: {
      id: { type: 'string', required: true, description: 'Task id.' },
      expectedRevision: { type: 'integer', required: true, description: 'Task revision you read.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer required when the task already has one: {what, why, status, fromYou}; at most 500 characters; linted against the generated language rules.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
      status: { type: 'string', enum: EDITABLE_STATUSES, description: 'New status: open | active | review | blocked | cancelled | needs-rebrief. Use task_pause/task_resume/task_close for paused/done. open->active needs a role+owner or an inline task; ->review needs a result summary and evidence; blocked needs a reason; needs-rebrief parks OPEN work until a new brief; done and cancelled are terminal.' },
      reason: { type: 'string', description: 'Why the task is blocked. Required when moving it to blocked, and a BLANK reason on a blocked task is refused (needs_reason) - omit the field to keep the current one.' },
      title: { type: 'string', description: 'New title.' },
      objective: { type: 'string', description: 'New objective.' },
      // ONE KEY, TWO SHAPES, AND THE KEY IS NAMED ONCE. The list is the column; the string
      // 'workspace' is the root's widening route to another chat's task (the same word
      // task_note/task_cancel/task_close take). Declared as oneOf so the two meanings share
      // one declaration instead of two keys where the later one silently shadowed the array.
      scope: {
        oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'string', enum: ['workspace'] }],
        description: 'New scope list. The string "workspace" instead lets a ROOT agent write a task another chat created (the ledger is one per workspace); refused for child sessions.',
      },
      nonScope: { type: 'array', items: { type: 'string' }, description: 'New non-scope list.' }, ...BUDGET_PARAMETERS,
      acceptance: { type: 'array', items: { type: 'string' }, description: 'New acceptance list.' },
      resultSummary: { type: 'string', description: 'Result summary.' },
      resultEvidence: { type: 'array', items: { type: 'string' }, description: 'Commands, outputs and files that prove the result.' },
      resultArtifacts: { type: 'array', items: { type: 'string' }, description: 'Handoff or artifact paths.' },
      resultDecisions: { type: 'array', items: { type: 'string' }, description: 'Decisions worth carrying forward.' },
      resultRisks: { type: 'array', items: { type: 'string' }, description: 'Known risks or unknowns.' },
      priority: { type: 'string', enum: PRIORITIES, description: 'low | normal | high.' },
      class: { type: 'string', enum: TASK_CLASSES, description: 'incident | committed | improvement | invariant. Changing class is an owner decision; class incident needs the owner or an agent quoting the owner.' },
      severity: { type: 'string', enum: TASK_SEVERITIES, description: 'blocker | major | minor; only with class incident.' },
      classBy: { type: 'object', additionalProperties: false, description: 'Who set the class: {by: "owner"} or {by: "agent", quote: <the owner\'s verbatim words>}.', properties: { by: { type: 'string', enum: ['owner', 'agent'] }, quote: { type: 'string' } } },
      reqIds: { type: 'array', items: { type: 'string' }, description: 'Several REQs this task covers; a batch edits the list in place instead of creating another task.' },
      waiver: { type: 'object', additionalProperties: false, description: 'Explicit waiver: {reason, by: "human"} for a lifecycle refusal (steps_incomplete, req_required).', properties: { reason: { type: 'string' }, by: { type: 'string' } } },
      steps: { type: 'array', items: { type: 'string' }, description: 'The steps of the batch, in order.' },
      stepsDone: { type: 'integer', description: 'How many steps are done (0..steps.length); the board shows the progress.' },
      verification: { type: 'string', enum: ['proof', 'case', 'independent'], description: 'P2 verification level. proof: run the product and quote it. case: proof plus one case when worthwhile. independent: every criterion needs another preset to write and run the acceptance case against a wrong-product red. Change it before work starts; the close reads it.' },
      changeClass: { type: 'string', enum: CHANGE_CLASSES, description: 'The declared change class L0/ops/L1/L2 (ops: a manifest version bump, no Analysis Record needed). The close recomputes it from the task scope and refuses class_mismatch when the declared class is lighter than the actual one.' },
      criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, text: { type: 'string' } }, additionalProperties: false, description: 'Acceptance criteria with stable ids; a bare string gets AC-n. An independent task closes only when every criterion is covered by an acceptable case.' } },
      constraints: { type: 'array', items: { type: 'string' }, description: 'Standing rules the work must obey.' },
      reviewedTaskIds: { type: 'array', items: { type: 'string' }, description: 'Batch review: the 2-8 task ids this ONE review task covers.' },
      dependsOn: { type: 'array', items: { type: 'string' }, description: 'Replace the task ids whose OUTPUT this work consumes. The task cannot become active while any of them is not done (dependency_open names them); an empty list removes the chain.' },
      reviewResults: { type: 'array', items: { type: 'object', properties: { taskId: { type: 'string' }, verdict: { type: 'string', enum: ['pass', 'fail'] }, findings: { type: 'array', items: { type: 'string' } }, evidence: { type: 'array', items: { type: 'string' } } }, additionalProperties: false, description: 'The per-task verdict of a batch review: one entry for every reviewedTaskIds entry. The review task closes only when every reviewed task has a verdict.' } },
      caseIds: { type: 'array', items: { type: 'string' }, description: 'The case ids this task owes for acceptance. Use it to attach a case that case_record could not link (no taskboard mounted at write time) or to detach one. An empty list means the task owes no case.' },
      chore: { type: 'boolean' }, choreReason: { type: 'string' },
    },
    output: out(),
    async execute(args, exec) {
      const widened = workspaceScope(args, exec)
      if (widened.refused !== undefined) return Promise.resolve(widened.refused)
      const patch = {}
      for (const key of TASK_UPDATE_FIELDS) {
        // `scope` is the list (a column) or the widening string (a permission). Only the array
        // is a column value; the string travelled to workspaceScope above.
        if (key === 'scope' && args[key] !== undefined && !Array.isArray(args[key])) continue
        if (args[key] !== undefined) patch[key] = args[key]
      }
      if (args.resultSummary !== undefined || args.resultEvidence !== undefined || args.resultArtifacts !== undefined || args.resultDecisions !== undefined || args.resultRisks !== undefined) {
        patch.result = {
          summary: args.resultSummary,
          evidence: args.resultEvidence,
          artifacts: args.resultArtifacts,
          decisions: args.resultDecisions,
          risks: args.resultRisks,
        }
      }
      const cwd = workingDir(exec.agent)
      // A scope-only edit is mechanical: keep the existing human layer instead of asking for it again.
      const mechanical = Object.keys(patch).length > 0 && Object.keys(patch).every((key) => ['scope', 'nonScope', 'expectedFiles', 'expectedNetLines'].includes(key))
      const existing = mechanical && args.human === undefined ? service.get(cwd, args.id) : undefined
      const humanInput = args.human === undefined && existing?.human !== undefined ? existing.human : args.human
      const human = humanFieldProblem(humanInput, cwd)
      if (!human.ok) return human
      const result = service.update(cwd, { id: args.id, expectedRevision: args.expectedRevision, patch, scope: widened.scope, chatId: rootOf(exec.agent?.id) })
      if (result !== undefined && result?.ok !== false) {
        const taskMirror = await service.flushMirror(cwd, { views: false })
        return { ...compact({ id: args.id }, result), ...(taskMirror === null ? {} : { taskMirror }) }
      }
      return result
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_note',
    description: 'Append one note to a task timeline without changing its structured fields. Answers with a compact confirmation (id, revision, status, updatedAt, the note), not the whole task: read the full row with task_get when you need it.',
    parameters: {
      id: { type: 'string', required: true, description: 'Task id.' },
      text: { type: 'string', required: true, description: 'The note.' },
      scope: { type: 'string', enum: ['workspace'], description: "'workspace' lets a ROOT agent note on a task another chat created (the ledger is one per workspace). Refused for child sessions." },
    },
    output: out(),
    execute(args, exec) {
      const widened = workspaceScope(args, exec)
      if (widened.refused !== undefined) return Promise.resolve(widened.refused)
      return Promise.resolve(service.note(workingDir(exec.agent), { ...args, scope: widened.scope, chatId: rootOf(exec.agent?.id) }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_batch',
    description: 'Run several task operations in ONE step and ONE board write: create, update, note, close, cancel, applied in the order given. Use it instead of ten separate calls when a set of tasks moves together (close five tasks, each with a note). Every operation runs the same function and the same gates as its single tool - the requirement basis, the dependsOn order, the cancel reason and the proof at close are NOT bypassed. A refused operation is named in its own row and the operations before it stay applied; the report never claims a whole-batch success when one row failed. Returns one compact row per operation (index, op, id, ok, status, revision, code), never the whole task.',
    parameters: {
      operations: {
        type: 'array',
        required: true,
        description: 'The operations, in the order they must apply. One row each in the report.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            op: { type: 'string', required: true, enum: ['create', 'update', 'note', 'close', 'cancel'], description: 'Which single tool this operation stands for.' },
            id: { type: 'string', description: 'Task id (update, note, close, cancel).' },
            expectedRevision: { type: 'integer', description: 'For update: the revision you read (compare-and-set, same rule as task_update).' },
            patch: { type: 'object', additionalProperties: true, description: 'For update: the fields to change, the same fields task_update takes (status, reason, title, objective, scope, nonScope, acceptance, priority, reqIds, steps, stepsDone, dependsOn, resultSummary, resultEvidence, ...).' },
            title: { type: 'string', description: 'For create: short task title.' },
            objective: { type: 'string', description: 'For create: the outcome in one paragraph.' },
            scope: { type: 'array', items: { type: 'string' }, description: 'For create: what the work may touch.' },
            nonScope: { type: 'array', items: { type: 'string' }, description: 'For create: what it must not touch.' }, ...BUDGET_PARAMETERS,
            acceptance: { type: 'array', items: { type: 'string' }, description: 'For create: how the result will be judged.' },
            role: { type: 'string', description: 'For create: the specialist role, unless inline is true.' },
            preset: { type: 'string', description: 'For create: the role preset id, when known.' },
            inline: { type: 'boolean', description: 'For create: true when the caller does the work itself.' },
            parentId: { type: 'string', description: 'For create: optional parent task id.' },
            priority: { type: 'string', enum: PRIORITIES, description: 'For create/update: low | normal | high.' },
            reqId: { type: 'string', description: 'For create: the REQ this task implements.' },
            reqIds: { type: 'array', items: { type: 'string' }, description: 'For create: several REQs this task covers.' },
            dependsOn: { type: 'array', items: { type: 'string' }, description: 'For create: task ids whose output this work consumes.' },
            chore: { type: 'boolean', description: 'For create: justified housekeeping instead of a requirement.' },
            choreReason: { type: 'string', description: 'For create: why the chore is needed (required with chore:true).' },
            human: { type: 'object', additionalProperties: false, description: 'For create: the human layer {what, why, status, fromYou}; same rule as task_create.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
            class: { type: 'string', enum: TASK_CLASSES, description: 'For create: incident | committed | improvement | invariant, same rule as task_create.' },
            causeId: { type: 'string', description: 'For create: the confirmed cause shared with affected case measurements.' },
            severity: { type: 'string', enum: TASK_SEVERITIES, description: 'For create: blocker | major | minor, only with class incident.' },
            classBy: { type: 'object', additionalProperties: false, description: 'For create: who set the class, same shape as task_create.', properties: { by: { type: 'string', enum: ['owner', 'agent'] }, quote: { type: 'string' } } },
            waiver: { type: 'object', additionalProperties: false, description: 'For create: explicit waiver of a lifecycle gate, same shape as task_create.', properties: { reason: { type: 'string' }, by: { type: 'string' } } },
            steps: { type: 'array', items: { type: 'string' }, description: 'For create: the steps of the work, in order.' },
            stepsDone: { type: 'integer', description: 'For create: how many steps are done.' },
            verification: { type: 'string', enum: ['proof', 'case', 'independent'], description: 'For create: P2 verification level, same rule as task_create.' },
            changeClass: { type: 'string', enum: CHANGE_CLASSES, description: 'For create: the declared change class L0/ops/L1/L2, same rule as task_create.' },
            criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, text: { type: 'string' } }, additionalProperties: false }, description: 'For create: acceptance criteria with stable ids.' },
            constraints: { type: 'array', items: { type: 'string' }, description: 'For create: standing rules the work must obey.' },
            reviewedTaskIds: { type: 'array', items: { type: 'string' }, description: 'For create: batch review task ids.' },
            caseIds: { type: 'array', items: { type: 'string' }, description: 'For create: case ids this task owes.' },
            text: { type: 'string', description: 'For note: the note text.' },
            reason: { type: 'string', description: 'For cancel: why the task is abandoned.' },
            resultSummary: { type: 'string', description: 'For close: what was achieved.' },
            resultEvidence: { type: 'array', items: { type: 'string' }, description: 'For close: at least one command, output or file proving it.' },
            resultArtifacts: { type: 'array', items: { type: 'string' }, description: 'For close: artifact paths.' },
            resultDecisions: { type: 'array', items: { type: 'string' }, description: 'For close: decisions worth carrying forward.' },
            resultRisks: { type: 'array', items: { type: 'string' }, description: 'For close: known risks or unknowns.' },
          },
        },
      },
    },
    output: out(),
    async execute(args, exec) {
      const cwd = workingDir(exec.agent)
      // B4: a create operation carries the same human layer as task_create.
      for (const op of Array.isArray(args.operations) ? args.operations : []) {
        if (op?.op !== 'create' || op.human === undefined) continue
        const human = humanFieldProblem(op.human, cwd)
        if (!human.ok) return human
      }
      const result = service.applyMany(cwd, args.operations, 'orchestrator', exec.agent?.id)
      // The state mirror runs ONCE for the whole batch, and only when something was written:
      // a batch that refused every row must not touch state/task/.
      if (result !== undefined && result?.ok !== false && Number(result?.applied ?? 0) > 0) {
        const taskMirror = await service.flushMirror(cwd, { views: false })
        return { ...result, ...(taskMirror === null ? {} : { taskMirror }) }
      }
      return result
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_link',
    description: 'Link one child session to a task and move the task active. Use it when a delegation was started outside delegate_task.',
    parameters: {
      id: { type: 'string', required: true, description: 'Task id.' },
      sessionId: { type: 'string', required: true, description: 'Child session id.' },
      label: { type: 'string', description: 'Child label.' },
      role: { type: 'string', description: 'Short human-readable role for the child.' },
    },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.linkChild(workingDir(exec.agent), { ...args, chatId: rootOf(exec.agent?.id) }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_break',
    description: 'Stop on an ambiguity and put a structured break on the row instead of choosing for the owner: a question, at least one option and the executor recommendation. The task becomes blocked and the break (question/options/recommendation/rationale) is visible in the task row and projection.',
    parameters: {
      id: { type: 'string', required: true, description: 'Task id.' },
      question: { type: 'string', required: true, description: 'The ambiguity the owner must decide.' },
      options: { type: 'array', items: { type: 'string' }, required: true, description: 'The choices, at least one.' },
      recommendation: { type: 'string', required: true, description: 'The option the executor recommends.' },
      rationale: { type: 'string', description: 'Why that option.' },
    },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.break(workingDir(exec.agent), { ...args, parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator' }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_pause',
    description: 'Pause a task and interrupt its linked child sessions. The task moves to paused; the return lists the interrupted children and any errors. A child that has already settled is an accepted no-op. reason is recorded on the paused timeline entry.',
    parameters: {
      id: { type: 'string', required: true, description: 'Task id.' },
      reason: { type: 'string', description: 'Why the task is paused; recorded on the paused timeline entry.' },
    },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.pause(workingDir(exec.agent), { ...args, parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator' }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_resume',
    description: 'Move a paused task back to active. It does not auto-prompt the child; open the child session to continue the interrupted turn.',
    parameters: { id: { type: 'string', required: true, description: 'Task id.' } },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.resume(workingDir(exec.agent), { id: args.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator' }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_cancel',
    description: 'Cancel one task or a batch (ids) and interrupt every linked child first. Use it for work that will not be finished: a paused task and a task that still has children can ONLY be abandoned this way (an ordinary update is refused). The reason is recorded as a decision on every result and as a timeline entry. A refused child stop cancels nothing and returns interrupt_failed; a batch reports each row separately and never claims a whole-batch success when one row was refused. done is terminal: an accepted task stays accepted. force:true skips the child interrupt for artifact cleanup when the linked sessions belong to a process that no longer exists.',
    parameters: {
      id: { type: 'string', description: 'Task id for a single cancel.' },
      ids: { type: 'array', items: { type: 'string' }, description: 'Task ids for a batch cancel: one ledger write, per-task results, partial by design.' },
      reason: { type: 'string', description: 'Why the work is being dropped, in one line. Shared by a batch and kept on every result and timeline.' },
      force: { type: 'boolean', description: 'Skip the child interrupt and mark linked children settled; only for a row whose sessions no longer exist (artifact cleanup). The owner asserts the work is dropped.' },
      scope: { type: 'string', enum: ['workspace'], description: "'workspace' lets a ROOT agent cancel a task another chat created (the ledger is one per workspace). Refused for child sessions." },
    },
    output: out(),
    execute(args, exec) {
      const widened = workspaceScope(args, exec)
      if (widened.refused !== undefined) return Promise.resolve(widened.refused)
      const base = { parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator', ...(widened.scope === undefined ? {} : { scope: widened.scope }) }
      if (Array.isArray(args.ids)) {
        return Promise.resolve(service.cancelMany(workingDir(exec.agent), { ...base, ids: args.ids, reason: args.reason }))
      }
      if (typeof args.id !== 'string' || args.id === '') return Promise.resolve({ ok: false, code: 'invalid', message: 'pass id or ids' })
      return Promise.resolve(service.cancel(workingDir(exec.agent), { ...base, id: args.id, reason: args.reason }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_close',
    description: 'Close one task or a batch (ids) as done. The result can arrive in the same call: resultSummary and at least one resultEvidence fill only fields that are missing, so a summary already recorded is never rewritten. The corrections can arrive too: changeClass, criteria and a verification level are recorded with the close, so a wrong class or a missing criteria list is one call instead of task_update plus a second close. EVERY blocker comes back in one refusal: findings lists the criteria, the class the diff needs, the case and the run, each with the action that clears it, and the first one keeps its own code. A task that is not in review is refused (needs_review); a close with no summary or evidence is refused (needs_result/needs_evidence); a batch returns per-task results and never claims a whole-batch success when one row was refused.',
    parameters: {
      id: { type: 'string', description: 'Task id for a single close.' },
      ids: { type: 'array', items: { type: 'string' }, description: 'Task ids for a batch close: one ledger write, per-task results, partial by design.' },
      resultSummary: { type: 'string', description: 'What was achieved. Used only where the task has no summary yet; an existing summary is never rewritten.' },
      resultEvidence: { type: 'array', items: { type: 'string' }, description: 'At least one command, output, file or observation proving the result. Used only where the task has no evidence yet.' },
      resultRuns: {
        type: 'array',
        description: 'The accepted case runs this close hands to the Analysis Record, as references (not text): each names the case, the run the case library measured, and the requirement criteria that run covered. The Analysis Record writes trace[].tasks[].evidence from them; a run it cannot admit is not written and proves nothing.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            caseId: { type: 'string', required: true, description: 'The case the run belongs to.' },
            runId: { type: 'string', required: true, description: 'The measured run in that case.' },
            requirementId: { type: 'string', description: 'The requirement this run proves (REQ-001). With it the run is attributed only to that requirement, not to every reqId of the task.' },
            coveredCriterionIds: { type: 'array', items: { type: 'string' }, description: 'The requirement criterion ids the run covered (legacy bare AC-n is qualified by the case reqId).' },
          },
        },
      },
      resultArtifacts: { type: 'array', items: { type: 'string' }, description: 'Handoff or artifact paths.' },
      resultDecisions: { type: 'array', items: { type: 'string' }, description: 'Decisions worth carrying forward.' },
      resultRisks: { type: 'array', items: { type: 'string' }, description: 'Known risks or unknowns.' },
      results: {
        type: 'array',
        description: 'Per-task results for a batch. Each entry overrides the shared result fields for that task id.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            id: { type: 'string', required: true, description: 'Task id this result belongs to.' },
            summary: { type: 'string', description: 'What was achieved for this task.' },
            evidence: { type: 'array', items: { type: 'string' }, description: 'Evidence for this task.' },
            artifacts: { type: 'array', items: { type: 'string' }, description: 'Artifact paths for this task.' },
            decisions: { type: 'array', items: { type: 'string' }, description: 'Decisions for this task.' },
            risks: { type: 'array', items: { type: 'string' }, description: 'Risks for this task.' },
            runs: {
              type: 'array',
              description: 'The accepted case runs for this task, as {caseId, runId, coveredCriterionIds} references.',
              items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  caseId: { type: 'string', required: true },
                  runId: { type: 'string', required: true },
                  requirementId: { type: 'string', description: 'The requirement this run proves for THIS row.' },
                  coveredCriterionIds: { type: 'array', items: { type: 'string' } },
                },
              },
            },
            changeClass: { type: 'string', enum: CHANGE_CLASSES, description: 'The declared change class recorded for THIS row with the close; a class still lighter than the row\'s measured diff is refused in the same answer.' },
            criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string', description: 'Stable id, for example AC-1 or REQ-12-C01.' }, text: { type: 'string', description: 'One checkable sentence.' } }, additionalProperties: false }, description: 'Acceptance criteria recorded with this close (the fix for CRITERIA_REQUIRED): an independent close counts these criteria in the same call. A bare string gets AC-n.' },
            verification: { type: 'string', enum: VERIFICATION_LEVELS, description: 'The verification level recorded for THIS row with the close. It may be raised, never lowered: the level decides whether a case is owed.' },
          },
        },
      },
      changeClass: { type: 'string', enum: CHANGE_CLASSES, description: 'The declared change class recorded with this close when the actual diff is heavier; the class gate is measured again on the corrected row, and a class still lighter than the diff is refused.' },
      criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string', description: 'Stable id, for example AC-1 or REQ-12-C01.' }, text: { type: 'string', description: 'One checkable sentence.' } }, additionalProperties: false }, description: 'Acceptance criteria recorded with this close (the fix for CRITERIA_REQUIRED): an independent close counts these criteria in the same call. A bare string gets AC-n.' },
      verification: { type: 'string', enum: VERIFICATION_LEVELS, description: 'The verification level recorded with this close. It may be raised, never lowered: a close that lowered it would drop the check the row is accepted against.' },
      scope: { type: 'string', enum: ['workspace'], description: "'workspace' lets a ROOT agent close a task another chat created (the ledger is one per workspace). Refused for child sessions." },
      shellResolution: {
        type: 'object',
        additionalProperties: false,
        description: 'The owner of the changed area resolving a product_shell_violation on THIS row: {reason, by}. by is backend for plugins/ and docs for docs/, and the session preset must match. by "root" is the row\'s PARENT session (the orchestrator) removing a false or stale guard record: the call must come from that parent session, the area rule is not replaced, and the reason is required. Without it the shell gate refuses as before.',
        properties: {
          reason: { type: 'string', description: 'What the area owner (or the parent session, for by "root") decided about the changed file(s); required and non-empty.' },
          by: { type: 'string', enum: ['backend', 'docs', 'root'], description: 'backend (plugins/), docs (docs/), or root: the row\'s parent session removing a false or stale guard record.' },
        },
      },
    },
    output: out(),
    execute(args, exec) {
      const widened = workspaceScope(args, exec)
      if (widened.refused !== undefined) return Promise.resolve(widened.refused)
      const result = {}
      for (const key of ['summary', 'evidence', 'artifacts', 'decisions', 'risks', 'runs']) {
        const source = 'result' + key.slice(0, 1).toUpperCase() + key.slice(1)
        if (args[source] !== undefined) result[key] = args[source]
      }
      const input = {
        parentSessionId: exec.agent?.id,
        chatId: rootOf(exec.agent?.id),
        actor: 'orchestrator',
        ...(widened.scope === undefined ? {} : { scope: widened.scope }),
        ...(Object.keys(result).length === 0 ? {} : { result }),
        ...(Array.isArray(args.results) ? { results: args.results } : {}),
        ...(args.changeClass === undefined ? {} : { changeClass: args.changeClass }),
        ...(args.criteria === undefined ? {} : { criteria: args.criteria }),
        ...(args.verification === undefined ? {} : { verification: args.verification }),
        ...(args.shellResolution === undefined ? {} : { shellResolution: args.shellResolution }),
        actorPreset: executorPreset(ctx, exec.agent),
      }
      const cwd = workingDir(exec.agent)
      if (Array.isArray(args.ids)) {
        return Promise.resolve(service.closeMany(cwd, { ...input, ids: args.ids })).then(async (outcome) => {
          if (outcome?.ok !== true) return outcome
          const taskMirror = await service.flushMirror(cwd, { views: false })
          return { ...outcome, ...(taskMirror === null ? {} : { taskMirror }) }
        })
      }
      if (typeof args.id !== 'string' || args.id === '') return Promise.resolve({ ok: false, code: 'invalid', message: 'pass id or ids' })
      const single = Array.isArray(args.results) ? args.results.find((entry) => entry?.id === args.id) : undefined
      const singleResult = single === undefined ? (Object.keys(result).length === 0 ? undefined : result) : single
      // THE ANSWER WAITS FOR THE REGISTER. The trace write is synchronous; the REQ row it proves
      // is a projection written right after. Draining it here means a close that returns an
      // accepted result already has the matching state/req row, without a second analysis_upsert.
      return Promise.resolve(service.close(cwd, { ...input, id: args.id, ...(singleResult === undefined ? {} : { result: singleResult }) })).then(async (outcome) => {
        if (outcome?.ok !== true) return outcome
        const taskMirror = await service.flushMirror(cwd, { views: false })
        return { ...outcome, ...(taskMirror === null ? {} : { taskMirror }) }
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_stop',
    description: 'Force-stop a linked child session without changing the task status: pass id for every child linked to a task, or sessionId for one child. The child is interrupted through the subagent runtime (the same service the human panel uses); the reason goes on the timeline, and the task status is left to the runtime settle event. Use task_cancel/task_pause/task_close when the task itself should change state. Pass planId and reason instead when a plan limit was reached: the tasks the plan item names and their dependents are paused (not independent ones), the reason and four owner choices go on each affected timeline, and the returned options are for the owner.',
    parameters: {
      id: { type: 'string', description: 'Task id whose linked children should stop.' },
      sessionId: { type: 'string', description: 'One child session id to stop.' },
      reason: { type: 'string', description: 'Why the stop is requested; recorded on every task that links the child, or with the limit reason.' },
      planId: { type: 'string', description: 'Plan item id whose limit was reached; routes to the orchestrator limit flow instead of stopping one task.' },
    },
    output: out(),
    async execute(args, exec) {
      if (typeof args?.planId === 'string' && args.planId.trim() !== '') {
        let limit
        let projectState
        try { limit = ctx.get('orchestratorLimit') } catch { limit = undefined }
        try { projectState = ctx.get('ccProjectState') } catch { projectState = undefined }
        if (typeof limit?.limitReached !== 'function') {
          return { ok: false, code: 'limit_unavailable', message: 'task_stop: the orchestrator limit flow is not mounted' }
        }
        return limit.limitReached({
          cwd: workingDir(exec.agent),
          chatId: rootOf(exec.agent?.id),
          parentSessionId: exec.agent?.id,
          planId: args.planId,
          reason: args.reason,
          projectState,
          taskboard: service,
        })
      }
      return service.stop(workingDir(exec.agent), { ...args, parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator' })
    },
  }))

  // THE ORCHESTRATOR ASKS THE SAME OPEN QUESTION AS THE OWNER: the same assignment row,
  // the same snapshot, the same one-question rule, and no new specialist is started.
  ctx.tools.register(defineTool({
    name: 'ask',
    description: 'Ask the assigned architect of this chat one question with a complete brief. The question text goes verbatim with the brief in one message; an incomplete brief sends nothing; a second open question is refused; a repeat of messageId returns the existing question.',
    parameters: {
      messageId: { type: 'string', required: true, description: 'Stable id of this question.' },
      text: { type: 'string', required: true, description: 'The question, verbatim.' },
      brief: { type: 'object', additionalProperties: true, description: 'Complete brief: {question, version, options, links, expectedResult, boundaries, doNotDuplicate, negativeExample, check, returnConditions}.' },
      waitUntil: { type: 'string', description: 'Optional ISO deadline; an overdue question is marked, stays open and still accepts a late answer.' },
      taskId: { type: 'string', description: 'Task whose work the architect reviews; the board measures its changed files from baseCommit.' },
      snapshot: { type: 'object', additionalProperties: true, description: 'Basis snapshot: {questionRev, initiative, analysisRev, planRevisions, workHash, taskId, baseCommit, scopeHash, diffHash}.' },
    },
    output: out(),
    async execute(args, exec) {
      // THE TOOL ASKS ONLY FROM THE ROOT OF THE CHAT. A child session cannot open a second
      // conversation with the architect; the shared owner function enforces the same rules.
      const invocation = { agent: exec.agent, signal: exec.signal }
      return askArchitect({ ctx, service, rootOf, invocation, op: args, rootOnly: true })
    },
  }))
  // THE ARCHITECT PUBLISHES ITS OWN FULL ANSWER. The tool works only for the assigned child
  // session of a chat with one open question, and stores the text verbatim with the measured
  // route. It never writes into the parent's journal.
  ctx.tools.register(defineTool({
    name: 'reply',
    description: 'Publish the complete answer of the assigned architect to the open question of its chat. Use verbatim text from the architect; the answer is stored with the question snapshot and measured route. A changed snapshot is refused architect_answer_stale and the question stays open; a repeat of messageId does not duplicate the answer.',
    parameters: {
      messageId: { type: 'string', description: 'The open question messageId.' },
      text: { type: 'string', required: true, description: 'The complete answer text, verbatim.' },
      snapshot: { type: 'object', additionalProperties: true, description: 'The question snapshot: {questionRev, briefHash, initiative, analysisRev, planRevisions, workHash}; questionId and chatId are checked from the open question.' },
    },
    output: out(),
    async execute(args, exec) {
      const cwd = workingDir(exec.agent)
      const callerId = typeof exec.agent?.session?.id === 'string' ? exec.agent.session.id : (typeof exec.agent?.id === 'string' ? exec.agent.id : '')
      const chatId = typeof rootOf === 'function' ? rootOf(callerId) : callerId
      const agent = (service.agents(cwd) ?? []).find((entry) => String(entry.role ?? '').toLowerCase() === 'architect' && entry.sessionId === callerId && entry.chatSessionId === chatId)
      if (agent === undefined) return { ok: false, code: 'architect_not_assigned', message: 'reply is available only to the assigned architect child of this chat' }
      const pending = agent.pendingQuestion ?? null
      if (pending === null) {
        const prior = (Array.isArray(agent.messages) ? agent.messages : []).find((entry) => entry.author === 'architect' && (entry.messageId === args.messageId || entry.questionId === args.messageId))
        if (prior !== undefined) return { ok: true, duplicate: true, questionId: prior.questionId, messageId: prior.messageId, text: prior.text, route: prior.route }
        return { ok: false, code: 'architect_no_question', message: 'there is no open question for this architect' }
      }
      const messageId = typeof args.messageId === 'string' ? args.messageId : ''
      if (messageId !== '' && messageId !== pending.messageId) return { ok: false, code: 'architect_no_question', message: 'reply names a question that is not open' }
      // R-H45: an answer speaks to the requirement version the question named. A changed version
      // makes the old answer stale and leaves the question open for the current version.
      if (typeof pending.initiative === 'string' && pending.initiative !== '' && pending.analysisRev !== undefined) {
        const analysis = typeof ctx.get === 'function' ? ctx.get('analysis') : undefined
        if (analysis !== undefined && typeof analysis.read === 'function') {
          const current = analysis.read(cwd, { initiative: pending.initiative })
          const currentRev = current?.ok === true && current.exists === true
            ? current.rev
            : (typeof analysis.latestRevision === 'function' ? analysis.latestRevision(pending.initiative) : null)
          if (Number.isSafeInteger(currentRev) && currentRev !== pending.analysisRev) {
            return { ok: false, code: 'architect_answer_stale', message: 'the requirement version changed after the question; the question stays open' }
          }
        }
      }
      const snapshot = args.snapshot !== null && typeof args.snapshot === 'object' ? args.snapshot : {}
      const optionalSnapshot = ['chatId', 'generation', 'questionId', 'taskId', 'baseCommit', 'scopeHash', 'diffHash', 'changed']
      for (const key of ['chatId', 'generation', 'questionId', 'questionRev', 'briefHash', 'initiative', 'analysisRev', 'planRevisions', 'workHash', 'taskId', 'baseCommit', 'scopeHash', 'diffHash', 'changed']) {
        if (pending[key] === undefined) continue
        const provided = snapshot[key]
        if (provided === undefined && optionalSnapshot.includes(key)) continue
        if (provided === undefined || JSON.stringify(provided) !== JSON.stringify(pending[key])) {
          return { ok: false, code: 'architect_answer_stale', message: 'the answer snapshot does not match the open question; the question stays open' }
        }
      }
      const prior = (Array.isArray(agent.messages) ? agent.messages : []).find((entry) => entry.author === 'architect' && entry.messageId === (messageId === '' ? pending.messageId : messageId))
      if (prior !== undefined) return { ok: true, duplicate: true, questionId: prior.questionId, messageId: prior.messageId, text: prior.text, route: prior.route }
      let measured = null
      if (typeof pending.taskId === 'string' && pending.taskId !== '') {
        const task = service.get(cwd, pending.taskId)
        if (task === undefined) return { ok: false, code: 'architect_answer_stale', message: 'the task of the open question is gone; the question stays open' }
        measured = service.measureReview(cwd, task)
        if (measured?.ok !== true || measured.baseCommit !== pending.baseCommit || measured.scopeHash !== pending.scopeHash || measured.diffHash !== pending.diffHash) {
          return { ok: false, code: 'architect_answer_stale', message: 'the measured work changed after the question; the question stays open' }
        }
      }
      const reviewed = Array.isArray(args.reviewed) ? args.reviewed : []
      const remarks = Array.isArray(args.remarks) ? args.remarks : []
      let route = null
      try { route = ctx.get?.('agents')?.get?.(agent.sessionId)?.model?.current?.() ?? null } catch { route = null }
      const answer = { chatId, generation: pending.generation, childId: agent.sessionId, questionId: pending.questionId, messageId: pending.messageId, turnId: pending.turnId, author: 'architect', addressee: 'owner', text: args.text, route, overdue: overdueOf(pending), at: new Date().toISOString() }
      const stored = service.registerAgent(cwd, { role: agent.role, label: agent.label, sessionId: agent.sessionId, preset: agent.preset ?? 'architect', chatSessionId: chatId, pendingQuestion: null, messages: [...(Array.isArray(agent.messages) ? agent.messages : []), answer] })
      if (stored?.ok === false) return { ok: false, code: 'architect_reply_not_saved', message: 'the answer was not stored' }
      const basis = {}
      for (const key of ['questionRev', 'briefHash', 'initiative', 'analysisRev', 'planRevisions', 'workHash', 'taskId', 'baseCommit', 'scopeHash', 'diffHash']) if (pending[key] !== undefined) basis[key] = pending[key]
      const hasReview = measured !== null || reviewed.length > 0 || remarks.length > 0
      let review = null
      if (hasReview) {
        const reviewEvent = {
          questionId: pending.questionId, messageId: pending.messageId, at: answer.at, basis,
          requirements: Array.isArray(pending.requirements) ? pending.requirements : [],
          changed: measured?.changed ?? [],
          reviewed,
          remarks,
          replies: [],
          measured: measured !== null,
          ...(measured === null ? { missingReason: 'вопрос не назвал задачу для измерения работы' } : {}),
          ...(measured === null ? {} : { taskId: pending.taskId, baseCommit: measured.baseCommit, scopeHash: measured.scopeHash, diffHash: measured.diffHash }),
        }
        try { review = await service.recordReview(cwd, reviewEvent) } catch { review = null }
      }
      return { ok: true, questionId: answer.questionId, messageId: answer.messageId, text: answer.text, route: answer.route, ...(review === null ? {} : { review }) }
    },
  }))
  ctx.tools.register(defineTool({
    name: 'task_remove',
    description: 'Remove a task from the workspace ledger. The task and its timeline are deleted; linked child sessions are deliberately left running, so pause or close first if they should stop.',
    parameters: { id: { type: 'string', required: true, description: 'Task id.' } },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.remove(workingDir(exec.agent), { id: args.id, chatId: rootOf(exec.agent?.id) }))
    },
  }))
}
