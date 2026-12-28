'use strict'
// The event tool and the Git resolver validate the same plain JSON history.
const { isDeepStrictEqual } = require('node:util')
const { projectSteps, withScopes, validId, compareIds, filled, fail, checks, digest, outdated, LIMIT } = require('./planning.cjs')
const { taskContexts, validReview, validCriteria } = require('./src/progress.js')
const writers = new Set(['architect', 'backend', 'ux', 'devops'])
const active = new Set(['start', 'resume', 'revision', 'progress'])
const labels = {
  plan: 'Запланировано',
  start: 'Начато', progress: 'В работе', blocked: 'Блокер', handoff: 'Передача',
  resume: 'Продолжено', pause: 'Прервано', submit: 'На проверке', issue: 'Дефект', checked: 'Проверено',
  resolve: 'Согласовано продолжение', question: 'Вопрос владельцу', revision: 'Требование изменено',
}
const kind = op => op === 'question' ? 'ask' : op === 'revision' ? 'req'
  : checks.has(op) ? 'test' : ['blocked', 'pause'].includes(op) ? 'stop' : 'task'
// A list, when present, belongs to one requirement revision. No implicit
// criteria for a simple task and no credit for a duplicate or foreign id.
function coverage(requirement, observations) {
  const criteria = requirement.criteria
  if (criteria === undefined && observations === undefined) return { ok: true }
  if (!validCriteria(criteria)) {
    return { ok: false, code: 'invalid_criteria' }
  }
  const missing = new Set((criteria ?? []).map(c => c.id))
  if (observations !== undefined) {
    if (!Array.isArray(observations) || !observations.length ||
        observations.some(o => !filled(o?.detail) || !missing.delete(o.criterionId))) {
      return { ok: false, code: 'invalid_observations' }
    }
  }
  return missing.size ? { ok: false, code: 'missing_observations', missing: [...missing] } : { ok: true }
}

// Validate reloaded data as well as new calls: a hand-edited status is not a review.
function validStep(e, prior, authors) {
  if (!filled(e.title) || !filled(e.version) || e.agent?.id !== e.session || e.type !== kind(e.op) ||
      e.status !== labels[e.op] || (e.op !== 'checked' && !filled(e.next))) return false
  if (e.conditions !== undefined && (typeof e.conditions !== 'string' || !/^[a-f0-9]{64}$/.test(e.conditions))) return false
  if (e.request !== undefined && (!['start', 'resume', 'revision'].includes(e.op) ||
      !filled(e.request?.id) || !Number.isSafeInteger(e.request.seq) || e.request.seq < 0)) return false
  if (e.fromVersion !== undefined && e.op !== 'revision') return false
  if (e.returnTo !== undefined && (e.op !== 'issue' || e.returnTo !== prior?.session)) return false
  if (e.op === 'plan') return e.agent.role === 'architect' && e.planned === true &&
    e.id === 'plan:' + e.work && !!e.conditions && !e.build && !e.evidence
  if (e.planned !== undefined || prior?.op === 'plan') return false
  if (e.op === 'start') return writers.has(e.agent.role)
  if (!prior || !filled(e.detail) || e.title !== prior.title || Date.parse(e.at) < Date.parse(prior.at)) return false
  if (checks.has(e.op)) {
    return e.agent.role === 'tester' && !authors.has(e.session) && prior.op === 'submit' &&
      e.version === prior.version && filled(e.build) && prior.build === e.build && filled(e.evidence)
  }
  if (!writers.has(e.agent.role)) return false
  if (e.op === 'resolve') return e.agent.role === 'architect'
  if (e.op === 'question') return prior.op === 'blocked' && e.version === prior.version
  if (e.op === 'revision') return e.fromVersion === prior.version && e.version !== prior.version
  // Older journals recorded a requirement change as a resume.
  if (e.op === 'resume') return e.version !== prior.version || !['submit', 'checked'].includes(prior.op)
  return active.has(prior.op) && e.session === prior.session && e.version === prior.version &&
    (e.op !== 'submit' || filled(e.build)) && (e.op !== 'pause' || e.id === 'halt:' + prior.id)
}

function historyEvents(history) {
  if (history === null) return []
  if (!history || typeof history !== 'object' || Array.isArray(history) ||
      history.version !== 1 || !Array.isArray(history.events)) fail('invalid_history')
  return history.events
}

// Walk a branch only on demand. A resolve need not look before its earliest parent.
function* ancestors(e, byId, positions) {
  const floor = positions && Math.min(...e.parents.map(id => positions.get(id)))
  const seen = new Set(), stack = [...e.parents]
  while (stack.length) {
    const id = stack.pop()
    if (seen.has(id) || (positions && positions.get(id) < floor)) continue
    seen.add(id)
    const parent = byId.get(id)
    yield parent
    for (const p of parent.parents) stack.push(p)
  }
}

// A min-heap preserves the smallest-ready-id rule as new children become ready.
function takeFirst(ready) {
  const first = ready[0], last = ready.pop()
  if (!ready.length) return first
  let i = 0
  while (2 * i + 1 < ready.length) {
    let child = 2 * i + 1
    if (child + 1 < ready.length && compareIds(ready[child + 1], ready[child]) < 0) child++
    if (compareIds(last, ready[child]) <= 0) break
    ready[i] = ready[child]
    i = child
  }
  ready[i] = last
  return first
}
function enqueue(ready, id) {
  let i = ready.length
  while (i && compareIds(id, ready[(i - 1) >> 1]) < 0) {
    ready[i] = ready[(i - 1) >> 1]
    i = (i - 1) >> 1
  }
  ready[i] = id
}

function restore(plan, events) {
  if (!Array.isArray(plan?.requirements) || !Array.isArray(events)) fail('invalid_history')
  const requirements = new Map(), contexts = taskContexts(plan)
  for (const requirement of plan.requirements) {
    if (!validId(requirement?.id) || requirements.has(requirement.id)) fail('invalid_history')
    requirements.set(requirement.id, { ...requirement, taskContext: contexts.get(requirement.id) })
  }
  const base = new Set()
  const manual = plan.events ?? []
  if (!Array.isArray(manual)) fail('invalid_history')
  for (const event of manual) {
    if (!validId(event?.id) || base.has(event.id)) fail('invalid_history')
    base.add(event.id)
  }
  if (events.length + base.size > LIMIT) fail('invalid_history')

  const byId = new Map()
  for (const e of events) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) fail('invalid_history')
    if (!validId(e.id) || base.has(e.id) || byId.has(e.id)) fail('invalid_history')
    if (!Object.hasOwn(labels, e.op) || !validId(e.session) || !Number.isFinite(Date.parse(e.at)) ||
        !Array.isArray(e.parents) || typeof e.version !== 'string' || !requirements.has(e.requirement) ||
        !validId(e.work)) fail('invalid_history')
    if (e.observations !== undefined && e.op !== 'checked') fail('invalid_history')
    if (e.op === 'checked') {
      const target = requirements.get(e.requirement)
      if (!outdated(e, target) && !coverage(target, e.observations).ok) fail('invalid_history')
    }
    if (e.op === 'plan') {
      if (e.parents.length) fail('invalid_history')
    } else if (e.op === 'start') {
      if (e.work !== e.id || e.parents.length) fail('invalid_history')
    } else if (e.op === 'resolve') {
      if (e.parents.length < 2 || new Set(e.parents).size !== e.parents.length) fail('invalid_history')
    } else if (e.parents.length !== 1) fail('invalid_history')
    byId.set(e.id, e)
  }

  const children = new Map()
  for (const e of byId.values()) for (const id of e.parents) {
    const parent = byId.get(id)
    if (!parent || parent.work !== e.work) fail('invalid_history')
    if (!children.has(id)) children.set(id, [])
    children.get(id).push(e.id)
  }

  const left = new Map(), ready = [], positions = new Map()
  for (const e of byId.values()) {
    if (e.parents.length) left.set(e.id, e.parents.length)
    else enqueue(ready, e.id)
  }
  while (ready.length) {
    const id = takeFirst(ready)
    positions.set(id, positions.size)
    for (const child of children.get(id) ?? []) {
      const count = left.get(child) - 1
      left.set(child, count)
      if (!count) enqueue(ready, child)
    }
  }
  if (positions.size !== byId.size) fail('invalid_history')
  const order = [...positions.keys()]
  const authors = { get(id) {
    if (!byId.has(id)) return undefined
    const result = new Set()
    for (const e of ancestors(byId.get(id), byId)) if (!checks.has(e.op)) result.add(e.session)
    return result
  } }
  const heads = new Map(), writersSeen = new Set(), empty = new Set()
  for (const id of order) {
    const e = byId.get(id)
    const parents = e.parents.map(parentId => byId.get(parentId))
    if (parents.some(parent => parent.requirement !== e.requirement)) fail('invalid_history')
    let prior = parents[0]
    if (e.op === 'resolve') {
      if (parents.some(parent => parent.title !== prior.title)) fail('invalid_history')
      const at = new Date(Math.max(...parents.map(parent => Date.parse(parent.at)))).toISOString()
      prior = { title: prior.title, at }
      // A joined end cannot be an ancestor of another joined end.
      const ends = new Set(e.parents)
      for (const ancestor of ancestors(e, byId, positions)) {
        if (ancestor.parents.some(p => ends.has(p))) fail('invalid_history')
      }
    }
    if (!checks.has(e.op)) writersSeen.add(e.session)
    const inherited = checks.has(e.op) && writersSeen.has(e.session) ? authors.get(id) : empty
    if (!validStep(e, prior, inherited) || !validReview(e, prior)) fail('invalid_history')
    if (e.op === 'plan' || children.get(id)?.length) continue
    if (!heads.has(e.work)) heads.set(e.work, [])
    heads.get(e.work).push(e)
  }
  for (const list of heads.values()) list.sort((leftEvent, rightEvent) => compareIds(leftEvent.id, rightEvent.id))
  return withScopes(plan, { requirements, base, byId, heads, authors, order, ...projectSteps(manual, events, byId, requirements, base) }, contexts)
}

// Append-only union ordered by parents, then by id, independent of merge direction.
function mergeJournal(plan, base, ours, theirs) {
  const baseState = restore(plan, historyEvents(base))
  const oursState = restore(plan, historyEvents(ours))
  const theirsState = restore(plan, historyEvents(theirs))
  for (const [id, event] of baseState.byId) {
    const left = oursState.byId.get(id), right = theirsState.byId.get(id)
    if (!left || !right || !isDeepStrictEqual(left, event) || !isDeepStrictEqual(right, event)) {
      fail('invalid_history')
    }
  }
  const union = new Map()
  for (const source of [oursState.byId, theirsState.byId]) for (const [id, event] of source) {
    if (!union.has(id)) union.set(id, event)
    else if (!isDeepStrictEqual(union.get(id), event)) fail('id_conflict')
  }
  const merged = restore(plan, [...union.values()])
  const conflicts = []
  for (const [work, list] of [...merged.heads].sort(([left], [right]) => compareIds(left, right))) {
    if (list.length > 1) conflicts.push({ work, heads: list.map(event => event.id).sort(compareIds) })
  }
  return { journal: { version: 1, events: merged.order.map(id => merged.byId.get(id)) }, conflicts }
}

exports.digest = digest
exports.outdated = outdated
exports.coverage = coverage
exports.mergeJournal = mergeJournal
exports.restore = restore
exports.labels = labels
exports.kind = kind
exports.writers = writers
exports.checks = checks
exports.active = active
