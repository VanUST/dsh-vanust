/*
PROOF: the task row shows the run that is happening now, and says working or waiting for acceptance
Behavior: the panel takes the board's `runs` read (keyed by session id) into its rows: a child the
  runtime reports running makes the row "working · <duration>" from the moment the session LINKED
  to this task, and a child that ended on a task in review makes it "awaiting acceptance ·
  <duration>"; without a run the row keeps the updated time it always printed. The label is a
  duration computed at paint time, so the window stays static and Refresh or a reopen updates it.
Fails when: the row falls back to the TASK updatedAt while a child is working, the row uses the
  session creation time instead of the run start, the label is a wall clock, or a timer refreshed it.
Production path: plugins/project-state-panel/client.js (loadWorkspace, taskSessions, runOfSessions,
  runLabel, runTitle, TaskListTable, TaskCard) over the `/taskboard` `runs` read.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const PANEL = 'plugins/project-state-panel/client.js'
const ROOT = process.env.PANEL_ROOT ?? process.cwd()

function loadPanel() {
  const source = readFileSync(join(ROOT, PANEL), 'utf8')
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
  new Function('window', 'document', 'sessionStorage', source)(
    window,
    { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null },
    { getItem: () => null, setItem: () => {} },
  )
  return exported
}

const HOUR = 3_600_000
const now = Date.parse('2026-12-09T20:00:00.000Z')
const ago = (ms) => new Date(now - ms).toISOString()
const task = (status, extra = {}) => ({ id: 'TASK-1', status, reqId: 'REQ-1', updatedAt: ago(6 * HOUR), ...extra })
const entitiesOf = (frontmatter) => new Map([['TASK-1', { kind: 'task', id: 'TASK-1', frontmatter }]])

test('a working child makes the row the current run, not the TASK updatedAt', () => {
  const { taskRow, runLabel } = loadPanel().__test
  const startedAt = ago(10 * 60_000)
  const row = taskRow(task('active'), entitiesOf({ sessions: [{ sessionId: 'S1' }], boardId: 'b-1' }), {}, { S1: { state: 'working', startedAt } })
  assert.deepEqual(row.run, { state: 'working', at: startedAt, childSessionId: 'S1' })
  assert.equal(runLabel(row, now), 'working · 10 min', 'the row names the state and the duration of the run')
  // THE OLD FACT IS STILL THERE, but only as the fallback: the row is 6 h old and the run is not.
  assert.equal(row.updatedAt, ago(6 * HOUR))
})

test('a finished child on a task in review reads as waiting for acceptance', () => {
  const { taskRow, runLabel, runTitle } = loadPanel().__test
  const endedAt = ago(5 * 60_000)
  const row = taskRow(task('review'), entitiesOf({ sessions: [{ sessionId: 'S1' }] }), {}, { S1: { state: 'waiting', endedAt } })
  assert.deepEqual(row.run, { state: 'waiting', at: endedAt, childSessionId: 'S1' })
  assert.equal(runLabel(row, now), 'awaiting acceptance · 5 min')
  assert.match(runTitle(row), /Child finished, waiting for acceptance/)
  assert.match(runTitle(row), /S1/, 'the tooltip names the child the row is about')
})

test('a reused session shows the start of this run, not the age of the session', () => {
  const { taskRow, runLabel } = loadPanel().__test
  // The live session was created six hours ago; it linked to this task ten minutes ago.
  const sessionsById = { S1: { running: true, createdAt: ago(6 * HOUR), title: 'BACKEND' } }
  const startedAt = ago(10 * 60_000)
  const row = taskRow(task('active'), entitiesOf({ sessions: [{ sessionId: 'S1' }] }), sessionsById, { S1: { state: 'working', startedAt } })
  assert.equal(row.run.at, startedAt)
  assert.equal(runLabel(row, now), 'working · 10 min')
  assert.equal(/6 h/.test(runLabel(row, now)), false, 'the session creation time must not reach the row')
})

test('without a run the row keeps the updated time it always showed', () => {
  const { taskRow, runLabel } = loadPanel().__test
  const row = taskRow(task('active'), entitiesOf({ sessions: [{ sessionId: 'S1' }] }), {}, {})
  assert.equal(row.run, null)
  assert.equal(runLabel(row, now), '6 h ago')
  // A run on a task that is NOT in review was not a waiting child: the fact is dropped.
  const afterDone = taskRow(task('done'), entitiesOf({ sessions: [{ sessionId: 'S1' }] }), {}, { S1: { state: 'waiting', endedAt: ago(60_000) } })
  assert.equal(afterDone.run, null)
})

test('the list and the card draw the run, and the window stays static', () => {
  const source = readFileSync(join(ROOT, PANEL), 'utf8')
  assert.match(source, /h\('td', \{ className: 'ps-updated ps-col-updated' \+ \(row\.run === null \? '' : ' ps-running'\), title: runTitle\(row\) \}, runLabel\(row\)\)/, 'the list row no longer draws the run')
  assert.match(source, /h\(TaskCard, \{ task, data, onOpen: onOpenTask, sessionsById,/, 'the card lost its data source')
  assert.match(source, /const run = runOfSessions\(task\.status \?\? fm\.status, sessions\)/, 'the card stopped deriving the run it draws')
  // NO TICKER: the label is computed when the row is painted, so the window does not move and a
  // Refresh or a reopen is what updates it.
  assert.equal(/\.setInterval\([^)]*run/i.test(source), false, 'a timer started refreshing the run label')
  assert.equal(/requestAnimationFrame\(\)[\s\S]{0,80}runLabel/.test(source), false, 'the run label is animated')
})
