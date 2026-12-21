/* Owner answers and review coverage, computed from the existing projections. */
import { h } from './core.mjs'

const provenStatus = new Set(['proven'])
function reqsOf(index) { return Array.isArray(index?.reqs) ? index.reqs : [] }
function tasksOf(index) { return Array.isArray(index?.tasks) ? index.tasks : [] }
function shortList(rows, limit = 5) {
  const names = rows.slice(0, limit).map((row) => String(row.id ?? '') + ' ' + String(row.title ?? '').slice(0, 70))
  return names.join('; ') + (rows.length > limit ? ' +' + (rows.length - limit) : '')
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
  const drafts = Number(plan?.counts?.drafts ?? 0)
  const decisions = Array.isArray(plan?.decisions) ? plan.decisions : []
  const answers = [
    { id: 'works', question: 'What works', answer: proven.length === 0 ? 'No requirement is proven in the projection.' : proven.length + ' requirements are proven with accepted evidence.', details: proven.map((row) => String(row.id) + ' ' + String(row.title ?? '')) },
    { id: 'now', question: 'What is happening now', unknown: active.length === 0, answer: active.length === 0 ? 'No active task is recorded in the tasks projection.' : active.length + ' active or reviewed tasks: ' + shortList(active, 3), details: active.map((row) => String(row.id) + ' ' + String(row.title ?? '') + ' · ' + String(row.status ?? '')) },
    { id: 'left', question: 'What is left', answer: openReqs.length + ' requirements are not proven; ' + openTasks.length + ' tasks are not closed' + (index.debt?.count !== undefined ? '; evidence debt: ' + String(index.debt.count) : '') + '.', details: openReqs.map((row) => String(row.id) + ' ' + String(row.title ?? '')) },
    { id: 'spent', question: 'What has been spent', unknown: true, answer: 'Not measured: the state projections carry no time, agent work or cost record.', details: [] },
    { id: 'finish', question: 'When will it finish', unknown: true, answer: 'No forecast recorded: the state projections carry no expected finish date.', details: [] },
    { id: 'changed', question: 'Why did the date change', unknown: true, answer: 'Not recorded: the plan projection carries no forecast history or reason for a date change.', details: [] },
    { id: 'blocked', question: 'What is blocking', unknown: blocked.length === 0 && violated.length === 0, answer: blocked.length === 0 && violated.length === 0 ? 'No blocked task or violated requirement is recorded.' : blocked.length + ' blocked tasks and ' + violated.length + ' violated requirements.', details: [...blocked.map((row) => 'TASK ' + String(row.id) + ' ' + String(row.title ?? '')), ...violated.map((row) => 'REQ ' + String(row.id) + ' ' + String(row.title ?? ''))] },
    { id: 'stop', question: 'What happens if work stops', answer: 'Proven requirements stay proven: ' + proven.length + '. Unproven requirements: ' + openReqs.length + '; open tasks: ' + openTasks.length + '.', details: [] },
    { id: 'owner', question: 'When is the owner needed', unknown: drafts === 0 && decisions.length === 0 && violated.length === 0, answer: drafts === 0 && decisions.length === 0 && violated.length === 0 ? 'No owner decision is pending in the projections.' : 'Owner input is pending: drafts ' + drafts + ', decisions ' + decisions.length + ', violated requirements ' + violated.length + '.', details: [...decisions.map((row) => String(row.id ?? '') + ' ' + String(row.title ?? row.decision ?? '')), ...violated.map((row) => 'REQ ' + String(row.id) + ' ' + String(row.title ?? ''))] },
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
