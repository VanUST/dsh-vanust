import { workingDir } from './model.mjs'
import { createHash } from 'node:crypto'
import { name } from './model.mjs'

const BRIEF_FIELDS = {
  question: ['question', 'questionText'],
  version: ['version', 'versionSnapshot', 'questionRev'],
  options: ['options'],
  links: ['links', 'verifiableLinks'],
  expectedResult: ['expectedResult', 'result', 'outcome'],
  boundaries: ['boundaries', 'freeDecisionBounds', 'freeDecision', 'freeDecisionBoundaries'],
  doNotDuplicate: ['doNotDuplicate', 'whatNotToDuplicate', 'notDuplicate'],
  negativeExample: ['negativeExample', 'negative'],
  check: ['check', 'verification', 'checks'],
  returnConditions: ['returnConditions', 'return', 'returnTo'],
}

const present = (value) => value !== undefined && value !== null && !(typeof value === 'string' && value.trim() === '') && !(Array.isArray(value) && value.length === 0)
export function briefProblem(brief) {
  if (brief === null || typeof brief !== 'object' || Array.isArray(brief)) return Object.keys(BRIEF_FIELDS)
  return Object.entries(BRIEF_FIELDS).filter(([, aliases]) => !aliases.some((key) => present(brief[key]))).map(([field]) => field)
}
export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (value !== null && typeof value === 'object') return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
  return JSON.stringify(value === undefined ? null : value)
}
export function overdueOf(pending, now = Date.now()) {
  const raw = pending?.waitUntil
  if (raw === undefined || raw === null || raw === '') return false
  const at = typeof raw === 'number' ? raw : Date.parse(String(raw))
  return Number.isFinite(at) && now > at
}

/**
 * The ONE owner of the ask rules: brief, one open question, question id, owner route check,
 * delivery, snapshot and briefHash. The /architect command and the orchestrator ask tool are
 * thin wrappers over this function.
 */
export async function askArchitect({ ctx, service, rootOf, invocation, op, rootOnly = false }) {
  const cwd = workingDir(invocation.agent)
  const actorSessionId = typeof invocation.agent?.session?.id === 'string' ? invocation.agent.session.id : (typeof invocation.agent?.id === 'string' ? invocation.agent.id : '')
  const header = invocation.agent?.session?.header ?? {}
  const isRoot = typeof rootOf === 'function'
    ? rootOf(actorSessionId) === actorSessionId
    : !(typeof header.parentSession === 'string' && header.parentSession !== '') && !(typeof header.delegationDepth === 'number' && header.delegationDepth > 0) && header.origin !== 'subagent'
  if (rootOnly && !isRoot) return { ok: false, code: 'ask_root_only', message: 'ask is available only from the root session of the chat' }
  const chatId = typeof rootOf === 'function' ? rootOf(actorSessionId) : actorSessionId
  try {
    await service.whenRestored(cwd)
    const agent = service.findAgent(cwd, 'ARCHITECT', chatId)
    if (agent === undefined) return { ok: false, code: 'architect_unassigned', message: 'this chat has no assigned architect; start one with delegate_task, not a replacement here' }
    const messageId = typeof op?.messageId === 'string' ? op.messageId.trim() : ''
    const text = typeof op?.text === 'string' ? op.text : ''
    if (messageId === '' || text.trim() === '') return { ok: false, code: 'ask_fields_required', message: 'ask needs messageId and text' }
    const brief = op?.brief
    const missing = briefProblem(brief)
    if (missing.length > 0) return { ok: false, code: 'architect_brief_incomplete', message: `brief is incomplete (${missing.join(', ')}); nothing was sent` }
    const pending = agent.pendingQuestion ?? null
    if (pending !== null) {
      if (pending.messageId === messageId && pending.text === text) return { ok: true, duplicate: true, chatId, generation: pending.generation, childId: pending.childId, questionId: pending.questionId, turnId: pending.turnId }
      return { ok: false, code: 'architect_busy_question', message: 'one open question per assignment; read the current question or wait for its answer' }
    }
    const childId = typeof agent.sessionId === 'string' ? agent.sessionId : ''
    const live = ctx.get?.('agents')?.get?.(childId)
    const roleModel = ctx.get?.('roleModel')
    const chosen = typeof roleModel?.primaryRouteFor === 'function' ? roleModel.primaryRouteFor('architect') : null
    let actual = null
    try { actual = live?.model?.current?.() ?? null } catch { actual = null }
    if (chosen !== null && actual !== null && (String(actual.provider) !== String(chosen.provider) || String(actual.model) !== String(chosen.model) || (chosen.reasoningEffort !== undefined && String(actual.reasoningEffort ?? '') !== String(chosen.reasoningEffort)))) {
      return { ok: false, code: 'architect_route_mismatch', message: `the child runs on ${actual.provider}/${actual.model}/${actual.reasoningEffort ?? 'default'}, not the owner route ${chosen.provider}/${chosen.model}/${chosen.reasoningEffort ?? 'default'}; refusing without substituting a model` }
    }
    const subagents = ctx.get?.('subagents')
    if (typeof subagents?.sendMessage !== 'function') return { ok: false, code: 'architect_delivery_unavailable', message: 'the subagent service cannot deliver the message; no replacement was started' }
    const generation = Number.isSafeInteger(agent.generation) ? agent.generation : 1
    const taskId = typeof op?.taskId === 'string' ? op.taskId.trim() : (typeof op?.snapshot?.taskId === 'string' ? op.snapshot.taskId.trim() : '')
    let measured = null
    if (taskId !== '') {
      const task = service.get(cwd, taskId)
      if (task === undefined) return { ok: false, code: 'review_task_unknown', message: 'taskId "' + taskId + '" is not on this board; nothing was sent' }
      if (typeof task.chatId === 'string' && task.chatId !== '' && task.chatId !== chatId) return { ok: false, code: 'review_task_other_chat', message: 'taskId "' + taskId + '" belongs to another chat; nothing was sent' }
      measured = service.measureReview(cwd, task)
      if (measured?.ok !== true) return { ok: false, code: measured?.code ?? 'review_measure_unavailable', message: 'the changed files of task "' + taskId + '" could not be measured; nothing was sent' }
    }
    const questionId = `q-${generation}-${messageId}`
    const turnId = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    const signal = invocation.signal ?? new AbortController().signal
    try {
      await subagents.sendMessage(invocation.agent, childId, [{ type: 'text', text: text + '\n\nБриф:\n' + JSON.stringify(brief, null, 2) }], { signal })
    } catch (error) {
      return { ok: false, code: 'architect_delivery_failed', message: `delivery failed (${error instanceof Error ? error.message : String(error)}); no replacement architect was started` }
    }
    const source = op?.snapshot !== null && typeof op?.snapshot === 'object' ? op.snapshot : op
    const basis = {}
    for (const key of ['questionRev', 'initiative', 'analysisRev', 'planRevisions', 'workHash']) if (source?.[key] !== undefined) basis[key] = source[key]
    if (measured !== null) {
      basis.taskId = taskId
      basis.baseCommit = measured.baseCommit
      basis.scopeHash = measured.scopeHash
      basis.diffHash = measured.diffHash
      basis.changed = measured.changed
    }
    const briefHash = createHash('sha256').update(canonical(brief)).digest('hex')
    basis.briefHash = briefHash
    const waitUntil = op?.waitUntil ?? brief?.waitUntil ?? null
    const message = { chatId, generation, childId, questionId, turnId, ...basis, brief, briefHash, waitUntil, author: 'owner', addressee: 'architect', text, at: new Date().toISOString() }
    const result = service.registerAgent(cwd, { role: agent.role, label: agent.label, sessionId: childId, preset: agent.preset ?? 'architect', chatSessionId: chatId, pendingQuestion: { messageId, text, ...message }, messages: [...(Array.isArray(agent.messages) ? agent.messages : []), message] })
    if (result?.ok === false) return { ok: false, code: 'architect_question_not_saved', message: 'the question was sent but its reference could not be saved' }
    return { ok: true, chatId, generation, childId, questionId, turnId, briefHash }
  } catch (error) {
    return { ok: false, code: 'ask_failed', message: error instanceof Error ? error.message : String(error) }
  }
}

export function registerApplyCommand(fields) {
  const { ctx, service, rootOf } = fields
  // ONE QUESTION AT A TIME, DIRECTLY TO THE PERMANENT ARCHITECT. The owner's text is sent
  // verbatim through the subagent service; no orchestrator model retells or filters it.
  ctx.commands.register({
    name: 'architect',
    description: 'Talk to the assigned architect of this chat. {"op":"ask","messageId":"...","text":"..."} sends the owner text verbatim and returns the stored question reference; {"op":"read"} returns the correspondence stored for this chat.',
    recordInput: false,
    handler: async (invocation) => {
      let op
      try {
        op = JSON.parse(invocation.rawInput)
      } catch {
        return { kind: 'error', text: 'architect: expected a JSON operation' }
      }
      const cwd = workingDir(invocation.agent)
      const actorSessionId = typeof invocation.agent?.session?.id === 'string' ? invocation.agent.session.id : ''
      const chatId = typeof rootOf === 'function' ? rootOf(actorSessionId) : actorSessionId
      try {
        await service.whenRestored(cwd)
        const agent = service.findAgent(cwd, 'ARCHITECT', chatId)
        if (agent === undefined) return { kind: 'error', text: 'architect: this chat has no assigned architect; start one with delegate_task, not a replacement here' }
        if (op?.op === 'read') {
          const pending = agent.pendingQuestion ?? null
          const current = op?.snapshot !== null && typeof op.snapshot === 'object' ? op.snapshot : null
          let basisChanged = false
          if (pending !== null && current !== null) {
            for (const key of ['chatId', 'generation', 'questionId', 'questionRev', 'briefHash', 'initiative', 'analysisRev', 'planRevisions', 'workHash']) {
              if (pending[key] !== undefined && current[key] !== undefined && JSON.stringify(current[key]) !== JSON.stringify(pending[key])) basisChanged = true
            }
          }
          return { kind: 'success', text: JSON.stringify({ ok: true, chatId, generation: agent.generation ?? 1, childId: agent.sessionId, messages: Array.isArray(agent.messages) ? agent.messages : [], pendingQuestion: pending === null ? null : { ...pending, overdue: overdueOf(pending) }, overdue: pending !== null && overdueOf(pending), basisChanged }) }
        }
        if (op?.op !== 'ask') return { kind: 'error', text: 'architect: unknown op; use ask or read' }
        const result = await askArchitect({ ctx, service, rootOf, invocation, op })
        if (result.ok !== true) return { kind: 'error', text: 'architect: ' + (result.message ?? result.code ?? 'ask refused') }
        return { kind: 'success', text: JSON.stringify(result) }
      } catch (error) {
        return { kind: 'error', text: `architect: ${error instanceof Error ? error.message : String(error)}` }
      }
    },
  })
  ctx.commands.register({
    name: 'taskboard',
    description: 'Apply one JSON operation to the workspace task ledger (used by the Tasks panel and the Project state panel).',
    recordInput: false,
    handler: async (invocation) => {
      let op
      try {
        op = JSON.parse(invocation.rawInput)
      } catch {
        return { kind: 'error', text: 'taskboard: expected a JSON operation' }
      }
      const cwd = workingDir(invocation.agent)
      try {
        // THE FIRST ACTION AFTER A LOST BOARD FINDS ITS ROW: the load-time restore is awaited,
        // so `get`/`update` do not answer not_found for a row the journal still holds.
        await service.whenRestored(cwd)
        // `owner-status` mirrors the row and writes the state journal before it answers, so
        // this one op is awaited; the others keep their synchronous result.
        const result = await service.applyOp(cwd, op, 'human', invocation.agent?.id)
        // A CLOSE THAT PROVED A REQUIREMENT HAS A REGISTER ROW TO CATCH UP. The trace write is
        // synchronous and the REQ mirror is scheduled right after it; the panel reads
        // state/req/<REQ>.md for its card, so this door waits for the same drain the tool does.
        if (op?.op === 'close' || op?.op === 'batch') await service.flushMirror(cwd, { views: false })
        if (result?.ok === false) {
          const details = []
          if (result.code) details.push(result.code)
          // A refusal may carry one readable sentence for the human (the panel shows this
          // text verbatim); the code alone does not say what to do about a full board.
          if (typeof result.message === 'string' && result.message !== '') details.push(result.message)
          if (result.task?.revision !== undefined) details.push(`current rev ${result.task.revision}`)
          if (Array.isArray(result.errors)) details.push(...result.errors)
          return { kind: 'error', text: `taskboard: ${details.join('; ')}` }
        }
        return { kind: 'success', text: JSON.stringify(result) }
      } catch (error) {
        return { kind: 'error', text: `taskboard: ${error.message}` }
      }
    },
  })
}
