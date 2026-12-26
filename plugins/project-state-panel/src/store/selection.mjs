/* ONE SELECTION PER MOMENT: the header counts, the requirement list, the plan
   and the case list derive from the same reads (analysis records + plan projection
   + case library) and the same rules (UX-PLAN.md "What to count"). */
import { analysisRequirementRows } from './requirement-rows.mjs'
export const CLOSED_REQUIREMENT_STATUSES = new Set(['withdrawn', 'superseded', 'rejected'])
export const CASE_HISTORY_STATUSES = new Set(['superseded', 'deprecated'])
export const NO_ACCEPTED_REQUIREMENTS = 'No accepted requirements'
const list = (value) => (Array.isArray(value) ? value : [])
function hasCapability(row) {
  return String(row?.capability ?? '').trim() !== ''
}
function proofStanding(row) {
  const evidence = row?.planEvidence
  return !(evidence !== null && evidence !== undefined && typeof evidence === 'object' && String(evidence.state) === 'failed')
}
export function isProven(row) {
  return String(row?.status) === 'proven' && hasCapability(row) && proofStanding(row)
}
function fallbackRow(initiative, requirement, archivedAt = '', archiveReason = '') {
  const status = String(requirement?.status ?? 'unverified')
  const title = String(requirement?.title ?? requirement?.text ?? requirement?.id ?? '')
  return {
    key: String(initiative?.id ?? '') + '#' + String(requirement?.id ?? ''),
    id: String(requirement?.id ?? ''),
    initiative: String(initiative?.id ?? requirement?.initiative ?? ''),
    order: 0,
    record: null,
    raw: {
      id: String(requirement?.id ?? ''),
      text: title,
      status,
      tier: String(requirement?.tier ?? 'normal'),
      draft: requirement?.draft === true,
      ...(archivedAt === '' ? {} : { archivedAt, archiveReason }),
    },
    reqId: typeof requirement?.reqId === 'string' && requirement.reqId !== '' ? requirement.reqId : null,
    status,
    draft: requirement?.draft === true,
    archivedAt,
    archiveReason,
    tier: String(requirement?.tier ?? '') === '' ? 'normal' : String(requirement.tier),
    ownerQuote: '',
    source: undefined,
    text: title,
    title,
    human: undefined,
    capability: String(requirement?.capability ?? ''),
    criteria: Number.isInteger(requirement?.criteria) ? requirement.criteria : 0,
    covered: Array.isArray(requirement?.evidence?.coveredCriterionIds) ? requirement.evidence.coveredCriterionIds.map(String) : [],
    criteriaHash: '',
    evidence: null,
    deferral: status === 'deferred' ? { reason: String(requirement?.reason ?? ''), expiresAt: String(requirement?.expiresAt ?? ''), ownerQuote: '' } : null,
    replacedBy: status === 'superseded' ? String(requirement?.by ?? '') : '',
    debt: requirement?.debt === true,
    planEvidence: requirement?.evidence !== undefined && requirement?.evidence !== null ? requirement.evidence : null,
  }
}

function emptyRequirements(phase, reason) {
  return { phase, reason: reason ?? null, active: [], drafts: [], archived: [], closed: [], byKey: new Map(), counts: null }
}

export function countRequirements(active, drafts, archived, closed) {
  const provenRows = active.filter(isProven)
  const provenSet = new Set(provenRows)
  const notProven = active.filter((row) => !provenSet.has(row))
  const countStatus = (status) => notProven.filter((row) => String(row.status) === status).length
  const provenWithoutCapability = notProven.filter((row) => String(row.status) === 'proven' && !hasCapability(row)).length
  const unverified = countStatus('unverified')
  const violated = countStatus('violated')
  const deferred = countStatus('deferred')
  return {
    active: active.length,
    proven: provenRows.length,
    unverified,
    violated,
    deferred,
    provenWithoutCapability,
    other: notProven.length - unverified - violated - deferred - provenWithoutCapability,
    drafts: drafts.length,
    archived: archived.length,
    closed: closed.length,
  }
}

/**
 * Requirements come from the plan projection (active groups, drafts, archive, closed) and are
 * joined with the analysis record by initiative#requirement. When the two disagree, the
 * selection is "diverged": the rows seen are still drawn, but no count is returned.
 */
export function selectRequirements(data, plan) {
  if (data === null || data === undefined || (data.phase !== 'ready' && data.phase !== 'refreshing')) {
    return emptyRequirements('loading', 'projections are not loaded yet')
  }
  if (plan === null || plan === undefined || plan.phase === 'idle' || plan.phase === 'loading') {
    return emptyRequirements('loading', 'the plan projection is loading')
  }
  if (plan.phase !== 'ready' && plan.phase !== 'refreshing') {
    return emptyRequirements('unavailable', 'plan not measured: ' + String(plan.message ?? plan.code ?? 'state/views/plan.json was not read'))
  }
  if (data.analysisLoaded !== true) return emptyRequirements('loading', 'the analysis records are loading')
  if (data.analysisError !== null && data.analysisError !== undefined) {
    return emptyRequirements('unavailable', 'the analysis records are unreadable: ' + String(data.analysisError))
  }
  const value = plan.value
  if (value === null || typeof value !== 'object') return emptyRequirements('unavailable', 'the plan projection is not readable')
  const reasons = []
  if (data.analysisTruncated === true) reasons.push('the analysis record list is incomplete (truncated)')
  const analysisRows = analysisRequirementRows(data)
  const items = new Map(list(value.items).flatMap(item => list(item.requirements).map(row => [item.id + '#' + row.id, row])))
  for (const row of analysisRows) {
    const item = items.get(row.key)
    row.workingTask = item?.workingTask
    row.planEvidence = item?.evidence
  }
  const byKey = new Map(analysisRows.map((row) => [row.key, row]))
  const active = []
  const closed = []
  const seen = new Set()
  for (const initiative of list(value.initiatives)) {
    for (const group of list(initiative?.groups)) {
      for (const requirement of list(group?.requirements)) {
        const key = String(initiative?.id ?? '') + '#' + String(requirement?.id ?? '')
        if (seen.has(key)) continue
        seen.add(key)
        const base = byKey.get(key)
        let row
        if (base !== undefined) {
          row = {
            ...base,
            planEvidence: requirement?.evidence !== null && requirement?.evidence !== undefined ? requirement.evidence : null,
            debt: requirement?.debt === true ? true : requirement?.debt === false ? false : base.debt,
          }
          if (base.draft === true) reasons.push('the plan lists ' + key + ' as active, the analysis record marks it a draft')
          if (String(base.archivedAt ?? '') !== '') reasons.push('the plan lists ' + key + ' as active, the analysis record archives it')
          if (String(base.status) !== String(requirement?.status)) {
            reasons.push('the plan says ' + key + ' is ' + String(requirement?.status) + ', the analysis record says ' + String(base.status))
          }
        } else {
          reasons.push('the plan lists ' + key + ' but the analysis record does not')
          row = fallbackRow(initiative, requirement)
        }
        if (CLOSED_REQUIREMENT_STATUSES.has(String(row.status))) closed.push(row)
        else active.push(row)
      }
    }
  }

  const draftKeys = new Set()
  const archivedKeys = new Set()
  const drafts = []
  const archived = []
  for (const entry of list(value.archived)) {
    const key = String(entry?.initiative ?? '') + '#' + String(entry?.id ?? '')
    archivedKeys.add(key)
    const base = byKey.get(key)
    if (base === undefined) {
      reasons.push('the plan archives ' + key + ' but the analysis record does not')
      archived.push(fallbackRow({ id: entry?.initiative }, { id: entry?.id, title: entry?.id }, String(entry?.archivedAt ?? ''), String(entry?.reason ?? '')))
    } else {
      archived.push({ ...base, archivedAt: String(entry?.archivedAt ?? base.archivedAt ?? ''), archiveReason: String(entry?.reason ?? base.archiveReason ?? '') })
    }
  }
  for (const entry of list(value.drafts)) {
    const key = String(entry?.initiative ?? '') + '#' + String(entry?.id ?? '')
    if (archivedKeys.has(key)) continue
    draftKeys.add(key)
    const base = byKey.get(key)
    if (base === undefined) {
      reasons.push('the plan lists draft ' + key + ' but the analysis record does not')
      drafts.push(fallbackRow({ id: entry?.initiative }, { id: entry?.id, text: entry?.text, draft: true }))
    } else {
      if (base.draft) drafts.push(base)
    }
  }
  for (const row of analysisRows) {
    if (String(row.archivedAt ?? '') !== '') {
      if (!archivedKeys.has(row.key)) {
        reasons.push('the analysis record archives ' + row.key + ' but the plan does not')
        archived.push(row)
        archivedKeys.add(row.key)
      }
      continue
    }
    if (row.draft === true) {
      if (!draftKeys.has(row.key)) {
        drafts.push(row)
        draftKeys.add(row.key)
      }
      continue
    }
    if (!seen.has(row.key) && !CLOSED_REQUIREMENT_STATUSES.has(String(row.status))) {
      active.push(row)
    }
    if (!seen.has(row.key) && CLOSED_REQUIREMENT_STATUSES.has(String(row.status))) {
      reasons.push('the analysis record closes ' + row.key + ' and the plan does not list it')
      closed.push(row)
    }
  }
  for (const row of [...active, ...closed, ...drafts, ...archived]) {
    if (!byKey.has(row.key)) byKey.set(row.key, row)
  }
  const phase = reasons.length === 0 ? 'ready' : 'diverged'
  return {
    phase,
    reason: reasons.length === 0 ? null : [...new Set(reasons)].join('; ').replace(/[a-z0-9-]+#/gi, ''),
    active,
    drafts,
    archived,
    closed,
    byKey,
    counts: phase === 'ready' ? countRequirements(active, drafts, archived, closed) : null,
  }
}

export function selectCases(cases) {
  if (cases === null || cases === undefined || cases.phase === 'idle' || cases.phase === 'loading') {
    return { phase: 'loading', reason: null, active: [], history: [], counts: null }
  }
  if (cases.phase !== 'ready' && cases.phase !== 'refreshing') {
    return { phase: 'unavailable', reason: String(cases.message ?? cases.code ?? 'the case library could not be read'), active: [], history: [], counts: null }
  }
  const value = cases.value
  if (value === null || typeof value !== 'object' || !Array.isArray(value.cases)) {
    return { phase: 'unavailable', reason: 'the case library reply has no cases list', active: [], history: [], counts: null }
  }
  const rows = value.cases.filter((row) => row !== null && typeof row === 'object')
  const active = rows.filter((row) => !CASE_HISTORY_STATUSES.has(String(row.status)))
  const history = rows.filter((row) => CASE_HISTORY_STATUSES.has(String(row.status)))
  const reasons = []
  const unreadable = list(value.unreadable)
  if (unreadable.length > 0) {
    reasons.push(unreadable.length + ' case file(s) could not be read: ' + unreadable.map((entry) => String(entry?.id ?? '?') + (entry?.code ? ' (' + String(entry.code) + ')' : '')).join(', '))
  }
  if (Number.isInteger(value.total) && value.total !== rows.length) {
    reasons.push('the case list names ' + String(value.total) + ' cases but returned ' + String(rows.length))
  }
  const countStatus = (status) => active.filter((row) => String(row.status) === status).length
  const counts = {
    active: active.length,
    verified: countStatus('verified'),
    failing: countStatus('failing'),
    flaky: countStatus('flaky'),
    stale: countStatus('stale'),
    unverified: countStatus('unverified'),
    history: history.length,
  }
  const phase = reasons.length === 0 ? 'ready' : 'diverged'
  return { phase, reason: reasons.length === 0 ? null : reasons.join('; '), active, history, counts: phase === 'ready' ? counts : null }
}

export function selectionOf({ data, plan, cases }) {
  return {
    requirements: selectRequirements(data, plan),
    cases: selectCases(cases),
  }
}
