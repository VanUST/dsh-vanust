/* Document registry screen. */
import { DOCS_PATH, h, useRef, useState } from './core.mjs'
import { dateRu, dateTimeRu } from './store.mjs'
import { Alert } from './components.mjs'

export function docsSize(bytes) {
  if (!Number.isInteger(bytes) || bytes < 0) return 'size not measured'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

/**
 * THE LIVE DOCUMENT REGISTRY, read-only. state/views/docs.json is the source; the panel
 * reads each document once for its size and content. A missing or incomplete registry is
 * "not measured", never an empty list that would read as "no documents".
 */
/** One open document: read-only text, or the named reason the read was refused. */
export function DocsDocument({ row, onClose }) {
  return h('section', {
    className: 'ps-docview',
    'aria-label': 'Document ' + String(row.path ?? ''),
    tabIndex: -1,
    onKeyDown: (event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } },
  },
    h('div', { className: 'ps-docview-head' },
      h('h3', null, String(row.path ?? 'path not recorded')),
      h('button', { type: 'button', className: 'ps-btn small', onClick: onClose }, 'Close')),
    row.readError !== null && row.readError !== undefined
      ? h(Alert, { code: row.readError.code }, 'Document not opened: ' + String(row.readError.message ?? 'reason not recorded'))
      : row.content === null || row.content === undefined
        ? h('p', { className: 'ps-empty' }, 'The content was not read: no reason was recorded.')
        : h('pre', { className: 'ps-docpre' }, row.content),
  )
}

export function DocsMode({ docs }) {
  const [selected, setSelected] = useState(null)
  const returnRef = useRef(null)
  const close = () => {
    const element = returnRef.current
    setSelected(null)
    if (element !== null && typeof element.focus === 'function') element.focus()
  }
  if (docs.phase === 'loading' || docs.phase === 'idle') {
    return h('div', { className: 'ps-docs' },
      h('p', { className: 'ps-kicker' }, 'Documents'),
      h('p', { className: 'ps-loading' }, 'Reading ' + DOCS_PATH + '…'))
  }
  if (docs.phase !== 'ready' && docs.phase !== 'refreshing') {
    return h('div', { className: 'ps-docs' },
      h('p', { className: 'ps-kicker' }, 'Documents'),
      h('h2', { className: 'ps-planh' }, 'Registry not measured'),
      h('p', { className: 'ps-empty', role: 'status' }, 'Not measured — ' + String(docs.message ?? docs.code ?? DOCS_PATH + ' was not read') + '.'),
      h('p', { className: 'ps-meta' }, 'The panel does not invent a list: until the registry is read there is no document to show.'))
  }
  const rows = Array.isArray(docs.rows) ? docs.rows : []
  return h('div', { className: 'ps-docs' },
    h('p', { className: 'ps-kicker' }, 'Documents'),
    h('h2', { className: 'ps-planh' }, 'Live documents'),
    h('p', { className: 'ps-meta' }, 'Registry ' + DOCS_PATH + (docs.generatedAt ? ' · ' + dateTimeRu(docs.generatedAt) : '') + ' · ' + rows.length + (rows.length === 1 ? ' document' : ' documents')),
    docs.problems !== undefined && Array.isArray(docs.problems) && docs.problems.length > 0
      ? h('p', { className: 'ps-warnline', role: 'status' }, 'Registry problems: ' + String(docs.problems.length))
      : null,
    rows.length === 0
      ? h('p', { className: 'ps-empty' }, 'The registry is read but names no document.')
      : h('ul', { className: 'ps-doclist' }, rows.map((row, at) => h('li', { key: String(row.path ?? at) + '|' + at },
          h('button', {
            type: 'button',
            className: 'ps-docrow' + (selected !== null && selected.path === row.path ? ' sel' : ''),
            'aria-expanded': selected !== null && selected.path === row.path ? 'true' : 'false',
            onClick: (event) => { returnRef.current = event.currentTarget; setSelected(row) },
          },
            h('code', { className: 'ps-docpath' }, String(row.path ?? 'path not recorded')),
            h('span', { className: 'ps-docdate' }, row.reviewed ? 'reviewed ' + dateRu(row.reviewed) : 'review date not recorded'),
            h('span', { className: 'ps-docsize' }, docsSize(row.size)),
            row.stale ? h('span', { className: 'ps-docstale', title: String(row.stale) }, 'stale') : null,
          )))),
    selected === null ? null : h(DocsDocument, { row: selected, onClose: close }))
}

