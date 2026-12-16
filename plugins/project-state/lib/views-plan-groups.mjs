import { byId } from './views-data.mjs'

/** A decision in one of these statuses is history: the plan shows the rules that still hold. */
export const RETIRED_DECISION_STATUSES = new Set(['superseded', 'deprecated', 'dropped'])

/** The chronology groups of the emitted items: a batch by its smallest order; an unbatched item alone. */
export function planItemGroupsOf(items = []) {
  const rows = (Array.isArray(items) ? items : [])
    .filter((item) => item !== null && typeof item === 'object')
    .map((item, index) => ({
      id: String(item.id ?? ''),
      order: Number.isSafeInteger(item.order) ? item.order : index,
      batchId: typeof item.batchId === 'string' ? item.batchId : '',
    }))
    .sort((left, right) => left.order - right.order || left.id.localeCompare(right.id))
  const groups = []
  const batches = new Map()
  for (const row of rows) {
    if (row.batchId === '') {
      groups.push({ batchId: '', order: row.order, items: [row.id] })
      continue
    }
    if (!batches.has(row.batchId)) {
      const group = { batchId: row.batchId, order: row.order, items: [] }
      batches.set(row.batchId, group)
      groups.push(group)
    }
    const group = batches.get(row.batchId)
    group.items.push(row.id)
    if (row.order < group.order) group.order = row.order
  }
  return groups.sort((left, right) => left.order - right.order || left.batchId.localeCompare(right.batchId))
}

/** The anchor: the first approved item with a task in flight, else the last approved item, else null. */
export const PLAN_ANCHOR_TASK_STATUSES = new Set(['open', 'active', 'review', 'blocked'])
export function planAnchorOf(items = []) {
  const approved = (Array.isArray(items) ? items : [])
    .filter((item) => item !== null && typeof item === 'object' && item.status === 'approved')
    .sort((left, right) => Number(left.order ?? 0) - Number(right.order ?? 0) || String(left.id).localeCompare(String(right.id)))
  if (approved.length === 0) return null
  const inFlight = approved.find((item) => (Array.isArray(item.tasks) ? item.tasks : []).some((task) => PLAN_ANCHOR_TASK_STATUSES.has(String(task?.status ?? ''))))
  const anchor = inFlight ?? approved[approved.length - 1]
  return { planId: String(anchor.id), order: Number.isSafeInteger(anchor.order) ? anchor.order : 0 }
}

/** Plan items counted by status, rejected included though it has no row. */
export function planStatusCounts(plans = []) {
  const rows = (Array.isArray(plans) ? plans : []).filter((plan) => plan !== null && typeof plan === 'object' && typeof plan.id === 'string')
  const count = (status) => rows.filter((plan) => plan.status === status).length
  return { approved: count('approved'), proposed: count('proposed'), rejected: count('rejected') }
}
/**
 * The live DECISION rows of the journal, oldest first, each with the initiative it belongs to.
 *
 * WHY THE PLAN CARRIES THEM. The plan answered "which initiatives exist"; it could not answer
 * "in what order do we work and when do we stop". That order is a decision, so it lives in the
 * journal as a DECISION and the plan shows it instead of repeating it: one derivation here, and
 * both plan projections read it.
 *
 * A DECISION links to a REQ, and that REQ's `analysisRef` names the initiative; when a decision
 * links nothing the initiative cell stays empty rather than inventing one.
 *
 * @param {{reqs?: object[], decisions?: object[]}} [model] - output of `buildModel`.
 */
export function planDecisions(model = {}) {
  const reqs = new Map((Array.isArray(model.reqs) ? model.reqs : []).map((req) => [req.id, req]))
  return (Array.isArray(model.decisions) ? model.decisions : [])
    .filter((decision) => decision !== null && typeof decision === 'object' && typeof decision.id === 'string')
    .filter((decision) => !RETIRED_DECISION_STATUSES.has(String(decision.status)))
    // NEWEST FIRST, because the plan keeps the newest: the block has a byte cap, so the rows it
    // can carry are trimmed from the OLD end. Sorted the other way round, a fresh decision was
    // the first row dropped — the plan showed the rules that were about to be superseded and hid
    // the one the session had just decided (measured on DEC-004).
    .sort((a, b) => byId(b, a))
    .map((decision) => {
      const link = (Array.isArray(decision.links) ? decision.links : []).find((entry) => entry !== null && typeof entry === 'object' && entry.kind === 'req' && typeof entry.id === 'string')
      const req = link === undefined ? undefined : reqs.get(link.id)
      const initiative = typeof req?.analysisRef?.initiative === 'string' && req.analysisRef.initiative !== '' ? req.analysisRef.initiative : (link?.id ?? '')
      return { id: decision.id, title: decision.title, status: String(decision.status ?? 'unknown'), initiative }
    })
}

