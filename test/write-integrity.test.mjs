/*
PROOF: a legal child-completion close needs no extra save, an unconfirmed tail never becomes the
confirmed row, a damaged complete record is refused, and the close still refuses a lone edit while
a lagging export and an old consistent row stay acceptable.
Behavior:
  AC-1 (REQ-293): create a task, link a subagent, deliver the runtime's completion event, then close
    with a result and evidence - no task_update in between; reopening the board still reads the row
    as done with its result.
  AC-2 (REQ-294): the confirmed record stays whole and only a NEW, never-acknowledged tail is torn
    (half a line, no newline) while a copy of the board already carries that unconfirmed change.
    After a restart the service reads the last CONFIRMED row, a repeated allowed change is saved,
    and reopening sees it. Separately, a COMPLETE record damaged in place (newline kept) is refused
    explicitly instead of being dropped in silence.
  AC-3 (REQ-294): after a legal non-update change the close accepts the row; a lone hand edit of the
    row and a deleted whole event record are refused; a lagging export (journal ahead) is not taken
    for tampering; a consistent row written with the PREVIOUS journal layout closes.
Fails when: the close refuses a row a child completion legitimately changed; the service presents an
  unconfirmed tail as the confirmed row, or loses the confirmed row; a damaged complete record is
  silently ignored; a lagging export is refused as a mismatch; a hand edit or a removed whole record
  passes; or an old consistent row is refused.
Production path: scripts/ledger/taskboard/service.mjs (childEnded, linkChild, close, readBoard) and
  scripts/ledger/taskboard/lib/{journal,store}.mjs (the verification record and the read of the tail).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { appendFileSync, chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../scripts/ledger/taskboard/service.mjs'
import { createStore } from '../scripts/ledger/taskboard/lib/store.mjs'

const AT = '2026-01-05T00:00:00.000Z'
/** The driver's self-check: with the control set, the green expectation is inverted and must fail. */
const NEGATIVE = process.env.CASE_NEGATIVE_CONTROL === 'expect-refusal'
const sha = (value) => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex')

/** One plugin instance over `dir`; `fire` delivers the runtime event the board subscribes to. */
function plugin(dir) {
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const handlers = new Map()
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on(event, handler) { handlers.set(event, handler) },
    get() { return undefined },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  const board = () => JSON.parse(readFileSync(join(dir, 'taskboard.json'), 'utf8'))
  const row = (id) => board().tasks.find((task) => task.id === id)
  const fire = (event, info) => {
    const handler = handlers.get(event)
    assert.equal(typeof handler, 'function', `the board does not subscribe to ${event}`)
    handler(info)
  }
  return { dir, service, board, row, fire }
}

/**
 * Copy the whole ledger: the board file with the snapshot and the change journal beside it, and the
 * `.dsh` journals. That is what a restart reads (the store's files live next to the board file).
 */
function copyTree(from, to) {
  mkdirSync(to, { recursive: true })
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    if (entry.name.endsWith('.lock') || entry.name.endsWith('.tmp')) continue
    const source = join(from, entry.name)
    const target = join(to, entry.name)
    if (entry.isDirectory()) cpSync(source, target, { recursive: true })
    else cpSync(source, target)
  }
  return to
}

/** A second plugin instance on a COPY of the ledger: what a restart reads. */
function restart(dir) {
  return plugin(copyTree(dir, mkdtempSync(join(tmpdir(), 'taskboard-write-restart-'))))
}

/** Create, link one subagent, deliver its completion event: the legal path of AC-1. */
function completedDelegation(dir, childId = 'child-1') {
  const one = plugin(dir)
  const created = one.service.create(dir, { title: 'work delegated to a specialist', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })
  assert.equal(typeof created?.id, 'string', JSON.stringify(created))
  const linked = one.service.linkChild(dir, { id: created.id, sessionId: childId, label: 'BACKEND', role: 'BACKEND', chatId: 'chat-1', parentSessionId: 'root' })
  assert.equal(linked?.ok, true, JSON.stringify(linked))
  one.fire('subagent/end', { id: childId, stopReason: 'completed', lastAssistantMessage: [{ type: 'text', text: 'The work is done.' }] })
  return { one, id: created.id }
}

const accept = (id) => ({ id, chatId: 'chat-1', parentSessionId: 'root', result: { summary: 'Accepted on the child result.', evidence: ['node --test test/write-integrity.test.mjs'] } })
const exportPath = (dir) => join(dir, 'taskboard.json')
/** The change journal and its snapshot sit next to the configured board file (store.mjs pathsFor). */
const eventsPath = (dir) => join(dir, 'taskboard.events.ndjson')
const snapshotPath = (dir) => join(dir, 'taskboard.snapshot.json')

/** Copy the whole ledger so a change can run on a separate copy. */
const copyLedger = (from, to) => copyTree(from, to)

/**
 * The interrupted, never-acknowledged write: from a ledger where the same change DID run, take the
 * one journal record it added and append only its strict prefix (half of the line, no newline) to
 * `original`. The confirmed records stay whole and no row is hand-written.
 */
function appendTornRecord(original, advanced) {
  let appended = 0
  for (const entry of journals(original)) {
    const relative = entry.path.slice(original.length + 1)
    const advancedPath = join(advanced, relative)
    if (!existsSync(advancedPath)) continue
    const advancedText = readFileSync(advancedPath, 'utf8')
    if (!advancedText.startsWith(entry.text)) continue
    const added = advancedText.slice(entry.text.length).split('\n').find((line) => line.trim() !== '')
    if (added === undefined) continue
    appendFileSync(entry.path, added.slice(0, Math.max(1, Math.floor(added.length / 2))))
    appended += 1
  }
  assert.ok(appended > 0, 'the separate update wrote no journal record to take a torn tail from')
}

/** Every JSON-lines journal: the change journal beside the board and the old one under `.dsh`. */
function journals(dir) {
  const found = []
  for (const folder of [join(dir, '.dsh'), dir]) {
    if (!existsSync(folder)) continue
    for (const name of readdirSync(folder)) {
      if (!name.endsWith('.ndjson')) continue
      const path = join(folder, name)
      const text = readFileSync(path, 'utf8')
      const lines = text.split('\n').filter((line) => line.trim() !== '')
      found.push({ name, path, text, lines })
    }
  }
  return found
}

test('AC-1: a task closes on its child completion event without an extra save', () => {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-ac1-'))
  const { one, id } = completedDelegation(dir)
  assert.equal(one.row(id).status, 'review', 'the completion event did not park the task in review')
  const closed = one.service.close(dir, accept(id))
  assert.equal(closed.ok, NEGATIVE ? false : true, `a legal close after a child completion was refused: ${JSON.stringify(closed)}`)
  assert.equal(closed.task?.status, 'done', JSON.stringify(closed))
  assert.equal(closed.task?.result?.summary, 'Accepted on the child result.')
  // Reopening reads the same row: the close is durable, not an in-memory answer.
  const reopened = restart(dir)
  const row = reopened.row(id)
  assert.equal(row.status, 'done')
  assert.equal(row.result?.summary, 'Accepted on the child result.')
  assert.ok(Array.isArray(row.result?.evidence) && row.result.evidence.length > 0)
})

test('AC-2: an unconfirmed tail keeps the confirmed row and a damaged complete record is refused', () => {
  // A SNAPSHOT-ONLY workspace (the change journal is lost, the snapshot survives): the confirmed
  // row is readable, the single close refuses, and the BATCH close must refuse too instead of
  // accepting what the single door refused and writing it as a new record. The read runs on its
  // own copy: a read repairs the store before the close and hides the refusal.
  const onlyDir = mkdtempSync(join(tmpdir(), 'taskboard-ac2-snapshot-only-'))
  const only = plugin(onlyDir)
  const onlyTask = only.service.create(onlyDir, { title: 'first title', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })
  const onlyReview = only.service.update(onlyDir, { id: onlyTask.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'ready for acceptance', evidence: ['node x'] } } })
  assert.equal(onlyReview?.ok, true, JSON.stringify(onlyReview))
  const snapshotOnlyCopy = () => {
    const to = mkdtempSync(join(tmpdir(), 'taskboard-ac2-snapshot-only-copy-'))
    copyFileSync(exportPath(onlyDir), exportPath(to))
    copyFileSync(snapshotPath(onlyDir), snapshotPath(to))
    return to
  }
  const readCopy = snapshotOnlyCopy()
  const reader = plugin(readCopy)
  assert.equal(reader.service.get(readCopy, onlyTask.id)?.title, 'first title', 'the confirmed row is not readable from the snapshot alone')
  assert.equal(reader.service.get(readCopy, onlyTask.id)?.status, 'review')
  const closeCopy = snapshotOnlyCopy()
  const closer = plugin(closeCopy)
  const onlySingle = closer.service.close(closeCopy, accept(onlyTask.id))
  assert.equal(onlySingle.ok, false, `the single close accepted a workspace without its journal: ${JSON.stringify(onlySingle)}`)
  assert.equal(onlySingle.code, 'TASK_JOURNAL_MISMATCH', JSON.stringify(onlySingle))
  const batchCopy = snapshotOnlyCopy()
  const batcher = plugin(batchCopy)
  const onlyBatch = batcher.service.closeMany(batchCopy, { ids: [onlyTask.id], chatId: 'chat-1', parentSessionId: 'root', result: { summary: 'Accepted on the child result.', evidence: ['node --test test/write-integrity.test.mjs'] } })
  assert.equal(onlyBatch.ok, NEGATIVE ? true : false, `the batch close accepted what the single door refused: ${JSON.stringify(onlyBatch)}`)
  assert.equal(batcher.row(onlyTask.id)?.status, 'review', 'the batch close wrote a close without a journal')

  const dir = mkdtempSync(join(tmpdir(), 'taskboard-ac2-'))
  const first = plugin(dir)
  const created = first.service.create(dir, { title: 'first title', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })
  const updated = first.service.update(dir, { id: created.id, chatId: 'chat-1', patch: { title: 'second title' } })
  assert.equal(updated?.ok, true, JSON.stringify(updated))
  // The row is ready for acceptance BEFORE the interrupted write: the close below is a legal one.
  const reviewed = first.service.update(dir, { id: created.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'ready for acceptance', evidence: ['node x'] } } })
  assert.equal(reviewed?.ok, true, JSON.stringify(reviewed))
  assert.equal(first.row(created.id)?.status, 'review')
  // A NEW change is attempted on a SEPARATE COPY of the board: a real update through the service.
  const advancedDir = mkdtempSync(join(tmpdir(), 'taskboard-ac2-advanced-'))
  copyLedger(dir, advancedDir)
  const advanced = plugin(advancedDir)
  const attempted = advanced.service.update(advancedDir, { id: created.id, chatId: 'chat-1', patch: { title: 'unconfirmed title' } })
  assert.equal(attempted?.ok, true, JSON.stringify(attempted))
  assert.equal(advanced.row(created.id)?.title, 'unconfirmed title')
  // Only the strict prefix of that new record reaches the original ledger. Its export stays at the
  // confirmed state: a lagging projection, never a hand-written row.
  appendTornRecord(dir, advancedDir)
  assert.equal(JSON.parse(readFileSync(exportPath(dir), 'utf8')).tasks.find((task) => task.id === created.id).title, 'second title', 'the original export was overwritten instead of left lagging')
  // A reopened service reads the last CONFIRMED row, not the attempted change.
  const after = restart(dir)
  const confirmed = after.service.get(after.dir, created.id)
  assert.equal(confirmed?.title, NEGATIVE ? 'unconfirmed title' : 'second title', `the unconfirmed tail was read as the row: ${JSON.stringify(confirmed)}`)
  // The allowed change is repeated and must be saved, then the task closes and reopens closed.
  const repeated = after.service.update(after.dir, { id: created.id, chatId: 'chat-1', patch: { title: 'third title' } })
  assert.equal(repeated?.ok, true, JSON.stringify(repeated))
  const closed = after.service.close(after.dir, accept(created.id))
  assert.equal(closed.ok, NEGATIVE ? false : true, `the close refused after an unconfirmed tail: ${JSON.stringify(closed)}`)
  const reopened = restart(after.dir)
  assert.equal(reopened.row(created.id)?.title, 'third title', 'the repeated change was not saved')
  assert.equal(reopened.row(created.id)?.status, 'done')
  // The derived files must not be what carries the change: rebuild from the journal alone.
  const durable = restart(after.dir)
  rmSync(exportPath(durable.dir))
  rmSync(snapshotPath(durable.dir), { force: true })
  const rebuilt = plugin(durable.dir)
  assert.equal(rebuilt.service.get(durable.dir, created.id)?.title, 'third title', 'the confirmed change lived only in the derived export')
  assert.equal(rebuilt.service.get(durable.dir, created.id)?.status, 'done')

  // A COMPLETE record damaged in place, newline kept: the tail rule must not swallow it.
  const damagedDir = mkdtempSync(join(tmpdir(), 'taskboard-ac2-damaged-'))
  const damaged = plugin(damagedDir)
  const damagedTask = damaged.service.create(damagedDir, { title: 'first title', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })
  const toReview = damaged.service.update(damagedDir, { id: damagedTask.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'ready for acceptance', evidence: ['node x'] } } })
  assert.equal(toReview?.ok, true, JSON.stringify(toReview))
  const eventsText = readFileSync(eventsPath(damagedDir), 'utf8')
  const eventsLines = eventsText.split('\n').filter((line) => line.trim() !== '')
  // A whole line is damaged in place: it still ends with a newline, so it is not a torn tail.
  writeFileSync(eventsPath(damagedDir), `${eventsLines.slice(0, -1).join('\n')}\n{"broken": \n`)
  const refused = damaged.service.close(damagedDir, accept(damagedTask.id))
  assert.equal(refused.ok, false, `a damaged complete record was ignored in silence: ${JSON.stringify(refused)}`)
  assert.equal(refused.code, 'TASK_JOURNAL_MISMATCH', JSON.stringify(refused))

  // An append that cannot be written (EPERM on the change journal) must not change the state and
  // must leave the confirmed row readable after a restart.
  const epermDir = mkdtempSync(join(tmpdir(), 'taskboard-ac2-eperm-'))
  const eperm = plugin(epermDir)
  const epermTask = eperm.service.create(epermDir, { title: 'mid-write task', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })
  const epermReview = eperm.service.update(epermDir, { id: epermTask.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'ready for acceptance', evidence: ['node x'] } } })
  assert.equal(epermReview?.ok, true, JSON.stringify(epermReview))
  chmodSync(eventsPath(epermDir), 0o444)
  let epermThrown = null
  let epermClosed = null
  try {
    epermClosed = eperm.service.close(epermDir, accept(epermTask.id))
  } catch (error) {
    epermThrown = error instanceof Error ? error.message : String(error)
  }
  const afterFailure = restart(epermDir)
  // A call whose record was not written must not report success, and the row stays where it was.
  assert.ok(epermThrown !== null || epermClosed?.ok === false, `the close reported success although its record was not written: ${JSON.stringify(epermClosed)}`)
  assert.equal(afterFailure.service.get(afterFailure.dir, epermTask.id)?.status, 'review', 'a close that was never written changed the row')
  assert.equal(afterFailure.service.get(afterFailure.dir, epermTask.id)?.title, 'mid-write task', 'the confirmed row was lost after a failed append')
  chmodSync(eventsPath(epermDir), 0o666)
  // The unconfirmed close must not ride along in the NEXT record either: after one successful
  // write the reopened row is still review, and no close is recorded anywhere.
  const afterNext = eperm.service.update(epermDir, { id: epermTask.id, chatId: 'chat-1', patch: { title: 'after the exception' } })
  assert.equal(afterNext?.ok, true, JSON.stringify(afterNext))
  const nextReopened = restart(epermDir)
  const nextRow = nextReopened.service.get(nextReopened.dir, epermTask.id)
  assert.equal(nextRow?.title, 'after the exception', 'the next write was not saved')
  assert.equal(nextRow?.status, 'review', `the close that was never written appeared in the next record: ${JSON.stringify(nextRow)}`)
  assert.equal((nextRow?.timeline ?? []).some((entry) => entry.kind === 'closed'), false, 'a close was recorded although its append failed')

  // A COMPLETE record damaged in place and COVERED BY THE PRODUCT'S OWN SNAPSHOT: the snapshot is
  // the product's writer (writeSnapshot), not the 400-call threshold, and it must not hide damage.
  const coveredDir = mkdtempSync(join(tmpdir(), 'taskboard-ac2-covered-'))
  const covered = plugin(coveredDir)
  const coveredTask = covered.service.create(coveredDir, { title: 'first title', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })
  assert.equal(covered.service.update(coveredDir, { id: coveredTask.id, chatId: 'chat-1', patch: { title: 'second title' } })?.ok, true)
  assert.equal(covered.service.update(coveredDir, { id: coveredTask.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'ready for acceptance', evidence: ['node x'] } } })?.ok, true)
  const coveredStore = createStore({ boardPath: exportPath(coveredDir), logger: { warn() {} } })
  const coveredSnapshot = coveredStore.writeSnapshot(coveredStore.load().board)
  const coveredLines = readFileSync(eventsPath(coveredDir), 'utf8').split('\n').filter((line) => line !== '')
  // The damaged record lies BEFORE the snapshot offset, so a tail-only check never reads it.
  assert.ok(coveredSnapshot.offset >= Buffer.byteLength(`${coveredLines[1]}\n`), 'the snapshot does not cover the second record')
  coveredLines[1] = `}${coveredLines[1].slice(1)}`
  writeFileSync(eventsPath(coveredDir), `${coveredLines.join('\n')}\n`)
  const coveredReopened = restart(coveredDir)
  // A damaged record may make the damaged stretch unreadable; what the close must do is refuse by
  // name and record nothing.
  const refusedCovered = coveredReopened.service.close(coveredReopened.dir, accept(coveredTask.id))
  assert.equal(refusedCovered.ok, false, `damage to a complete record covered by the snapshot was hidden: ${JSON.stringify(refusedCovered)}`)
  assert.equal(refusedCovered.code, 'TASK_JOURNAL_MISMATCH', JSON.stringify(refusedCovered))
  const coveredRow = coveredReopened.row(coveredTask.id)
  assert.equal(coveredRow?.status, 'review', 'the refused close still changed the row on disk')
  assert.equal((coveredRow?.timeline ?? []).some((entry) => entry.kind === 'closed'), false, 'the refused close wrote a close record')
})

test('AC-3: a legal change closes while a lone edit and a removed event are refused', () => {
  // A hand-edited row plus a COMPLETE record WITHOUT verification data, appended after the checked
  // records: an unverified record must not confirm the edit.
  const uncheckedDir = mkdtempSync(join(tmpdir(), 'taskboard-ac3-unchecked-'))
  const unchecked = plugin(uncheckedDir)
  const uncheckedTask = unchecked.service.create(uncheckedDir, { title: 'first title', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })
  const uncheckedReview = unchecked.service.update(uncheckedDir, { id: uncheckedTask.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'ready for acceptance', evidence: ['node x'] } } })
  assert.equal(uncheckedReview?.ok, true, JSON.stringify(uncheckedReview))
  const uncheckedBoard = JSON.parse(readFileSync(exportPath(uncheckedDir), 'utf8'))
  const uncheckedRow = uncheckedBoard.tasks.find((task) => task.id === uncheckedTask.id)
  uncheckedRow.title = 'hand edited via unchecked record'
  uncheckedRow.revision += 1
  writeFileSync(exportPath(uncheckedDir), `${JSON.stringify(uncheckedBoard, null, 2)}\n`)
  // A complete record in the journal's shape but with no verification data: it does not verify.
  appendFileSync(eventsPath(uncheckedDir), `${JSON.stringify({ at: '2026-01-07T00:00:00.000Z', op: 'update', revision: uncheckedRow.revision, rows: [uncheckedRow], removed: [], agents: [] })}\n`)
  const uncheckedReopened = restart(uncheckedDir)
  const refusedUnchecked = uncheckedReopened.service.close(uncheckedReopened.dir, accept(uncheckedTask.id))
  assert.equal(refusedUnchecked.ok, false, `a hand edit confirmed by an unverified record was closed: ${JSON.stringify(refusedUnchecked)}`)
  assert.equal(refusedUnchecked.code, 'TASK_JOURNAL_MISMATCH', JSON.stringify(refusedUnchecked))

  // Legal non-update change: the child completion, exactly as a producer sends it.
  const legalDir = mkdtempSync(join(tmpdir(), 'taskboard-ac3-legal-'))
  const legal = completedDelegation(legalDir)
  const accepted = legal.one.service.close(legalDir, accept(legal.id))
  assert.equal(accepted.ok, NEGATIVE ? false : true, `a legal change was taken for a manual edit: ${JSON.stringify(accepted)}`)

  // A lone hand edit of the row after the same legal change is refused.
  const editedDir = mkdtempSync(join(tmpdir(), 'taskboard-ac3-row-'))
  const edited = completedDelegation(editedDir)
  const tampered = JSON.parse(readFileSync(exportPath(editedDir), 'utf8'))
  tampered.tasks.find((task) => task.id === edited.id).title = 'quietly edited by hand'
  writeFileSync(exportPath(editedDir), JSON.stringify(tampered, null, 2) + '\n')
  const refusedRow = edited.one.service.close(editedDir, accept(edited.id))
  assert.equal(refusedRow.ok, false, 'a hand-edited row was closed')
  assert.equal(refusedRow.code, 'TASK_JOURNAL_MISMATCH', JSON.stringify(refusedRow))

  // One whole COMPLETE event record of the row removed, export untouched: refused.
  const removedDir = mkdtempSync(join(tmpdir(), 'taskboard-ac3-event-'))
  const removed = completedDelegation(removedDir)
  let trimmed = 0
  for (const entry of journals(removedDir)) {
    const lastLine = entry.lines[entry.lines.length - 1]
    if (lastLine === undefined || !lastLine.includes(removed.id)) continue
    writeFileSync(entry.path, `${entry.lines.slice(0, -1).join('\n')}\n`, 'utf8')
    trimmed += 1
  }
  assert.ok(trimmed > 0, 'no journal event of the task was found to remove')
  const refusedEvent = removed.one.service.close(removedDir, accept(removed.id))
  assert.equal(refusedEvent.ok, false, 'removing the row\'s whole journal event still closed the task')
  assert.equal(refusedEvent.code, 'TASK_JOURNAL_MISMATCH', JSON.stringify(refusedEvent))

  // A LAGGING export (the journal is ahead) is not tampering: the confirmed journal state closes.
  const laggingDir = mkdtempSync(join(tmpdir(), 'taskboard-ac3-lagging-'))
  const lagging = plugin(laggingDir)
  const laggingTask = lagging.service.create(laggingDir, { title: 'first title', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })
  assert.equal(lagging.service.update(laggingDir, { id: laggingTask.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'ready for acceptance', evidence: ['node x'] } } })?.ok, true)
  const laggedExport = readFileSync(exportPath(laggingDir), 'utf8')
  assert.equal(lagging.service.update(laggingDir, { id: laggingTask.id, chatId: 'chat-1', patch: { title: 'second title' } })?.ok, true)
  writeFileSync(exportPath(laggingDir), laggedExport)
  const closedLagging = lagging.service.close(laggingDir, accept(laggingTask.id))
  assert.equal(closedLagging.ok, true, `a lagging export was taken for tampering: ${JSON.stringify(closedLagging)}`)
  const laggingReopened = restart(laggingDir)
  assert.equal(laggingReopened.service.get(laggingReopened.dir, laggingTask.id)?.title, 'second title', 'the confirmed journal change was lost behind the lagging export')

  // An OLD consistent row written with the PREVIOUS journal layout closes without a rewrite.
  const legacyDir = mkdtempSync(join(tmpdir(), 'taskboard-ac3-legacy-'))
  mkdirSync(join(legacyDir, '.dsh'), { recursive: true })
  const legacyRow = { id: 'task-old', revision: 1, title: 'old row', status: 'review', priority: 'normal', chatId: 'chat-1', caseIds: [], childSessionIds: [], createdAt: AT, updatedAt: AT }
  writeFileSync(exportPath(legacyDir), `${JSON.stringify({ version: 1, revision: 1, tasks: [legacyRow], agents: [] }, null, 2)}\n`)
  const payloadHash = sha(legacyRow)
  const previousEvent = { ts: AT, kind: 'create', id: legacyRow.id, payloadHash, prevHash: 'genesis' }
  previousEvent.hash = sha([previousEvent.prevHash, previousEvent.kind, previousEvent.id, previousEvent.payloadHash, previousEvent.ts].join('|'))
  writeFileSync(join(legacyDir, '.dsh', 'taskboard-journal.ndjson'), `${JSON.stringify(previousEvent)}\n`)
  const legacy = plugin(legacyDir)
  const legacyClosed = legacy.service.close(legacyDir, accept('task-old'))
  assert.equal(legacyClosed.ok, true, `an old consistent row was refused: ${JSON.stringify(legacyClosed)}`)
})
