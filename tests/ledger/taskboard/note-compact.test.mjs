/*
PROOF: one note answers with a compact confirmation, not the whole task row
Behavior: taskboard.note appends the note and returns {ok, id, revision, status, updatedAt, note};
  the row it writes keeps its full timeline and baseline, which task_get still returns; a batch
  whose op is "note" reports the same revision, so it keeps reading value.revision.
Fails when: the note answer carries the task (history, baseline), or the note stops reaching the
  timeline, or the compact answer drops the revision task_batch reads.
Production path: scripts/ledger/taskboard/service.mjs (note, applyMany's compact row, get).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../../../scripts/ledger/taskboard/service.mjs'

const AT = '2026-01-05T00:00:00.000Z'

test('a note on a 5000-entry row answers in kilobytes and keeps the row whole', () => {
  const dir = mkdtempSync(join(tmpdir(), 'task-note-compact-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const timeline = Array.from({ length: 5000 }, (_, at) => ({ at: AT, kind: 'edited', actor: 'orchestrator', text: 'history entry ' + at }))
  const row = {
    id: 'TASK-1', revision: 7, title: 'long row', status: 'active', verification: 'proof', priority: 'normal',
    chatId: 'chat-1', childSessionIds: [], createdAt: AT, updatedAt: AT, timeline,
    baseline: { files: Array.from({ length: 200 }, (_, at) => ({ path: 'src/f' + at + '.mjs', hash: 'h' + at })) },
  }
  writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [row] }, null, 2) + '\n')
  const registry = new Map()
  apply({
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) { return registry.get(name) },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000 })
  const board = registry.get('taskboard')

  const noted = board.note(dir, { id: 'TASK-1', text: 'delegating to BACKEND', chatId: 'chat-1' })
  assert.equal(noted.ok, true, JSON.stringify(noted))
  assert.deepEqual(Object.keys(noted).sort(), ['id', 'note', 'ok', 'revision', 'status', 'updatedAt'])
  assert.equal(noted.id, 'TASK-1')
  assert.equal(noted.revision, 8)
  assert.equal(noted.note, 'delegating to BACKEND')
  assert.equal('task' in noted, false, 'the answer must not carry the whole task')
  assert.ok(JSON.stringify(noted).length < 4096, 'one note answer stayed under 4 KB: ' + JSON.stringify(noted).length)

  // THE FULL ROW IS task_get's JOB, and it still has the history plus the new note.
  const full = board.get(dir, 'TASK-1')
  assert.ok(full.timeline.length > 1, 'the note reached the stored timeline')
  assert.equal(full.timeline.at(-1).text, 'delegating to BACKEND')
  assert.equal(full.baseline.files.length, 200, 'the baseline stays in the row')

  // TASK_BATCH READS value.revision: the compact answer must keep that field.
  const batch = board.applyMany(dir, [{ op: 'note', id: 'TASK-1', text: 'second note' }], 'orchestrator', 'chat-1')
  assert.equal(batch.ok, true, JSON.stringify(batch))
  assert.equal(batch.results[0].ok, true)
  assert.equal(batch.results[0].revision, 9, 'the batch row carries the new revision')
})
