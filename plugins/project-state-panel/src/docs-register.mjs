/* Document registration: pick a file and purpose; path, dates and owner are filled and editable. */
import { h, useEffect, useState } from './core.mjs'
import { runDocsCommand } from './store/docs-command.mjs'
import { runStateCommand } from './store/commands.mjs'

const DOC_TYPES = [
  { value: 'справочник', label: 'Reference' },
  { value: 'решение', label: 'Decision' },
  { value: 'доменный', label: 'Domain' },
  { value: 'проекция', label: 'Projection' },
  { value: 'реестр', label: 'Registry' },
  { value: 'эфемерное', label: 'Temporary' },
]
const OWNER = 'orchestrator'
function day(offset) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return date.toISOString().slice(0, 10)
}
function emptyDocument() {
  return { path: '', type: 'справочник', owner: OWNER, purpose: '', reviewed: day(0), nextReview: day(90), links: '' }
}
function fileName(path) {
  const text = String(path ?? '')
  return text.includes('/') ? text.slice(text.lastIndexOf('/') + 1) : text
}

/** Registration: choose the file and the purpose; path, owner and dates come from the workspace and can be checked. */
export function DocumentRegister({ remote, sessionId, onReload }) {
  const [form, setForm] = useState(emptyDocument)
  const [files, setFiles] = useState({ phase: 'loading', entries: [] })
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  useEffect(() => {
    if (remote?.workspaceFiles === undefined || typeof remote.workspaceFiles.list !== 'function') {
      setFiles({ phase: 'unavailable', entries: [] })
      return undefined
    }
    let cancelled = false
    remote.workspaceFiles.list(sessionId, 'docs').then((listing) => {
      if (cancelled) return
      if (listing?.ok !== true) return setFiles({ phase: 'unavailable', entries: [] })
      const entries = (Array.isArray(listing.value?.entries) ? listing.value.entries : [])
        .filter((entry) => entry.type === 'file' && String(entry.name).endsWith('.md'))
        .map((entry) => 'docs/' + String(entry.name))
      setFiles({ phase: 'ready', entries })
    }, () => { if (!cancelled) setFiles({ phase: 'unavailable', entries: [] }) })
    return () => { cancelled = true }
  }, [remote, sessionId])
  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    if (form.path.trim() === '') return setNotice({ tone: 'bad', text: 'Choose a document or write its path in More.' })
    if (form.purpose.trim() === '') return setNotice({ tone: 'bad', text: 'Say what the document is for.' })
    if (form.owner.trim() === '') return setNotice({ tone: 'bad', text: 'An owner is required.' })
    if (form.reviewed === '' || form.nextReview === '') return setNotice({ tone: 'bad', text: 'Both review dates are required.' })
    setBusy(true)
    setNotice(null)
    const reply = await runDocsCommand(remote, sessionId, { op: 'register', ...form })
    if (!reply.ok) {
      setBusy(false)
      setNotice({ tone: 'bad', text: reply.message + ' (' + reply.code + ')' })
      return
    }
    const rebuilt = await runStateCommand(remote, sessionId, { op: 'regenerate' })
    setBusy(false)
    if (!rebuilt.ok) {
      setNotice({ tone: 'bad', text: 'Document registered, but the registry projection was not rebuilt: ' + rebuilt.message + ' (' + rebuilt.code + ')' })
      return
    }
    setForm(emptyDocument())
    setNotice({ tone: 'ok', text: 'Registered ' + reply.payload.path + '. The registry was rebuilt.' })
    if (typeof onReload === 'function') onReload()
  }
  const pickerReady = files.phase === 'ready' && files.entries.length > 0
  const filePicker = pickerReady
    ? h('select', { value: form.path, onChange: set('path') },
        h('option', { value: '' }, 'Choose a document'),
        files.entries.map((path) => h('option', { key: path, value: path }, path)))
    : h('input', { type: 'text', value: form.path, placeholder: files.phase === 'loading' ? 'Reading docs/…' : 'docs/NEW.md', onChange: set('path') })
  return h('form', { className: 'ps-docform', 'aria-label': 'Register document', onSubmit: submit },
    h('h3', null, 'Register document'),
    h('dl', { className: 'ps-docpreview' },
      h('dt', null, 'Document'), h('dd', null, form.path === '' ? 'not chosen' : fileName(form.path)),
      h('dt', null, 'Path'), h('dd', null, form.path === '' ? 'not set' : h('code', null, form.path)),
      h('dt', null, 'Owner'), h('dd', null, form.owner),
      h('dt', null, 'Reviewed'), h('dd', null, form.reviewed),
      h('dt', null, 'Next review'), h('dd', null, form.nextReview),
    ),
    h('label', { className: 'ps-field' }, h('span', null, 'Document'), filePicker),
    h('label', { className: 'ps-field' }, h('span', null, 'Purpose'), h('textarea', { rows: 2, value: form.purpose, required: true, onChange: set('purpose') })),
    h('details', { className: 'ps-fold' },
      h('summary', null, 'More'),
      h('label', { className: 'ps-field' }, h('span', null, 'Path (manual fallback)'), h('input', { type: 'text', value: form.path, placeholder: 'docs/NEW.md', onChange: set('path') })),
      h('label', { className: 'ps-field' }, h('span', null, 'Owner'), h('input', { type: 'text', value: form.owner, onChange: set('owner') })),
      h('label', { className: 'ps-field' }, h('span', null, 'Type'), h('select', { value: form.type, onChange: set('type') },
        DOC_TYPES.map((type) => h('option', { key: type.value, value: type.value }, type.label)))),
      h('label', { className: 'ps-field' }, h('span', null, 'Links'), h('input', { type: 'text', value: form.links, placeholder: 'docs/GUIDE.md, docs/ARCHITECTURE.md', onChange: set('links') })),
      h('label', { className: 'ps-field' }, h('span', null, 'Reviewed'), h('input', { type: 'date', value: form.reviewed, onChange: set('reviewed') })),
      h('label', { className: 'ps-field' }, h('span', null, 'Next review'), h('input', { type: 'date', value: form.nextReview, onChange: set('nextReview') })),
    ),
    notice === null ? null : h('p', { className: 'ps-warnline', role: notice.tone === 'bad' ? 'alert' : 'status' }, notice.text),
    h('button', { type: 'submit', className: 'ps-btn primary', disabled: busy }, busy ? 'Registering…' : 'Register document'),
  )
}
