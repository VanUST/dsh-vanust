'use strict'

// A project may narrow a tool call. Neither a plan nor a user-source label
// authenticates the owner, and no path in this module can authorise a call.
const { continuation } = require('./continuation.cjs')
const { workGaps } = require('./planning.cjs')
const { tag, child, soleWork, consult, planAccess, unlinked, delegation, minor } = require('./enforcement.cjs')
const { stamp, transact } = require('./storage.cjs')
const { active, restore, outdated } = require('./history.cjs')

// Leave only transport, recovery, clarification and interruption available.
const control = new Set(['workspace_event', 'run_code', 'sdk_api', 'ask', 'interrupt_agent', 'harness_report'])
const names = values => Array.isArray(values) && values.every(v => typeof v === 'string' && v.trim())
const hasStop = row => row.withdrawn !== undefined && row.withdrawn !== false

function invalid(m) {
  return m !== undefined && (!m || typeof m !== 'object' || Array.isArray(m) ||
    Object.keys(m).some(k => !['tools', 'limits', 'expiresAt'].includes(k)) ||
    (m.tools !== undefined && !names(m.tools)) || (m.limits !== undefined && !names(m.limits)) ||
    (m.expiresAt !== undefined && (typeof m.expiresAt !== 'string' ||
      !/(Z|[+-]\d\d:\d\d)$/.test(m.expiresAt) || !Number.isFinite(Date.parse(m.expiresAt)))))
}

// Keep only a pointer to a real input in this session. A pasted reference,
// a checkpoint and an inherited parent message are not new instructions.
function requestOf(session) {
  if (!session?.eventAt) return undefined
  for (let seq = session.seq - 1; seq >= 0 && session.isOwnSeq(seq); seq--) {
    const e = session.eventAt(seq)
    if (e.type === 'user/message' && e.data.source?.kind === 'user' && e.data.id) return { id: e.data.id, seq }
  }
}

function conditions(row) {
  const m = row.mandate
  return [['goal', row.text || row.title], ['title', row.title], ['version', JSON.stringify(row.version)],
    ...(row.source ? [['source', row.source]] : []),
    ...(row.taskContext?.entries ?? []).map(c => ['context:' + c.id, JSON.stringify(c)]),
    ...(row.criteria ?? []).map(c => [c.id, JSON.stringify(c)]),
    ...(m?.limits ?? []).map((s, i) => ['limit:' + (i + 1), s]),
    ...(m?.tools ? [['tools', JSON.stringify(m.tools)]] : []),
    ...(m?.expiresAt ? [['expiresAt', m.expiresAt]] : [])]
}

// A saved pointer must refer to this session's own input, not a quoted id,
// an inherited message or an agent's report. This does not establish identity.
function hasRequest(state, event, session, input) {
  while (event && event.session === session.id && event.op === 'progress') event = state.byId.get(event.parents[0])
  const pointer = event?.request
  if (!pointer || event.session !== session.id || !session.isOwnSeq?.(pointer.seq)) return false
  if (input && (pointer.id !== input.id || pointer.seq !== input.seq)) return false
  const e = session.eventAt(pointer.seq)
  return e?.type === 'user/message' && e.data.source?.kind === 'user' && e.data.id === pointer.id
}

// Use the first own brief or the sole work held by the parent, never a later reply.
function delegated(state, session, messages) {
  const { parentSession, origin } = session.header
  if (origin !== 'subagent' || !parentSession) return null
  let first
  for (let seq = 0; seq < session.seq && session.eventAt; seq++) {
    if (!session.isOwnSeq(seq)) continue
    const event = session.eventAt(seq)
    if (event?.type === 'user/message' && event.data.source?.kind === 'user') { first = event.data; break }
  }
  first ??= messages?.find(m => m.role === 'user' && m.source?.kind === 'user')
  const work = tag.exec(first?.content?.[0]?.text)?.[1] || (!consult(session.header.agentPreset) && soleWork(state, parentSession, session.header.createdAt))
  if (!work) return null
  const heads = state.heads.get(work) ?? [], head = heads[0]
  if (heads.length !== 1 || head.session !== parentSession || (!active.has(head.op) && head.op !== 'submit')) {
    return { work, delegated: true, invalid: true }
  }
  return { work, delegated: true, reenter: true, parent: parentSession, version: head.version,
    ...(head.op === 'submit' && { review: head.id }) }
}

function selected(state, session, messages) {
  // Use the last committed selection, not the lexicographically first open work.
  // A review is a read: its delivered context, not a journal write, identifies it.
  if (session.header.agentPreset === 'tester' && session.eventAt) {
    for (let seq = session.seq - 1; seq >= 0 && session.isOwnSeq(seq); seq--) {
      const e = session.eventAt(seq)
      if (e.type !== 'user/message' || e.data.source?.kind !== 'workspace-plan') continue
      const { work, review } = e.data.source
      if (!review) continue
      const submitted = state.byId.get(review)
      if (submitted?.op !== 'submit' || submitted.work !== work) return null
      if (state.heads.get(work)?.some(h => h.parents.includes(review) && h.session === session.id)) return null
      return { work, review, reenter: true }
    }
  }
  let latest
  for (const e of state.byId.values()) {
    if (e.op === 'plan' || e.session !== session.id || (latest && Date.parse(e.at) < Date.parse(latest.at))) continue
    latest = e
  }
  if (!latest) return delegated(state, session, messages)
  return active.has(latest.op) || latest.op === 'pause' ? { work: latest.work, reenter: true } : null
}

// A fresh read may be asynchronous. The final synchronous guard also checks
// the identities again after intervening pre-execute listeners / approval.
function registerScope(ctx, roleOf) {
  const snapshots = new WeakMap(), bindings = new WeakMap(), probes = new WeakMap()
  const exceptions = new WeakMap()
  const chore = require('./chore.cjs').registerChore(ctx)
  ctx.on('session/event', (session, e) => {
    if (e.type === 'turn/end' || (e.type === 'user/message' && e.data.source?.kind === 'user')) exceptions.delete(session)
  })
  async function snapshot(session, messages) {
    const cwd = session.header.cwd
    const key = stamp(cwd), previous = snapshots.get(session)
    if (!key) {
      if (previous?.key || bindings.get(session)) throw Error('missing_plan')
      return { key }
    }
    if (previous?.key === key) return previous
    const data = await transact(cwd, ({ plan, events }) => ({ result: {
      key, title: plan.title, state: restore(plan, events), protectedTools: plan.protectedTools ?? [],
    } }))
    if (stamp(cwd) !== key || !names(data.protectedTools)) throw Error('changed_plan')
    snapshots.set(session, data)
    if (!bindings.has(session)) bindings.set(session, selected(data.state, session, messages))
    return data
  }
  function current(data, session, ref = bindings.get(session)) {
    if (!ref) return {}
    const list = data.state.heads.get(ref.work) ?? []
    const event = list[0], row = data.state.requirements.get(event?.requirement)
    if (list.length !== 1 || !row) return { stop: 'Работа изменилась. Сверьте ветви через open.' }
    const m = row.mandate
    let stop, repair = false
    const rel = data.state.links.get(row.id)
    if (hasStop(row) || rel.inactive) stop = 'Поручение отозвано или заменено.'
    else if (rel.needsReview) { repair = true; stop = 'Сверьте контекст и зависимости требования.' }
    else if (invalid(m)) stop = 'Проверьте ограничения mandate.'
    else if (m?.expiresAt && Date.parse(m.expiresAt) <= Date.now()) stop = 'Срок поручения истёк.'
    else if (workGaps(data.state, event.work).length) {
      repair = true
      stop = 'Сверьте пропущенные условия владельца через open.'
    } else if ((event.ownerStamp && event.ownerStamp !== data.state.stamps.get(event.work)) || outdated(event, row)) {
      repair = true
      stop = 'Требование изменилось. Сверьте версию через open и продолжите через resume.'
    } else if (ref.invalid || (ref.delegated && (event.session !== ref.parent || ref.version !== event.version))) {
      repair = true
      stop = 'Проверьте поручение и его версию у архитектора.'
    } else if (ref.review ? event.op !== 'submit' || event.id !== ref.review :
      event.session !== (ref.parent ?? session.id) || !active.has(event.op)) stop = 'Работа передана или приостановлена. Проверьте open.'
    return { ref, event, row, stop, repair }
  }
  const { record, missing } = continuation(ctx, {
    roleOf, bindings, snapshot, current, conditions, hasRequest, hasStop, invalid, chore,
  })
  // Never run the registered tool body under an unverified snapshot. PTC's
  // transport stays available so recovery and nested tool checks still work.
  ctx.on('tools/pre-execute', async (exec, next) => {
    const session = exec.agent?.session
    if (!session?.header?.cwd || control.has(exec.name)) return next()
    let repairKey
    try {
      if (['read', 'edit'].includes(exec.name)) repairKey = stamp(session.header.cwd)
      probes.set(exec.token, await snapshot(session))
    } catch (e) {
      probes.delete(exec.token)
      // A broken plan cannot authorize work. Only repair its exact regular file.
      if (repairKey && ['invalid_json', 'invalid_history', 'too_large'].includes(e.code)) {
        probes.set(exec.token, { broken: true, key:repairKey })
      }
    }
    return next()
  })
  ctx.tools.guard?.(exec => {
    const session = exec.agent?.session
    if (!session?.header?.cwd || control.has(exec.name)) return
    const data = probes.get(exec.token)
    try {
      // A specialist can report a stop to the lead, never delegate new work.
      if (exec.name === 'send_message' && child(session) && exec.arguments?.agent === 'lead' &&
          !tag.test(exec.arguments.message)) return
      if (!data || stamp(session.header.cwd) !== data.key) return 'Не удалось сверить план. Перечитайте его перед действием.'
      if (data.broken) return planAccess(exec, session, roleOf(exec.agent)) ? undefined : 'Сначала исправьте state/workspace/plan.json.'
      const selected = data.key ? current(data, session) : {}
      const { ref, event, row, stop } = selected
      const protectedCall = data.protectedTools?.includes(exec.name)
      if (protectedCall && (chore.active(session) || !row?.mandate?.tools?.includes(exec.name) || typeof row.source !== 'string' ||
          !row.source.trim() || !event.conditions || !hasRequest(data.state, event, session))) {
        return 'Для этого инструмента нужна связанная работа с источником и ограничениями.'
      }
      if (row?.mandate?.tools && !row.mandate.tools.includes(exec.name)) return 'Инструмент вне границ поручения: ' + exec.name
      if (stop) {
        if (selected.repair && (planAccess(exec, session, roleOf(exec.agent)) ||
            ['read', 'grep', 'glob'].includes(exec.name))) return
        return stop
      }
      // A separate chore does not resume a project work or consume its pending context.
      if (chore.active(session)) {
        if (exec.name === 'subagent' || exec.name === 'send_message') return 'Выполните разовую задачу сами, без передачи прежнего поручения.'
        return
      }
      if (missing(ref, row).length) return 'Условия работы не восстановлены. Дождитесь следующего шага и сверьте open по id работы.'
      if (exec.name === 'subagent' || exec.name === 'send_message') return delegation(exec, session, data.state, current)
      return unlinked(exec, session, roleOf(exec.agent), data, selected, exceptions)
    } catch { return 'Состояние поручения недоступно. Проверьте план.' }
  })
  return {
    chore: chore.active,
    minor: (session, request) => minor(session, request, exceptions, bindings.get(session)),
    pending(session, work, row) {
      const ref = bindings.get(session)
      return ref?.work === work && (ref.checkpoint !== undefined || ref.reenter) && missing(ref, row).length > 0
    },
    commit(session, step, transfer, state) {
      record(session, step, state)
      if (step.op === 'plan') return
      if (active.has(step.op)) {
        exceptions.delete(session)
        const previous = bindings.get(session)
        bindings.set(session, previous?.work === step.work && !transfer ? previous : { work: step.work, reenter: transfer })
      } else if (bindings.get(session)?.work === step.work) bindings.set(session, null)
    },
    review(session, item) {
      if (item?.op === 'submit' && !item.withdrawn && !item.changed) {
        const previous = bindings.get(session)
        if (previous?.review !== item.after) bindings.set(session, { work: item.work, review: item.after, reenter: true })
      }
    },
  }
}

module.exports = { invalid, requestOf, registerScope }
