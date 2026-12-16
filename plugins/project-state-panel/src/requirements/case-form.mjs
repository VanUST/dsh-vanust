import { h, useState } from '../core.mjs'
import { runCaseCommand, saveCase } from '../store/commands.mjs'

export function CaseLink({ record, target, requirements, remote, sessionId, onSaved }) {
  const [destination, setDestination] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const attached = record.reqId === target
  const reqId = attached ? destination : target
  async function move() {
    setBusy(true)
    const result = await runCaseCommand(remote, sessionId, {
      op: 'update', id: record.id, expectedRevision: record.revision, reqId, criterionId: '', coveredCriterionIds: [],
      human: { what: 'Edit case: ' + record.title, why: 'The owner changed which requirement this check covers.',
        status: 'Moved from the requirement card.', fromYou: record.title },
    })
    setBusy(false)
    if (!result.ok) return setNotice(result.message)
    onSaved()
  }
  return h('div', { className: 'ps-sec' },
    h('p', null, 'Linked requirement: ', record.reqId || 'None', '. Moving a case clears its previous criterion links.'),
    attached ? h('label', { className: 'ps-field' }, 'Move to requirement',
      h('select', { value: destination, onChange: event => setDestination(event.target.value) },
        h('option', { value: '' }, 'Choose a replacement'),
        requirements.filter(row => row.id !== target).map(row => h('option', { key: row.key, value: row.id }, row.id + ' — ' + row.title)))) : null,
    h('button', { type: 'button', className: 'ps-btn primary', disabled: busy || !reqId, onClick: move }, attached ? 'Move case' : 'Attach case'),
    notice && h('p', { role: 'alert' }, notice))
}

export function NewCase({ requirements, remote, sessionId, onReload }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  async function submit(draft) {
    setBusy(true)
    const result = await saveCase(remote, sessionId, draft)
    setBusy(false)
    if (!result.ok) return setNotice(result.message)
    setOpen(false)
    setNotice('Case saved for manual checking. It has not been run.')
    onReload()
  }
  return open
    ? h(CaseForm, { requirements, busy, notice, onSubmit: submit, onCancel: () => { setOpen(false); setNotice('') } })
    : h('div', { className: 'ps-rowbtns' },
        h('button', { type: 'button', className: 'ps-btn primary', onClick: () => { setNotice(''); setOpen(true) } }, 'New case'),
        notice && h('span', { role: 'status' }, notice))
}

export function CaseForm({ caseId, record, requirements = [], busy, notice, onCancel, onSubmit, onDelete }) {
  const [draft, setDraft] = useState({
    title: record?.title ?? '', reqId: record?.reqId ?? '', criterionId: record?.criterionId ?? '',
    description: record?.requirement ?? '', steps: record?.steps?.join('\n') ?? '', expected: record?.expected ?? '',
    command: record?.runCommand ?? '', testPath: record?.testPath ?? '', reason: record?.reason ?? '',
  })
  const selected = requirements.find(row => row.id === draft.reqId)
  const criteria = Array.isArray(selected?.criteria) ? selected.criteria : []
  const set = key => event => setDraft({ ...draft, [key]: event.target.value, ...(key === 'reqId' ? { criterionId: '' } : {}) })
  const field = (label, key, rows) => h('label', { className: 'ps-field' }, label,
    h(rows ? 'textarea' : 'input', { rows, autoFocus: key === 'title', value: draft[key], onChange: set(key) }))
  const submit = () => {
    const changed = draft.reqId !== record?.reqId
    onSubmit({ ...draft, requirement: draft.description, steps: draft.steps.trim() || draft.description,
      expected: draft.expected.trim() || draft.description, clearCoverage: !!caseId && changed })
  }
  const ready = draft.title.trim() && draft.reqId && draft.description.trim()
  return h('section', { className: 'ps-sec ps-form', 'aria-label': caseId ? 'Edit case' : 'New case' },
    h(caseId ? 'h4' : 'h2', null, caseId ? 'Case ' + caseId : 'New case'),
    field('Title', 'title'),
    h('label', { className: 'ps-field' }, 'Requirement', h('select', { value: draft.reqId, onChange: set('reqId') },
      h('option', { value: '' }, requirements.length ? 'Choose a requirement' : 'No requirements available'),
      !selected && draft.reqId ? h('option', { value: draft.reqId }, draft.reqId) : null,
      requirements.map(row => h('option', { key: row.key, value: row.id }, row.id + ' — ' + row.title)))),
    caseId && (criteria.length || draft.criterionId) ? h('label', { className: 'ps-field' }, 'Criterion',
      h('select', { value: draft.criterionId, onChange: set('criterionId') },
        h('option', { value: '' }, 'Whole requirement'),
        draft.criterionId && !criteria.some((_, i) => draft.criterionId === 'AC-' + (i + 1)) ? h('option', { value: draft.criterionId }, draft.criterionId) : null,
        criteria.map(({ text }, i) => h('option', { key: i, value: 'AC-' + (i + 1) }, 'AC-' + (i + 1) + ' — ' + text)))) : null,
    field('What to check', 'description', 3),
    caseId ? null : h('p', { className: 'ps-meta' }, 'Manual case. Without details, this description also supplies the steps and expected result.'),
    h('details', { open: !!caseId }, h('summary', null, 'Check details (optional)'),
      field('Steps, one per line', 'steps', 3), field('Expected result', 'expected', 2),
      caseId ? field('Test file', 'testPath') : null, caseId ? field('Run command', 'command') : field('Notes', 'reason', 2)),
    caseId && draft.reqId !== record.reqId ? h('p', { role: 'status' }, 'Saving moves this case and removes its previous criterion links.') : null,
    h('div', { className: 'ps-rowbtns' },
      h('button', { type: 'button', className: 'ps-btn primary', disabled: busy || !ready, onClick: submit }, busy ? 'Saving…' : 'Save case'),
      onDelete ? h('button', { type: 'button', className: 'ps-btn small', disabled: busy, onClick: onDelete }, 'Delete case') : null,
      h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: onCancel }, 'Cancel')),
    notice && h('p', { role: 'status' }, notice))
}
