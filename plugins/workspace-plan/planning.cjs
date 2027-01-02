'use strict'

// Read model shared by the journal validator, workspace_event and the session brief.
// This module cannot write files or grant permission to execute a step.
const { createHash } = require('node:crypto')

// A revision number alone is not proof that the reviewed conditions still match.
const digest = (row, bound = !!row.taskContext) => createHash('sha256').update(JSON.stringify([
  row.title, row.text, row.source, row.criteria, row.mandate,
  ...(bound ? [row.contextRefs, row.taskContext] : []),
])).digest('hex')
const outdated = (e, row) => String(row.version ?? '') !== e.version ||
  (e.conditions !== undefined && e.conditions !== digest(row, !!e.contextBound))

const LIMIT = 25000
const { matchesIntent, originalScopes, ownerInputs, requirementLinks, scopeProgress, validPlanId: validId } = require('./src/progress.js')

function withScopes(plan, state, contexts) {
  const links = requirementLinks([...state.requirements.values()], contexts)
  const assess = e => {
    const row = state.requirements.get(e.requirement), link = links.get(e.requirement)
    if (!row || !link) return 'invalid'
    if (link.inactive) return 'withdrawn'
    if (link.needsReview) return 'dependency'
    if (outdated({ ...e, version: String(e.version) }, row)) return 'stale'
  }
  const sourceInputs = ownerInputs(plan.scopes)
  const stamps = new Map([...sourceInputs].map(([work, fields]) => [work,
    createHash('sha256').update(JSON.stringify(fields)).digest('hex')]))
  const originals = originalScopes(state.byId.values())
  const saved = originalScopes([...state.byId.values(), ...(plan.events ?? [])])
  const scopes = scopeProgress(plan.scopes, state.intents, state.heads, assess, state.requirements, stamps, saved)
  const groups = new Map(), steps = new Map()
  for (const group of scopes) for (const step of group.steps) {
    groups.set(step.work, group)
    steps.set(step.work, step)
  }
  const planned = state.planned.filter(s => !links.get(s.requirement)?.inactive)
  return { ...state, links, scopes, planned, groups, steps, stamps, sourceInputs, originals, saved }
}
// Save each owner condition once, before execution. The first journal entry also
// carries the initial list from a prepared (editable) plan, including omitted work.
function originalDelta(group, saved, prior) {
  if (!group || !Array.isArray(group.steps) || !Array.isArray(group.conditions)) return
  const works = new Set(saved?.works), rows = new Map(saved?.conditions)
  for (const s of group.steps) if (validId(s?.work)) works.add(s.work)
  for (const c of group.conditions) if (validId(c?.id) && !rows.has(c.id)) {
    rows.set(c.id, { id:c.id, text:c.text, work:c.work, criterionId:c.criterionId })
  }
  const added = [...works].filter(work => !prior?.works.has(work))
  const conditions = [...rows.values()].filter(c => !prior?.conditions.has(c.id))
  if (added.length || conditions.length) return { id:group.id, title:group.title,
    source:saved?.source ?? group.source, works:added, conditions }
}

function workGaps(state, work) {
  const step = state.steps.get(work)
  if (!step) return []
  return [...(step.gaps ?? []), ...step.waiting, ...(step.status === 'invalid' ? [work] : [])]
}

const checks = new Set(['issue', 'checked'])
const compareIds = (left, right) => left < right ? -1 : left > right ? 1 : 0
const filled = value => typeof value === 'string' && !!value.trim()

// A fixed code only: merge errors must not expose event ids or their contents.
function fail(code) {
  const error = new Error(code)
  error.code = code
  throw error
}

const links = e => ({ ...(e.returnTo && { returnTo: e.returnTo }), ...(e.fromVersion && { fromVersion: e.fromVersion }) })

function projectSteps(manual, events, byId, requirements, base) {
  // A plan is an intention, never a work head, authorisation or evidence.
  // Match a start by its stable work ID, not by an agent, title or time.
  const intents = new Map(), planned = []
  for (const e of [...manual, ...events]) {
    if (e.planned !== true) continue
    const work = e.work ?? e.id, row = requirements.get(e.requirement)
    if (e.work !== undefined) {
      const start = byId.get(work)
      if (!validId(work) || work.length > 91 || work.startsWith('halt:') || base.has(work) ||
          intents.has(work) || !row || !filled(e.title) || !filled(String(e.version ?? '')) ||
          !matchesIntent(start, e)) {
        fail('invalid_history')
      }
      intents.set(work, e)
      if (start) continue
    }
    if (row && ((row.withdrawn !== undefined && row.withdrawn !== false) ||
        (e.version !== undefined && outdated({ ...e, version: String(e.version) }, row)))) continue
    planned.push({ id: e.id, ...(e.work && { work: e.work }), ...(e.requirement && { requirement: e.requirement }),
      version: String(e.version ?? row?.version ?? ''), title: String(e.title ?? row?.title ?? '').slice(0, 120),
      parents: Array.isArray(e.parents) ? e.parents.slice(0, 10) : [], at: String(e.at ?? ''),
      ...(filled(e.next) && { next: e.next.slice(0, 320) }) })
  }
  planned.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || compareIds(a.id, b.id))
  return { intents, planned }
}

// Only a targeted read carries project text. It is context, never a grant.
// Return the current requirement once, even if the work has several branches.
function handoff(item, state) {
  const row = state.requirements.get(item.requirement)
  const inputs = state.sourceInputs.get(item.work)
  if (inputs) {
    const [scope, source, conditions] = inputs
    item.owner = { scope: scope ?? null, source: source ?? null,
      conditions: conditions.map(([id, text, criterionId]) => ({ id: id ?? null, text: text ?? null, criterionId: criterionId ?? null })) }
  }
  const origin = state.byId.get(item.work)
  if (origin?.request) item.origin = { session: origin.session, id: origin.request.id, seq: origin.request.seq }
  const context = state.links.get(row.id)?.context
  const current = { id: row.id, version: item.currentVersion, ...(context && { context }) }
  if (state.byId.get(item.after)?.reviewRequired) item.reviewRequired = true
  for (const field of ['title', 'text', 'source']) {
    if (typeof row[field] === 'string') current[field] = row[field]
  }
  const note = row.implementation
  if (note && typeof note.text === 'string' && note.text.trim() && note.text.length <= 480 &&
      String(note.version ?? '') === current.version) current.implementation = note.text
  for (const key of ['criteria', 'dependsOn', 'replacedBy']) if (row[key] !== undefined) current[key] = row[key]
  if (row.mandate !== undefined) current.mandate = row.mandate
  // Do not truncate a condition (especially a prohibition) into a different promise.
  item.currentRequirement = Buffer.byteLength(JSON.stringify(current)) <= 8192
    ? current : { id: row.id, version: item.currentVersion, readFull: 'state/workspace/plan.json' }
  if (item.planned) return
  const heads = item.steps ?? [item]
  // A resume, pause or new submission must not hide the steps to reproduce.
  // Read only the nearest report on each path, once per id after a merge.
  const pending = []
  for (const step of heads) {
    const event = state.byId.get(step.id ?? step.after)
    if (event.request) step.request = event.request
    if (!item.withdrawn && !step.changed && !checks.has(event.op)) pending.push(...event.parents)
    if (event.op !== 'pause') continue
    const prior = state.byId.get(event.parents[0])
    step.beforePause = { id: prior.id, status: prior.status, session: prior.session,
      ...(prior.detail && { detail: prior.detail }), ...(prior.build && { build: prior.build }),
      ...(prior.evidence && { evidence: prior.evidence }) }
  }
  const seen = new Set(), reports = []
  while (pending.length) {
    const id = pending.pop()
    if (seen.has(id)) continue
    seen.add(id)
    const prior = state.byId.get(id)
    if (prior.version !== item.currentVersion || prior.op === 'checked') continue
    if (prior.op === 'issue') {
      reports.push({ id, build: prior.build, detail: prior.detail, evidence: prior.evidence })
    } else pending.push(...prior.parents)
  }
  if (reports.length) item.priorIssues = Buffer.byteLength(JSON.stringify(reports)) <= 8192
    ? { reports } : { ids: reports.map(report => report.id), readFull: 'state/workspace/events.json' }
}

function openWork(state, request, journalBytes, journalLimit, planBytes, planLimit) {
  const { requirements, heads, base, byId } = state
  const key = request.id
  const pending = [], digests = new Map()
  function needsReview(e) {
    if (e.ownerStamp && state.stamps.get(e.work) !== e.ownerStamp) return true
    const row = requirements.get(e.requirement)
    if (String(row.version ?? '') !== e.version) return true
    if (e.conditions === undefined) return false
    if (e.contextBound) return outdated(e, row)
    if (!digests.has(row)) digests.set(row, digest(row, false))
    return e.conditions !== digests.get(row)
  }
  for (const list of heads.values()) {
    const head = list[0]
    if (request.requirement && request.requirement !== head.requirement) continue
    if (key && key !== head.work) continue
    const rel = state.links.get(head.requirement)
    if (rel.replacedBy && !key) continue
    const current = String(requirements.get(head.requirement).version ?? '')
    if (list.length > 1) {
      const steps = list.map(step => {
        const changed = needsReview(step) || rel.needsReview
        return { id: step.id, ...links(step), op: step.op, status: step.status, session: step.session,
          at: step.at, version: step.version, changed,
          ...(step.detail && { detail: step.detail }), ...(step.build && { build: step.build }),
          ...(step.evidence && { evidence: step.evidence }),
          next: changed ? 'Перечитать изменённое требование и продолжить с новой версией.' : (step.next ?? 'Сверить результат с другой ветвью.') }
      })
      pending.push({ work: head.work, title: head.title, requirement: head.requirement,
        currentVersion: current, changed: steps.some(step => step.changed), conflict: true,
        heads: list.map(step => step.id), steps,
        next: 'Сравнить варианты. Архитектор указывает все последние шаги в resolve.' })
      continue
    }
    const changed = needsReview(head) || rel.needsReview || !!rel.replacedBy
    if (head.op === 'checked' && !changed) continue
    pending.push({ work: head.work, title: head.title, requirement: head.requirement, version: head.version,
      currentVersion: current, changed, after: head.id, op: head.op, ...links(head), session: head.session, status: changed ? 'Нужна новая проверка' : head.status,
      ...(head.detail && { detail: head.detail }), ...(head.build && { build: head.build }), ...(head.evidence && { evidence: head.evidence }),
      next: changed ? (current === head.version ? 'Условия изменены без смены версии. Обновите версию требования.' :
        'Перечитать изменённое требование и продолжить с новой версией.') : head.next })
  }
  const cursor = request.cursor ?? 0
  const page = pending.slice(cursor, cursor + 10)
  for (const item of page) {
    const target = requirements.get(item.requirement)
    const rel = state.links.get(item.requirement)
    if (rel.needsReview) {
      if (rel.invalidCriteria) item.invalidCriteria = true
      if (rel.reasons.length) item.reviewDependencies = rel.reasons
      if (rel.context?.review.length) item.reviewContext = rel.context.review
      item.next = 'Сверить изменившиеся зависимости требования перед продолжением.'
    }
    if (!rel.inactive) continue
    item.withdrawn = true
    item.next = rel.replacedBy ? 'Требование заменено: ' + rel.replacedBy : 'Поручение отозвано. Не продолжайте эту работу.'
    for (const step of item.steps ?? []) step.next = item.next
  }
  if (key && page.length) handoff(page[0], state)
  const future = state.planned.filter(s => (!request.requirement || s.requirement === request.requirement) &&
    (!key || s.work === key))
  // The general queue omits obsolete intentions. A targeted read must still
  // expose the current requirement before an architect revises an unstarted step.
  const intent = key && state.intents.get(key)
  if (intent && !byId.has(key) && !future.length && (!request.requirement || intent.requirement === request.requirement) &&
      !state.links.get(intent.requirement)?.inactive) {
    future.push({ id:intent.id, work:key, requirement:intent.requirement, version:String(intent.version),
      title:intent.title, changed:true, next:'Сверьте новую версию. Для start укажите прежние id и requirement, новые version, title, detail и next.' })
  }
  const planned = future.slice(cursor, cursor + 10).map(s => {
    const link = state.links.get(s.requirement)
    return { ...s, ...(link?.reasons.length && { reviewDependencies: link.reasons }),
      ...(link?.context?.review.length && { reviewContext: link.context.review }) }
  })
  if (key && planned.length) {
    const item = planned[0]
    item.planned = true
    item.currentVersion = String(requirements.get(item.requirement).version ?? '')
    handoff(item, state)
  }
  const capacity = { remainingEvents: LIMIT - base.size - byId.size, remainingBytes: journalLimit - journalBytes,
    remainingJournalBytes: journalLimit - journalBytes, remainingPlanBytes: planLimit - planBytes, planLimit, journalLimit }
  const groups = state.scopes.filter(g => !key || g.steps.some(s => s.work === key) || state.saved.get(g.id)?.works.has(key))
  const scopes = groups.slice(cursor, cursor + 10).map(g => ({ ...g,
    ...(g.gaps && { gaps: g.gaps.slice(0, 20) }),
    ...(g.omitted && { omitted: g.omitted.slice(0, 10).map(c => ({id:c.id, work:c.work ?? null, text:String(c.text ?? '').slice(0,160)})) }),
    ...(g.unconfirmed && { unconfirmed:g.unconfirmed.slice(0, 20) }),
    steps: g.steps.slice(0, 20), ...((g.steps.length > 20 || g.gaps?.length > 20) && { readFull: 'state/workspace/plan.json' }) }))
  const affected = [...state.links].filter(([, rel]) => !rel.inactive && rel.context?.review.length).map(([id]) => id)
  const contextReview = affected.length > 50 ? { count: affected.length, readFull: 'state/workspace/plan.json' } : affected
  return { result: { ok: true, ...(affected.length && { contextReview }), scopes, pending: page, total: pending.length, planned, plannedTotal: future.length, capacity,
    ...(cursor + 10 < Math.max(future.length, pending.length, groups.length) && { cursor: cursor + 10 }) } }
}

module.exports = { originalDelta, workGaps, withScopes, projectSteps, openWork, links, validId, compareIds, filled, fail, checks, digest, outdated, LIMIT }
