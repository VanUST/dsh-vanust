/**
 * Stop the work a reached limit touches and put the four owner choices on the record.
 *
 * The plan item is the source of the limit and the links; the taskboard owns the tasks and
 * their dependsOn edges. A limit stops the tasks the item names (directly or through a linked
 * requirement) and their transitive dependents; an unrelated or urgent task is untouched.
 * The paused timeline and a note carry the reason and the choices. No new store is written.
 */
import { LIMIT_OPTIONS } from './policy-text.mjs'
export { LIMIT_OPTIONS }

const taskRequirementIds = (task) => {
  const ids = []
  const add = (value) => {
    if (typeof value !== 'string') return
    const id = value.trim()
    if (id !== '' && !ids.includes(id)) ids.push(id)
  }
  add(task?.reqId)
  for (const value of Array.isArray(task?.reqIds) ? task.reqIds : []) add(value)
  return ids
}

/** The task ids a plan limit touches: its linked tasks/requirements' tasks and their dependents. */
export function affectedTaskIds(plan, tasks = []) {
  const links = Array.isArray(plan?.links) ? plan.links : []
  const rows = (Array.isArray(tasks) ? tasks : []).filter((task) => task !== null && typeof task === 'object' && typeof task.id === 'string')
  const byId = new Map(rows.map((task) => [task.id, task]))
  const direct = new Set()
  for (const link of links) {
    if (link === null || typeof link !== 'object' || typeof link.id !== 'string') continue
    if (link.kind === 'task' && byId.has(link.id)) direct.add(link.id)
  }
  const reqIds = new Set(links.filter((link) => link?.kind === 'req' && typeof link.id === 'string').map((link) => link.id))
  if (reqIds.size > 0) {
    for (const task of rows) if (taskRequirementIds(task).some((id) => reqIds.has(id))) direct.add(task.id)
  }
  const affected = new Set(direct)
  let grew = true
  while (grew) {
    grew = false
    for (const task of rows) {
      if (affected.has(task.id)) continue
      const dependencies = Array.isArray(task.dependsOn) ? task.dependsOn : []
      if (dependencies.some((id) => affected.has(String(id)))) {
        affected.add(task.id)
        grew = true
      }
    }
  }
  return [...affected].sort()
}

/**
 * R-H31 AC-4: enforce every reached plan limit in work. Reads the plans from project-state,
 * stops the affected tasks and their dependents through limitReached, and leaves independent work
 * active. It needs no manual task_stop: the delegation path calls it before issuing more work.
 */
export async function enforcePlanLimits({ cwd, projectState, taskboard, now = new Date().toISOString() } = {}) {
  if (projectState === undefined || projectState === null || typeof projectState.get !== 'function') {
    return { ok: false, code: 'state_unavailable', message: 'enforcePlanLimits: the project-state service is not mounted' }
  }
  if (taskboard === undefined || taskboard === null || typeof taskboard.list !== 'function' || typeof taskboard.pause !== 'function') {
    return { ok: false, code: 'taskboard_unavailable', message: 'enforcePlanLimits: the taskboard service is not mounted' }
  }
  const nowMs = Number.isFinite(Date.parse(now)) ? Date.parse(now) : Date.now()
  const ids = new Set()
  if (typeof projectState.list === 'function') {
    const listed = await projectState.list(cwd, 'plan')
    const rows = Array.isArray(listed?.rows) ? listed.rows : Array.isArray(listed) ? listed : []
    for (const row of rows) if (typeof row?.id === 'string' && row.id !== '') ids.add(row.id)
  }
  if (ids.size === 0) {
    // A service that exposes only `get` still has sequential typed plan ids; the project-state
    // owner defines them (PLAN-001...). The real service takes the list branch above.
    for (let number = 1; number <= 199; number += 1) {
      const id = 'PLAN-' + String(number).padStart(3, '0')
      const found = await projectState.get(cwd, id)
      if (found !== null && typeof found === 'object' && found.ok !== false) ids.add(id)
    }
  }
  const plans = []
  const paused = []
  const failures = []
  for (const planId of [...ids].sort()) {
    const found = await projectState.get(cwd, planId)
    if (found === null || typeof found !== 'object' || found.ok === false) continue
    const plan = found.frontmatter !== null && typeof found.frontmatter === 'object' ? found.frontmatter : found
    const limit = plan?.timeLimit
    const demo = Date.parse(String(limit?.demoDate ?? ''))
    const reached = limit?.reached === true || (Number.isFinite(demo) && demo <= nowMs)
    if (!reached) continue
    const reason = Number.isFinite(demo) ? `предел достигнут: demo date ${String(limit.demoDate)}` : 'предел достигнут'
    const result = await limitReached({ cwd, planId, reason, projectState, taskboard })
    if (result?.ok !== true) failures.push({ planId, code: result?.code ?? 'limit_failed', message: result?.message })
    for (const taskId of Array.isArray(result?.paused) ? result.paused : []) if (!paused.includes(taskId)) paused.push(taskId)
    plans.push({ planId, ...(result ?? {}) })
  }
  return { ok: failures.length === 0, options: [...LIMIT_OPTIONS], plans, paused, failures, checked: [...ids].length }
}

/**
 * Handle the reached limit through the taskboard's existing pause/stop operations.
 * Returns the four owner options; the caller (the root) relays them to the owner.
 */
export async function limitReached({ cwd, chatId = '', parentSessionId = '', planId, reason, projectState, taskboard }) {
  const id = typeof planId === 'string' ? planId.trim() : ''
  const why = typeof reason === 'string' ? reason.trim() : ''
  if (id === '') return { ok: false, code: 'plan_required', message: 'limit_reached: pass the plan item id whose limit was reached' }
  if (why === '') return { ok: false, code: 'reason_required', message: 'limit_reached: say why the limit was reached' }
  if (typeof projectState?.get !== 'function') return { ok: false, code: 'state_unavailable', message: 'limit_reached: the project-state service is not mounted' }
  if (typeof taskboard?.list !== 'function' || typeof taskboard?.get !== 'function' || typeof taskboard?.pause !== 'function') {
    return { ok: false, code: 'taskboard_unavailable', message: 'limit_reached: the taskboard service is not mounted' }
  }
  const found = await projectState.get(cwd, id)
  if (found === null || typeof found !== 'object' || found.ok === false) {
    return { ok: false, code: found?.code ?? 'plan_not_found', message: found?.message ?? `limit_reached: no plan item ${id}` }
  }
  const plan = found.frontmatter !== null && typeof found.frontmatter === 'object' ? found.frontmatter : found
  const summaries = taskboard.list(cwd, { all: true }) ?? []
  const tasks = []
  for (const summary of summaries) {
    if (summary === null || typeof summary !== 'object' || typeof summary.id !== 'string') continue
    const full = taskboard.get(cwd, summary.id)
    if (full !== null && typeof full === 'object' && full.ok !== false) tasks.push(full)
  }
  const affected = affectedTaskIds(plan, tasks)
  const byId = new Map(tasks.map((task) => [task.id, task]))
  const options = [...LIMIT_OPTIONS]
  const note = `Предел достигнут (${id}): ${why}\nВарианты владельцу:\n${options.map((option, index) => `${index + 1}. ${option}`).join('\n')}`
  const paused = []
  const skipped = []
  const failures = []
  const record = (path, result) => {
    if (result?.ok === true) return true
    failures.push({ id: path, code: result?.code ?? 'failed', message: result?.message })
    return false
  }
  const base = { chatId, parentSessionId, actor: 'orchestrator', scope: 'workspace' }
  for (const taskId of affected) {
    const task = byId.get(taskId)
    const status = String(task?.status ?? '')
    if (['done', 'cancelled', 'review'].includes(status)) {
      skipped.push({ id: taskId, status })
      continue
    }
    if (status === 'paused') {
      if (typeof taskboard.stop === 'function') record(taskId, taskboard.stop(cwd, { ...base, id: taskId, reason: why }))
    } else if (!record(taskId, taskboard.pause(cwd, { ...base, id: taskId, reason: why }))) {
      continue
    }
    paused.push(taskId)
    record(taskId, taskboard.note(cwd, { ...base, id: taskId, text: note }))
  }
  return {
    ok: failures.length === 0,
    planId: id,
    reason: why,
    affected,
    paused,
    skipped,
    failures,
    options,
  }
}
