#!/usr/bin/env node
/*
PROOF: a board loaded through its production path restores the missing open TASK rows from the
project journal, leaves closed rows buried, and does not write when there is nothing to restore.
Behavior: in a temp workspace with an empty board and a project journal holding open and closed
  TASK rows, the first board load (task_list, scope "workspace") must show a row for every open
  TASK with its boardId, the journal's status and title and revision 1; a done or cancelled TASK
  and a TASK without boardId must stay off the board; the restored row must carry exactly one
  timeline record. A second load in a fresh process must not change the board or the journal, and
  a board with nothing to restore must not be written at all.
Fails when: the load finds no journal rows (the lost-row incident: the panel's boardId lookup
  answers not_found forever), a closed or boardId-less TASK is restored, a restored row's status
  or title is not the journal's, its revision is copied from the journal instead of 1, no
  per-row log record is written, the board is duplicated or rewritten on a repeated load, the
  restore writes the project journal, or an empty board is written with nothing to restore.
Oracle: REQ-326 (FR1), REQ-327 (FR2) and REQ-328 (NFR1) in
  docs/analysis/taskboard-restore-from-ledger.json, and CT-RESTORE in docs/ARCHITECTURE.md:
  open TASKs (open, active, review, blocked) are restored, done/cancelled and rows without
  boardId are not, the restored row gets revision 1, the journal is never written by the board,
  and a repeated load with nothing to restore writes nothing.
Production path: plugins/taskboard/taskboard.mjs (the service behind task_list, load-time sweep
  and hooks.onLoad) reading plugins/project-state (ccProjectState) - driven only through the
  plugin's registered task_list tool and the project-state service, never through internal
  functions.
Usage: node docs/cases/drivers/taskboard-restore-acceptance.mjs   (CASE_NEGATIVE_CONTROL flips
  one expectation so the driver must fail: the self-check of the check).
*/
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply as applyState } from '../../../plugins/project-state/index.mjs'
import { apply as applyBoard } from '../../../plugins/taskboard/taskboard.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const SELF = fileURLToPath(import.meta.url)
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''
const LOADER_MARKER = 'CASE_LOADER '
const WAIT_MS = 3000
const OPEN_STATUSES = ['open', 'active', 'review', 'blocked']

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

/** A stub host context: the registry, the tool table and a captured logger. */
function stubContext() {
  const registry = new Map()
  const tools = new Map()
  const commands = new Map()
  const logs = []
  const log = (...parts) => logs.push(parts.map((part) => String(part)).join(' '))
  const ctx = {
    logger: { warn: log, info: log, error: log },
    provide(name, service) { registry.set(name, service); return () => {} },
    effect(fn) { const disposer = fn(); return typeof disposer === 'function' ? disposer : () => {} },
    on() {},
    get(name) { return registry.get(name) },
    tools: { register(definition) { tools.set(definition.name, definition); return () => {} } },
    commands: { register(definition) { commands.set(definition.name, definition) } },
  }
  return { ctx, registry, tools, commands, logs }
}

/** The loader stage: one fresh process, one board load, then a report on stdout. */
async function loadStage() {
  const value = (name) => { const at = process.argv.indexOf(name); return at >= 0 && at + 1 < process.argv.length ? process.argv[at + 1] : '' }
  const cwd = value('--load')
  const expected = value('--expect').split(',').map((entry) => entry.trim()).filter((entry) => entry !== '')
  const settle = Number(value('--settle') !== '' ? value('--settle') : '400')
  const { ctx, tools, logs } = stubContext()
  applyState(ctx)
  applyBoard(ctx, { file: '.dsh/taskboard.json', linksFile: join(cwd, 'links.json'), lockWaitMs: 1000 })
  const exec = { agent: { id: 'restore-acceptance-loader', session: { header: { cwd } } } }
  const list = () => tools.get('task_list').execute({ scope: 'workspace' }, exec)
  const started = Date.now()
  let result = await list()
  while (expected.length > 0 && !expected.every((id) => result.tasks.some((task) => task.id === id)) && Date.now() - started < WAIT_MS) {
    await sleep(25)
    result = await list()
  }
  // Let a restore that was started asynchronously by this load reach its write (or its no-op)
  // before the process exits: the production runtime stays alive, this stage does not.
  await sleep(settle)
  result = await list()
  console.log(LOADER_MARKER + JSON.stringify({ tasks: result.tasks, total: result.total, elapsedMs: Date.now() - started, logs }))
}

/** One loader process over the tree this driver is in; its parsed report, or null. */
function runLoader(cwd, expected, settle) {
  const result = spawnSync(process.execPath, [SELF, '--load', cwd, '--expect', expected.join(','), '--settle', String(settle)], { cwd, encoding: 'utf8', timeout: 60000 })
  const line = String(result.stdout ?? '').split('\n').filter((entry) => entry.startsWith(LOADER_MARKER)).pop()
  let payload = null
  try { payload = JSON.parse(line.slice(LOADER_MARKER.length)) } catch { payload = null }
  return { status: result.status, stderr: String(result.stderr ?? '').trim(), payload }
}

/** The durable journal only: journal events, the sequence counter and the TASK rows. */
function hashJournal(cwd) {
  const state = join(cwd, 'state')
  const hash = createHash('sha256')
  for (const name of ['events.jsonl', 'events.seq']) {
    const path = join(state, name)
    hash.update(name + '\u0000').update(existsSync(path) ? readFileSync(path) : '').update('\u0000')
  }
  const tasks = join(state, 'task')
  let files = []
  try { files = readdirSync(tasks).sort() } catch { files = [] }
  for (const name of files) hash.update(name + '\u0000').update(readFileSync(join(tasks, name))).update('\u0000')
  return hash.digest('hex')
}

function hashFile(path) {
  return existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : null
}

/** The rows the board export carries, or [] when the board was never written. */
function boardRows(cwd) {
  const path = join(cwd, '.dsh', 'taskboard.json')
  if (!existsSync(path)) return []
  try {
    const board = JSON.parse(readFileSync(path, 'utf8'))
    return Array.isArray(board?.tasks) ? board.tasks : []
  } catch {
    return []
  }
}

async function main() {
  let failures = 0
  const check = (ok, message) => {
    console.log((ok ? 'ok   ' : 'FAIL ') + message)
    if (!ok) failures += 1
  }

  const { ctx, registry } = stubContext()
  applyState(ctx)
  const state = registry.get('ccProjectState')

  // ── Scenario A: the lost-row incident ─────────────────────────────────────
  const cwd = mkdtempSync(join(tmpdir(), 'taskboard-restore-incident-'))
  const fixtures = [
    { title: 'Restore: active row', status: 'active', boardId: 'task-mx596-open', reqId: 'REQ-326' },
    { title: 'Restore: open row', status: 'open', boardId: 'task-mx597-open', reqId: 'REQ-326' },
    { title: 'Restore: review row', status: 'review', boardId: 'task-mx598-review', reqId: 'REQ-327' },
    { title: 'Restore: done row', status: 'done', boardId: 'task-mx599-done', reqId: 'REQ-327' },
    { title: 'Restore: cancelled row', status: 'cancelled', boardId: 'task-mx600-cancelled', reqId: 'REQ-327' },
    { title: 'Restore: no board id', status: 'active', reqId: 'REQ-326' },
  ]
  let created = 0
  for (const fixture of fixtures) {
    const result = await state.create(cwd, 'task', fixture)
    if (result?.ok === true) created += 1
  }
  check(created === fixtures.length, `the journal holds ${created}/${fixtures.length} TASK rows (the incident: open tasks exist, the board lost them)`)

  const open = fixtures.filter((fixture) => OPEN_STATUSES.includes(fixture.status) && typeof fixture.boardId === 'string')
  const closed = fixtures.filter((fixture) => !OPEN_STATUSES.includes(fixture.status))
  const journalBefore = hashJournal(cwd)
  const boardPath = join(cwd, '.dsh', 'taskboard.json')

  const first = runLoader(cwd, open.map((fixture) => fixture.boardId), 400)
  check(first.status === 0 && first.payload !== null, `the first load runs to completion (exit ${String(first.status)}${first.payload === null && first.stderr !== '' ? ': ' + first.stderr.split('\n')[0] : ''})`)
  const visible = first.payload?.tasks ?? []
  const ids = visible.map((task) => task.id)
  const restored = open.filter((fixture) => ids.includes(fixture.boardId))
  check(restored.length === open.length, `after the load task_list shows a row for every open TASK (${restored.length}/${open.length})`)
  check(visible.length === open.length, `the board holds exactly the restorable rows, with no duplicates (${visible.length}, expected ${open.length})`)

  const rows = boardRows(cwd)
  let statusFromJournal = 0
  let revisionOne = 0
  let logged = 0
  for (const fixture of open) {
    const row = rows.find((entry) => entry.id === fixture.boardId)
    if (row === undefined) { check(false, `the board row ${fixture.boardId} exists with the journal's boardId`); continue }
    if (row.status === fixture.status) statusFromJournal += 1
    if (row.revision === 1) revisionOne += 1
    const timeline = Array.isArray(row.timeline) ? row.timeline : []
    if (timeline.length === 1 && typeof timeline[0]?.text === 'string' && timeline[0].text !== '') logged += 1
    check(row.title === fixture.title, `the row ${fixture.boardId} carries the journal's title (${JSON.stringify(row.title)})`)
  }
  check(statusFromJournal === open.length, `every restored row carries the journal's status (${statusFromJournal}/${open.length})`)
  check(revisionOne === open.length, `every restored row has revision 1, not the journal's counter (${revisionOne}/${open.length})`)
  check(logged === open.length, `every restored row carries one timeline record (${logged}/${open.length})`)
  check(closed.every((fixture) => !ids.includes(fixture.boardId)), `a done or cancelled TASK is not restored (${closed.map((fixture) => fixture.status).join(', ')})`)
  check(!visible.some((task) => task.title === 'Restore: no board id'), 'a TASK without boardId is not restored')
  check(existsSync(boardPath), 'the first load wrote the board with the restored rows')
  check(hashJournal(cwd) === journalBefore, 'the restore did not write the project journal')
  const boardAfterFirst = hashFile(boardPath)

  // ── Scenario A repeat: a second load in a fresh process must not write ────
  const second = runLoader(cwd, open.map((fixture) => fixture.boardId), 400)
  const again = (second.payload?.tasks ?? []).map((task) => task.id).sort()
  check(second.status === 0 && again.join(',') === ids.slice().sort().join(','), `the second load lists the same rows (${again.join(',') || 'none'})`)
  check(hashFile(boardPath) === boardAfterFirst, 'the second load did not write the board again')
  check(hashJournal(cwd) === journalBefore, 'the second load did not write the project journal')

  // ── Scenario B: nothing to restore means no write ─────────────────────────
  const cwd2 = mkdtempSync(join(tmpdir(), 'taskboard-restore-empty-'))
  await state.create(cwd2, 'task', { title: 'Only a closed row', status: 'done', boardId: 'task-mx599-done', reqId: 'REQ-328' })
  const emptyJournal = hashJournal(cwd2)
  const emptyboardPath = join(cwd2, '.dsh', 'taskboard.json')
  const third = runLoader(cwd2, [], 600)
  check(third.status === 0 && third.payload !== null, `the empty-board load runs to completion (exit ${String(third.status)})`)
  check(!existsSync(emptyboardPath), 'a board with nothing to restore is not written')
  check(hashJournal(cwd2) === emptyJournal, 'the empty-board load did not write the project journal')

  // The driver's own control: with CASE_NEGATIVE_CONTROL set one expectation is deliberately
  // wrong, so the driver must fail. It proves the assertions above can fail at all.
  if (CONTROL !== '') check(restored.length === open.length + 1, `negative control "${CONTROL}": one more row than the journal is expected to be restored (false on purpose)`)

  const summary = process.env.CASE_SUMMARY
  if (typeof summary === 'string' && summary !== '') {
    writeFileSync(summary, `${JSON.stringify({
      metrics: {
        openTasks: open.length,
        restoredRows: restored.length,
        statusFromJournal,
        revisionOne,
        logRecords: logged,
        closedRestored: closed.filter((fixture) => ids.includes(fixture.boardId)).length,
        repeatedLoadWrites: hashFile(boardPath) === boardAfterFirst ? 0 : 1,
        journalWrites: hashJournal(cwd) === journalBefore ? 0 : 1,
        emptyBoardWrites: existsSync(emptyboardPath) ? 1 : 0,
      },
      notes: `restored rows: ${restored.map((fixture) => fixture.boardId).join(', ') || 'none'}; first load ${first.payload?.elapsedMs ?? '?'} ms`,
    }, null, 2)}\n`)
  }

  console.log('')
  console.log(failures === 0 ? 'taskboard restore acceptance: PASS' : `taskboard restore acceptance: ${failures} check(s) failed`)
  process.exit(failures === 0 ? 0 : 1)
}

if (process.argv[2] === '--load') await loadStage()
else await main()
