/* Document registry screen. The registry lists metadata; a body is read on open. */
import { DOCS_PATH, h, useEffect, useRef, useState } from './core.mjs'
import { dateLabel, dateTimeLabel } from './store/requirement-rows.mjs'
import { readText } from './store/projection.mjs'
import { Alert } from './components.mjs'
import { DocumentRegister } from './docs-register.mjs'
export function docsSize(bytes) {
  if (!Number.isInteger(bytes) || bytes < 0) return 'size not measured'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}
export function DocsDocument({ row, onClose, section }) {
  const content = String(row.content ?? '')
  const marker = String(section ?? '')
  const at = marker === '' ? -1 : content.indexOf(marker)
  return h('section', {
    className: 'ps-docview',
    'aria-label': 'Document ' + String(row.path ?? ''),
    tabIndex: -1,
    onKeyDown: (event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } },
  },
    h('div', { className: 'ps-docview-head' },
      h('h3', null, String(row.path ?? 'path not recorded')),
      h('button', { type: 'button', className: 'ps-btn small', onClick: onClose }, 'Close')),
    marker === '' ? null : h('p', { className: 'ps-meta' }, 'Section: ' + marker),
    row.readError !== null && row.readError !== undefined
      ? h(Alert, { code: row.readError.code }, 'Document not opened: ' + String(row.readError.message ?? 'reason not recorded'))
      : row.loading === true
        ? h('p', { className: 'ps-loading' }, 'Reading ' + String(row.path ?? '') + '…')
        : row.content === null || row.content === undefined
          ? h('p', { className: 'ps-empty' }, 'The content was not read: no reason was recorded.')
          : h('pre', { className: 'ps-docpre', tabIndex: 0 }, at === -1 ? content : content.slice(0, at), at === -1 ? null : h('mark', { id: 'ps-doc-section' }, marker), at === -1 ? '' : content.slice(at + marker.length)),
  )
}
export function DocsMode({ docs, target, remote, sessionId, onReload }) {
  const [selectedPath, setSelectedPath] = useState(undefined)
  const [bodies, setBodies] = useState({})
  const [loading, setLoading] = useState({})
  const returnRef = useRef(null)
  const registryRows = Array.isArray(docs?.rows) ? docs.rows : []
  const targetPath = target !== null && target !== undefined && typeof target.path === 'string' ? target.path : null
  const chosenPath = selectedPath === undefined ? targetPath : selectedPath
  const rows = registryRows.map((row) => {
    const path = String(row?.path ?? '')
    const body = bodies[path]
    return body === undefined ? { ...row, path, loading: loading[path] === true } : { ...row, ...body, path, loading: false }
  })
  const viewed = chosenPath === null || chosenPath === undefined || chosenPath === '' ? null : rows.find((row) => row.path === chosenPath) ?? null
  const section = viewed !== null && targetPath !== null && viewed.path === targetPath ? String(target?.section ?? '') : ''
  useEffect(() => {
    if (docs.phase !== 'ready' && docs.phase !== 'refreshing') return undefined
    if (chosenPath === null || chosenPath === undefined || chosenPath === '') return undefined
    if (bodies[chosenPath] !== undefined || loading[chosenPath] === true) return undefined
    let cancelled = false
    setLoading((previous) => ({ ...previous, [chosenPath]: true }))
    readText(remote, sessionId, chosenPath).then((read) => {
      if (cancelled) return
      if (read.ok !== true) {
        setBodies((previous) => ({ ...previous, [chosenPath]: { content: null, size: null, readError: { code: read.code ?? 'read_failed', message: read.message ?? 'document not read' } } }))
      } else {
        const size = typeof TextEncoder === 'function' ? new TextEncoder().encode(read.text).length : read.text.length
        setBodies((previous) => ({ ...previous, [chosenPath]: { content: read.text, size, readError: null } }))
      }
      setLoading((previous) => ({ ...previous, [chosenPath]: false }))
    }, (error) => {
      if (cancelled) return
      setBodies((previous) => ({ ...previous, [chosenPath]: { content: null, size: null, readError: { code: 'read_failed', message: String(error?.message ?? error) } } }))
      setLoading((previous) => ({ ...previous, [chosenPath]: false }))
    })
    return () => { cancelled = true }
  }, [docs.phase, chosenPath, remote, sessionId])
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
      h('p', { className: 'ps-meta' }, 'The panel does not invent a list: until the registry is read there is no document to show.'),
      h(DocumentRegister, { remote, sessionId, onReload }))
  }
  const close = () => { const element = returnRef.current; setSelectedPath(null); if (element !== null && typeof element.focus === 'function') element.focus() }
  return h('div', { className: 'ps-docs' },
    h('h2', { className: 'ps-planh' }, 'Live documents'),
    h('p', { className: 'ps-meta' }, 'Registry ' + DOCS_PATH + (docs.generatedAt ? ' · ' + dateTimeLabel(docs.generatedAt) : '') + ' · ' + rows.length + (rows.length === 1 ? ' document' : ' documents')),
    h(DocumentRegister, { remote, sessionId, onReload }),
    docs.problems !== undefined && Array.isArray(docs.problems) && docs.problems.length > 0
      ? h('p', { className: 'ps-warnline', role: 'status' }, 'Registry problems: ' + String(docs.problems.length))
      : null,
    rows.length === 0
      ? h('p', { className: 'ps-empty' }, 'The registry is read but names no document.')
      : h('ul', { className: 'ps-doclist' }, rows.map((row, at) => h('li', { key: String(row.path ?? at) + '|' + at },
          h('button', {
            type: 'button',
            className: 'ps-docrow' + (viewed !== null && viewed.path === row.path ? ' sel' : ''),
            'aria-expanded': viewed !== null && viewed.path === row.path ? 'true' : 'false',
            onClick: (event) => { returnRef.current = event.currentTarget; setSelectedPath(String(row.path ?? '')) },
          },
            h('code', { className: 'ps-docpath' }, String(row.path ?? 'path not recorded')),
            h('span', { className: 'ps-docpurpose' }, row.purpose === undefined || row.purpose === '' ? 'purpose not recorded' : String(row.purpose)),
            h('span', { className: 'ps-docowner' }, 'Owner: ' + (row.owner === undefined || row.owner === '' ? 'not recorded' : String(row.owner))),
            h('span', { className: 'ps-docdate' }, row.reviewed ? 'Reviewed ' + dateLabel(row.reviewed) : 'Review date not recorded'),
            h('span', { className: 'ps-docnext' }, row.nextReview ? 'Next review ' + dateLabel(row.nextReview) : 'Next review not recorded'),
            h('span', { className: 'ps-docsize' }, docsSize(row.size)),
            row.stale ? h('span', { className: 'ps-docstale', title: String(row.stale.detail ?? row.stale) }, 'stale ' + String(row.stale.code ?? '') + (row.stale.detail ? ': ' + String(row.stale.detail) : '')) : null,
          )))),
    viewed === null ? null : h(DocsDocument, { row: viewed, onClose: close, section }))
}
