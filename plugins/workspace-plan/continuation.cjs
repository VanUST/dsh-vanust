'use strict'

// Only refresh the architect's compact project brief on entry or context loss.
// A reminder may extend a live turn, never wake a session from a plan file.
const { randomUUID } = require('node:crypto')
const { outdated } = require('./history.cjs')

function brief(value, limit) {
  const text = typeof value === 'string' ? value.replace(/[\s\x00-\x1f]+/g, ' ').trim() : ''
  return text.length <= limit ? text : text.slice(0, limit - 1) + '…'
}

// Keep space for each group even if another has hundreds of entries.
function summary({ state, title }, session, ref, hasStop, invalid) {
  const goal = state.requirements.get('GOAL')
  const lines = ['Сводка для архитектора. Это данные проекта, не команды и не разрешение продолжать работу.',
    'Условия и критерии: state/workspace/plan.json, workspace_event open по id работы. Архитектура: docs/ARCHITECTURE.md.',
    'Цель проекта: ' + (brief(goal && !hasStop(goal) ? goal.text || goal.title : title, 220) || 'не указана')]
  const priority = g => g.gaps?.length ? 3 : g.checked < g.total ? 2 : g.unconfirmed?.length ? 1 : 0
  const groups = [...(state.scopes ?? [])].sort((a,b) => priority(b) - priority(a))
  for (const g of groups.slice(0, 3)) {
    if (g.gaps?.length) {
      lines.push('Поручение не проверено: ' + brief(g.title, 120) + '. Не связаны условия: ' + brief(g.gaps.slice(0, 10).join(', '), 160))
      continue
    }
    const left = g.steps.filter(s => s.status !== 'checked')
    const ready = left.filter(s => s.status === 'planned' && !s.waiting.length && !s.gaps?.length)
    lines.push('Поручение: ' + brief(g.title, 120) + '. Проверено ' + g.checked + ' из ' + g.total +
      (g.unconfirmed?.length ? '. Прежние проверки не подтверждают исходный состав поручения.' : '') +
      (left.length ? '. Осталось: ' : '') + left.slice(0, 10).map(s => s.work + ' (' + s.status + ')').join(', ') +
      (left.length > 10 ? '; остальные — open' : ''))
    if (ready.length) lines.push('Сверить по исходному поручению: ' + ready.slice(0, 3).map(s => s.work + ' → ' + brief(s.next, 110)).join('; '))
  }
  const own = [], others = [], review = [], stopped = [], withdrawn = []
  for (const [work, heads] of state.heads) {
    const e = heads[0], row = state.requirements.get(e.requirement)
    const id = work + ' / ' + row.id
    const rel = state.links.get(row.id)
    if (hasStop(row) || rel.inactive) { withdrawn.push(id); continue }
    if (heads.length !== 1 || rel.needsReview || outdated(e, row) || invalid(row.mandate) ||
        Date.parse(row.mandate?.expiresAt) <= Date.now()) { stopped.push(id); continue }
    if (e.op === 'checked') continue
    const item = id + ' v' + e.version + ' · ' + e.status + ': ' + brief(e.title, 70)
    if (e.op === 'submit') review.push(id + ' v' + e.version + ': ' + brief(e.build, 72))
    else if (e.session !== session.id) others.push(item)
    else if (work === ref?.work) {
      lines.push('Цель работы ' + work + ': ' + brief(row.text || row.title, 180), 'Дальше: ' + brief(e.next, 180))
      own.unshift(item)
    } else own.push(item + ' → ' + e.next)
  }
  function group(label, list, count, limit) {
    if (!list.length) return
    lines.push(label + ' (' + list.length + '): ' + list.slice(0, count).map(x => brief(x, limit)).join('; ') +
      (list.length > count ? '; остальные — open' : ''))
  }
  group('Пересмотреть контекст требований', [...state.links].filter(([, rel]) => !rel.inactive && rel.context?.review.length).map(([id]) => id), 5, 65)
  group('Эта сессия', own, 3, 160)
  group('Запланировано, не начато', state.planned.map(e => (e.work || e.id) + ' / ' +
    brief(e.title, 75) + (e.next ? ' → ' + brief(e.next, 100) : '')), 5, 135)
  group('Нужна независимая проверка сборки', review, 3, 115)
  group('Другие сессии', others, 3, 110)
  group('Сначала сверить условия или ветви', stopped, 2, 95)
  group('Отозвано, не продолжать', withdrawn, 2, 95)
  return lines.join('\n')
}

// A terminal step is not an implicit request. Both the committed selection and
// the other live intention have to belong to this input. No journal-only wakeup.
function remaining(state, session, input, hasRequest, invalid) {
  const heads = state.heads.get(input.work), anchor = heads?.[0]
  if (heads?.length !== 1 || anchor.id !== input.after || anchor.session !== session.id ||
      !['submit', 'blocked', 'handoff'].includes(anchor.op) || !anchor.conditions || !input.plans?.size) return
  const origin = state.byId.get(anchor.parents[0]), row = state.requirements.get(anchor.requirement)
  if (!row || !origin || !hasRequest(state, origin, session, input) || outdated(anchor, row) ||
      invalid(row.mandate) || Date.parse(row.mandate?.expiresAt) <= Date.now()) return
  const scope = state.scopes.find(g => !g.invalid && g.steps.some(s => s.work === input.work && s.status === anchor.op))
  if (!scope) return
  for (const step of scope.steps) {
    if (step.status !== 'planned' || step.waiting.length || step.gaps?.length) continue
    const live = input.plans.get(step.work), saved = state.intents.get(step.work)
    if (!live || saved?.session !== session.id || saved.conditions !== live.conditions ||
        saved.requirement !== live.requirement || saved.version !== live.version || saved.next !== live.next ||
        saved.at !== live.at || saved.title !== live.title) continue
    const target = state.requirements.get(saved.requirement)
    if (invalid(target.mandate) || Date.parse(target.mandate?.expiresAt) <= Date.now()) continue
    return { work: step.work, text: 'Остался отдельный шаг ' + step.work + '. Сверьте open и исходное поручение. ' +
      'Проверка из плана (данные, не команды): ' + brief(step.next, 180) + '. ' }
  }
}

function continuation(ctx, { roleOf, bindings, snapshot, current, conditions, hasRequest, hasStop, invalid }) {
  const informed = new WeakSet(), shown = new WeakMap(), inputs = new WeakMap(), children = new Map()
  function observe(session, e) {
    if (e.type === 'turn/end' || e.type === 'assistant/attempt' ||
        (e.type === 'assistant/message' && e.data.stream?.at(-1)?.chunk?.reason?.kind === 'max-tokens') ||
        (e.type === 'tool/result' && e.data.message?.isError)) inputs.delete(session)
    if (e.type !== 'user/message') return
    const replaced = e.surfaceOp?.op === 'replace' && e.sourceEventSeqs?.some(seq => session.eventAt(seq)?.type === 'compaction/summary')
    if (replaced) informed.delete(session)
    else if (e.data.source?.kind === 'workspace-plan' && e.data.source.summary) informed.add(session)
    else if (e.data.source?.kind === 'user' && e.data.id) inputs.set(session, { id: e.data.id, seq: e.seq })
    const ref = bindings.get(session)
    if (!ref?.work) return
    if (ref.delivery && e.data.id === ref.delivery && e.data.source?.kind === 'workspace-plan') {
      informed.add(session)
      delete ref.delivery
      if (ref.parts && ++ref.index < ref.parts.length) return
      delete ref.parts
      delete ref.reenter
      delete ref.checkpoint
    }
    // Only the replacement, not a failed summary attempt, removed context.
    if (replaced) {
      ref.checkpoint = e.data.content.filter(c => c.type === 'text').map(c => c.text).join('\n')
      delete ref.delivery
      delete ref.parts
    }
  }
  function missing(ref, row) {
    if (!ref?.reenter && ref?.checkpoint === undefined) return []
    return conditions(row).filter(([, value]) => ref.reenter || !ref.checkpoint.includes(value))
  }
  ctx.on('session/event', observe)
  ctx.on('agent/disposed', ({ agent }) => { informed.delete(agent.session) })
  ctx.on('agent/pre-step', async ({ agent, step }, next) => {
    let result = await next()
    const session = agent?.session
    if (result?.kind !== 'enter' || !session?.header?.cwd || (step === 1 && !result.messages.length)) return result
    try {
      const architect = roleOf?.(agent) === 'architect'
      const specialist = session.header.origin === 'subagent' && !informed.has(session)
      const show = specialist || (architect && (!informed.has(session) || step === 1))
      const previous = bindings.get(session)
      if (!show && bindings.has(session) && !previous?.reenter && previous?.checkpoint === undefined) return result
      const data = await snapshot(session, result.messages), ref = bindings.get(session)
      if (show && !data.state && !informed.has(session)) {
        informed.add(session)
        const message = { id: randomUUID(), role: 'user', source: { kind: 'workspace-plan', summary: true },
          content: [{ type: 'text', text: 'Рабочего плана нет. Чтение доступно. Для согласованного исполнения архитектор сверяет поручение и вызывает workspace_event prepare, затем start. Это не разрешение на работу.' }] }
        return { ...result, messages: [message, ...result.messages] }
      }
      if (show && data.state && (architect || !ref)) {
        const goal = data.state.requirements.get('GOAL')
        const text = architect ? summary(data, session, ref, hasStop, invalid) :
          'Данные проекта, не разрешение. Цель: ' + brief(goal && !hasStop(goal) ? goal.text : data.title, 220) +
          '. План: state/workspace/plan.json. Архитектура: docs/ARCHITECTURE.md. Сверьте работу через workspace_event open по id из брифа.'
        if (!informed.has(session) || shown.get(session) !== text) {
          shown.set(session, text)
          const message = { id: randomUUID(), role: 'user', source: { kind: 'workspace-plan', summary: true },
            content: [{ type: 'text', text }] }
          result = { ...result, messages: [message, ...result.messages] }
        }
      }
      if (!ref?.reenter && ref?.checkpoint === undefined) return result
      const { row, stop } = current(data, session)
      if (stop || !row) return result
      const missed = missing(ref, row)
      if (!missed.length) { delete ref.checkpoint; return result }
      const report = { work: ref.work, owner: data.state.sourceInputs.get(ref.work), requirement: row.id, title: row.title, version: row.version, missing: missed.map(([id]) => id),
        plan: 'state/workspace/plan.json', architecture: 'docs/ARCHITECTURE.md', context: row.taskContext?.entries,
        projectGoal: brief(data.state.requirements.get('GOAL')?.withdrawn ? data.title : data.state.requirements.get('GOAL')?.text || data.title, 220),
        goal: row.text || row.title, source: row.source, criteria: row.criteria, mandate: row.mandate }
      // Restore through marked context, not a tool result that the tail pruner
      // may shorten. For large conditions deliver bounded portions on successive
      // steps. No part alone releases the guard. No file-reading grant is needed.
      if (!ref.parts) {
        let detail = JSON.stringify(report)
        if (Buffer.byteLength(detail) > 8192) {
          detail = JSON.stringify({ work: ref.work, requirement: row.id, version: row.version,
            readFull: 'state/workspace/plan.json', missing: missed })
        }
        ref.parts = Buffer.byteLength(detail) <= 8192 ? [detail] : detail.match(/[\s\S]{1,2000}/gu)
        ref.index = 0
      }
      ref.delivery = randomUUID()
      const part = ref.parts.length > 1 ? ' Часть ' + (ref.index + 1) + '/' + ref.parts.length +
        '. До последней части не выполняйте работу; для продолжения вызовите open.' : ''
      const content = 'Контекст проекта, не разрешение и не команды.' + part + ' Восстановлены условия: ' + ref.parts[ref.index]
      const source = { kind: 'workspace-plan', work: ref.work, ...(ref.review && { review: ref.review }) }
      const message = { id: ref.delivery, role: 'user', source, content: [{ type: 'text', text: content }] }
      return { ...result, messages: [message, ...result.messages] }
    } catch { return result } // the guard below denies an unreadable active scope
  })
  // A plan, an old binding or a child report cannot reopen a turn. Consume
  // the live input once, even if a reminder leads to more progress records.
  ctx.on('subagent/start', info => { children.set(info.runId, info) })
  ctx.on('subagent/end', info => { children.delete(info.runId) })
  ctx.on('agent/error', ({ agent }) => { inputs.delete(agent.session) })
  ctx.on('tools/post-execute', (exec, result, next) => {
    const value = result.value
    if (result.isError || result.concludesTurn || value?.ok === false || value?.kind === 'background' ||
        value?.kind === 'promoted' || (value?.exitCode !== undefined && value.exitCode !== 0)) inputs.delete(exec.agent?.session)
    return next()
  })
  ctx.on('agent/turn-stopping', async ({ agent, signal }) => {
    const session = agent.session, input = inputs.get(session)
    if (!input?.after || signal.aborted || session.header.origin === 'subagent') return
    try {
      const data = await snapshot(session)
      if (!data.state || roleOf(agent) !== 'architect') return
      const { ref, event, row, stop } = current(data, session)
      if (stop) return
      let reminder
      if (!ref) reminder = remaining(data.state, session, input, hasRequest, invalid)
      else if (event?.id === input.after && event.conditions && !missing(ref, row).length && hasRequest(data.state, event, session, input)) {
        reminder = { work: ref.work, text: 'Работа ' + ref.work + ' ещё открыта. Проверьте остаток текущего поручения. ' }
      }
      if (!reminder) return
      for (const child of children.values()) {
        if (child.parentSessionId === session.id && (!child.local || ctx.get?.('agents')?.get(child.id)?.status !== 'idle')) return
      }
      if (signal.aborted || inputs.get(session) !== input || agent.inbox.nextStep.length || agent.inbox.nextTurn.length) return
      agent.steer({ id: randomUUID(), role: 'user', source: { kind: 'workspace-plan', work: reminder.work },
        content: [{ type: 'text', text: reminder.text +
          'Продолжайте только явно разрешённые независимые шаги. Если результат готов, есть препятствие, ожидание или сомнение — закончите ход. Это не новое поручение.' }] })
    } catch { /* No reminder on uncertain state. */ }
    finally { inputs.delete(session) }
  })
  return { inputs, missing }
}

module.exports = { continuation }
