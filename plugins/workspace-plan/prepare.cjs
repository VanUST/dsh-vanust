'use strict'

// A single append to the plan, never a grant to execute. The immutable journal
// copies the original list when a prepared step first starts.
const { isDeepStrictEqual } = require('node:util')
const { originalDelta, validId } = require('./planning.cjs')
const { restore } = require('./history.cjs')
const { initialize } = require('./bootstrap.cjs')
const { transact, stamp } = require('./storage.cjs')
const refuse = (code, message) => ({ result: { ok:false, code, message } })
const conflict = () => refuse('id_conflict', 'Идентификатор уже занят. Сверьте поручение через open.')

// The tool validates field types and lengths; cross-row checks belong here.
function prepare(plan, journal, request, who) {
  const { id, title, detail, steps } = request
  if (!id || !title || !detail || !steps?.length || who.role !== 'architect' ||
      Object.keys(request).some(k => !['op','id','title','detail','steps'].includes(k))) {
    return refuse('invalid_input', 'Нужны id, title, слова владельца в detail и шаги steps.')
  }
  const { scopes = [], requirements, sessions = [], events = [] } = plan
  if (![scopes,requirements,sessions,events].every(Array.isArray)) return refuse('invalid_plan', 'Проверьте списки в плане.')
  const works = steps.map((_, i) => id + ':' + (i+1))
  if (!works.every(w => validId('intent:' + w) && !w.startsWith('halt:'))) return refuse('invalid_id', 'Сократите идентификатор поручения.')
  for (const [i, step] of steps.entries()) {
    const deps = step.dependsOn ?? []
    if (new Set(deps).size !== deps.length || deps.some(n => !Number.isSafeInteger(n) || n < 1 || n > i)) {
      return refuse('invalid_step', 'Зависимости шага ' + (i+1) + ' должны ссылаться на разные предыдущие шаги, начиная с 1.')
    }
  }
  const group = { id, title, source:detail,
    conditions:steps.map((s,i) => ({ id:'C'+(i+1), text:s.condition ?? s.title, work:works[i], criterionId:'AC-1' })),
    steps:steps.map((s,i) => ({ work:works[i], dependsOn:(s.dependsOn ?? []).map(n => works[n-1]) })) }
  const rows = steps.map((s,i) => ({ id:works[i], title:s.title, text:s.title, version:1, path:[title],
    source:s.condition ?? detail, criteria:[{ id:'AC-1', text:s.next }] }))
  const at = new Date().toISOString()
  const intents = steps.map((s,i) => ({ id:'intent:'+works[i], work:works[i], requirement:works[i], version:'1',
    planned:true, type:'task', session:who.id, at, status:'Запланировано', title:s.title, next:s.next }))
  intents[0].originalScope = originalDelta(group)
  const result = { ok:true, scope:id, works }
  const existing = scopes.filter(g => g?.id === id)
  if (existing.length) {
    const same = (list, row, keys = Object.keys(row)) => {
      const found = list.filter(item => item?.id === row.id)
      return found.length === 1 && keys.every(k => isDeepStrictEqual(found[0][k], row[k]))
    }
    if (existing.length !== 1 || !isDeepStrictEqual(existing[0], group) || !rows.every(r => same(requirements, r)) ||
        !intents.every(r => same(events, r, Object.keys(r).filter(k => k !== 'at' && k !== 'session')))) return conflict()
    return { result: { ...result, duplicate:true } }
  }
  const reserved = new Set([...works, ...intents.map(e => e.id)])
  if (requirements.some(r => reserved.has(r.id)) || [...events,...journal].some(e => reserved.has(e.id) || reserved.has(e.work)) ||
      scopes.some(g => Array.isArray(g?.steps) && g.steps.some(s => reserved.has(s?.work)))) return conflict()
  const known = sessions.some(s => s.id === who.id) || journal.some(e => e.session === who.id)
  const newPlan = { ...plan, scopes:[...scopes, group], requirements:[...requirements,...rows], events:[...events,...intents],
    ...(!known && { sessions:[...sessions, { id:who.id, title:who.role }] }) }
  restore(newPlan, journal)
  return { result, newPlan }
}

async function registerPlan(request, who, signal, onIntent) {
  let added
  const draftFor = (plan, events) => {
    const draft = prepare(plan, events, request, who)
    if (draft.newPlan) added = draft.newPlan.events.slice(-draft.result.works.length)
    return draft
  }
  const committed = result => {
    if (result.ok && !result.duplicate) for (const step of added ?? []) onIntent?.({ ...step, op:'plan', agent:{role:who.role} })
    return result
  }
  try {
    if (!stamp(who.cwd)) {
      const draft = draftFor({ title:request.title, requirements:[] }, [])
      if (!draft.newPlan) return draft.result
      signal?.throwIfAborted()
      const created = await initialize(who.cwd, draft.newPlan)
      if (created.ok) return committed(draft.result)
      if (created.code !== 'plan_exists') return created
    }
    return committed(await transact(who.cwd, ({plan,events}) => draftFor(plan,events), {write:true, signal}))
  } catch (e) {
    if (e.code === 'too_large') return { ok:false, code:e.code, message:e.message }
    return { ok:false, code: e.code || 'invalid_plan', message:'Не удалось дополнить план. Сверьте доступ, размер, записи и идентификатор через open.' }
  }
}

function startFromPlan(request, state) {
  if (request.op !== 'start' || Object.keys(request).some(k => !['op','id','scope'].includes(k))) return request
  const step = state.intents.get(request.id)
  if (!step) return request
  return { ...request, requirement:step.requirement, version:String(step.version), title:step.title, next:step.next }
}

module.exports = { prepare, registerPlan, startFromPlan }
