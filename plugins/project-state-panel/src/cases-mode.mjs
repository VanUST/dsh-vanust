import { h, useEffect, useRef } from './core.mjs'
import { NewCase } from './requirements/case-form.mjs'
import { CaseLimit } from './requirements/coverage.mjs'
import { Status } from './components.mjs'
import { dateTimeLabel } from './store/requirement-rows.mjs'
export function CaseLibrarySection({ requirements, selection, onReload, remote, sessionId, onOpenCase, openCaseId = null }) {
  if (selection === null || selection === undefined) return null
  const reload = typeof onReload === 'function' ? h('button', { type: 'button', className: 'ps-btn small', onClick: onReload }, 'Refresh') : null
  if (selection.phase === 'loading' || selection.phase === 'idle') return h('p', { role: 'status' }, 'Loading cases…')
  if (selection.phase === 'unavailable' || selection.phase === 'diverged') return h('section', { className: 'ps-caselib', 'aria-label': 'Case library' }, h('div', { className: 'ps-callout warn', role: 'alert' }, h('p', null, 'Case library: ' + (selection.phase === 'diverged' ? 'incomplete' : 'unavailable') + ': ' + String(selection.reason ?? 'no reason recorded')), reload))
  const counts = selection.counts
  const active = Array.isArray(selection.active) ? selection.active : []
  const history = Array.isArray(selection.history) ? selection.history : []
  const groupOf = (row) => ['failing', 'failed', 'violated'].includes(String(row.status ?? '')) ? 'failing' : String(row.status ?? '') === 'verified' ? 'verified' : ['stale', 'flaky'].includes(String(row.status ?? '')) ? 'attention' : 'other'
  const groups = [['failing', 'Failing', 'bad'], ['attention', 'Stale or flaky', 'warn'], ['verified', 'Verified', 'ok'], ['other', 'Other', 'muted']].map(([id, label, tone]) => ({ id, label, tone, rows: active.filter((row) => groupOf(row) === id) })).filter((group) => group.rows.length > 0)
  return h('section', { className: 'ps-caselib', 'aria-label': 'Case library' },
    h(NewCase, { remote, sessionId, requirements, onReload }),
    h('div', { className: 'ps-topline' }, h('p', { className: 'ps-meta' }, `Verified ${counts.verified} of ${counts.active} · Failing: ${counts.failing} · Flaky: ${counts.flaky} · Stale: ${counts.stale} · History: ${counts.history}`)),
    active.length === 0 ? h('p', { className: 'ps-empty' }, 'No active cases in the library.') : groups.map((group) => h('section', { key: group.id, className: 'ps-casegroup ps-tone-' + group.tone },
      h('h3', null, group.label + ' · ' + group.rows.length),
      h('ul', { className: 'ps-planlist ps-caselist' }, group.rows.map((row) => h('li', { key: row.id, className: 'ps-caseitem ps-tone-' + groupOf(row) },
        h('div', { className: 'ps-casehead' }, h(Status, { status: String(row.status ?? '') }), h('h2', null, String(row.title || row.id)),
          h('button', {
            type: 'button', className: 'ps-btn small',
            'aria-expanded': openCaseId === row.id, 'aria-controls': 'ps-rail',
            'aria-label': (openCaseId === row.id ? 'Collapse case ' : 'Open case ') + row.id,
            onClick: () => { if (typeof onOpenCase === 'function') onOpenCase(row) },
          }, openCaseId === row.id ? 'Collapse' : 'Open case')),
        h('div', { className: 'ps-casechips' },
          row.kind ? h('span', { className: 'ps-chip static' }, String(row.kind)) : null,
          h('span', { className: 'ps-chip static' }, String(row.runs ?? 0) + ' runs'),
          h('span', { className: 'ps-chip static' }, row.lastVerified?.at ? dateTimeLabel(row.lastVerified.at) : 'never verified'))))))),
    history.length === 0 ? null : h('details', { className: 'ps-fold' }, h('summary', null, 'History: superseded and stale (' + history.length + ')'),
      h('ul', { className: 'ps-planlist' }, history.map((row) => h('li', { key: row.id }, h('code', null, row.id), ' ', h('span', null, String(row.title ?? '')), ' ', h(Status, { status: String(row.status ?? '') }))))),
  )
}

/** Selected case details in the shared right column; Escape closes and focus returns. */
export function CaseDetail({ caseId, requirements, remote, sessionId, onReload, onClose }) {
  const closeRef = useRef(null)
  useEffect(() => {
    if (closeRef.current !== null) closeRef.current.focus()
    const onKeyDown = (event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  return h('aside', { className: 'ps-drawer', 'aria-label': 'Case ' + String(caseId ?? '') },
    h('div', { className: 'ps-drawerhead' },
      h('div', { className: 'grow' }, h('p', { className: 'ps-kicker' }, 'Case'), h('h2', { id: 'ps-drawer-title' }, String(caseId ?? ''))),
      h('button', { ref: closeRef, type: 'button', className: 'ps-btn close icon', onClick: onClose, title: 'Close details (Escape)', 'aria-label': 'Close details' }, '✕'),
    ),
    h('div', { className: 'ps-casedetail' }, h(CaseLimit, { requirements, remote, sessionId, caseId, onReload })),
  )
}
