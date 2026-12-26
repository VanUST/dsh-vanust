/*
PROOF: a lock left by a killed writer does not block the next writer for ten seconds
Behavior: on a throwaway workspace a dead-owner lock (owner pid no longer exists on this host) is left behind; a real create lands immediately, removes the lock and keeps its row. Old contract: the writer waited the 10 s LOCK_WAIT_MS and threw (C1); the current lock takes over a provably dead owner at once.
Fails when: the new writer waits the timeout, fails, or leaves the stale lock in place.
Production path: scripts/ledger/taskboard/lib/disk.mjs (withBoardLock, dead-owner takeover) and taskboard.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { hostname, tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService, readBoard } from '../../scripts/ledger/taskboard/service.mjs'

const QUIET = { warn() {}, info() {} }
const TAKEOVER_BUDGET_MS = 5000

test('AC-3: a writer after a killed lock holder lands immediately instead of waiting 10 seconds', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'b4-lock-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const lock = join(dir, '.dsh', 'taskboard.json.lock')
  mkdirSync(lock, { recursive: true })
  writeFileSync(join(lock, 'owner.json'), JSON.stringify({ pid: 2147483647, host: hostname(), at: new Date().toISOString() }))
  const config = { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, 'links.json'), maxTasks: 0 }
  const service = createService(config, QUIET)
  const started = Date.now()
  const made = service.create(dir, { title: 'after crash', role: 'BACKEND', chatId: 'chat-1' })
  const elapsedMs = Date.now() - started
  assert.equal(typeof made.id, 'string', JSON.stringify(made))
  assert.ok(elapsedMs < TAKEOVER_BUDGET_MS, 'a new writer waited ' + elapsedMs + ' ms for a dead owner lock')
  assert.equal(existsSync(lock), false, 'the dead owner lock is still on disk after a successful write')
  assert.equal(readBoard(config.file).tasks.some((row) => row.id === made.id), true, 'the acknowledged row is not in the journal')
})
