/* Tests and trace screen. */
import { h, useState } from './core.mjs'
import { selectRows, LIST_DIRECTIONS } from './list-rule.mjs'
import { byIdAsc } from './store/tasks.mjs'
import { relativeLabel } from './store/projection.mjs'
import { titleOf } from './store/requirement-rows.mjs'
import { Empty, Gap, Status, TypeChip } from './components.mjs'
import { CaseLibrarySection } from './cases-mode.mjs'

/* ---------- tests mode ---------- */

/**
 * THE TESTS SCREEN: the case library from one selection, and the old test records as their own
 * table below it (sorted on its headers, Edit opens the edit form).
 */
export const TEST_STATUS_RANK = { violated: 0, failing: 0, flaky: 1, stale: 2, unverified: 3, planned: 3, verified: 4, passing: 4, superseded: 8, deprecated: 9 }

/** One TEST row: the projection row merged with the handful of fields it does not carry. */
export function testRowsOf(data, filter) {
  const rows = data.index.tests.filter((test) => filter === null || test.reqId === filter)
  return rows.map((test) => {
    const entity = data.entities.get(test.id)
    const fm = entity?.frontmatter ?? {}
    return {
      id: test.id,
      title: titleOf(entity, test.id),
      reqId: typeof test.reqId === 'string' && test.reqId !== '' ? test.reqId : (typeof fm.reqId === 'string' ? fm.reqId : ''),
      status: typeof test.status === 'string' ? test.status : (typeof fm.status === 'string' ? fm.status : ''),
      author: typeof fm.authorRole === 'string' ? fm.authorRole : '',
      command: typeof fm.command === 'string' ? fm.command : '',
      testPath: typeof fm.testPath === 'string' ? fm.testPath : '',
      updatedAt: String(fm.updatedAt ?? test.updatedAt ?? ''),
    }
  })
}

/**
 * The order the mode opens in puts what needs a decision first: a violated or failing test,
 * then a flaky one, a stale one, an unverified one, and the passing ones last. Every other
 * column is plain text (or the timestamp), and the id breaks every tie so the order is
 * stable across reloads.
 */
export function sortTestRows(rows, sort, dir) {
  const sign = dir === 'desc' ? -1 : 1
  const text = (row) => (sort === 'test' ? row.id : sort === 'requirement' ? row.reqId : row.updatedAt)
  return rows.slice().sort((left, right) => {
    if (sort === 'status') {
      const cmp = (TEST_STATUS_RANK[String(left.status)] ?? 5) - (TEST_STATUS_RANK[String(right.status)] ?? 5)
      return cmp === 0 ? byIdAsc(left, right) : cmp * sign
    }
    const cmp = String(text(left)).localeCompare(String(text(right)))
    return cmp === 0 ? byIdAsc(left, right) : cmp * sign
  })
}

export function TestsMode({ data, filter, requirements, cases, remote, sessionId, onOpenTest, onOpenCase, openCaseId, onSelectReq, onEditTest, onReload, listState, onListState }) {
  const [sort, setSort] = useState({ id: 'updated', dir: 'desc' })
  const [direction, setDirection] = useState(listState?.direction ?? 'new')
  const [statusFilter, setStatusFilter] = useState(listState?.status ?? 'all')
  const [query, setQuery] = useState(listState?.query ?? '')
  const rememberList = (patch) => { if (typeof onListState === 'function') onListState(patch) }
  const library = h(CaseLibrarySection, { requirements, selection: cases, onReload, remote, sessionId, onOpenCase, openCaseId })
  if (data.index.tests.length === 0) return h('div', null, library, h(Empty, { title: 'No old test record' }, h('p', null, 'The TEST registry is empty. Old test records are kept as their own rows; the case library above is read from docs/cases.')))
  const all = testRowsOf(data, filter)
  const rows = selectRows(all, { direction, status: statusFilter, query }, { timeOf: (row) => row.updatedAt, statusOf: (row) => row.status, keyOf: (row) => row.id })
  const attention = all.filter((row) => (TEST_STATUS_RANK[row.status] ?? 5) <= 1).length
  const toggle = (id) => setSort((previous) => previous.id === id
    ? { id, dir: previous.dir === 'asc' ? 'desc' : 'asc' }
    : { id, dir: id === 'updated' ? 'desc' : 'asc' })
  const head = (id, label) => h('th', {
    scope: 'col',
    className: 'ps-th-' + id + (id === 'updated' ? ' ps-col-updated' : ''),
    'aria-sort': sort.id === id ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none',
  }, h('button', {
    type: 'button',
    className: 'ps-sorthead' + (sort.id === id ? ' on' : ''),
    onClick: () => toggle(id),
    title: sort.id === id
      ? `Sorted by ${label.toLowerCase()}, ${sort.dir === 'asc' ? 'ascending' : 'descending'}; press to reverse`
      : `Sort by ${label.toLowerCase()}`,
  }, label, h('span', { className: 'ps-sortmark', 'aria-hidden': 'true' }, sort.id === id ? (sort.dir === 'asc' ? '↑' : '↓') : '↕')))
  const count = filter === null ? 'old test records' : `old test records linked to ${filter}`
  return h('div', null,
    library,
    h('div', { className: 'ps-topline' },
      h('p', { className: 'ps-kicker' }, 'Old test records'),
      h('p', { className: 'ps-meta' }, `${all.length} ${count}`, attention > 0 ? h('b', { className: 'ps-attention', style: { marginLeft: 6, color: 'var(--ps-bad)' } }, `${attention} need attention`) : null),
    ),
    h('div', { className: 'ps-reqfilter', role: 'search', 'aria-label': 'Filter tests' },
      h('label', { className: 'ps-field ps-search' }, h('span', null, 'Search'), h('input', { type: 'search', value: query, placeholder: 'id, title, requirement', onChange: (event) => { setQuery(event.target.value); rememberList({ query: event.target.value }) } })),
      h('label', { className: 'ps-field' }, h('span', null, 'Status'),
        h('select', { value: statusFilter, onChange: (event) => { setStatusFilter(event.target.value); rememberList({ status: event.target.value }) } },
          h('option', { value: 'all' }, 'All'),
          [...new Set(all.map((row) => row.status))].filter(Boolean).map((word) => h('option', { key: word, value: word }, word)))),
      h('label', { className: 'ps-field' }, h('span', null, 'Order'),
        h('select', { value: direction, onChange: (event) => { setDirection(event.target.value); rememberList({ direction: event.target.value }) } },
          LIST_DIRECTIONS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
    ),
    rows.length === 0
      ? h('p', { className: 'ps-empty' }, `No test is linked to ${String(filter)}. That is a traceability gap, not an empty registry: clear the filter to see every test.`)
      : h('div', { className: 'ps-tablewrap' }, h('table', { className: 'ps-table ps-tests' },
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, 'Test'),
            h('th', { scope: 'col' }, 'Requirement'),
            h('th', { scope: 'col' }, 'Status'),
            h('th', { scope: 'col' }, 'Updated'),
            h('th', { scope: 'col', className: 'ps-th-action' }, h('span', { className: 'ps-visually-hidden' }, 'Edit')),
          )),
          h('tbody', null, rows.map((row) => h('tr', {
            key: row.id,
            tabIndex: 0,
            onClick: () => onOpenTest(row.id),
            onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpenTest(row.id) } },
            'aria-label': `${row.id}: ${row.title}, ${row.status || 'status not recorded'}${row.reqId === '' ? '' : `, requirement ${row.reqId}`}`,
          },
            h('td', null,
              h('div', { className: 'ps-cellchips' }, h(TypeChip, { kind: 'test', id: row.id, static: true })),
              h('div', { style: { marginTop: 3, fontWeight: 600 } }, row.title),
              row.command === '' ? null : h('div', { className: 'ps-meta ps-command', title: row.testPath }, h('code', null, row.command)),
              row.author === '' ? null : h('div', { className: 'ps-meta' }, 'Author: ' + row.author),
            ),
            h('td', null, row.reqId === '' ? h(Gap, { static: true }, 'no requirement') : h(TypeChip, { kind: 'req', id: row.reqId, onClick: (event) => { event.stopPropagation(); onSelectReq(row.reqId) } })),
            h('td', null, h(Status, { status: row.status })),
            h('td', { className: 'ps-updated ps-col-updated', title: row.updatedAt === '' ? 'No updatedAt in the projection' : row.updatedAt }, relativeLabel(row.updatedAt)),
            h('td', { className: 'ps-rowaction' },
              typeof onEditTest === 'function'
                ? h('button', {
                    type: 'button',
                    className: 'ps-btn small',
                    onClick: (event) => { event.stopPropagation(); onEditTest(row.id) },
                    'aria-label': `Edit ${row.id}`,
                    title: 'Open this TEST in the edit form (writes through the state core)',
                  }, 'Edit')
                : null,
            ),
          ))),
        )),
  )
}
