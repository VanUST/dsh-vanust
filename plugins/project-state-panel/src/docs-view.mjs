/* Document registry screen. The registry lists metadata; a body is read on open. */
import { DOCS_PATH, h, useEffect, useRef, useState } from './core.mjs'
import { dateLabel, dateTimeLabel } from './store/requirement-rows.mjs'
import { readText } from './store/projection.mjs'
import { Alert } from './components.mjs'
import { DocumentRegister } from './docs-register.mjs'
import { runDocsCommand } from './store/docs-command.mjs'
import { selectRows, LIST_DIRECTIONS } from './list-rule.mjs'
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
/** Document details in the shared right column: reads its own body, Escape closes. */
export function DocDetail({ path, docs, section, remote, sessionId, onClose }) {
  const [body, setBody] = useState({ loading: true, content: null, size: null, readError: null })
  const closeRef = useRef(null)
  useEffect(() => {
    let cancelled = false
    setBody({ loading: true, content: null, size: null, readError: null })
    readText(remote, sessionId, path).then((read) => {
      if (cancelled) return
      if (read.ok !== true) return setBody({ loading: false, content: null, size: null, readError: { code: read.code ?? 'read_failed', message: read.message ?? 'document not read' } })
      const size = typeof TextEncoder === 'function' ? new TextEncoder().encode(read.text).length : read.text.length
      setBody({ loading: false, content: read.text, size, readError: null })
    }, (error) => { if (!cancelled) setBody({ loading: false, content: null, size: null, readError: { code: 'read_failed', message: String(error?.message ?? error) } }) })
    return () => { cancelled = true }
  }, [path, remote, sessionId])
  useEffect(() => {
    if (closeRef.current !== null) closeRef.current.focus()
    const onKeyDown = (event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  const base = (Array.isArray(docs?.rows) ? docs.rows : []).find((row) => String(row?.path ?? '') === String(path)) ?? { path }
  return h('aside', { className: 'ps-drawer', 'aria-label': 'Document ' + String(path ?? '') },
    h('div', { className: 'ps-drawerhead' },
      h('div', { className: 'grow' }, h('p', { className: 'ps-kicker' }, 'Document'), h('h2', { id: 'ps-drawer-title' }, String(path ?? ''))),
      h('button', { ref: closeRef, type: 'button', className: 'ps-btn close icon', onClick: onClose, title: 'Close details (Escape)', 'aria-label': 'Close details' }, '✕'),
    ),
    h(DocsDocument, { row: { ...base, ...body }, onClose, section }))
}

export function DocsMode({ docs, target, remote, sessionId, onReload, onOpen, listState, onListState }) {
  const [selectedPath, setSelectedPath] = useState(undefined)
  const [bodies, setBodies] = useState({})
  const [loading, setLoading] = useState({})
  const [direction, setDirection] = useState(listState?.direction ?? 'new')
  const [statusFilter, setStatusFilter] = useState(listState?.status ?? 'all')
  const [query, setQuery] = useState(listState?.query ?? '')
  const [picked, setPicked] = useState(Array.isArray(listState?.picked) ? listState.picked : [])
  const [copyState, setCopyState] = useState({ phase: 'idle' })
  const [overview, setOverview] = useState({ phase: 'idle' })
  const rememberList = (patch) => { if (typeof onListState === 'function') onListState(patch) }
  const togglePicked = (path) => {
    const next = picked.includes(path) ? picked.filter((entry) => entry !== path) : [...picked, path]
    setPicked(next)
    rememberList({ picked: next })
  }
  const copyDocuments = async (scope) => {
    if (scope === 'selected' && picked.length === 0) {
      setCopyState({ phase: 'bad', message: 'Ничего не выбрано: пустой выбор не копирует все документы.' })
      return
    }
    setCopyState({ phase: 'busy' })
    const reply = await runDocsCommand(remote, sessionId, { op: 'clipboard', scope, ...(scope === 'selected' ? { selected: picked } : {}) })
    if (reply.ok !== true) { setCopyState({ phase: 'bad', message: String(reply.message ?? reply.code ?? 'документы не подготовлены') }); return }
    const payload = reply.payload
    const text = String(payload.text ?? '')
    const clipboard = typeof navigator !== 'undefined' && navigator.clipboard !== undefined && typeof navigator.clipboard.writeText === 'function' ? navigator.clipboard : null
    if (clipboard === null) { setCopyState({ phase: 'manual', payload, message: 'Буфер обмена недоступен. Скопируйте текст вручную.' }); return }
    try {
      await clipboard.writeText(text)
      setCopyState({ phase: 'ok', payload })
    } catch (error) {
      setCopyState({ phase: 'manual', payload, message: 'Буфер обмена отказал: ' + String(error?.message ?? error) + '. Скопируйте текст вручную.' })
    }
  }
  const openOverview = async () => {
    setOverview({ phase: 'loading' })
    const reply = await runDocsCommand(remote, sessionId, { op: 'overview' })
    if (reply.ok !== true) { setOverview({ phase: 'bad', message: String(reply.message ?? reply.code ?? 'Overview не подготовлен') }); return }
    setOverview({ phase: 'ready', payload: reply.payload })
  }
  const returnRef = useRef(null)
  const registryRows = Array.isArray(docs?.rows) ? docs.rows : []
  const targetPath = target !== null && target !== undefined && typeof target.path === 'string' ? target.path : null
  const chosenPath = selectedPath === undefined ? targetPath : selectedPath
  const allRows = registryRows.map((row) => {
    const path = String(row?.path ?? '')
    const body = bodies[path]
    return body === undefined ? { ...row, path, loading: loading[path] === true } : { ...row, ...body, path, loading: false }
  })
  const rows = selectRows(allRows, { direction, status: statusFilter, query }, {
    timeOf: (row) => row.updatedAt ?? row.reviewed ?? row.nextReview,
    statusOf: (row) => row.stale ? 'stale' : 'current',
    keyOf: (row) => row.path,
  })
  const viewed = chosenPath === null || chosenPath === undefined || chosenPath === '' ? null : allRows.find((row) => row.path === chosenPath) ?? null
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
  const copied = copyState.payload?.copied ?? []
  const skipped = Array.isArray(copyState.payload?.skipped) ? copyState.payload.skipped : []
  const payloadMeta = copyState.payload === undefined ? null : h('p', { className: 'ps-meta' },
    'Документов: ' + copied.length + ' · объём: ' + String(copyState.payload.totalBytes ?? 0) + ' байт · скрытых строк: ' + String(copyState.payload.redactedLines ?? 0))
  const overviewHtml = overview.payload?.html
  const handoff = h('section', { className: 'ps-docs-handoff', 'aria-label': 'Document handoff' },
    h('div', { className: 'ps-rowbtns' },
      h('button', { type: 'button', className: 'ps-btn small', disabled: copyState.phase === 'busy', onClick: () => copyDocuments('all') }, copyState.phase === 'busy' ? 'Готовим…' : 'Скопировать все документы'),
      h('button', { type: 'button', className: 'ps-btn small', disabled: picked.length === 0 || copyState.phase === 'busy', onClick: () => copyDocuments('selected') }, 'Скопировать выбранные (' + picked.length + ')'),
      h('button', { type: 'button', className: 'ps-btn small', onClick: openOverview }, 'Overview'),
    ),
    copyState.phase === 'ok'
      ? h('div', { role: 'status' }, h('p', null, 'Документы скопированы в буфер обмена.'), payloadMeta,
          skipped.length > 0 ? h('ul', null, skipped.map((entry) => h('li', { key: String(entry.path) }, String(entry.path) + ' — ' + String(entry.reason)))) : null)
      : copyState.phase === 'manual'
        ? h('div', { role: 'alert' }, h('p', null, copyState.message), payloadMeta,
            skipped.length > 0 ? h('ul', null, skipped.map((entry) => h('li', { key: String(entry.path) }, String(entry.path) + ' — ' + String(entry.reason)))) : null,
            h('textarea', { readOnly: true, rows: 6, value: String(copyState.payload?.text ?? ''), 'aria-label': 'Подготовленный текст для ручного копирования', className: 'ps-manualcopy' }))
        : copyState.phase === 'bad' ? h('p', { className: 'ps-warnline', role: 'alert' }, copyState.message) : null,
    overview.phase === 'loading' ? h('p', { className: 'ps-loading' }, 'Overview готовится…') : null,
    overview.phase === 'bad' ? h('p', { className: 'ps-warnline', role: 'alert' }, overview.message) : null,
    overview.phase === 'ready'
      ? h('section', { className: 'ps-overview', 'aria-label': 'Project overview' },
          h('div', { className: 'ps-rowbtns' },
            h('h3', null, 'Overview'),
            h('button', { type: 'button', className: 'ps-btn small', onClick: () => setOverview({ phase: 'idle' }) }, 'Закрыть'),
          ),
          Array.isArray(overview.payload?.sources) && overview.payload.sources.length > 0
            ? h('p', { className: 'ps-meta' }, 'Источники: ' + overview.payload.sources.join(', '))
            : null,
          Array.isArray(overview.payload?.missing) && overview.payload.missing.length > 0
            ? h('p', { className: 'ps-warnline', role: 'status' }, 'Нет данных: ' + overview.payload.missing.map((entry) => String(entry.path) + ' (' + String(entry.reason) + ')').join(', '))
            : null,
          typeof overviewHtml === 'string' && overviewHtml !== ''
            ? h('iframe', { title: 'Project overview', sandbox: '', srcDoc: overviewHtml, referrerPolicy: 'no-referrer', className: 'ps-overviewframe' })
            : h('pre', { className: 'ps-pre', tabIndex: 0 }, String(overview.payload?.text ?? '')))
      : null,
  )
  return h('div', { className: 'ps-docs' },
    h('h2', { className: 'ps-planh' }, 'Live documents'),
    h('p', { className: 'ps-meta' }, 'Registry ' + DOCS_PATH + (docs.generatedAt ? ' · ' + dateTimeLabel(docs.generatedAt) : '') + ' · ' + rows.length + (rows.length === 1 ? ' document' : ' documents')),
    handoff,
    h(DocumentRegister, { remote, sessionId, onReload }),
    docs.problems !== undefined && Array.isArray(docs.problems) && docs.problems.length > 0
      ? h('p', { className: 'ps-warnline', role: 'status' }, 'Registry problems: ' + String(docs.problems.length))
      : null,
    h('div', { className: 'ps-reqfilter', role: 'search', 'aria-label': 'Filter documents' },
      h('label', { className: 'ps-field ps-search' }, h('span', null, 'Search'), h('input', { type: 'search', value: query, placeholder: 'path, purpose, owner', onChange: (event) => { setQuery(event.target.value); rememberList({ query: event.target.value }) } })),
      h('label', { className: 'ps-field' }, h('span', null, 'Status'),
        h('select', { value: statusFilter, onChange: (event) => { setStatusFilter(event.target.value); rememberList({ status: event.target.value }) } },
          h('option', { value: 'all' }, 'All'),
          h('option', { value: 'current' }, 'Current'),
          h('option', { value: 'stale' }, 'Stale'))),
      h('label', { className: 'ps-field' }, h('span', null, 'Order'),
        h('select', { value: direction, onChange: (event) => { setDirection(event.target.value); rememberList({ direction: event.target.value }) } },
          LIST_DIRECTIONS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
    ),
    rows.length === 0
      ? h('p', { className: 'ps-empty' }, 'The registry is read but names no document.')
      : h('ul', { className: 'ps-doclist' }, rows.map((row, at) => h('li', { key: String(row.path ?? at) + '|' + at },
          h('input', { type: 'checkbox', checked: picked.includes(String(row.path ?? '')), 'aria-label': 'Выбрать ' + String(row.path ?? ''), onChange: () => togglePicked(String(row.path ?? '')) }),
          h('button', {
            type: 'button',
            className: 'ps-docrow' + (viewed !== null && viewed.path === row.path ? ' sel' : ''),
            'aria-expanded': viewed !== null && viewed.path === row.path ? 'true' : 'false',
            onClick: (event) => { returnRef.current = event.currentTarget; if (typeof onOpen === 'function') onOpen({ path: String(row.path ?? '') }); else setSelectedPath(String(row.path ?? '')) },
          },
            h('code', { className: 'ps-docpath' }, String(row.path ?? 'path not recorded')),
            h('span', { className: 'ps-docpurpose' }, row.purpose === undefined || row.purpose === '' ? 'purpose not recorded' : String(row.purpose)),
            h('span', { className: 'ps-docowner' }, 'Owner: ' + (row.owner === undefined || row.owner === '' ? 'not recorded' : String(row.owner))),
            h('span', { className: 'ps-docdate' }, row.reviewed ? 'Reviewed ' + dateLabel(row.reviewed) : 'Review date not recorded'),
            h('span', { className: 'ps-docnext' }, row.nextReview ? 'Next review ' + dateLabel(row.nextReview) : 'Next review not recorded'),
            h('span', { className: 'ps-docsize' }, docsSize(row.size)),
            row.stale ? h('span', { className: 'ps-docstale', title: String(row.stale.detail ?? row.stale) }, 'stale ' + String(row.stale.code ?? '') + (row.stale.detail ? ': ' + String(row.stale.detail) : '')) : null,
          )))),
    viewed === null || typeof onOpen === 'function' ? null : h(DocsDocument, { row: viewed, onClose: close, section }))
}
