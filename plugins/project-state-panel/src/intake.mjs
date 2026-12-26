import { h, useEffect, useRef, useState } from './core.mjs'
import { runAnalysisCommand } from './store/commands.mjs'
import { loadEntity } from './store/requirement-rows.mjs'

const kinds = { requirements: 'Requirements', cases: 'Cases', decisions: 'Decisions', items: 'Plan items' }
const changes = { added: 'New', changed: 'Changed' }
const fields = { rationale: 'Rationale', alternatives: 'Alternatives', requirementIds: 'Requirements', capability: 'Capability', acceptance: 'Criteria', steps: 'Steps', expected: 'Expected result', changes: 'Changed fields' }
const words = (value) => Array.isArray(value) ? value.map(words).join(' · ') : typeof value === 'object' && value ? value.text ?? value.title ?? value.id : String(value ?? '')

const planFields = { verification: 'How it is checked', completionCondition: 'Done when', stopReasons: 'Stop if', batchId: 'Batch' }

export function PlanItem({ item, remote, sessionId }) {
  const [detail, setDetail] = useState(null)
  const open = async event => {
    if (!event.currentTarget.open || !remote || !/^PLAN-\d{3,}$/.test(item.id) || Object.keys(planFields).some(key => key in item)) return
    setDetail(await loadEntity(remote, sessionId, item.id, 'plan'))
  }
  const data = detail?.frontmatter ?? item
  const title = item.title || item.text || 'Plan item'
  return h('details', { className: 'ps-fold', onToggle: open },
    h('summary', null, title),
    detail?.error && h('p', { role: 'alert' }, 'Could not load the plan details.'),
    item.body && item.body !== title && h('p', null, item.body),
    Object.entries(planFields).map(([field, label]) => data[field]?.length
      ? h('p', { key: field }, h('strong', null, label + ': '), words(data[field])) : null),
    ['requirements', 'tasks', 'cases'].map(key => item[key]?.length
      ? h('p', { key }, (kinds[key] || 'Tasks') + ': ' + words(item[key])) : null))
}

const linkedNames = (ids, requirements) => ids.map(id => requirements.find(row => row.id === id)?.title || id).join(' · ')

function Preview({ result, requirements, onLink, busy, proposal }) {
  const written = result.committed
  const heading = useRef(null)
  useEffect(() => { heading.current.focus() }, [result])
  return h('section', { className: 'ps-preview' },
    h('h2', { tabIndex: -1, ref: heading }, written ? 'Save result' : 'Review changes'),
    Object.entries(kinds).map(([kind, label]) => {
      const saved = written?.[kind]
      const refused = saved?.refused ?? result.refused?.[kind] ?? []
      if (proposal && kind !== 'decisions') return null
      if (!refused.length && !Object.keys(changes).some(key => result[key]?.[kind]?.length)) return null
      return h('section', { key: kind, className: 'ps-sec' },
        h('h3', null, label),
        saved && !saved.previewOnly ? h('p', null, 'Saved: ' + saved.written.length + ' · Unchanged: ' + saved.unchanged.length) : null,
        refused.map((entry, n) => h('p', { key: n, role: 'alert' }, entry.id + ': ' + entry.message + ' (' + entry.code + ')')),
        Object.entries(changes).map(([change, title]) => {
          const rows = result[change]?.[kind] ?? []
          if (!rows.length || (proposal && change === 'removed')) return null
          return h('details', { key: change, open: !written && change !== 'removed' },
            h('summary', null, title + ': ' + rows.length),
            h('ul', null, rows.map((row, i) => h('li', { key: i },
              kind === 'items' ? h(PlanItem, { item: row }) : kind === 'decisions' ? h('strong', null, row.decision) : row.title ?? row.text,
              Object.entries(fields).map(([key, name]) => row[key]?.length
                ? h('p', { key }, name + ': ' + (key === 'requirementIds' ? linkedNames(row[key], requirements) : words(row[key]))) : null),
              kind === 'decisions' && !written && change !== 'removed' && /^#+\s/.test(row.raw) && requirements.length
                ? h('label', { className: 'ps-field' }, 'Link requirement',
                    h('select', { value: '', disabled: busy, onChange: event => onLink(row, event.target.value) },
                      h('option', { value: '' }, 'Choose by name'),
                      requirements.filter(req => !row.requirementIds.includes(req.id)).map(req => h('option', { key: req.id, value: req.id }, req.title)))) : null))))
        }))
    }),
    result.unrecognized.length > 0 && h('h3', null, 'Could not parse: ' + result.unrecognized.length),
    result.unrecognized.map((row, i) => h('p', { key: i }, h('strong', null, row.heading || 'Untitled'), ' — ' + row.reason)))
}

/** The /analysis request for one intake action; commit needs the preview's stored revision. */
export function documentIntakeRequest({ action, text, initiative, preview }) {
  if (action !== 'commit') return { op: 'document-intake', action, text, initiative }
  if (preview === null || preview === undefined || !Number.isSafeInteger(preview.rev)) return null
  return { op: 'document-intake', action, text, initiative: preview.initiative ?? initiative, expectedRev: preview.rev, ...(typeof preview.documentHash === 'string' ? { documentHash: preview.documentHash } : {}) }
}

export function DocumentIntake({ remote, sessionId, onReload, rows = [], record }) {
  const [text, setText] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const reset = (value) => { setText(value); setError(''); setResult(null) }
  const drop = async (event) => {
    event.preventDefault()
    if (busy) return
    const file = event.dataTransfer.files[0]
    if (!file) return reset(event.dataTransfer.getData('text/plain'))
    setBusy(true)
    try { reset(await file.text()) } catch { setError('Could not read the file. Paste the text instead.') }
    finally { setBusy(false) }
  }
  const send = async (action, document = text) => {
    setBusy(true)
    setError('')
    const request = documentIntakeRequest({ action, text: document, initiative: record?.id, preview: result })
    if (request === null) { setBusy(false); return setError('This preview has no saved version. Preview again before confirming.') }
    const reply = await runAnalysisCommand(remote, sessionId, request)
    const conflicts = reply.payload?.committed?.decisions?.refused ?? []
    if (action === 'commit' && [reply, ...conflicts].some(issue => /conflict|stale/i.test(issue.code))) {
      setResult(null)
      await send('preview', document)
      setError('The plan changed. Review the latest changes before approving again.')
      return
    }
    setBusy(false)
    if (!reply.ok) { setResult(null); return setError(reply.message + ' (' + reply.code + ')') }
    setResult(reply.payload)
    if (action === 'commit') onReload()
  }
  const link = (row, id) => {
    const next = text.replace(row.raw, () => row.raw + '\nRequirements: ' + id)
    if (next === text) return setError('Could not link the requirement. Check the proposal and preview again.')
    reset(next)
    send('preview', next)
  }
  const preview = result?.action === 'preview'
  const changed = kind => [...result.added[kind], ...result.changed[kind]].some(row => !result.refused?.[kind]?.some(issue => issue.id === row.id))
  const decision = preview && changed('decisions')
  const recordDraft = preview && result.recordStatus === 'draft'
  const hasChanges = preview && Object.keys(kinds).some(changed)
  const unbound = preview && !Number.isSafeInteger(result.rev)
  const mixed = record && preview && ['requirements', 'items', 'cases'].some(changed)
  const canWrite = preview && !mixed && !unbound && (hasChanges || recordDraft)
  return h('div', { className: 'ps-form', onDrop: drop, onDragOver: event => event.preventDefault() },
    h('label', { className: 'ps-field' }, record ? 'Paste the proposal (Markdown)' : 'Paste Markdown or drop a file',
      h('textarea', { disabled: busy, rows: record ? 4 : 8, value: text, onChange: event => reset(event.target.value) })),
    !canWrite && h('button', { type: 'button', className: 'ps-btn', disabled: busy || !text.trim(), onClick: () => send('preview') }, 'Preview changes'),
    mixed && h('p', { role: 'alert' }, 'This proposal includes other changes. Open Import Markdown to review the whole document.'),
    error && h('p', { role: 'alert' }, error),
    unbound && h('p', { role: 'alert' }, 'This preview has no saved version. Update the service before approving.'),
    h('p', { role: 'status' }, busy ? 'Reading document…' : !result || unbound ? '' : result.committed ? 'Check the save result.' : (canWrite ? (hasChanges ? 'Review changes before saving.' : 'No changes in the document. Confirming marks the record ready.') : 'No changes to save.')),
    result && h(Preview, { result, proposal: !!record, requirements: rows.filter(row => row.initiative === result.initiative), onLink: link, busy }),
    canWrite && h('button', { type: 'button', className: 'ps-btn primary', disabled: busy, onClick: () => send('commit') }, hasChanges ? (decision ? 'Approve' : 'Save changes') : 'Confirm ready'))
}

export function Decisions({ record, rows = [], ...props }) {
  const decisions = record.decisions ?? []
  const requirements = rows.filter(row => row.initiative === record.id)
  return h('details', { className: 'ps-fold' }, h('summary', null, 'Owner decisions · ' + decisions.length),
    h(DocumentIntake, { ...props, record, rows }),
    decisions.map(row => h('details', { key: row.id, className: 'ps-sec' }, h('summary', null, row.decision), h('p', null, row.rationale),
      h('p', null, 'Alternatives: ' + (words(row.alternatives) || 'not recorded') + ' · Requirements: ' + (linkedNames(row.requirementIds ?? [], requirements) || 'not recorded')))))
}
