/*
PROOF: a lock left by a killed writer does not block the next writer for ten seconds
Behavior: on a one-time copy of the product tree, a real writer process holds the board lock and
  is SIGKILLed, leaving `<board>.lock` behind with a dead owner. A fresh writer is then started
  through the plugin's default lock settings: it must land its row, must not throw the
  ten-second timeout, and must not leave the dead owner's lock behind.
Fails when: the new writer waits the 10 000 ms lock timeout and exits non-zero, takes longer than
  the dead-owner takeover, or leaves the stale lock in place after a successful write.
Production path: plugins/taskboard/taskboard.mjs (withBoardLock, LOCK_WAIT_MS, LOCK_STALE_MS and
  the dead-owner takeover), driven by reports/c1/flood-writer.mjs and one-write.mjs.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { boardWorkspace, jsonOf, killWriterHoldingLock, kitCopy, lockPath, oneWrite } from './harness.mjs'

// The defect waits the full LOCK_WAIT_MS (10 000 ms) and throws. A dead-owner takeover is a
// liveness check, not a clock: the bound is far below the defect and far above a slow runner.
const TAKEOVER_BUDGET_MS = 5000

test('AC-3: a writer after a killed lock holder lands immediately instead of waiting 10 seconds', async (t) => {
  const kit = kitCopy(t)
  const dir = boardWorkspace(t, 'b4-lock-')
  const reproduced = await killWriterHoldingLock(kit, dir, t)
  assert.equal(reproduced, true, 'the fixture must leave a lock held by a killed writer')
  assert.equal(existsSync(lockPath(dir)), true, 'the dead owner left the lock behind')

  const write = oneWrite(kit, dir)
  assert.equal(write.status, 0, `a new writer must not fail on the dead owner's lock: ${write.stderr.trim()}`)
  assert.ok(write.elapsedMs < TAKEOVER_BUDGET_MS, `a new writer waited ${write.elapsedMs} ms for a dead owner's lock (the defect waits 10 000 ms)`)
  assert.equal(existsSync(lockPath(dir)), false, 'the dead owner\'s lock is still on disk after a successful write')

  const landed = jsonOf(write.stdout)
  assert.equal(landed.ok, true, 'the new writer reports a confirmed row')
  assert.equal(typeof landed.id, 'string')

  const { readBoard } = await import(pathToFileURL(join(kit, 'plugins', 'taskboard', 'taskboard.mjs')).href)
  const board = readBoard(join(dir, '.dsh', 'taskboard.json'))
  assert.equal(board.tasks.some((row) => row.id === landed.id), true, 'the row the new writer acknowledged is in the journal')
})
