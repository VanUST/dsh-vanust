// Acceptance driver: text, weight and criteria of one requirement travel in one save (one /analysis
// upsert, one changed row), the labels are Russian, and the plan screen is drawn from plan.json.
//
// Oracle: docs/analysis/panel-owner-view.json R-3 (REQ-357), PX-AC-1..3 and docs/OWNER-BRIEF.md:
// one pass, one save, Russian labels, the plan drawn from the projection rather than the analysis.
// Public surface: the panel bundle's test hook (requirementEditChanges, requirementsAfterEdit,
// editAnalysisRequirement, PlanMode, validatePlan).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const SOURCE = readFileSync(join(ROOT, 'plugins', 'project-state-panel', 'client.js'), 'utf8')
const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail: String(detail).slice(0, 700) })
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

const drawn = (node, out = []) => {
  if (node === null || node === undefined || node === false) return out
  if (typeof node === 'string' || typeof node === 'number') { out.push(String(node)); return out }
  if (Array.isArray(node)) { node.forEach((entry) => drawn(entry, out)); return out }
  if (typeof node === 'object' && typeof node.type === 'function') return drawn(node.type(node.props), out)
  if (typeof node === 'object' && node.props !== undefined) return drawn(node.props.children, out)
  return out
}

let api = null
try {
  api = loadPanel().__test
  check('panel-loads', api !== null && typeof api.editAnalysisRequirement === 'function' && typeof api.PlanMode === 'function', api === null ? 'the bundle exported no test hook' : 'ok')
} catch (error) {
  check('panel-loads', false, error?.message ?? String(error))
}

if (api !== null) {
  const record = {
    id: 'init-panel', rev: 7,
    requirements: [
      { id: 'P-1', text: 'first', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [{ id: 'AC-1', text: 'one' }, { id: 'AC-2', text: 'two' }] },
      { id: 'P-2', text: 'second', status: 'unverified', tier: 'normal', source: { by: 'agent' }, criteria: [{ id: 'AC-1', text: 'other' }] },
    ],
  }
  const row = api.analysisRequirementRows({ phase: 'ready', analysis: [record], index: { debt: { items: [] }, tasks: [] }, entities: new Map() })[0]

  // PX-AC-1: the three fields in one change, and one save.
  const change = api.requirementEditChanges(row, { kind: 'combined', text: 'first changed', tier: 'must', criteria: ['one changed', 'two'] })
  check('combined-change-carries-three-fields', change?.ok === true && change.changes.text === 'first changed' && change.changes.tier === 'must' && JSON.stringify(change.changes.criteria.map((c) => c.text)) === JSON.stringify(['one changed', 'two']), JSON.stringify(change?.changes ?? change))
  check('changed-criteria-warn-before-the-write', /unverified/.test(change?.warning ?? ''), String(change?.warning))

  const requirements = api.requirementsAfterEdit(record, 'P-1', change.changes)
  const calls = []
  const remote = { commands: { execute: async (sessionId, text) => { calls.push(text); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, rev: 8 }) } } } } } }
  const saved = await api.editAnalysisRequirement(remote, 's', { initiative: 'init-panel', expectedRev: record.rev, requirements })
  check('one-save-is-one-command', saved?.ok === true && calls.length === 1, `${calls.length} command call(s)`)
  const op = calls.length === 1 ? JSON.parse(calls[0].slice('/analysis '.length)) : null
  check('one-save-is-one-upsert', op?.op === 'upsert', JSON.stringify(op?.op))
  check('one-save-changes-one-row', op?.patch?.requirements?.length === 2 && op.patch.requirements.find((r) => r.id === 'P-1')?.tier === 'must' && op.patch.requirements.find((r) => r.id === 'P-2')?.text === 'second' && JSON.stringify(op.patch.requirements.find((r) => r.id === 'P-1')?.criteria?.map((c) => c.text)) === JSON.stringify(['one changed', 'two']) && op.patch.requirements.find((r) => r.id === 'P-1').criteria[0].id !== 'AC-1' && op.patch.requirements.find((r) => r.id === 'P-1').criteria[1].id === 'AC-2', JSON.stringify(op?.patch?.requirements ?? null))

  // PX-AC-2: the labels the owner reads are Russian; no state code leaks into the screen.
  const plan = {
    schemaVersion: 1, complete: true, generatedAt: '2026-12-06T00:00:00.000Z',
    inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) }, problems: [],
    counts: { requirements: 1, confirmed: 1, inDebt: null, proven: 1, unverified: 0, violated: 0, deferred: 0, backlog: 0, closed: 0, nearestDeferral: null },
    initiatives: [{ id: 'init-one', title: 'Инициатива плана', order: 0, status: 'ready', counts: { requirements: 1, confirmed: 1, inDebt: null, proven: 1, unverified: 0, violated: 0, deferred: 0, backlog: 0, closed: 0 }, groups: [{ id: 'proven', label: 'Подтверждено', requirements: [{ id: 'R-3', title: 'Требование плана', status: 'proven', debt: false }] }], openTasks: [] }],
    openTasks: [], decisions: [], drafts: [], archived: [], withoutProof: [], provenWithoutCapability: [],
  }
  const callbacks = { expandedKey: null, coverage: { phase: 'unavailable', code: 'no_coverage', message: 'not read' }, busy: false, notice: null, remote: { workspaceFiles: { read: async () => ({ ok: false, error: { code: 'not-found' } }) } }, sessionId: 's1', onToggle() {}, onClose() {}, onSave() {}, onOpenRequirement() {}, onFilter() {} }
  const lines = drawn(api.PlanMode({ plan: { phase: 'ready', value: plan }, rows: [], data: { phase: 'ready', analysis: [], analysisLoaded: true, analysisError: null, index: { tasks: [] }, entities: new Map() }, ...callbacks }))
  const joined = lines.join(' | ')
  check('plan-draws-the-projection', lines.includes('R-3') && /Подтверждено/.test(joined) && /Инициатива плана/.test(joined), joined.slice(0, 400))
  check('plan-labels-are-russian', /План работ/.test(joined) && /Требования/.test(joined) && /подтверждено/.test(joined) && !lines.includes('unverified') && !lines.includes('missing'), joined.slice(0, 400))
  check('broken-plan-is-refused', api.validatePlan(null) !== null && api.validatePlan({ ...plan, schemaVersion: 2 }) !== null, String(api.validatePlan(null)).slice(0, 200))
}

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
const failed = results.filter((entry) => !entry.pass)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['PX-AC-1', 'PX-AC-2', 'PX-AC-3'], results: results.map(({ name, pass, detail }) => ({ name, pass, detail })) }
console.log(JSON.stringify({ root: ROOT, failed: failed.map((entry) => entry.name), results }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
