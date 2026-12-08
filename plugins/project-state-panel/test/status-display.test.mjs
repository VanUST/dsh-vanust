/*
PROOF: the owner's status choice is visible before the round trip, and a refusal puts it back
Behavior: the panel's one data object carries the chosen status the moment the badge fires
  (index row and loaded entity), the command is sent AFTER that patch, a refusal restores the
  previous status instead of leaving a lie on screen, and a successful write keeps the optimistic
  value WITHOUT re-reading the projections: the panel is a still window, and only Refresh views
  drops the pinned rows and re-reads them once. The header badge reads its counts once at open, so
  it has no status listener. A reload keeps the panel's current data rather than repainting the
  cached (pre-write) index.
Fails when: the badge only changes after the command answers (the owner's measured "nothing
  changes" - the controlled select repainted the old value for ~1.5 s), a refusal leaves the
  optimistic value, a status write re-reads the projections, Refresh keeps the pins, the header
  re-reads on a status event, or a reload overwrites a just-written status with the cached index.
  CASE_NEGATIVE_CONTROL=expect-pre-fix asserts the pre-fix shape (no applyTaskStatus helper, the
  success-only inline patch, no cache guard), which fails on the fixed file.
Production path: plugins/project-state-panel/client.js - changeStatus, applyTaskStatus, the
  first-paint cache guard in ProjectStatePage, the pin/unpin pair, refreshViews and PanelTrigger's
  one read at open.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const PANEL = 'plugins/project-state-panel/client.js'
const SOURCE = readFileSync(join(ROOT, PANEL), 'utf8')

function loadPanel() {
  const react = {
    createElement: () => null,
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: () => [null, () => {}],
    useEffect: () => {},
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useRef: () => ({ current: null }),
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

const dataOf = (rows, frontmatter = null) => ({
  phase: 'ready',
  index: { schemaVersion: 1, lastSeq: 1, counts: {}, reqs: [], tests: [], decisions: [], tasks: rows },
  entities: new Map(frontmatter === null ? [] : [['TASK-333', { frontmatter }]]),
})

test('negative control expect-pre-fix keeps the post-command-only patch', () => {
  if (control !== 'expect-pre-fix') return
  assert.doesNotMatch(SOURCE, /function applyTaskStatus/)
  assert.match(SOURCE, /setData\(\(previous\) => \{\n\s+if \(previous\.phase !== 'ready' && previous\.phase !== 'refreshing'\) return previous/)
  assert.doesNotMatch(SOURCE, /previous\.phase === 'ready' \|\| previous\.phase === 'refreshing'/)
})

test('the optimistic patch moves the index row and the loaded entity, and leaves the rest', () => {
  const panel = loadPanel()
  assert.ok(panel !== null && panel.__test !== undefined, 'the panel did not load')
  const { applyTaskStatus } = panel.__test
  assert.equal(typeof applyTaskStatus, 'function', 'applyTaskStatus is not exported')
  const before = dataOf([{ id: 'TASK-333', status: 'active' }, { id: 'TASK-222', status: 'open' }], { id: 'TASK-333', status: 'active', title: 'x' })
  const after = applyTaskStatus(before, 'TASK-333', 'review')
  assert.equal(after.index.tasks.find((row) => row.id === 'TASK-333').status, 'review')
  assert.equal(after.index.tasks.find((row) => row.id === 'TASK-222').status, 'open')
  assert.equal(after.entities.get('TASK-333').frontmatter.status, 'review')
  assert.equal(after.entities.get('TASK-333').frontmatter.title, 'x')
  assert.equal(before.index.tasks.find((row) => row.id === 'TASK-333').status, 'active', 'the helper mutated its input')
  assert.equal(applyTaskStatus({ phase: 'loading' }, 'TASK-333', 'review').phase, 'loading')
})

test('the badge patches before the command and restores on a refusal', () => {
  // The call order in changeStatus: the optimistic patch first, then changeTaskStatus.
  const changeStart = SOURCE.indexOf('const changeStatus = useCallback')
  const changeEnd = SOURCE.indexOf('// THE OWNER\'S HAND EDIT', changeStart)
  const body = SOURCE.slice(changeStart, changeEnd)
  const patchAt = body.indexOf('setData((previous) => applyTaskStatus(previous, taskId, status))')
  const commandAt = body.indexOf('changeTaskStatus(remote, sessionId, { taskId, status, reason })')
  assert.ok(patchAt >= 0, 'changeStatus does not patch the data optimistically')
  assert.ok(commandAt > patchAt, 'the command is sent before the optimistic patch')
  assert.match(body, /applyTaskStatus\(previous, taskId, before\)/, 'a refusal does not restore the previous status')
  assert.match(body, /dispatchEvent\(new CustomEvent\(STATE_CHANGED_EVENT\)\)/, 'the header is not told about the write')
})

test('a status change does not re-read the projections, and Refresh drops the pinned rows', () => {
  // THE FIRST-PAINT CACHE GUARD STAYS: a refresh may not repaint an older read over live data.
  assert.match(SOURCE, /previous\.phase === 'ready' \|\| previous\.phase === 'refreshing'/)

  // THE STATUS WRITE IS ONE PATCH AND ONE COMMAND. No reload token, no re-read of the record.
  const changeStart = SOURCE.indexOf('const changeStatus = useCallback')
  const changeEnd = SOURCE.indexOf("// THE OWNER\'S HAND EDIT", changeStart)
  assert.ok(changeStart >= 0 && changeEnd > changeStart, 'changeStatus is not in the source')
  const change = SOURCE.slice(changeStart, changeEnd)
  assert.doesNotMatch(change, /setReloadToken/, 'a status change re-reads the projections')
  assert.doesNotMatch(change, /setData\(\(previous\) => \(\{ \.\.\.previous, analysis:/, 'a status change re-reads the record')

  // REFRESH IS THE ONE PLACE THAT DROPS THE PINS AND RE-READS THE VIEWS ONCE.
  const refreshStart = SOURCE.indexOf('const refreshViews = useCallback')
  assert.ok(refreshStart >= 0 && refreshStart < changeStart, 'refreshViews is not before changeStatus')
  const refresh = SOURCE.slice(refreshStart, changeStart)
  assert.match(refresh, /unpinRows\(\)/, 'Refresh does not drop the pinned rows')
  assert.match(refresh, /setReloadToken\(\(value\) => value \+ 1\)/, 'Refresh does not re-read the views')

  // THE HEADER DOES NOT LISTEN: a status write cannot re-read its numbers behind the owner.
  assert.doesNotMatch(SOURCE, /addEventListener\(STATE_CHANGED_EVENT/, 'the header still re-reads on a status write')
  assert.doesNotMatch(SOURCE, /removeEventListener\(STATE_CHANGED_EVENT/, 'the old header listener is still cleaned up')
})
