// Independent OV-4 driver: the real taskboard run read + the real panel row.
// Green: plugins/taskboard/taskboard.mjs + plugins/project-state-panel/client.js.
// Red: PANEL_FILE/TASKBOARD_FILE point at the copies from 88ea930.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT = process.env.KIT_ROOT ?? process.cwd()
const PANEL_FILE = process.env.PANEL_FILE ?? join(ROOT, 'plugins/project-state-panel/client.js')
const TASKBOARD_FILE = process.env.TASKBOARD_FILE ?? join(ROOT, 'plugins/taskboard/taskboard.mjs')
const check = (name, pass, detail) => { results.push({ name, pass: pass === true, detail }); console.log((pass === true ? 'PASS ' : 'FAIL ') + name + ' :: ' + detail) }
const results = []
const HOUR = 3_600_000
const now = Date.now()
const ago = (ms) => new Date(now - ms).toISOString()

function loadPanel() {
  const source = readFileSync(PANEL_FILE, 'utf8')
  const react = { createElement: () => null, Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'), useState: () => [null, () => {}], useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }) }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', source)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported
}

const panel = loadPanel()
if (panel?.__test?.taskRow === undefined) { console.log('FAIL panel exports taskRow'); process.exit(1) }
const { taskRow, runLabel, runTitle } = panel.__test
const { createService } = await import('file://' + TASKBOARD_FILE)
const cwd = mkdtempSync(join(tmpdir(), 'ov4-'))
const service = createService({ file: '.dsh/taskboard.json' }, { warn() {}, info() {}, error() {} }, { rootOf: () => 'chat-1', liveSession: (id) => id === 'S1', interrupt: () => {} })
const created = service.create(cwd, { human: { what: 'строка задачи', why: 'владелец видит запуск', status: 'проверка', fromYou: 'покажи время запуска' }, title: 'OV-4 run row', role: 'BACKEND', reqId: 'REQ-1', chatId: 'chat-1' })
const link = { id: created.id, sessionId: 'S1', label: 'BACKEND', role: 'BACKEND', chatId: 'chat-1' }
const linked = service.linkChild(cwd, link)
check('the taskboard links the child to the task', linked?.ok === true, JSON.stringify(linked))
const workingRuns = service.runs(cwd)
check('the board reports the live child as working', workingRuns.ok === true && workingRuns.runs?.S1?.state === 'working' && typeof workingRuns.runs.S1.startedAt === 'string', JSON.stringify(workingRuns))
const entities = new Map([[created.id, { kind: 'task', id: created.id, frontmatter: { sessions: [{ sessionId: 'S1' }], boardId: 'b-1' } }]])
const sessions = { S1: { running: true, createdAt: ago(6 * HOUR), title: 'BACKEND' } }
const workingRow = taskRow({ id: created.id, status: 'active', reqId: 'REQ-1', updatedAt: ago(6 * HOUR) }, entities, sessions, workingRuns.runs)
check('the panel row takes the current run, not the 6 h task age', workingRow?.run?.state === 'working' && workingRow?.run?.at === workingRuns.runs.S1.startedAt, JSON.stringify(workingRow?.run))
const label = runLabel(workingRow, now)
check('the row says working and the run duration', /^working · (<?\d+ min)$/.test(label), label)
check('the row does not show the 6 h session age as the run', /6 h/.test(label) === false, label)
check('the tooltip carries the full run time', typeof runTitle(workingRow) === 'string' && /Current run started/.test(runTitle(workingRow)) && runTitle(workingRow).includes('S1'), runTitle(workingRow))

await new Promise((resolve) => setTimeout(resolve, 25))
const relinked = service.linkChild(cwd, link)
const second = service.get(cwd, created.id)
check('a re-link starts a new run', relinked?.ok === true && second.children[0].startedAt > workingRuns.runs.S1.startedAt, JSON.stringify({ first: workingRuns.runs.S1.startedAt, second: second.children[0].startedAt }))
const secondRun = service.runs(cwd)
const secondRow = taskRow({ id: created.id, status: 'active', reqId: 'REQ-1', updatedAt: ago(6 * HOUR) }, entities, sessions, secondRun.runs)
check('the panel follows the new run start', secondRow?.run?.at === secondRun.runs.S1.startedAt, JSON.stringify({ row: secondRow?.run?.at, board: secondRun.runs.S1.startedAt }))

service.childEnded('S1', { stopReason: 'completed' })
const waitingRuns = service.runs(cwd)
check('the board reports a finished child on a review task as waiting', waitingRuns.runs?.S1?.state === 'waiting' && typeof waitingRuns.runs.S1.endedAt === 'string', JSON.stringify(waitingRuns))
const waitingRow = taskRow({ id: created.id, status: service.get(cwd, created.id).status, reqId: 'REQ-1', updatedAt: ago(6 * HOUR) }, entities, sessions, waitingRuns.runs)
const waitingLabel = runLabel(waitingRow, now)
check('the row says awaiting acceptance and the wait duration', /^awaiting acceptance · (<?\d+ min)$/.test(waitingLabel), waitingLabel)
check('the waiting tooltip names the child', /Child finished, waiting for acceptance/.test(runTitle(waitingRow)) && runTitle(waitingRow).includes('S1'), runTitle(waitingRow))

const failed = results.filter((r) => r.pass !== true)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1'], artifacts: [] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
