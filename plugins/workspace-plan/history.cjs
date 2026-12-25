'use strict'

// The journal rules live outside DSH and zod so the event tool and the Git
// resolver validate and restore the same history. Inputs are plain JSON objects.
const { isDeepStrictEqual } = require('node:util')
const { createHash } = require('node:crypto')

// A revision number alone is not proof that the reviewed conditions still match.
const digest = row => createHash('sha256').update(JSON.stringify([
  row.title, row.text, row.source, row.criteria, row.mandate,
])).digest('hex')
const outdated = (e, row) => String(row.version ?? '') !== e.version ||
  (e.conditions !== undefined && e.conditions !== digest(row))

const LIMIT = 500
const writers = new Set(['architect', 'backend', 'ux', 'devops'])
const checks = new Set(['issue', 'checked'])
const active = new Set(['start', 'resume', 'revision', 'progress'])
const labels = {
  start: 'Начато', progress: 'В работе', blocked: 'Блокер', handoff: 'Передача',
  resume: 'Продолжено', pause: 'Прервано', submit: 'На проверке', issue: 'Дефект', checked: 'Проверено',
  resolve: 'Согласовано продолжение', question: 'Вопрос владельцу', revision: 'Требование изменено',
}
const kind = op => op === 'question' ? 'ask' : op === 'revision' ? 'req'
  : checks.has(op) ? 'test' : ['blocked', 'pause'].includes(op) ? 'stop' : 'task'
const idPattern = /^[A-Za-z0-9_-][A-Za-z0-9._:-]{0,95}$/
const validId = value => typeof value === 'string' && idPattern.test(value) && !Object.hasOwn(Object.prototype, value)
const compareIds = (left, right) => left < right ? -1 : left > right ? 1 : 0
const filled = value => typeof value === 'string' && !!value.trim()

// A fixed code only: merge errors must not expose event ids or their contents.
function fail(code) {
  const error = new Error(code)
  error.code = code
  throw error
}

// A list, when present, belongs to one requirement revision. No implicit
// criteria for a simple task and no credit for a duplicate or foreign id.
function coverage(requirement, observations) {
  const criteria = requirement.criteria
  if (criteria === undefined && observations === undefined) return { ok: true }
  if (criteria !== undefined && (!Array.isArray(criteria) || !criteria.length || criteria.length > 100 ||
      criteria.some(c => !validId(c?.id) || !filled(c.text)) || new Set(criteria.map(c => c.id)).size !== criteria.length)) {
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

// A resolve joins every end of its own observed prefix, not a later concurrent branch.
function observedEnds(e, byId) {
  const seen = new Set()
  const stack = [...e.parents]
  while (stack.length) {
    const id = stack.pop()
    if (seen.has(id)) continue
    seen.add(id)
    for (const parent of byId.get(id).parents) stack.push(parent)
  }
  const linked = new Set()
  for (const id of seen) for (const parent of byId.get(id).parents) linked.add(parent)
  return [...seen].filter(id => !linked.has(id))
}

function restore(plan, events) {
  if (!Array.isArray(plan?.requirements) || !Array.isArray(events)) fail('invalid_history')
  const requirements = new Map()
  for (const requirement of plan.requirements) {
    if (!validId(requirement?.id) || requirements.has(requirement.id)) fail('invalid_history')
    requirements.set(requirement.id, requirement)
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
    if (e.op === 'start') {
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

  const left = new Map()
  for (const e of byId.values()) left.set(e.id, e.parents.length)
  const ready = [...left].filter(([, count]) => !count).map(([id]) => id)
  const order = []
  while (ready.length) {
    ready.sort(compareIds)
    const id = ready.shift()
    order.push(id)
    for (const child of children.get(id) ?? []) {
      const count = left.get(child) - 1
      left.set(child, count)
      if (!count) ready.push(child)
    }
  }
  if (order.length !== byId.size) fail('invalid_history')

  const authors = new Map()
  for (const id of order) {
    const e = byId.get(id)
    const inherited = new Set()
    for (const parentId of e.parents) {
      const parent = byId.get(parentId)
      for (const session of authors.get(parentId) ?? []) inherited.add(session)
      if (!checks.has(parent.op)) inherited.add(parent.session)
    }
    authors.set(id, inherited)
    if (e.op === 'start') {
      if (!validStep(e, null, inherited)) fail('invalid_history')
      continue
    }
    const parents = e.parents.map(parentId => byId.get(parentId))
    if (parents.some(parent => parent.requirement !== e.requirement)) fail('invalid_history')
    if (e.op === 'resolve') {
      if (parents.some(parent => parent.title !== parents[0].title)) fail('invalid_history')
      const at = new Date(Math.max(...parents.map(parent => Date.parse(parent.at)))).toISOString()
      if (!validStep(e, { title: parents[0].title, at }, inherited)) fail('invalid_history')
      const ends = observedEnds(e, byId)
      if (ends.length !== e.parents.length || e.parents.some(parentId => !ends.includes(parentId))) {
        fail('invalid_history')
      }
    } else if (!validStep(e, parents[0], inherited)) fail('invalid_history')
  }

  const heads = new Map()
  for (const id of order) {
    const e = byId.get(id)
    if (children.get(id)?.length) continue
    if (!heads.has(e.work)) heads.set(e.work, [])
    heads.get(e.work).push(e)
  }
  for (const list of heads.values()) list.sort((leftEvent, rightEvent) => compareIds(leftEvent.id, rightEvent.id))
  return { requirements, base, byId, heads, authors, order }
}

// Append-only union of two histories against their common base. The result is
// ordered by parents, then by id, so repeated and reversed merges are identical.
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
