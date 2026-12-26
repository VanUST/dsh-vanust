/*
PROOF: a confirmed row reaches the board export whatever its size
Behavior: on a throwaway workspace the real taskboard service creates rows until the export passes 512 KiB, then one more confirmed row; the last row is in .dsh/taskboard.json and the export holds every row the service lists. Old contract: the export used to stop updating past 512 KiB (C1); the current journal store rebuilds it on every confirmed write.
Fails when: the export stops updating past 512 KiB, so a confirmed row is missing from the file the panel and gate read.
Production path: scripts/ledger/taskboard/lib/store.mjs and taskboard.mjs (export and journal).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService, readBoard } from '../../scripts/ledger/taskboard/service.mjs'

const QUIET = { warn() {}, info() {} }
const EXPORT_LIMIT = 512 * 1024

test('AC-1: a confirmed row created after the export passes 512 KiB is in the export', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'b4-export-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const service = createService({ file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, 'links.json'), maxTasks: 0 }, QUIET)
  const exportPath = join(dir, '.dsh', 'taskboard.json')
  for (let at = 0; at < 400 && (!existsSync(exportPath) || statSync(exportPath).size <= EXPORT_LIMIT); at += 1) {
    const made = service.create(dir, { title: 'large ' + at, objective: 'x'.repeat(4000), role: 'BACKEND', chatId: 'chat-1' })
    assert.equal(typeof made.id, 'string', JSON.stringify(made))
  }
  assert.ok(statSync(exportPath).size > EXPORT_LIMIT, 'the fixture must cross the 512 KiB export limit')
  const victim = service.create(dir, { title: 'victim', objective: 'confirmed after the limit', role: 'BACKEND', chatId: 'chat-1' })
  assert.equal(typeof victim.id, 'string', JSON.stringify(victim))
  const exported = readBoard(exportPath)
  assert.equal(exported.tasks.some((row) => row.id === victim.id), true, 'the confirmed row is missing from .dsh/taskboard.json')
  assert.equal(exported.tasks.length, service.list(dir).length, 'the export holds every confirmed row')
})
