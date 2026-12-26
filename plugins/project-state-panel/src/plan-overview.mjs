import { h } from './core.mjs'
import { isProven } from './store/selection.mjs'

export function PlanOverview({ tasks, selection, cases, onOpenMode, onReview }) {
  const work = (...states) => tasks?.filter(task => states.includes(task.status))
  const done = work('done')
  const current = work('active', 'review')
  const next = work('open', 'needs-rebrief')
  const blocked = work('blocked')
  const groups = [['Done', done], ['In progress', current], ['Remaining', next], ['Blocked', blocked]]
  const rows = selection?.counts ? [...selection.active, ...selection.drafts] : null
  const proven = rows?.filter(row => !row.draft && isProven(row))
  const checked = rows?.filter(row => !proven.includes(row) && row.evidence?.finishedAt)
  const pending = rows?.filter(row => !proven.includes(row) && !checked.includes(row))
  const label = entry => (entry.title || entry.text || '').replace(/\b[A-Z]+-SPEC-\d+:?\s*/g, '').replace(/\binitiatives?\b/gi, 'plan').replace(/\bspec\b/gi, 'work details')
  const list = entries => h('ul', { className: 'ps-planlist', tabIndex: entries.length > 3 ? 0 : undefined }, entries.map(entry =>
    h('li', { key: entry.id }, h('code', null, entry.id), ' ', label(entry))))
  const action = (label, onClick) => h('button', { className: 'ps-btn small', type: 'button', onClick }, label)
  const status = (label, entries) => entries?.length
    ? h('details', { key: label }, h('summary', null, label + ' · ' + entries.length), list(entries))
    : h('span', { key: label }, label + ' · ' + (entries ? '0' : 'Not measured'))
  return h('div', { className: 'ps-overview' },
    h('h2', null, 'Work now'),
    current?.length ? list(current.slice(0, 3)) : h('p', null, current ? 'No tasks in progress.' : 'Task list unavailable.'),
    next?.length ? h('p', null, 'Next: ', label(next[0]) || next[0].id) : null,
    h('dl', { className: 'ps-planstats', 'aria-label': 'Tasks in the plan' }, groups.map(([label, entries]) =>
      h('div', { key: label }, h('dt', null, label), h('dd', null, entries?.length ?? '—')))),
    h('div', { className: 'ps-rowbtns' }, done?.length ? h('details', null, h('summary', null, 'Completed tasks'), list(done)) : null,
      action('View tasks', () => onOpenMode('board'))),
    h('h2', null, 'Requirements and cases'),
    h('div', { className: 'ps-rowbtns' }, status('Proven', proven), status('Checked', checked), status('Unverified', pending),
      status('Verified cases', cases?.counts ? cases.active.filter(row => row.status === 'verified') : null)),
    h('p', { className: 'ps-meta' }, 'Proven means accepted with valid evidence. Checked means a check ran but proof is still missing. Unverified means no run is recorded.'),
    h('h2', null, 'Your next steps'),
    selection?.drafts.length ? h('p', null, 'A draft is a proposed requirement. As owner, confirm it to include it in the plan. Confirmation does not prove it works.') : null,
    h('div', { className: 'ps-rowbtns' },
      selection?.drafts.length ? action('Review drafts (' + selection.drafts.length + ')', onReview) : null,
      blocked?.length ? action('Review blocked tasks', () => onOpenMode('board')) : null,
      action('Review cases', () => onOpenMode('trace'))))
}
