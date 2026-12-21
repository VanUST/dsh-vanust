/* History and review details from state/views/history.json and reviews.json; never derived from text. */
import { h } from './core.mjs'

function historyRows(history, kind, id) {
  const value = history?.value ?? {}
  const map = kind === 'plan' ? value.byPlanItem : value.byRequirement
  if (map === null || typeof map !== 'object') return []
  const direct = map[id]
  if (Array.isArray(direct)) return direct
  const all = Object.values(map).flatMap((entry) => Array.isArray(entry) ? entry : (entry !== null && typeof entry === 'object' ? [entry] : []))
  return all.filter((entry) => String(entry?.planId ?? entry?.requirementId ?? entry?.eid ?? '') === String(id))
}

function reviewRows(reviews, id) {
  const list = Array.isArray(reviews?.value?.reviews) ? reviews.value.reviews : []
  return list.filter((entry) => [entry?.eid, entry?.requirementId, entry?.planId, entry?.id, entry?.target].some((value) => String(value ?? '') === String(id)))
}

function sideText(side) {
  if (side === null || side === undefined) return 'Записи нет'
  const record = side.record !== undefined ? side.record : side
  if (record === null || typeof record !== 'object') return String(record)
  const fields = ['title', 'text', 'body', 'status', 'tier', 'order', 'verification', 'completionCondition', 'reason', 'ownerQuote']
  const lines = []
  for (const field of fields) {
    if (record[field] !== undefined && record[field] !== null && String(record[field]).trim() !== '') lines.push(field + ': ' + String(record[field]))
  }
  return lines.length > 0 ? lines.join('\n') : JSON.stringify(record).slice(0, 600)
}

function listText(value) {
  if (value === null || value === undefined || value === '') return ''
  if (Array.isArray(value)) return value.map((entry) => typeof entry === 'string' ? entry : JSON.stringify(entry)).join('; ')
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function ReviewBlock({ entry, currentVersion, summary }) {
  const version = String(entry?.reviewVersion ?? entry?.version ?? 'не указана')
  const old = currentVersion !== undefined && currentVersion !== null && String(currentVersion) !== '' && version !== 'не указана' && String(currentVersion) !== version
  const changed = Array.isArray(entry?.changed) ? entry.changed : []
  const reviewed = Array.isArray(entry?.reviewed) ? entry.reviewed : []
  const deleted = Array.isArray(entry?.deleted) ? entry.deleted : []
  const stale = Array.isArray(entry?.stale) ? entry.stale : []
  const measured = entry?.measured === true
  const basis = listText(entry?.basis ?? entry?.reason ?? entry?.question ?? entry?.основание)
  const findings = listText(entry?.findings ?? entry?.notes ?? entry?.comments ?? entry?.замечания)
  const answers = listText(entry?.answers ?? entry?.responses ?? entry?.reply ?? entry?.ответы)
  const files = (list) => list.map((file) => typeof file === 'string' ? file : (file?.path ?? file?.id ?? '')).filter(Boolean).join(', ')
  return h('div', { className: 'ps-reviewentry' },
    h('p', { className: 'ps-meta' }, 'Ревью · версия ' + version + (entry?.at ? ' · ' + String(entry.at) : '')),
    old ? h('p', { className: 'ps-warnline', role: 'status' }, 'Ревью старой версии — не текущее.') : null,
    entry?.measured !== true ? h('p', { className: 'ps-meta' }, 'Не измерено' + (entry?.missingReason ? ': ' + String(entry.missingReason) : '')) : null,
    basis !== '' ? h('p', null, 'Основание: ' + basis) : null,
    findings !== '' ? h('p', null, 'Замечания: ' + findings) : null,
    answers !== '' ? h('p', null, 'Ответы: ' + answers) : null,
    changed.length > 0 ? h('p', { className: 'ps-meta' }, 'Изменённые файлы: ' + files(changed)) : null,
    reviewed.length > 0 ? h('p', { className: 'ps-meta' }, 'Просмотренные файлы: ' + files(reviewed)) : null,
    stale.length > 0 ? h('p', { className: 'ps-warnline' }, 'Устаревшие: ' + files(stale)) : null,
    deleted.length > 0 ? h('p', { className: 'ps-meta' }, 'Удалённые: ' + files(deleted)) : null,
    measured && changed.length > 0 && typeof entry?.percent === 'number' && Number.isFinite(entry.percent)
      ? h('p', { className: 'ps-meta' }, 'Доля просмотренного: ' + String(entry.percent) + '%')
      : null,
  )
}

export function HistoryReview({ entityId, entityKind, currentVersion, history, reviews, reviewSummary }) {
  const rows = historyRows(history, entityKind, entityId)
  const reviewList = reviewRows(reviews, entityId)
  const summary = reviewSummary !== null && typeof reviewSummary === 'object' ? reviewSummary : null
  const historyBody = history?.phase !== 'ready' && history?.phase !== 'refreshing'
    ? h('p', { className: 'ps-empty', role: 'status' }, history?.phase === 'unavailable'
        ? 'История не прочитана: ' + String(history.message ?? history.code ?? 'причина не записана')
        : 'История читается…')
    : rows.length === 0
      ? h('p', { className: 'ps-meta' }, 'История изменений не записана.')
      : h('ol', { className: 'ps-historylist' }, rows.slice().reverse().map((entry, index) => h('li', { key: String(entry?.eid ?? index) + '-' + index, className: entry?.complete === false || entry?.deleted === true ? 'incomplete' : '' },
          h('p', { className: 'ps-meta' }, String(entry?.at ?? 'дата не записана') + ' · ' + String(entry?.action ?? 'действие не записано') + (entry?.revision !== undefined ? ' · ревизия ' + String(entry.revision) : '') + (entry?.version !== undefined ? ' · версия ' + String(entry.version) : '')),
          entry?.deleted === true ? h('p', { className: 'ps-warnline', role: 'status' }, 'Удалённая запись') : null,
          entry?.complete === false ? h('p', { className: 'ps-warnline', role: 'status' }, 'Неполная запись: часть содержимого не сохранена') : null,
          h('p', null, 'Причина: ' + (String(entry?.reason ?? '').trim() === '' ? 'Причина не записана' : String(entry.reason))),
          h('div', { className: 'ps-histpair' },
            h('div', null, h('h4', null, 'Прежнее'), h('pre', null, sideText(entry?.before))),
            h('div', null, h('h4', null, 'Текущее'), h('pre', null, sideText(entry?.after))),
          ),
        )))
  const reviewsBody = reviews?.phase !== 'ready' && reviews?.phase !== 'refreshing'
    ? h('p', { className: 'ps-empty', role: 'status' }, reviews?.phase === 'unavailable'
        ? 'Ревью не прочитано: ' + String(reviews.message ?? reviews.code ?? 'причина не записана')
        : 'Ревью читается…')
    : reviewList.length === 0
      ? h('p', { className: 'ps-meta' }, 'Ревью записи не записано.')
      : h('div', null, reviewList.map((entry, index) => h(ReviewBlock, { key: index, entry, currentVersion, summary })))
  const summaryBody = summary === null
    ? null
    : summary.measured !== true
      ? h('p', { className: 'ps-meta' }, 'Доля просмотра не измерена' + (summary.missingReason ? ': ' + String(summary.missingReason) : '') + '.')
      : (() => {
          const changed = Array.isArray(summary.changed) ? summary.changed : []
          const stale = Array.isArray(summary.stale) ? summary.stale : []
          const deleted = Array.isArray(summary.deleted) ? summary.deleted : []
          const old = currentVersion !== undefined && currentVersion !== null && String(currentVersion) !== '' && summary.reviewVersion !== undefined && String(summary.reviewVersion) !== String(currentVersion)
          return h('div', null,
            old ? h('p', { className: 'ps-warnline', role: 'status' }, 'Сводка ревью относится к версии ' + String(summary.reviewVersion) + ' — не к текущей.') : null,
            changed.length > 0 && typeof summary.percent === 'number' && Number.isFinite(summary.percent)
              ? h('p', { className: 'ps-meta' }, 'Просмотрено ' + String(summary.percent) + '% изменённых файлов (' + changed.length + ').')
              : h('p', { className: 'ps-meta' }, 'Изменённых файлов нет: доля не показывается.'),
            stale.length > 0 ? h('p', { className: 'ps-warnline' }, 'Устаревшие: ' + stale.map((file) => String(file?.path ?? file)).join(', ')) : null,
            deleted.length > 0 ? h('p', { className: 'ps-meta' }, 'Удалённые: ' + deleted.map((file) => String(file?.path ?? file)).join(', ')) : null,
          )
        })()
  return h('section', { className: 'ps-sec ps-historyreview', 'aria-label': 'History and review' },
    h('h3', null, 'История изменений'),
    historyBody,
    h('h3', null, 'Ревью'),
    reviewsBody,
    summaryBody,
  )
}
