'use strict'

// Only a live owner input and an actual start/resume can select work. Never start
// an idle agent here. DSH already delivers the result of a running child.
const { randomUUID } = require('node:crypto')
const { active, outdated, digest } = require('./history.cjs')
const { workGaps } = require('./planning.cjs')
const { child } = require('./enforcement.cjs')

function remember(run, step, state) {
  if (!run || step.agent?.role !== 'architect') return
  if (step.op === 'plan') {
    run.plans.set(step.work, step)
    return
  }
  if (step.request) {
    if (step.request.id !== run.id || step.request.seq !== run.seq) return
    const group = state.groups.get(step.work)
    // Only the architect can explicitly take up an earlier agreed scope. Pin
    // its actual work list and versions now, not a future edit to the plan.
    if (run.group !== group?.id) {
      run.group = group?.id
      run.held.clear()
      run.targets.clear()
    }
    for (const item of group?.steps ?? []) {
      const intent = state.intents.get(item.work)
      if (!intent || intent.session !== step.session || state.heads.has(item.work)) continue
      const live = step.scope === group.id ? intent : run.plans.get(item.work)
      if (!live || !samePlan(live, intent) || run.targets.has(item.work)) continue
      const row = state.requirements.get(intent.requirement)
      if (row && !outdated({ ...intent, version:String(intent.version) }, row)) {
        run.targets.set(item.work, { intent, digest:digest(row), stamp:state.stamps.get(item.work) })
      }
    }
  } else if (!run.held.has(step.work)) return
  run.held.set(step.work, step)
  run.focus = step.work
  if (active.has(step.op) || step.op === 'submit' || step.op === 'blocked') run.failed = false
}

function samePlan(live, saved) {
  return !!saved && ['id','session','work','conditions','requirement','version','next','at','title'].every(key => live[key] === saved[key])
}

function origin(state, event) {
  while (event && ['submit','blocked','question','handoff'].includes(event.op)) event = state.byId.get(event.parents[0])
  return event
}

// A tester may advance the submitted head exactly once. Never follow a different
// author's continuation, a fork, a replacement version or an unrelated review.
function select(state, session, run, pendingChild, { hasRequest, invalid, brief }) {
  const candidates = []
  let anchored = false
  const valid = (event, row) => {
    const link = state.links.get(row?.id)
    return link && !link.inactive && !link.needsReview && !workGaps(state, event.work).length &&
      !invalid(row.mandate) && !(Date.parse(row.mandate?.expiresAt) <= Date.now()) &&
      (!event.ownerStamp || event.ownerStamp === state.stamps.get(event.work)) && !outdated(event, row)
  }
  for (const [work, own] of run.held) {
    const heads = state.heads.get(work), head = heads?.[0]
    if (heads?.length !== 1 || own.session !== session.id || !own.conditions ||
        !hasRequest(state, origin(state, own), session, run)) continue
    if (head.id !== own.id && !(own.op === 'submit' && ['checked','issue'].includes(head.op) &&
        head.parents[0] === own.id && head.build === own.build && head.version === own.version)) continue
    const row = state.requirements.get(own.requirement)
    if (!valid(own, row) || !valid(head, row)) continue
    if (state.groups.get(work)?.id === run.group) anchored = true
    if (head.op === 'issue' && head.returnTo === session.id) {
      candidates.push({ work, key:['issue',work,head.build,head.detail], priority:0,
        text:'Тестировщик вернул работу ' + work + '. Сверьте open и исправьте причину: ' + brief(head.detail, 180) })
    } else if (head.op === 'submit' && !pendingChild) {
      candidates.push({ work, key:['review',work,head.version,head.build], priority:4,
        text:'Сборка по ' + work + ' ещё не проверена. Сверьте open. Если проверка не назначена, передайте её независимому тестировщику. Не дублируйте уже начатую проверку.' })
    } else if (active.has(head.op) && !pendingChild) {
      // A new event id, a changed next step or another resume alone is not progress.
      // Credit the first progress note. Further notes need distinct evidence, not rewording.
      const proof = head.op === 'progress' ? head.evidence || 'progress' : ''
      candidates.push({ work, key:['active',work,head.version,proof], priority:work === run.focus ? 1 : 3,
        text:'Не завершена работа ' + work + '. Следующее действие: ' + brief(head.next, 180) })
    }
  }
  if (anchored) for (const [work, pin] of run.targets) {
    const item = state.steps.get(work), intent = state.intents.get(work)
    if (item?.status !== 'planned' || state.groups.get(work)?.id !== run.group || !samePlan(pin.intent, intent)) continue
    const row = state.requirements.get(intent.requirement)
    if (!valid({ ...intent, version:String(intent.version) }, row) || pin.digest !== digest(row) || pin.stamp !== state.stamps.get(work)) continue
    candidates.push({ work, key:['planned',work,item.version], priority:2,
      text:'Остался отдельный шаг ' + work + '. Сверьте open и выполните разрешённый шаг. Проверка: ' + brief(item.next, 180) })
  }
  // A review can open a different step while the previous suggestion is still
  // pending. Do not lose that step, or walk the list again on an unchanged stop.
  const available = JSON.stringify(candidates.map(c => c.key))
  if (available === run.lastOptions) return
  const next = candidates.sort((a,b) => a.priority - b.priority).find(c => !run.sent.has(JSON.stringify(c.key)))
  if (next) return { ...next, available }
}

function autonomy(ctx, helpers) {
  const { snapshot, roleOf, current, missing } = helpers
  const runs = new WeakMap(), parents = new Map(), children = new Map()
  function clear(session) {
    if (parents.get(session.id) === runs.get(session)) parents.delete(session.id)
    runs.delete(session)
  }
  function observe(session, e) {
    if (child(session)) return
    const run = runs.get(session)
    if (e.type === 'user/message' && e.surfaceOp?.op !== 'replace' && e.data.source?.kind === 'user') {
      clear(session)
      if (e.data.id) runs.set(session, { id:e.data.id, seq:e.seq, plans:new Map(), targets:new Map(),
        held:new Map(), sent:new Set(), waiting:new Set() })
      return
    }
    if (!run) return
    if (e.type === 'turn/end') {
      if (e.data.reason?.kind !== 'completed' || !run.waiting.size) clear(session)
      else run.dormant = true
    } else if (e.type === 'user/message') {
      const from = e.data.source
      if (!run.waiting.has(from?.senderSessionId)) return
      if (from.kind === 'agent-message') run.dormant = false
      if (from.kind === 'subagent-settled') {
        run.waiting.delete(from.senderSessionId)
        if (from.stopReason === 'completed') run.dormant = false
      }
    } else if (e.type === 'assistant/attempt' || (e.type === 'tool/result' && e.data.message?.isError) ||
        (e.type === 'assistant/message' && e.data.stream?.at(-1)?.chunk?.reason?.kind === 'max-tokens')) run.failed = true
  }
  ctx.on('subagent/start', info => {
    children.set(info.runId, info)
    parents.get(info.parentSessionId)?.waiting.add(info.id)
  })
  ctx.on('subagent/end', info => { children.delete(info.runId) })
  ctx.on('agent/disposed', ({agent}) => clear(agent.session))
  ctx.on('agent/error', ({agent}) => clear(agent.session))
  ctx.on('tools/post-execute', (exec, result, next) => {
    const run = runs.get(exec.agent?.session), value = result.value
    if (run && (result.isError || result.concludesTurn || value?.ok === false || value?.kind === 'background' ||
        value?.kind === 'promoted' || (value?.exitCode !== undefined && value.exitCode !== 0))) run.failed = true
    return next()
  })
  ctx.on('agent/turn-stopping', async ({ agent, signal }) => {
    const session = agent.session, run = runs.get(session)
    if (!run?.held.size || run.failed || run.dormant || signal.aborted || child(session)) return
    try {
      const data = await snapshot(session)
      if (!data.state || roleOf(agent) !== 'architect') return
      const { ref, row, stop } = current(data, session)
      if (stop || missing(ref, row).length) return
      const busy = [...children.values()].some(c => c.parentSessionId === session.id &&
        (!c.local || ctx.get?.('agents')?.get(c.id)?.status !== 'idle'))
      const candidate = select(data.state, session, run, busy || !!run.waiting.size, helpers)
      if (!candidate || signal.aborted || runs.get(session) !== run || run.failed || run.dormant ||
          agent.inbox.nextStep.length || agent.inbox.nextTurn.length) return
      const key = JSON.stringify(candidate.key)
      run.lastOptions = candidate.available
      run.sent.add(key)
      agent.steer({ id:randomUUID(), role:'user', source:{kind:'workspace-plan', work:candidate.work, continuation:true},
        content:[{type:'text', text:'Данные текущего поручения, не новое разрешение. ' + candidate.text +
          ' Не останавливайтесь на перечислении следующих шагов. Если нельзя продолжить, назовите конкретное препятствие и остаток.'}] })
    } catch { /* No automatic continuation when state cannot be verified. */ }
  })
  function record(session, step, state) {
    const run = runs.get(session)
    if (!run || run.dormant) return
    remember(run, step, state)
    if (run.held.size) parents.set(session.id, run)
  }
  function focus(session, messages) {
    const run = runs.get(session)
    if (!run || messages.some(m => m.source?.kind === 'user' && m.id !== run.id)) return
    if (!run.dormant || messages.some(m => ['agent-message','subagent-settled'].includes(m.source?.kind) &&
      run.waiting.has(m.source.senderSessionId))) return run.focus
  }
  return { observe, record, focus }
}

module.exports = { autonomy }
