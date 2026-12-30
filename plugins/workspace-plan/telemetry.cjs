'use strict'

const { z } = require('zod')
const { validId, checks } = require('./planning.cjs')
const { smallText } = require('./enforcement.cjs')

const MAX_TURNS = 32
const MAX_ROUTES = 4
const MAX_WORK = 6
const MAX_PENDING = 64
const MAX_MESSAGES = 64
const count = z.int().nonnegative()
const id = z.string().min(1).max(96)
const keys = ['input', 'output', 'cacheRead', 'cacheWrite']
const amounts = z.object({ input: count, output: count, cacheRead: count, cacheWrite: count, calls: count })
const route = z.object({
  failed: amounts.optional(), summary: amounts.optional(),
  provider: id, model: id, effort: id.optional(), calls: count, missing: count,
  input: count.optional(), output: count.optional(), cacheRead: count.optional(), cacheWrite: count.optional(),
})
const counters = {
  calls: 0, attempts: 0, compactions: 0, tools: 0, nestedTools: 0, errors: 0, invalid: 0,
  reminders: 0, userInputs: 0, nudges: 0, asks: 0, missing: 0,
  replacements: 0, continued: 0, retries: 0, planRefusals: 0, minorExceptions: 0, textEdits: 0,
}
const turn = z.object({
  turn: count, startedAt: count, endedAt: count.optional(), role: id.optional(), reason: id.optional(),
  workIds: z.array(id).max(MAX_WORK), reviewWorkIds: z.array(id).max(MAX_WORK).optional(),
  ...Object.fromEntries(Object.keys(counters).map(key => [key, count])),
  compactionErrors: count.optional(), workspaceReminders: count.optional(), autoContinuations: count.optional(),
  ownerAborts: count.optional(), instructionFeedback: count.optional(), routesTruncated: count.optional(),
  peakTokens: count.optional(), contextWindow: count.optional(), totalTokens: count.optional(),
  routes: z.array(route).max(MAX_ROUTES), truncated: z.boolean().optional(),
})
const schema = z.object({ turns: z.array(turn).max(MAX_TURNS) })
// Pairing data stays off the wire. Feedback can arrive after turn/end.
const stateSchema = {
  feedback: z.array(z.array(z.object({ messageId: z.string(), flagged: z.boolean() })).max(MAX_MESSAGES)).max(MAX_TURNS),
  context: z.object({ provider: id, model: id, contextWindow: count }).optional(),
  pending: z.array(z.object({
    callId: z.string(), wrapper: z.boolean().optional(), nested: z.boolean().optional(),
    textEdit: z.boolean().optional(), failed: z.boolean().optional(), open: id.optional(), review: z.boolean().optional(),
  })).max(MAX_PENDING),
}

const validCount = n => Number.isSafeInteger(n) && n >= 0
function exactTotal(usage) {
  if (!usage) return
  const { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, totalTokens } = usage
  const parts = [inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens].filter(n => n !== undefined)
  if (!parts.every(validCount)) return
  const sum = parts.reduce((a, b) => a + b, 0)
  if (!validCount(sum)) return
  if (totalTokens === undefined) return parts.length === 4 ? sum : undefined
  if (validCount(totalTokens) && (parts.length === 4 ? totalTokens === sum : totalTokens >= sum)) return totalTokens
}

function parts(usage, total) {
  if (total === undefined) return
  const { inputTokens: input, outputTokens: output, cacheReadTokens: cacheRead = 0,
    cacheWriteTokens: cacheWrite = 0 } = usage
  if (input + output + cacheRead + cacheWrite === total) return { input, output, cacheRead, cacheWrite }
}

const identifier = value => typeof value === 'string' && value.length <= 96 && /^[^\s\x00-\x1f]+$/u.test(value)
const sameModel = (a, b) => a && b && a.provider === b.provider && a.model === b.model

function modelCall(row, state, type, data) {
  const attempt = type === 'assistant/attempt'
  const summary = type === 'compaction/summary'
  const source = summary ? data : attempt ? state.request : data.message?.source
  // A failed attempt can be abandoned. Count a retry only when the model
  // actually runs again in this turn, not when the stream merely stops.
  if (!summary && row.attempts > row.retries) row.retries++
  row.calls++
  let usage = data.usage
  if (attempt) {
    row.attempts++
    // Stream records are snapshots, not increments. A failed stream may have no usage.
    usage ??= data.stream?.findLast(record => record.type === 'chunk' && record.chunk.type === 'usage')?.chunk.usage
  }
  const total = exactTotal(usage)
  const previous = row.calls === 1 ? 0 : row.totalTokens
  if (validCount(total) && validCount(previous + total)) row.totalTokens = previous + total
  else delete row.totalTokens
  const measured = parts(usage, total)
  // Pair the prompt peak with its own advertised window, not a later route's.
  const prompt = measured && measured.input + measured.cacheRead + measured.cacheWrite
  if (!summary && (row.peakTokens === undefined || prompt >= row.peakTokens)) {
    if (prompt !== undefined) row.peakTokens = prompt
    if (sameModel(source, state.context)) row.contextWindow = state.context.contextWindow
    else delete row.contextWindow
  }
  const { provider, model } = source ?? {}
  if (!identifier(provider) || !identifier(model)) {
    row.missing++
    return
  }
  const effort = !summary && sameModel(source, state.request) && identifier(state.request.effort)
    ? state.request.effort : undefined
  const index = row.routes.findIndex(r => sameModel(r, source) && r.effort === effort)
  if (index < 0 && row.routes.length >= MAX_ROUTES) {
    row.truncated = true
    row.routesTruncated = (row.routesTruncated ?? 0) + 1
    row.missing++
    return
  }
  const value = index < 0 ? { provider, model, ...(effort && { effort }), calls: 0, missing: 0 } : { ...row.routes[index] }
  value.calls++
  if (measured && keys.every(k => validCount((value[k] ?? 0) + measured[k]))) {
    for (const k of keys) value[k] = (value[k] ?? 0) + measured[k]
    // These are subsets of the totals, never extra calls to add to a bill.
    if (attempt || summary) {
      const field = attempt ? 'failed' : 'summary', before = value[field]
      value[field] = { calls: (before?.calls ?? 0) + 1 }
      for (const k of keys) value[field][k] = (before?.[k] ?? 0) + measured[k]
    }
  } else {
    row.missing++
    value.missing++
  }
  row.routes = row.routes.slice()
  row.routes[index < 0 ? row.routes.length : index] = value
}

function parse(text) {
  if (typeof text !== 'string') return
  try { return JSON.parse(text) } catch { return undefined }
}

function workspace(args) {
  const request = typeof args === 'string' ? parse(args) : args
  if (request?.op === 'open' && validId(request.id)) return { open: request.id }
  return checks.has(request?.op) ? { review: true } : {}
}

function receipt(row, request, content) {
  const result = content?.length === 1 && content[0].type === 'text' && parse(content[0].text)
  if (result?.ok === false) return ['invalid_input', 'invalid_id', 'bad_link', 'build_required', 'next_required',
    'detail_required', 'invalid_observations'].includes(result.code) ? 'INVALID_ARGS' : 'REJECTED'
  if (result?.ok !== true) return
  if (result.minor === true) row.minorExceptions++
  let work = result.work
  if (request.open) {
    const { pending = [], planned = [] } = result
    if (!Array.isArray(pending) || !Array.isArray(planned) || pending.length + planned.length !== 1) return
    work = (pending[0] ?? planned[0])?.work
    if (work !== request.open) return
  }
  if (!validId(work)) return
  if (!row.workIds.includes(work)) {
    if (row.workIds.length >= MAX_WORK) {
      row.truncated = true
      return
    }
    row.workIds = [...row.workIds, work]
  }
  if ((request.review || row.role === 'tester') && !row.reviewWorkIds?.includes(work)) {
    row.reviewWorkIds = [...(row.reviewWorkIds ?? []), work]
  }
}

function tool(row, pending, type, data) {
  const nested = type === 'tool/ptc-dispatch'
  const native = type === 'tool/call'
  if (native || nested) {
    row.tools++
    if (data.name === 'ask_user_question') row.asks++
  }
  const textEdit = (native || nested) && data.name === 'edit' && smallText(typeof data.arguments === 'string' ? parse(data.arguments) : data.arguments)
  if (native) {
    if (!textEdit && data.name !== 'run_code' && data.name !== 'workspace_event') return pending
    if (pending.length >= MAX_PENDING) {
      row.truncated = true
      return pending
    }
    const flags = textEdit ? { textEdit:true } : data.name === 'run_code' ? { wrapper: true } : workspace(data.arguments)
    return [...pending, { callId: data.callId, ...flags }]
  }
  const result = nested ? data : data.message
  const callId = nested ? data.rootCallId : result.toolCallId
  const call = pending.find(item => item.callId === callId)
  const request = nested ? data.name === 'workspace_event' && workspace(data.arguments) : call && !call.wrapper && call
  let code = data.error?.code
  if (!code && !result.isError && request) code = receipt(row, request, result.content)
  const failed = !!(code || result.isError)
  if (!failed && (nested ? textEdit : call?.textEdit)) row.textEdits++
  if (failed && (nested || !call?.failed)) {
    // Only the guard's fixed marker. Never retain the call, prompt, file or reason.
    if (result.isError && result.content?.[0]?.text?.startsWith('Error: [Plan] ')) row.planRefusals++
    row.errors++
    if (code === 'INVALID_ARGS') row.invalid++
  }
  if (nested) {
    // DSH settles each started dispatch once. Replace the wrapper on its first child.
    row.nestedTools++
    if (!call?.wrapper) return pending
    if (!call.nested) row.tools--
    return pending.map(item => item === call ? { ...call, nested: true, failed: call.failed || failed } : item)
  }
  return call ? pending.filter(item => item !== call) : pending
}

const resume = /^(?:продолжай|продолжи|продолжайте|дальше|continue|resume|go on)(?:\s+по\s+плану)?[.!]?$/iu
function message(row, data) {
  const kind = data.source?.kind
  if (kind === 'repeat-tool-reminder') row.reminders++
  else if (kind === 'workspace-plan' && data.source.tracksStops === true) row.autoContinuations ??= 0
  else if (kind === 'workspace-plan' && validId(data.source.work)) {
    // A continuation notice is the plan continuing a stopping answer, not a plan reminder.
    if (data.source.continuation === true) row.autoContinuations = (row.autoContinuations ?? 0) + 1
    else row.workspaceReminders = (row.workspaceReminders ?? 0) + 1
  } else if (kind === 'user') {
    row.userInputs++
    const block = data.content?.length === 1 && data.content[0]
    if (block?.type === 'text' && block.text.length <= 40 && resume.test(block.text.trim())) row.nudges++
  } else return false
  return true
}

function updateFeedback(state, data) {
  const messageId = data.item?.messageId ?? data.messageId
  const flagged = data.item?.rating === 'negative' && data.item.category === 'instruction-following'
  const index = state.feedback.findIndex(group => group.some(item => item.messageId === messageId))
  if (index < 0) return state
  const feedback = state.feedback.slice()
  feedback[index] = feedback[index].map(item => item.messageId === messageId ? { messageId, flagged } : item)
  const turns = state.view.metrics.turns.slice()
  const row = { ...turns[index] }
  if (feedback[index].some(item => item.flagged)) row.instructionFeedback = 1
  else delete row.instructionFeedback
  turns[index] = row
  return { ...state, feedback, view: { ...state.view, metrics: { turns } } }
}

function update(state, { type, data, time, surfaceOp }) {
  const { view } = state
  const { turns } = view.metrics
  if (type === 'request/context') {
    const { provider, model, contextWindow } = data
    const next = { ...state }
    if (identifier(provider) && identifier(model) && validCount(contextWindow) && contextWindow > 0) {
      next.context = { provider, model, contextWindow }
    } else delete next.context
    return next
  }
  if (type === 'feedback/message-put' || type === 'feedback/message-delete') return updateFeedback(state, data)
  let { pending, feedback: groups } = state
  let row
  if (type === 'turn/start') {
    row = { turn: data.turn, startedAt: time, ...counters, workIds: [], routes: [] }
    if (identifier(view.role)) row.role = view.role
    pending = []
    groups = [...groups.slice(1 - MAX_TURNS), []]
  } else {
    const current = turns.at(-1)
    if (!current || current.endedAt !== undefined || (data.turn !== undefined && data.turn !== current.turn)) return state
    row = { ...current }
    switch (type) {
      case 'turn/end':
        row.endedAt = time
        if (identifier(data.reason.kind)) row.reason = data.reason.kind
        if (row.reason === 'aborted' && data.reason.reason?.kind === 'user') row.ownerAborts = 1
        pending = []
        break
      case 'agent-preset/selected':
        if (identifier(view.role)) row.role = view.role
        break
      case 'user/message':
        if (surfaceOp?.op === 'replace' && data.source?.kind === 'compact-checkpoint') row.replacements++
        else if (!message(row, data)) return state
        break
      case 'compaction/end':
        if (data.error !== undefined) row.compactionErrors = (row.compactionErrors ?? 0) + 1
        break
      case 'compaction/summary':
        row.compactions++
        if (data.llmStreamCall === true) modelCall(row, state, type, data)
        break
      case 'assistant/message': case 'assistant/attempt':
        if (type === 'assistant/message' && typeof data.message?.id === 'string') {
          const group = [...groups.at(-1).slice(1 - MAX_MESSAGES), { messageId: data.message.id, flagged: false }]
          groups = [...groups.slice(0, -1), group]
          if (!group.some(item => item.flagged)) delete row.instructionFeedback
        }
        if (type === 'assistant/message' && row.replacements > row.continued) row.continued = row.replacements
        modelCall(row, state, type, data)
        break
      case 'tool/call': case 'tool/result': case 'tool/ptc-dispatch':
        pending = tool(row, pending, type, data)
        break
      default: return state
    }
  }
  const previous = type === 'turn/start' ? turns.slice(1 - MAX_TURNS) : turns.slice(0, -1)
  return { ...state, pending, feedback: groups, view: { ...view, metrics: { turns: [...previous, row] } } }
}

module.exports = { schema, stateSchema, update, validCount, exactTotal, parts }
