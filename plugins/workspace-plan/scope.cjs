'use strict'

// A project may narrow a tool call. Neither a plan nor a user-source label
// authenticates the owner, and no path in this module can authorise a call.
const { randomUUID } = require('node:crypto')
const { stamp, transact } = require('./storage.cjs')
const { active, restore, outdated } = require('./history.cjs')

// Leave only transport, recovery, clarification and interruption available.
const control = new Set(['workspace_event', 'run_code', 'sdk_api', 'ask', 'interrupt_agent'])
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
  return [['goal', row.text || row.title], ...(row.criteria ?? []).map(c => [c.id, c.text]),
    ...(m?.limits ?? []).map((s, i) => ['limit:' + (i + 1), s]),
    ...(m?.tools ? [['tools', JSON.stringify(m.tools)]] : []),
    ...(m?.expiresAt ? [['expiresAt', m.expiresAt]] : [])]
}

// A saved pointer must refer to this session's own input, not a quoted id,
// an inherited message or an agent's report. This does not establish identity.
function hasRequest(state, event, session) {
  while (event && event.session === session.id && event.op === 'progress') event = state.byId.get(event.parents[0])
  const pointer = event?.request
  if (!pointer || event.session !== session.id || !session.isOwnSeq?.(pointer.seq)) return false
  const e = session.eventAt(pointer.seq)
  return e?.type === 'user/message' && e.data.source?.kind === 'user' && e.data.id === pointer.id
}

function selected(state, session) {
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
    if (e.session !== session.id || (latest && Date.parse(e.at) < Date.parse(latest.at))) continue
    latest = e
  }
  return latest && (active.has(latest.op) || latest.op === 'pause') ? { work: latest.work, reenter: true } : null
}

// A fresh read may be asynchronous. The final synchronous guard also checks
// the identities again after intervening pre-execute listeners / approval.
function registerScope(ctx) {
  const snapshots = new WeakMap(), bindings = new WeakMap(), probes = new WeakMap()
  async function snapshot(session) {
    const cwd = session.header.cwd
    const key = stamp(cwd), previous = snapshots.get(session)
    if (!key) {
      if (previous?.key || bindings.get(session)) throw Error('missing_plan')
      return { key }
    }
    if (previous?.key === key) return previous
    const data = await transact(cwd, ({ plan, events }) => ({ result: {
      key, state: restore(plan, events), protectedTools: plan.protectedTools ?? [],
    } }))
    if (stamp(cwd) !== key || !names(data.protectedTools)) throw Error('changed_plan')
    snapshots.set(session, data)
    if (!bindings.has(session)) bindings.set(session, selected(data.state, session))
    return data
  }
  function current(data, session) {
    const ref = bindings.get(session)
    if (!ref) return {}
    const list = data.state.heads.get(ref.work) ?? []
    const event = list[0], row = data.state.requirements.get(event?.requirement)
    if (list.length !== 1 || !row) return { stop: 'Работа изменилась. Сверьте ветви через open.' }
    const m = row.mandate
    let stop
    if (hasStop(row)) stop = 'Поручение отозвано.'
    else if (invalid(m)) stop = 'Проверьте ограничения mandate.'
    else if (m?.expiresAt && Date.parse(m.expiresAt) <= Date.now()) stop = 'Срок поручения истёк.'
    else if (outdated(event, row)) {
      stop = 'Требование изменилось. Сверьте версию через open и продолжите через resume.'
    } else if (ref.review ? event.op !== 'submit' || event.id !== ref.review :
      event.session !== session.id || !active.has(event.op)) stop = 'Работа передана или приостановлена. Проверьте open.'
    return { ref, event, row, stop }
  }
  function observe(session, e) {
    const ref = bindings.get(session)
    if (!ref?.work || e.type !== 'user/message') return
    if (ref.delivery && e.data.id === ref.delivery && e.data.source?.kind === 'workspace-plan') {
      delete ref.delivery
      if (ref.parts && ++ref.index < ref.parts.length) return
      delete ref.parts
      delete ref.reenter
      delete ref.checkpoint
    }
    // Only the replacement, not a failed summary attempt, removed context.
    if (e.surfaceOp?.op === 'replace' && e.sourceEventSeqs?.some(seq => session.eventAt(seq)?.type === 'compaction/summary')) {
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
  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const result = await next(), session = agent?.session
    if (result?.kind !== 'enter' || !session?.header?.cwd || bindings.get(session) === null) return result
    try {
      if (!bindings.has(session)) await snapshot(session)
      const ref = bindings.get(session)
      if (!ref?.reenter && ref?.checkpoint === undefined) return result
      const { row, stop } = current(await snapshot(session), session)
      if (stop || !row) return result
      const missed = missing(ref, row)
      if (!missed.length) { delete ref.checkpoint; return result }
      const report = { work: ref.work, requirement: row.id, version: row.version, missing: missed.map(([id]) => id),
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
  // Never run the registered tool body under an unverified snapshot. PTC's
  // transport stays available so recovery and nested tool checks still work.
  ctx.on('tools/pre-execute', async (exec, next) => {
    const session = exec.agent?.session
    if (!session?.header?.cwd || control.has(exec.name)) return next()
    try { probes.set(exec.token, await snapshot(session)) } catch { probes.delete(exec.token) }
    return next()
  })
  ctx.tools.guard?.(exec => {
    const session = exec.agent?.session
    if (!session?.header?.cwd || control.has(exec.name)) return
    const data = probes.get(exec.token)
    try {
      if (!data || stamp(session.header.cwd) !== data.key) return 'Не удалось сверить план. Перечитайте его перед действием.'
      if (!data.key) return
      const { ref, event, row, stop } = current(data, session)
      const protectedCall = data.protectedTools.includes(exec.name)
      if (protectedCall && (!row?.mandate?.tools?.includes(exec.name) || typeof row.source !== 'string' ||
          !row.source.trim() || !event.conditions || !hasRequest(data.state, event, session))) {
        return 'Для этого инструмента нужна связанная работа с источником и ограничениями.'
      }
      if (row?.mandate?.tools && !row.mandate.tools.includes(exec.name)) return 'Инструмент вне границ поручения: ' + exec.name
      if (stop) return stop
      if (missing(ref, row).length) return 'Условия работы не восстановлены. Дождитесь следующего шага и сверьте open по id работы.'
    } catch { return 'Состояние поручения недоступно. Проверьте план.' }
  })
  return {
    pending(session, work, row) {
      const ref = bindings.get(session)
      return ref?.work === work && (ref.checkpoint !== undefined || ref.reenter) && missing(ref, row).length > 0
    },
    commit(session, step, transfer) {
      if (active.has(step.op)) {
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
