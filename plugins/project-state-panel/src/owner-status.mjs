/* Owner answers and review coverage, computed from the existing projections. */
import { h } from './core.mjs'
import { LIMIT_OPTIONS } from '../../host-kit/lib/limit-options.mjs'

const provenStatus = new Set(['proven'])
function reqsOf(index) { return Array.isArray(index?.reqs) ? index.reqs : [] }
function tasksOf(index) { return Array.isArray(index?.tasks) ? index.tasks : [] }
function shortList(rows, limit = 5) {
  const names = rows.slice(0, limit).map((row) => String(row.id ?? '') + ' ' + String(row.title ?? '').slice(0, 70))
  return names.join('; ') + (rows.length > limit ? ' +' + (rows.length - limit) : '')
}

/** The plan projection itself, whether the caller passed its ready state or the value. */
function planProjectionOf(plan) {
  if (plan === null || plan === undefined || typeof plan !== 'object') return null
  if (plan.value !== undefined && plan.value !== null && typeof plan.value === 'object' && !Array.isArray(plan.value)) return plan.value
  return Array.isArray(plan.items) ? plan : null
}
function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
function durationOfMs(value) {
  const ms = finiteNumber(value)
  if (ms === null) return null
  if (ms < 1000) return ms + ' ms'
  if (ms < 60_000) return Math.round(ms / 1000) + ' s'
  if (ms < 3_600_000) return Math.round(ms / 60_000) + ' min'
  if (ms < 86_400_000) return Math.round(ms / 3_600_000) + ' h'
  return Math.round(ms / 86_400_000) + ' d'
}
function estimateText(estimate) {
  if (estimate === null || typeof estimate !== 'object') return 'Not recorded'
  const value = finiteNumber(estimate.value)
  if (value === null) return 'Not recorded'
  const unit = String(estimate.unit ?? '').trim()
  return unit === '' ? String(value) : value + ' ' + unit
}
/** A measured fact keeps both the projection's value and the readable duration; no fact is null. */
function factText(fact) {
  if (fact === null || typeof fact !== 'object' || fact.measured !== true) return null
  const value = finiteNumber(fact.value)
  if (value === null) return null
  const unit = String(fact.unit ?? '').trim()
  const raw = unit === '' ? String(value) : value + ' ' + unit
  const human = unit === 'ms' ? durationOfMs(value) : null
  return human === null || human === raw ? raw : human + ' (' + raw + ')'
}
function limitParts(limit) {
  if (limit === null || typeof limit !== 'object') return []
  const parts = []
  if (limit.limit !== undefined && String(limit.limit).trim() !== '') parts.push('limit ' + String(limit.limit))
  if (limit.minimumUsefulResult !== undefined && String(limit.minimumUsefulResult).trim() !== '') parts.push('minimum useful result: ' + String(limit.minimumUsefulResult))
  if (limit.demoDate !== undefined && String(limit.demoDate).trim() !== '') parts.push('demo date ' + String(limit.demoDate))
  if (limit.returnConditions !== undefined && String(limit.returnConditions).trim() !== '') parts.push('return conditions: ' + String(limit.returnConditions))
  return parts
}
function historyChanges(items) {
  const changes = []
  for (const item of items) {
    const id = String(item.id ?? '')
    for (const entry of Array.isArray(item.estimateHistory) ? item.estimateHistory : []) {
      if (entry === null || typeof entry !== 'object') continue
      const reason = String(entry.reason ?? '').trim()
      if (reason !== '') changes.push(id + ': estimate ' + estimateText(entry) + ' — ' + reason)
    }
    for (const entry of Array.isArray(item.timeLimitHistory) ? item.timeLimitHistory : []) {
      if (entry === null || typeof entry !== 'object') continue
      const reason = String(entry.reason ?? '').trim()
      if (reason !== '') {
        const parts = limitParts(entry)
        changes.push(id + ': ' + (parts.length === 0 ? 'time limit not recorded' : parts.join('; ')) + ' — ' + reason)
      }
    }
  }
  return changes
}

/** The nine answers the owner asks. A missing source is named, never filled with a zero. */
export function ownerAnswers({ index, plan }) {
  if (index === null || index === undefined) {
    return { answers: [], missing: 'The state projection was not read; no answer can be computed.' }
  }
  const reqs = reqsOf(index)
  const tasks = tasksOf(index)
  const proven = reqs.filter((row) => provenStatus.has(String(row.status)))
  const openReqs = reqs.filter((row) => !provenStatus.has(String(row.status)) && String(row.status) !== 'withdrawn' && String(row.status) !== 'superseded')
  const openTasks = tasks.filter((task) => task.status !== 'done' && task.status !== 'cancelled')
  const active = tasks.filter((task) => task.status === 'active' || task.status === 'review')
  const blocked = tasks.filter((task) => task.status === 'blocked')
  const violated = reqs.filter((row) => String(row.status) === 'violated')
  const projection = planProjectionOf(plan)
  const planRead = projection !== null
  const planItems = planRead && Array.isArray(projection.items) ? projection.items.filter((item) => item !== null && typeof item === 'object') : []
  const planDecisions = planRead && Array.isArray(projection.decisions) ? projection.decisions : null
  const drafts = planRead && typeof projection.counts?.drafts === 'number' && Number.isFinite(projection.counts.drafts) ? projection.counts.drafts : null
  const decisions = planDecisions ?? []
  const measuredFacts = planItems
    .map((item) => ({ id: String(item.id ?? ''), text: factText(item.fact) }))
    .filter((entry) => entry.text !== null)
  const estimates = planItems
    .filter((item) => item.estimate !== null && typeof item.estimate === 'object')
    .map((item) => ({ id: String(item.id ?? ''), text: estimateText(item.estimate), by: String(item.estimate.by ?? ''), at: String(item.estimate.at ?? '') }))
  const measuredEstimates = estimates.filter((entry) => entry.text !== 'Not recorded')
  const limits = planItems
    .map((item) => ({ id: String(item.id ?? ''), parts: limitParts(item.timeLimit) }))
    .filter((entry) => entry.parts.length > 0)
  const nowMs = Date.now()
  const reachedLimits = planItems.filter((item) => {
    const limit = item?.timeLimit
    if (limit === null || typeof limit !== 'object') return false
    if (limit.reached === true) return true
    const demo = Date.parse(String(limit.demoDate ?? ''))
    return Number.isFinite(demo) && demo <= nowMs
  }).map((item) => String(item.id ?? ''))
  const history = historyChanges(planItems)
  const historyCount = planItems.reduce((total, item) => total + (Array.isArray(item.estimateHistory) ? item.estimateHistory.length : 0) + (Array.isArray(item.timeLimitHistory) ? item.timeLimitHistory.length : 0), 0)
  const ownerKnown = planRead && drafts !== null && planDecisions !== null
  const ownerPending = ownerKnown && (drafts > 0 || planDecisions.length > 0 || violated.length > 0)
  // R-H32: the owner sees stalled work and already saved useful results, not only a status.
  const staleAfterMs = 60 * 60 * 1000
  const activeChildOf = (task) => (Array.isArray(task.children) ? task.children : []).find((child) => child !== null && typeof child === 'object' && ['active', 'running'].includes(String(child.status)))
  const stalled = active.filter((task) => task.status === 'active' && activeChildOf(task) !== undefined
    && Number.isFinite(Date.parse(String(task.updatedAt ?? ''))) && nowMs - Date.parse(String(task.updatedAt)) >= staleAfterMs)
  const earlyResults = openTasks.filter((task) => {
    const summary = typeof task.result?.summary === 'string' && task.result.summary.trim() !== '' ? task.result.summary.trim() : (typeof task.resultSummary === 'string' ? task.resultSummary.trim() : '')
    const evidence = Array.isArray(task.result?.evidence) ? task.result.evidence : (Array.isArray(task.resultEvidence) ? task.resultEvidence : [])
    return summary !== '' || evidence.length > 0
  })
  const savedResultOf = (task) => {
    const summary = typeof task.result?.summary === 'string' && task.result.summary.trim() !== '' ? task.result.summary.trim() : (typeof task.resultSummary === 'string' ? task.resultSummary.trim() : '')
    const evidence = (Array.isArray(task.result?.evidence) ? task.result.evidence : (Array.isArray(task.resultEvidence) ? task.resultEvidence : [])).filter((entry) => typeof entry === 'string' && entry.trim() !== '')
    return (summary === '' ? 'summary not recorded' : summary) + (evidence.length === 0 ? '' : '; evidence: ' + evidence.slice(0, 3).join('; '))
  }
  const defectAfter = violated.length === 0
    ? 'No defect after acceptance is recorded.'
    : 'Defect after acceptance or missed defect: ' + shortList(violated) + '.'
  const resourcesRecorded = measuredFacts.length > 0 || measuredEstimates.length > 0 || limits.length > 0
  const decisionOptions = 'Options for the owner: continue, stop, reduce, return.'
  const answers = [
    { id: 'works', question: 'What works', answer: (proven.length === 0 ? 'No requirement is proven in the projection.' : proven.length + ' requirements are proven with accepted evidence.') + ' ' + defectAfter, details: proven.map((row) => String(row.id) + ' ' + String(row.title ?? '')) },
    { id: 'now', question: 'What is happening now', unknown: active.length === 0, answer: (active.length === 0 ? 'No active task is recorded in the tasks projection.' : active.length + ' active or reviewed tasks: ' + shortList(active, 3)) + (stalled.length === 0 ? '' : ' No progress: ' + stalled.map((task) => 'TASK ' + String(task.id) + ' has not been updated for ' + durationOfMs(nowMs - Date.parse(String(task.updatedAt))) + ' while its executor is active').join('; ') + '.') + (earlyResults.length === 0 ? '' : ' Early completion: ' + earlyResults.map((task) => 'TASK ' + String(task.id) + ' saved a useful partial result: ' + savedResultOf(task)).join('; ') + '.'), details: [...active.map((row) => String(row.id) + ' ' + String(row.title ?? '') + ' · ' + String(row.status ?? '')), ...stalled.map((task) => 'TASK ' + String(task.id) + ' no progress; last update ' + String(task.updatedAt ?? 'not recorded')), ...earlyResults.map((task) => 'TASK ' + String(task.id) + ' useful partial result: ' + savedResultOf(task))] },
    { id: 'left', question: 'What is left', answer: openReqs.length + ' requirements are not proven; ' + openTasks.length + ' tasks are not closed' + (index.debt?.count !== undefined ? '; evidence debt: ' + String(index.debt.count) : '') + '.', details: openReqs.map((row) => String(row.id) + ' ' + String(row.title ?? '')) },
    { id: 'spent', question: 'What has been spent', unknown: measuredFacts.length === 0,
      answer: !planRead
        ? 'Not measured: the plan projection is not read; actual time and cost cannot be shown.'
        : measuredFacts.length === 0
          ? 'Not recorded: the state projections carry no time, agent work or cost record.'
          : measuredFacts.length + ' plan item' + (measuredFacts.length === 1 ? ' carries' : 's carry') + ' a measured fact: ' + measuredFacts.slice(0, 3).map((entry) => entry.id + ' ' + entry.text).join('; ') + (measuredFacts.length > 3 ? ' +' + (measuredFacts.length - 3) : '') + '.',
      details: measuredFacts.map((entry) => entry.id + ' actual ' + entry.text) },
    { id: 'finish', question: 'When will it finish', unknown: measuredEstimates.length === 0 && limits.length === 0,
      answer: !planRead
        ? 'Not measured: the plan projection is not read; no forecast can be shown.'
        : estimates.length === 0 && limits.length === 0
          ? 'Not recorded: the state projections carry no expected finish date.'
          : [
              estimates.length === 0 ? null : (measuredEstimates.length === 0 ? 'Not recorded: the plan projection carries estimates without a value: ' : 'Forecast from the plan projection: ')
                + estimates.slice(0, 3).map((entry) => entry.id + ' ' + entry.text).join('; ') + (estimates.length > 3 ? ' +' + (estimates.length - 3) : '') + '.',
              limits.length === 0 ? null : 'Time limit from the plan projection: ' + limits.slice(0, 3).map((entry) => entry.id + ' ' + entry.parts.join('; ')).join(' | ') + (limits.length > 3 ? ' +' + (limits.length - 3) : '') + '.',
            ].filter(Boolean).join(' '),
      details: [
        ...estimates.map((entry) => entry.id + ' estimate ' + entry.text + (entry.by === '' ? '' : ' by ' + entry.by) + (entry.at === '' ? '' : ' at ' + entry.at)),
        ...limits.map((entry) => entry.id + ' time limit ' + entry.parts.join('; ')),
        ...reachedLimits.map((id) => id + ' предел достигнут; варианты владельцу: ' + LIMIT_OPTIONS.join('; ')),
      ] },
    { id: 'changed', question: 'Why did the date change', unknown: history.length === 0,
      answer: !planRead
        ? 'Not measured: the plan projection is not read; no forecast history can be shown.'
        : historyCount === 0
          ? 'Not recorded: the plan projection carries no forecast history or reason for a date change.'
          : history.length === 0
            ? 'Forecast history has ' + historyCount + ' recorded revision' + (historyCount === 1 ? '' : 's') + ', but none carries a reason.'
            : history.length + ' forecast or time-limit change' + (history.length === 1 ? ' carries' : 's carry') + ' a recorded reason: ' + history.slice(-2).join('; ') + (history.length > 2 ? ' +' + (history.length - 2) : '') + '.',
      details: history },
    { id: 'blocked', question: 'What is blocking', unknown: blocked.length === 0 && violated.length === 0, answer: blocked.length === 0 && violated.length === 0 ? 'No blocked task or violated requirement is recorded.' : blocked.length + ' blocked tasks and ' + violated.length + ' violated requirements.', details: [...blocked.map((row) => 'TASK ' + String(row.id) + ' ' + String(row.title ?? '')), ...violated.map((row) => 'REQ ' + String(row.id) + ' ' + String(row.title ?? ''))] },
    { id: 'stop', question: 'What happens if work stops', answer: 'Proven requirements stay proven: ' + proven.length + '. Unproven requirements: ' + openReqs.length + '; open tasks: ' + openTasks.length + '.', details: [] },
    { id: 'owner', question: 'When is the owner needed', unknown: !ownerPending,
      answer: (!ownerKnown
        ? 'Not measured: the plan projection does not carry the draft and decision counts; violated requirements ' + violated.length + '.'
        : ownerPending
          ? 'Owner input is pending: drafts ' + drafts + ', decisions ' + planDecisions.length + ', violated requirements ' + violated.length + '.'
          : 'No owner decision is pending in the projections.') + (ownerPending || !resourcesRecorded ? ' ' + decisionOptions : ''),
      details: [...decisions.map((row) => String(row.id ?? '') + ' ' + String(row.title ?? row.decision ?? '')), ...violated.map((row) => 'REQ ' + String(row.id) + ' ' + String(row.title ?? ''))] },
  ]
  return { answers, missing: null }
}

/** Review coverage of changed files at their current version; stale reviews are counted apart. */
export function reviewCoverage(index) {
  const review = index?.review
  const changed = Array.isArray(review?.changed) ? review.changed : null
  if (changed === null) return { measured: false, reason: 'No review record is present in state/views/index.json.' }
  const reviewedRows = Array.isArray(review?.reviewed) ? review.reviewed : []
  const reviewed = new Map(reviewedRows.map((row) => [String(row.path ?? ''), String(row.version ?? row.hash ?? '')]))
  const unique = new Map()
  for (const row of changed) {
    const path = String(row?.path ?? '')
    if (path !== '' && !unique.has(path)) unique.set(path, String(row?.version ?? row?.hash ?? row?.sha256 ?? 'not recorded'))
  }
  const current = []
  const stale = []
  const unreviewed = []
  for (const [path, version] of unique) {
    const seen = reviewed.get(path)
    if (seen === undefined) unreviewed.push({ path, version })
    else if (seen === version) current.push({ path, version })
    else stale.push({ path, version, reviewedVersion: seen })
  }
  return { measured: true, total: unique.size, current, stale, unreviewed, share: unique.size === 0 ? null : Math.round(current.length / unique.size * 100) }
}

export function OwnerStatusMode({ index, plan }) {
  const { answers, missing } = ownerAnswers({ index, plan })
  const coverage = reviewCoverage(index)
  return h('div', { className: 'ps-plan ps-answers' },
    h('p', { className: 'ps-kicker' }, 'Owner status'),
    missing === null ? null : h('p', { className: 'ps-empty', role: 'status' }, missing),
    answers.length === 0 ? null : h('ol', { className: 'ps-answerlist' }, answers.map((entry) => h('li', { key: entry.id, className: entry.unknown === true ? 'unknown' : '' },
      h('h2', null, entry.question),
      h('p', null, entry.answer),
      entry.details !== undefined && entry.details.length > 0
        ? h('details', { className: 'ps-fold' }, h('summary', null, 'Evidence (' + entry.details.length + ')'), h('ul', null, entry.details.map((line, at) => h('li', { key: at }, line))))
        : null,
    ))),
    h('section', { className: 'ps-review', 'aria-label': 'Review coverage' },
      h('h2', null, 'Review coverage'),
      coverage.measured === false
        ? h('p', { className: 'ps-empty', role: 'status' }, 'Not measured: ' + coverage.reason)
        : h('div', null,
            h('p', null, coverage.share === null ? 'No changed file is recorded.' : coverage.share + '% of ' + coverage.total + ' changed files are reviewed at their current version. This does not block work.'),
            coverage.stale.length > 0 ? h('p', { className: 'ps-warnline' }, 'Changed after review: ' + coverage.stale.length + ' · ' + coverage.stale.map((row) => row.path + '@' + row.version + ' (reviewed ' + row.reviewedVersion + ')').join('; ')) : null,
            coverage.unreviewed.length > 0 ? h('p', { className: 'ps-meta' }, 'Not reviewed yet: ' + coverage.unreviewed.length + ' · ' + coverage.unreviewed.map((row) => row.path + '@' + row.version).join('; ')) : null,
            coverage.current.length > 0 ? h('details', { className: 'ps-fold' }, h('summary', null, 'Reviewed at current version (' + coverage.current.length + ')'), h('ul', null, coverage.current.map((row) => h('li', { key: row.path }, row.path + '@' + row.version)))) : null,
          ),
    ),
  )
}
