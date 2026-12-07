// Acceptance driver: the Documents mode lists the live documents with path, review date and size,
// reads an unavailable registry as "not measured", and opens a document read-only or names the
// refusal of the read.
//
// Oracle: docs/analysis/board-and-panel-extras.json R-2 (REQ-362), DOC-AC-1..3 and
// docs/OWNER-BRIEF.md: the owner opens the registry the project keeps (state/views/docs.json), and a
// registry that was not measured must say so instead of looking empty.
// Public surface: the panel bundle's own test hook (DocsMode, DocsDocument) over state/views/docs.json
// shaped rows. No server, no live home write.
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
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  return textOf(node.props?.children)
}

let api = null
try {
  api = loadPanel().__test
  check('panel-loads', api !== null && typeof api.DocsMode === 'function' && typeof api.DocsDocument === 'function', api === null ? 'the bundle exported no test hook' : 'ok')
} catch (error) {
  check('panel-loads', false, error?.message ?? String(error))
}

if (api !== null) {
  // DOC-AC-1: a live registry lists the documents with path, review date and size.
  const ready = textOf(api.DocsMode({ docs: { phase: 'ready', generatedAt: '2026-12-06T17:00:00.000Z', problems: [], rows: [
    { path: 'docs/INDEX.md', reviewed: '2026-12-06', nextReview: '2027-03-04', size: 2048, stale: null },
    { path: 'docs/GUIDE.md', reviewed: '2026-12-06', nextReview: '2027-03-04', size: 512, stale: null },
  ] } }))
  check('DOC-AC-1-lists-the-path', /docs\/INDEX\.md/.test(ready) && /docs\/GUIDE\.md/.test(ready), ready.slice(0, 300))
  check('DOC-AC-1-lists-the-review-date', /проверен 6 дек\. 2026/.test(ready), ready.slice(0, 300))
  check('DOC-AC-1-lists-the-size', /2\.0 КБ/.test(ready) && /512 Б/.test(ready), ready.slice(0, 300))
  check('DOC-AC-1-live-registry-draws-the-list', /Живые документы/.test(ready), ready.slice(0, 200))

  // DOC-AC-2: a registry that was not measured says so, and does not look like an empty list.
  const missing = textOf(api.DocsMode({ docs: { phase: 'unavailable', code: 'docs_unreadable', message: 'state/views/docs.json not found' } }))
  check('DOC-AC-2-unavailable-registry-reads-not-measured', /Не измерено/.test(missing), missing.slice(0, 300))
  check('DOC-AC-2-unavailable-registry-names-the-cause', /docs\.json not found/.test(missing), missing.slice(0, 300))
  check('DOC-AC-2-unavailable-registry-draws-no-list', /Живые документы/.test(missing) === false, missing.slice(0, 300))

  // DOC-AC-3: the document opens read-only, a refused read names its reason, Esc closes it.
  let closed = 0
  const tree = api.DocsDocument({ row: { path: 'docs/MISSING.md', content: null, readError: { code: 'not_found', message: 'no entry at docs/MISSING.md' } }, onClose: () => { closed += 1 } })
  tree.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  check('DOC-AC-3-esc-closes-the-document', closed === 1, `${closed} close call(s)`)
  const refused = textOf(tree)
  check('DOC-AC-3-refused-read-names-its-reason', /Документ не открыт:/.test(refused) && /no entry at docs\/MISSING\.md/.test(refused), refused.slice(0, 300))
  check('DOC-AC-3-document-view-is-read-only', /className: 'ps-docpre'/.test(SOURCE) && /contentEditable/.test(SOURCE) === false, 'ps-docpre present, contentEditable absent')
}

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
const failed = results.filter((entry) => !entry.pass)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['DOC-AC-1', 'DOC-AC-2', 'DOC-AC-3'], results: results.map(({ name, pass, detail }) => ({ name, pass, detail })) }
console.log(JSON.stringify({ root: ROOT, failed: failed.map((entry) => entry.name), results }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
