/* Manual document registration for the Documents screen. */
import { h, useState } from './core.mjs'
import { runDocsCommand } from './store/docs-command.mjs'
import { runStateCommand } from './store/commands.mjs'

const DOC_TYPES = ['справочник', 'решение', 'доменный', 'проекция', 'реестр', 'эфемерное']
const emptyDocument = { path: '', type: 'справочник', owner: 'orchestrator', purpose: '', reviewed: '', nextReview: '', links: '' }

/** Manual registration: one form, one /docs command, then the state core rebuilds the projection. */
export function DocumentRegister({ remote, sessionId, onReload }) {
  const [form, setForm] = useState(emptyDocument)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  const submit = async (event) => {
    event.preventDefault()
    if (busy) return
    if (form.path.trim() === '' || form.purpose.trim() === '' || form.reviewed === '' || form.nextReview === '') {
      setNotice({ tone: 'bad', text: 'Fill the path, purpose and both review dates.' })
      return
    }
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
    setForm(emptyDocument)
    setNotice({ tone: 'ok', text: 'Registered ' + reply.payload.path + '. The registry was rebuilt.' })
    if (typeof onReload === 'function') onReload()
  }
  return h('form', { className: 'ps-docform', 'aria-label': 'Register document', onSubmit: submit },
    h('h3', null, 'Register document'),
    h('div', { className: 'ps-docform-grid' },
      h('label', { className: 'ps-field' }, h('span', null, 'Path'), h('input', { type: 'text', value: form.path, placeholder: 'docs/NEW.md', required: true, onChange: set('path') })),
      h('label', { className: 'ps-field' }, h('span', null, 'Type'), h('select', { value: form.type, onChange: set('type') },
        DOC_TYPES.map((type) => h('option', { key: type, value: type }, type)))),
      h('label', { className: 'ps-field' }, h('span', null, 'Owner'), h('input', { type: 'text', value: form.owner, required: true, onChange: set('owner') })),
      h('label', { className: 'ps-field' }, h('span', null, 'Reviewed'), h('input', { type: 'date', value: form.reviewed, required: true, onChange: set('reviewed') })),
      h('label', { className: 'ps-field' }, h('span', null, 'Next review'), h('input', { type: 'date', value: form.nextReview, required: true, onChange: set('nextReview') })),
      h('label', { className: 'ps-field ps-docform-wide' }, h('span', null, 'Purpose'), h('textarea', { rows: 2, value: form.purpose, required: true, onChange: set('purpose') })),
      h('label', { className: 'ps-field ps-docform-wide' }, h('span', null, 'Links'), h('input', { type: 'text', value: form.links, placeholder: 'docs/GUIDE.md, docs/ARCHITECTURE.md', onChange: set('links') })),
    ),
    notice === null ? null : h('p', { className: 'ps-warnline', role: notice.tone === 'bad' ? 'alert' : 'status' }, notice.text),
    h('button', { type: 'submit', className: 'ps-btn primary', disabled: busy }, busy ? 'Registering…' : 'Register document'),
  )
}
