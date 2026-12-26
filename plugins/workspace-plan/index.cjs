'use strict'

const { z } = require('zod')

const MAX_TURNS = 8
const MAX_ROUTES = 4
const count = z.int().nonnegative()
const route = z.object({ provider: z.string(), model: z.string(), effort: z.string().optional() })
const turn = z.object({
  turn: count,
  startedAt: count,
  endedAt: count.optional(),
  reason: z.string().optional(),
  routes: z.array(route.extend({ calls: z.int().positive() })).max(MAX_ROUTES),
  truncated: z.boolean().optional(),
  totalTokens: count.optional(),
  attempts: count.optional(),
  lastAttempt: route.optional(),
  previousAttempts: z.array(route.nullable()).max(MAX_ROUTES - 1).optional(),
})
// Roll up the entire non-inherited history; the turn list is only a window.
// A missing counter is not zero. Failed streams are not committed replies.
const usageBucket = z.object({ calls: count, missing: count, tokens: count })
const emptyBucket = () => ({ calls: 0, missing: 0, tokens: 0 })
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
function addUsage(bucket, amount) {
  const valid = amount !== undefined && Number.isSafeInteger(bucket.tokens + amount)
  return { calls: bucket.calls + 1, missing: bucket.missing + (valid ? 0 : 1), tokens: bucket.tokens + (valid ? amount : 0) }
}
// Only price calls whose disjoint counters cover the whole call. A total alone
// cannot tell us which cache tariff applies. Never use the requested route.
const MAX_COST_ROUTES = 16
const routeName = z.string().min(1).max(256)
const costBucket = z.object({
  provider: routeName, model: routeName, calls: count,
  input: count, output: count, cacheRead: count, cacheWrite: count,
})
function addCost(costs, source, usage, total) {
  if (total === undefined) return costs
  const { provider, model } = source ?? {}
  if (![provider, model].every(name => typeof name === 'string' && name.trim() && name.length <= 256)) return costs
  const { inputTokens: input, outputTokens: output, cacheReadTokens: cacheRead = 0,
    cacheWriteTokens: cacheWrite = 0 } = usage
  if (input + output + cacheRead + cacheWrite !== total) return costs

  const index = costs.findIndex(r => r.provider === provider && r.model === model)
  if (index < 0 && costs.length >= MAX_COST_ROUTES) return costs
  const previous = costs[index]
  const row = { provider, model, calls: (previous?.calls ?? 0) + 1, input, output, cacheRead, cacheWrite }
  if (previous) {
    for (const key of ['input', 'output', 'cacheRead', 'cacheWrite']) {
      row[key] += previous[key]
      if (!validCount(row[key])) return costs
    }
  }
  const next = costs.slice()
  next[index < 0 ? costs.length : index] = row
  return next
}
const viewSchema = z.object({
  createdAt: count,
  role: z.string().optional(),
  count,
  turns: z.array(turn).max(MAX_TURNS),
  replies: usageBucket,
  summaries: usageBucket,
  costs: z.array(costBucket).max(MAX_COST_ROUTES),
  attempts: count,
})

function sameRoute(a, b) {
  return a === b || (a && b && a.provider === b.provider && a.model === b.model && a.effort === b.effort)
}

function recordReply(current, source, request, tokens) {
  const { provider = '', model = '' } = source ?? {}
  const next = { provider, model, calls: 1 }
  if (request?.effort && request.provider === provider && request.model === model) next.effort = request.effort

  const routes = current.routes.slice()
  const last = routes.at(-1)
  if (sameRoute(last, next)) routes[routes.length - 1] = { ...last, calls: last.calls + 1 }
  else routes.push(next)
  const updated = { ...current, routes }
  if (routes.length > MAX_ROUTES) {
    routes.shift()
    updated.truncated = true
  }

  // Once a reply lacks an exact total, later replies cannot restore the sum.
  const previous = last ? current.totalTokens : 0
  if (previous !== undefined && tokens !== undefined && Number.isSafeInteger(previous + tokens)) {
    updated.totalTokens = previous + tokens
  } else {
    delete updated.totalTokens
  }
  return updated
}

function apply(state, { seq, type, time, data }) {
  if (seq < state.inheritedEventCount) return state
  let { view } = state
  // Count a child reply even if the opening turn marker belongs to its parent.
  let tokens
  if (type === 'assistant/message' || (type === 'compaction/summary' && data.llmStreamCall === true)) {
    const reply = type === 'assistant/message'
    const bucket = reply ? 'replies' : 'summaries'
    tokens = exactTotal(data.usage)
    const costs = addCost(view.costs, reply ? data.message?.source : data, data.usage, tokens)
    view = { ...view, [bucket]: addUsage(view[bucket], tokens), costs }
    if (!reply) return { ...state, view }
  }
  if (type === 'assistant/attempt') view = { ...view, attempts: view.attempts + 1 }
  if (type === 'agent-preset/selected') {
    const role = data.agentPreset
    return role === view.role ? state : { ...state, view: { ...view, role } }
  }
  if (type === 'request/header') {
    // header.config contains resolved controls, even when supplied by the adapter.
    const { provider, model, reasoningEffort } = data.header.config
    const request = { provider, model, ...(reasoningEffort ? { effort: reasoningEffort } : {}) }
    return sameRoute(state.request, request) ? state : { ...state, request }
  }
  if (type === 'turn/start') {
    const started = { turn: data.turn, startedAt: time, routes: [] }
    const turns = [...view.turns, started].slice(-MAX_TURNS)
    return { ...state, view: { ...view, count: view.count + 1, turns } }
  }
  if (type !== 'assistant/message' && type !== 'assistant/attempt' && type !== 'turn/end') return state
  const current = view.turns.at(-1)
  if (!current || current.endedAt !== undefined || current.turn !== data.turn) return view === state.view ? state : { ...state, view }
  let updated
  if (type === 'turn/end') updated = { ...current, endedAt: time, reason: data.reason.kind }
  else if (type === 'assistant/attempt') {
    // Not an assistant/message: keep this separate from recorded replies and token totals.
    updated = { ...current, attempts: (current.attempts ?? 0) + 1 }
    if (current.attempts) {
      updated.previousAttempts = [...(current.previousAttempts ?? []), current.lastAttempt ?? null].slice(1 - MAX_ROUTES)
    }
    if (state.request) updated.lastAttempt = state.request
    else delete updated.lastAttempt
  } else updated = recordReply(current, data.message?.source, state.request, tokens)
  return { ...state, view: { ...view, turns: [...view.turns.slice(0, -1), updated] } }
}

exports.name = '@cc/dsh-workspace-plan'
exports.inject = ['sessionProjections', 'tools', 'sandboxPolicy']
exports.apply = async function (ctx) {
  await ctx.sessionProjections.register({
    key: 'workspacePlanActivity',
    stateVersion: 5,
    stateSchema: z.object({
      inheritedEventCount: count,
      request: route.nullable(),
      view: viewSchema,
    }),
    init({ createdAt, agentPreset }, inheritedEventCount) {
      const view = { createdAt, count: 0, turns: [], replies: emptyBucket(), summaries: emptyBucket(), costs: [], attempts: 0 }
      if (agentPreset !== undefined) view.role = agentPreset
      return { inheritedEventCount, request: null, view }
    },
    apply,
    wire: { viewSchema, view: state => state.view },
  })
  require('./events.cjs').register(ctx)
}
