import { ID_PATTERN, fail, planActorOf } from './state-base.mjs'

/** The execution fields of a plan item (ARCH-PLAN-2): verification levels from cheap to costly. */
export const PLAN_VERIFICATIONS = ['proof', 'case', 'independent']
export const PLAN_LINK_KINDS = ['req', 'test', 'task']
export const verificationRank = (value) => PLAN_VERIFICATIONS.indexOf(String(value ?? ''))
/** The owner's time limit fields (H11): the limit itself, the smallest useful result, the demo date and the return conditions. */
export const PLAN_TIME_LIMIT_KEYS = ['limit', 'minimumUsefulResult', 'demoDate', 'returnConditions']
/** How many estimate/limit revisions a plan item keeps; the journal still holds the full history. */
export const PLAN_ESTIMATE_HISTORY_LIMIT = 50

const planText = (value) => typeof value === 'string' ? value.trim() : ''

/**
 * The current estimate: {unit, value, by, at}. A missing value is null (not measured), never 0.
 * The writer stamps by/at so an estimate cannot claim another role or another moment.
 */
export function planEstimateOf(value, { actor = '', at = '' } = {}) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail('plan_estimate_invalid', 'estimate must be an object with unit and value')
  for (const key of Object.keys(value)) {
    if (!['unit', 'value', 'by', 'at'].includes(key)) return fail('plan_estimate_invalid', `estimate carries unit, value, by and at; "${key}" is refused`)
  }
  const unit = planText(value.unit)
  if (unit === '') return fail('plan_estimate_invalid', 'estimate.unit must be a non-empty string')
  const amount = value.value
  if (amount !== undefined && amount !== null && (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0)) {
    return fail('plan_estimate_invalid', 'estimate.value must be a non-negative number or null (not measured)')
  }
  return { ok: true, estimate: { unit, value: amount === undefined || amount === null ? null : amount, by: actor || 'agent', at } }
}

/** The owner's time limit: a partial update is accepted, unknown keys are refused. */
export function planTimeLimitOf(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail('plan_time_limit_invalid', 'timeLimit must be an object')
  const fields = {}
  for (const key of Object.keys(value)) {
    if (!PLAN_TIME_LIMIT_KEYS.includes(key)) return fail('plan_time_limit_invalid', `timeLimit carries ${PLAN_TIME_LIMIT_KEYS.join(', ')}; "${key}" is refused`)
  }
  for (const key of PLAN_TIME_LIMIT_KEYS) {
    if (value[key] === undefined) continue
    const text = planText(value[key])
    if (text === '') return fail('plan_time_limit_invalid', `timeLimit.${key} must be a non-empty string`)
    if (key === 'demoDate' && Number.isNaN(Date.parse(text))) return fail('plan_time_limit_invalid', 'timeLimit.demoDate must be an ISO date or timestamp')
    fields[key] = text
  }
  if (Object.keys(fields).length === 0) return fail('plan_time_limit_invalid', `timeLimit needs at least one of ${PLAN_TIME_LIMIT_KEYS.join(', ')}`)
  return { ok: true, timeLimit: fields }
}

/** The plan-only refusal for proposing an item: the architect proposes, the owner may create directly. */
export function planCreateRoleRefusal(kind, input = {}) {
  if (kind !== 'plan') return null
  const actor = planActorOf(input)
  if (actor !== 'architect' && actor !== 'owner') return fail('plan_role_required', `a plan item is proposed by the architect role or the owner; this write names "${actor || 'no role'}"`)
  if (actor !== 'owner' && input.status !== undefined && input.status !== 'proposed') return fail('plan_owner_required', 'only the owner confirms a plan item; the architect proposes it as proposed')
  return null
}

/** Resolve the links of a new plan item and compute their target hashes (core-maintained). */
export async function planCreateLinks(inputLinks, { readEntity, entityPath, sha256 }) {
  if (!Array.isArray(inputLinks) || inputLinks.length === 0) return { ok: true, links: [] }
  const links = []
  for (const entry of inputLinks) {
    const kind = entry !== null && typeof entry === 'object' ? String(entry.kind ?? '') : ''
    const id = entry !== null && typeof entry === 'object' ? String(entry.id ?? '') : ''
    if (!PLAN_LINK_KINDS.includes(kind)) return fail('plan_link_kind_invalid', `a plan item links only ${PLAN_LINK_KINDS.join(', ')}; this target is ${kind}`)
    if (ID_PATTERN.exec(id) === null) return fail('id_invalid', `id "${id}" is not a typed id`)
    const target = await readEntity(entityPath(kind, id))
    if (target === null || target.invalid === true || target.frontmatter?.id !== id || target.frontmatter?.kind !== kind) return fail('link_target_missing', `no entity ${id}`)
    if (!links.some((link) => link.id === id)) links.push({ kind, id, hash: sha256(target.text) })
  }
  return { ok: true, links }
}

/** Build the plan-specific frontmatter fields; absent new fields stay absent for old items. */
export function planBuildFields(input = {}, context = {}) {
  const at = typeof context.now === 'string' && context.now !== '' ? context.now : new Date().toISOString()
  const recordId = typeof input.recordId === 'string' ? input.recordId.trim() : ''
  const itemId = typeof input.itemId === 'string' ? input.itemId.trim() : ''
  if ((recordId === '') !== (itemId === '')) return fail('plan_identity_required', 'recordId and itemId go together (the analysis record and the approved item)')
  const order = input.order === undefined ? 0 : Number(input.order)
  if (!Number.isSafeInteger(order) || order < 0) return fail('order_invalid', 'order must be a non-negative integer')
  const fields = { ...(recordId === '' ? {} : { recordId, itemId }), order }
  if (input.verification !== undefined && input.verification !== '') {
    if (!PLAN_VERIFICATIONS.includes(input.verification)) return fail('verification_invalid', `verification must be one of ${PLAN_VERIFICATIONS.join(', ')}`)
    fields.verification = input.verification
  }
  if (typeof input.completionCondition === 'string' && input.completionCondition.trim() !== '') fields.completionCondition = input.completionCondition.trim()
  if (Array.isArray(input.stopReasons)) fields.stopReasons = [...new Set(input.stopReasons.map((value) => String(value).trim()).filter((value) => value !== ''))]
  if (typeof input.batchId === 'string' && input.batchId.trim() !== '') fields.batchId = input.batchId.trim()
  if (typeof input.section === 'string' && input.section.trim() !== '') fields.section = input.section.trim()
  if (input.dependsOn !== undefined) {
    if (!Array.isArray(input.dependsOn)) return fail('dependsOn_invalid', 'dependsOn must be a list of item ids')
    const dependsOn = [...new Set(input.dependsOn.map((value) => String(value).trim()).filter((value) => value !== ''))]
    if (dependsOn.length > 0) fields.dependsOn = dependsOn
  }
  const actor = planActorOf(input)
  const reason = planText(input.change?.reason) || planText(input.reason)
  if (input.estimate !== undefined) {
    const made = planEstimateOf(input.estimate, { actor, at })
    if (made.ok === false) return made
    fields.estimate = made.estimate
    fields.estimateHistory = [{ ...made.estimate, ...(reason === '' ? {} : { reason }) }]
  }
  if (input.timeLimit !== undefined) {
    if (actor !== 'owner') return fail('plan_owner_required', `only the owner sets the time limit of a plan item; this write names "${actor || 'no role'}"`)
    const made = planTimeLimitOf(input.timeLimit)
    if (made.ok === false) return made
    fields.timeLimit = made.timeLimit
    fields.timeLimitHistory = [{ ...made.timeLimit, by: actor, at, ...(reason === '' ? {} : { reason }) }]
  }
  return { ok: true, fields }
}

/**
 * Apply the owner's plan fields to `next` (already a copy of `current`). A confirmed verification
 * level is never lowered, and an item with a link that does not resolve is not left approved.
 */
export async function planApplyUpdate(next, current, patch, { readEntity, entityPath, now = new Date().toISOString() }) {
  const actor = planActorOf(patch)
  if (actor.startsWith('conflict:')) return fail('plan_owner_required', `a plan item names one writer; this write names "${actor}"`)
  const changeReason = planText(patch.change?.reason)
  if (patch.estimate !== undefined) {
    const made = planEstimateOf(patch.estimate, { actor, at: now })
    if (made.ok === false) return made
    const before = current.estimate !== null && typeof current.estimate === 'object' && !Array.isArray(current.estimate) ? current.estimate : null
    const beforeValue = before === null ? null : (typeof before.value === 'number' && Number.isFinite(before.value) ? before.value : null)
    const changed = before === null || String(before.unit ?? '') !== made.estimate.unit || beforeValue !== made.estimate.value
    if (changed) {
      if (before !== null && changeReason === '') return fail('plan_estimate_reason_required', 'changing the estimate needs change.reason; the revision is recorded with its reason')
      const history = Array.isArray(current.estimateHistory) ? current.estimateHistory : []
      next.estimate = made.estimate
      next.estimateHistory = [...history, { ...made.estimate, ...(changeReason === '' ? {} : { reason: changeReason }) }].slice(-PLAN_ESTIMATE_HISTORY_LIMIT)
    }
  }
  if (patch.timeLimit !== undefined) {
    if (actor !== 'owner') return fail('plan_owner_required', `only the owner sets the time limit of a plan item; this write names "${actor || 'no role'}"`)
    const made = planTimeLimitOf(patch.timeLimit)
    if (made.ok === false) return made
    const before = current.timeLimit !== null && typeof current.timeLimit === 'object' && !Array.isArray(current.timeLimit) ? current.timeLimit : {}
    const merged = { ...before, ...made.timeLimit }
    const changed = PLAN_TIME_LIMIT_KEYS.some((key) => String(before[key] ?? '') !== String(merged[key] ?? ''))
    if (changed) {
      if (Object.keys(before).length > 0 && changeReason === '') return fail('plan_time_limit_reason_required', 'changing the time limit needs change.reason; the revision is recorded with its reason')
      const history = Array.isArray(current.timeLimitHistory) ? current.timeLimitHistory : []
      next.timeLimit = merged
      next.timeLimitHistory = [...history, { ...merged, by: actor, at: now, ...(changeReason === '' ? {} : { reason: changeReason }) }].slice(-PLAN_ESTIMATE_HISTORY_LIMIT)
    }
  }
  if (patch.order !== undefined) {
    const order = Number(patch.order)
    if (!Number.isSafeInteger(order) || order < 0) return fail('order_invalid', 'order must be a non-negative integer')
    next.order = order
  }
  if (patch.verification !== undefined) {
    if (!PLAN_VERIFICATIONS.includes(patch.verification)) return fail('verification_invalid', `verification must be one of ${PLAN_VERIFICATIONS.join(', ')}`)
    if (current.status === 'approved' && PLAN_VERIFICATIONS.includes(current.verification)
      && verificationRank(patch.verification) < verificationRank(current.verification)) {
      return fail('plan_verification_lowered', `plan item ${current.id} was confirmed at ${current.verification}; ${patch.verification} is lower`)
    }
    next.verification = patch.verification
  }
  const text = (value) => String(value ?? '').trim()
  if (patch.completionCondition !== undefined) {
    if (text(patch.completionCondition) === '') delete next.completionCondition
    else next.completionCondition = text(patch.completionCondition)
  }
  if (Array.isArray(patch.stopReasons)) {
    const reasons = [...new Set(patch.stopReasons.map((value) => String(value).trim()).filter((value) => value !== ''))]
    if (reasons.length === 0) delete next.stopReasons
    else next.stopReasons = reasons
  }
  if (patch.batchId !== undefined) {
    if (text(patch.batchId) === '') delete next.batchId
    else next.batchId = text(patch.batchId)
  }
  if (patch.section !== undefined) {
    if (text(patch.section) === '') delete next.section
    else next.section = text(patch.section)
  }
  if (patch.dependsOn !== undefined) {
    if (!Array.isArray(patch.dependsOn)) return fail('dependsOn_invalid', 'dependsOn must be a list of item ids')
    const dependsOn = [...new Set(patch.dependsOn.map((value) => String(value).trim()).filter((value) => value !== ''))]
    if (dependsOn.length === 0) delete next.dependsOn
    else next.dependsOn = dependsOn
  }
  if (next.status === 'approved') {
    for (const link of Array.isArray(next.links) ? next.links : []) {
      const kind = link !== null && typeof link === 'object' ? String(link.kind ?? '') : ''
      const id = link !== null && typeof link === 'object' ? String(link.id ?? '') : ''
      const target = PLAN_LINK_KINDS.includes(kind) && id !== '' ? await readEntity(entityPath(kind, id)) : null
      if (target === null || target.invalid === true) {
        return fail('plan_link_unresolved', `plan item ${String(current.id)} links ${kind}/${id}, which does not resolve`)
      }
    }
  }
  return null
}

/** Reject a plan item without deleting it: status rejected, reason appended to the body, CAS kept. */
export async function planRejectUpdate(cwd, id, op, service) {
  const reason = typeof op?.reason === 'string' ? op.reason.trim() : ''
  if (reason === '') return fail('reject_reason_required', 'rejecting a plan item needs a reason')
  const current = await service.get(cwd, String(id))
  if (current?.ok === false) return current
  if (current?.kind !== 'plan') return fail('kind_invalid', `reject is for kind plan; ${String(id)} is ${current?.kind ?? 'unknown'}`)
  const prior = typeof current.body === 'string' ? current.body.trimEnd() : ''
  const body = (prior === '' ? '' : prior + '\n\n') + 'Rejected: ' + reason
  return service.update(cwd, String(id), { expectedRevision: op?.expectedRevision, origin: 'human', status: 'rejected', body })
}

/** The plan-only refusal for a link write: owner only, linkable kinds only, CAS when a record is given. */
export function planLinkRefusal(kind, targetKind, options, record) {
  if (kind !== 'plan') return null
  const actor = planActorOf(options)
  if (actor !== 'owner') return fail('plan_owner_required', `only the owner changes the links of a plan item; this write names "${actor || 'no role'}"`)
  if (targetKind !== undefined && targetKind !== null && !PLAN_LINK_KINDS.includes(targetKind)) {
    return fail('plan_link_kind_invalid', `a plan item links only ${PLAN_LINK_KINDS.join(', ')}; this target is ${targetKind}`)
  }
  if (record !== undefined && record !== null) {
    if (!Number.isInteger(options?.expectedRevision)) return fail('revision_required', 'expectedRevision must be an integer')
    if (Number(record.frontmatter.revision) !== options.expectedRevision) {
      return fail('revision_conflict', `expected revision ${options.expectedRevision}, file has ${record.frontmatter.revision}`)
    }
  }
  return null
}
