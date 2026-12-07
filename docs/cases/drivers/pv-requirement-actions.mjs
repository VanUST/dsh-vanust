// Acceptance driver: the owner's three actions in the panel build the right single command - a draft
// intake carrying the owner's quote, a task start carrying the requirement link and the record
// revision - and the record's own history is what the card shows.
//
// Oracle: docs/analysis/panel-owner-view.json R-5 (REQ-359), OA-AC-1..3 and docs/OWNER-BRIEF.md:
// one owner action, one command, the requirement link and the record revision never lost.
// Public surface: the panel bundle's test hook (intakeDraftRequest, intakeConfirmRequest,
// taskStartRequest, startRequirementWork, RequirementCard's record history).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const SOURCE = readFileSync(join(ROOT, 'plugins', 'project-state-panel', 'client.js'), 'utf8')
const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail: String(detail).slice(0, 800) })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

function loadPanel() {
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(
    window,
    { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null },
    { getItem: () => null, setItem: () => {} },
  )
  return exported
}

const textOf = (node) => {
  if (node === null || node === undefined || node === false) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  if (typeof node === 'object' && typeof node.type === 'function') return textOf(node.type(node.props))
  if (typeof node === 'object' && node.props !== undefined) return textOf(node.props.children)
  return ''
}

let api = null
try {
  api = loadPanel().__test
  check('panel-loads', api !== null && typeof api.intakeDraftRequest === 'function', api === null ? 'the bundle exported no test hook' : 'ok')
} catch (error) {
  check('panel-loads', false, error?.message ?? String(error))
}

if (api !== null) {
  // OA-AC-1: adding a requirement is one draft intake that carries the owner's words.
  const draft = api.intakeDraftRequest({ initiative: 'init-panel', text: 'new requirement', quote: 'owner said so' })
  check('OA-AC-1-draft-op-is-one-intake', draft?.op === 'intake' && draft?.action === 'draft', JSON.stringify(draft))
  check('OA-AC-1-draft-carries-the-quote', draft?.quote === 'owner said so' && draft?.text === 'new requirement' && draft?.initiative === 'init-panel', JSON.stringify(draft))
  const confirm = api.intakeConfirmRequest({ initiative: 'init-panel', id: 'REQ-004' })
  check('OA-AC-1-confirm-does-not-fabricate-approval', confirm?.op === 'intake' && confirm?.action === 'confirm' && confirm?.id === 'REQ-004' && confirm?.approval === undefined, JSON.stringify(confirm))

  // OA-AC-2: starting work is one /taskboard create with the requirement link and the record revision.
  const row = { id: 'P-1', reqId: 'REQ-001', initiative: 'init-panel', record: { rev: 7 }, title: 'A task', text: 'Do it' }
  const start = api.taskStartRequest(row, { title: 'Start P-1', role: 'BACKEND' })
  check('OA-AC-2-start-op-is-one-create', start?.op === 'create', JSON.stringify(start?.op))
  check('OA-AC-2-start-links-the-requirement', start?.task?.reqId === 'REQ-001' && JSON.stringify(start?.task?.reqIds) === JSON.stringify(['REQ-001']) && start?.task?.analysisId === 'init-panel', JSON.stringify(start?.task))
  check('OA-AC-2-start-carries-the-record-revision', start?.task?.analysisRev === 7 && /init-panel@rev:7/.test(String(start?.task?.constraints?.[0] ?? '')), JSON.stringify({ analysisRev: start?.task?.analysisRev, constraints: start?.task?.constraints }))
  const calls = []
  const remote = { commands: { execute: async (sessionId, text) => { calls.push(text); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, task: { id: 'TASK-1' } }) } } } } } }
  const started = await api.startRequirementWork(remote, 's', row, { title: 'Start P-1', role: 'BACKEND' })
  check('OA-AC-2-start-sends-exactly-one-command', started?.ok === true && calls.length === 1 && /^\/taskboard /.test(calls[0]), `${calls.length} call(s): ${String(calls[0] ?? '').slice(0, 80)}`)

  // OA-AC-3: the card shows the record's own history.
  const withHistory = {
    id: 'init-panel', rev: 9,
    requirements: [{ id: 'P-1', text: 'A requirement.', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [{ id: 'AC-1', text: 'first' }] }],
    history: [{ revision: 9, at: '2026-12-06T10:00:00.000Z', editedBy: 'owner', action: 'update', summary: 'owner edited the text' }],
  }
  const card = textOf(api.RequirementCard({
    row: api.analysisRequirementRows({ phase: 'ready', analysis: [withHistory], index: { debt: { items: [] }, tasks: [] }, entities: new Map() })[0],
    coverage: { phase: 'unavailable', code: 'no_coverage', message: 'not read' }, busy: false, notice: null,
    onClose() {}, onSave() {}, onOpenRequirement() {}, onFilter() {},
  })).replace(/\s+/g, ' ').trim()
  check('OA-AC-3-record-history-is-shown', /История записи/.test(card), card.slice(0, 300))
  check('OA-AC-3-history-entry-is-shown', /owner edited the text/.test(card), card.slice(-500))
}

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
const failed = results.filter((entry) => !entry.pass)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['OA-AC-1', 'OA-AC-2', 'OA-AC-3'], results: results.map(({ name, pass, detail }) => ({ name, pass, detail })) }
console.log(JSON.stringify({ root: ROOT, failed: failed.map((entry) => entry.name), results }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
