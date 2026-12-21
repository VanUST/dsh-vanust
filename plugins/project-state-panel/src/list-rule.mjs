/* One list rule for every section: newest/oldest by last change, status filter, search; unknown dates last. */

export const LIST_DIRECTIONS = [
  { id: 'new', label: 'Newest first' },
  { id: 'old', label: 'Oldest first' },
]

export const LIST_STATUS_ALL = 'all'

function timeValue(value) {
  const time = Date.parse(String(value ?? ''))
  return Number.isFinite(time) ? time : null
}

export function listSearchText(row) {
  if (row === null || row === undefined) return ''
  if (typeof row !== 'object') return String(row).toLowerCase()
  return ['id', 'key', 'title', 'text', 'capability', 'path', 'purpose', 'reqId', 'status', 'command']
    .map((field) => row[field] === undefined || row[field] === null ? '' : String(row[field]))
    .join(' ').toLowerCase()
}

/**
 * selectRows(rows, { direction, status, query }, { timeOf, statusOf, keyOf })
 * Presentation only: never reorders plan execution. A row without a readable time goes last;
 * equal times and unknown times keep a stable order by keyOf.
 */
export function selectRows(rows, options = {}, accessors = {}) {
  const list = Array.isArray(rows) ? rows.slice() : []
  const direction = String(options.direction ?? 'new')
  const status = String(options.status ?? LIST_STATUS_ALL)
  const query = String(options.query ?? '').trim().toLowerCase()
  const timeOf = typeof accessors.timeOf === 'function' ? accessors.timeOf : (row) => row?.updatedAt ?? row?.createdAt
  const statusOf = typeof accessors.statusOf === 'function' ? accessors.statusOf : (row) => row?.status ?? LIST_STATUS_ALL
  const keyOf = typeof accessors.keyOf === 'function' ? accessors.keyOf : (row) => row?.key ?? row?.id ?? row?.path ?? ''
  const kept = list.filter((row) => {
    if (status !== LIST_STATUS_ALL && status !== '' && String(statusOf(row) ?? '') !== status) return false
    if (query !== '' && !listSearchText(row).includes(query)) return false
    return true
  })
  const keyCompare = (left, right) => String(keyOf(left)).localeCompare(String(keyOf(right)))
  return kept.sort((left, right) => {
    const leftTime = timeValue(timeOf(left))
    const rightTime = timeValue(timeOf(right))
    if (leftTime === null && rightTime === null) return keyCompare(left, right)
    if (leftTime === null) return 1
    if (rightTime === null) return -1
    if (leftTime !== rightTime) return direction === 'old' ? leftTime - rightTime : rightTime - leftTime
    return keyCompare(left, right)
  })
}
