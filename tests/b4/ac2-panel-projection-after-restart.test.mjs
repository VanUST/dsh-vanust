/*
PROOF: the panel projection is rebuilt on every confirmed write and on load
Behavior: on a throwaway workspace the real service confirms five rows; after each write .dsh/taskboard.rows.json holds all rows, and a fresh service on the same workspace serves the same rows. Old contract: the projection lagged behind a timer window (C1); the current journal store rebuilds it on every write.
Fails when: .dsh/taskboard.rows.json misses a confirmed row after a write or after a restart.
Production path: scripts/ledger/taskboard/lib/store.mjs (journal) and taskboard.mjs (rows projection).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../scripts/ledger/taskboard/service.mjs'

const QUIET = { warn() {}, info() {} }

test('AC-2: after a restart the panel projection holds every journal row', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'b4-panel-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const config = { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, 'links.json'), maxTasks: 0 }
  const service = createService(config, QUIET)
  for (let i = 0; i < 5; i += 1) {
    const made = service.create(dir, { title: 'row ' + i, role: 'BACKEND', chatId: 'chat-1' })
    assert.equal(typeof made.id, 'string', JSON.stringify(made))
    const rows = JSON.parse(readFileSync(join(dir, '.dsh', 'taskboard.rows.json'), 'utf8'))
    assert.equal(rows.tasks.length, i + 1, 'the projection misses rows after a confirmed write')
  }
  const restarted = createService(config, QUIET)
  const listed = restarted.list(dir)
  assert.equal(listed.length, 5, 'the restarted service lists different rows')
  const rows = JSON.parse(readFileSync(join(dir, '.dsh', 'taskboard.rows.json'), 'utf8'))
  assert.equal(rows.tasks.length, 5, 'a restart did not rebuild the projection')
})
