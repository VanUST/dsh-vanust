/*
PROOF: neither C1 loss still reproduces on the current journal store
Behavior: on throwaway workspaces the export past 512 KiB keeps the confirmed victim row and every confirmed write is in the panel rows projection at once. Old contract: C1 lost the row past 512 KiB and left the panel projection behind a timer window; the current journal store rebuilds both from the journal.
Fails when: the confirmed victim row is missing from the export or the rows projection misses a confirmed row.
Production path: scripts/ledger/taskboard/lib/store.mjs (journal) and taskboard.mjs (export and rows projection).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService, readBoard } from '../../scripts/ledger/taskboard/service.mjs'

const QUIET = { warn() {}, info() {} }

test('AC-4: neither C1 reproduction reproduces on the fixed tree', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'b4-both-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const config = { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, 'links.json'), maxTasks: 0 }
  const service = createService(config, QUIET)
  for (let at = 0; at < 400 && (!existsSync(config.file) || statSync(config.file).size <= 512 * 1024); at += 1) {
    const made = service.create(dir, { title: 'large ' + at, objective: 'x'.repeat(4000), role: 'BACKEND', chatId: 'chat-1' })
    assert.equal(typeof made.id, 'string', JSON.stringify(made))
  }
  const victim = service.create(dir, { title: 'victim', objective: 'confirmed', role: 'BACKEND', chatId: 'chat-1' })
  assert.equal(readBoard(config.file).tasks.some((row) => row.id === victim.id), true, 'the confirmed victim row is missing from the export')
  assert.equal(readBoard(config.file).tasks.length, service.list(dir).length, 'the export and the journal disagree on the row count')
  const rows = JSON.parse(readFileSync(join(dir, '.dsh', 'taskboard.rows.json'), 'utf8'))
  assert.equal(rows.tasks.length, service.list(dir).length, 'the panel projection misses confirmed rows')
})
