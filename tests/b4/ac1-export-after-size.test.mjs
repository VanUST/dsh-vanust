/*
PROOF: a confirmed row reaches the board export whatever its size, and the case gate reads it
Behavior: on a one-time copy of the product tree, the C1 export reproducer creates five rows of
  the largest shape the schema accepts (the export passes 512 KiB), then creates a sixth,
  confirmed row and asks the real case-gate CLI for it. The sixth row must be in
  `.dsh/taskboard.json` (not only in the journal), the export and the journal must hold the same
  rows, and the gate must answer green instead of TASKBOARD_UNREADABLE.
Fails when: the export stops updating past 512 KiB, so a confirmed row is missing from the file
  the gate and the panel call the board; the export revision lags the journal; the gate refuses
  the row with TASKBOARD_UNREADABLE.
Production path: plugins/taskboard/taskboard.mjs (EXPORT_LIVE_LIMIT, writeExport on the board
  write) and plugins/test-cases/bin/cases.mjs (readTaskRow reads `.dsh/taskboard.json`).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boardWorkspace, jsonOf, kitCopy, runRepro } from './harness.mjs'

const EXPORT_LIMIT = 512 * 1024

test('AC-1: a confirmed row created after the export passes 512 KiB is in the export and the case gate sees it', (t) => {
  const kit = kitCopy(t)
  const dir = boardWorkspace(t, 'b4-export-')
  const run = runRepro(kit, 'repro-export-loss.mjs', dir)
  const out = jsonOf(run.stdout)

  assert.ok(out.exportBytesBeforeVictim > EXPORT_LIMIT, `the fixture must cross the 512 KiB export limit, got ${out.exportBytesBeforeVictim} bytes`)
  assert.equal(out.victimInJournal, true, 'the sixth row is confirmed in the journal')
  assert.equal(out.victimInExport, true, `the confirmed row is missing from .dsh/taskboard.json (export ${out.exportRows} rows, journal ${out.journalRows})`)
  assert.equal(out.exportRows, out.journalRows, 'the export holds every confirmed row')
  assert.equal(out.exportRevision, out.journalRevision, 'the export is rebuilt from the journal, not left behind')
  assert.equal(out.gateExitCode, 0, `the case gate must read the full board, got exit ${out.gateExitCode}: ${out.gateStderr}`)
  assert.doesNotMatch(out.gateStderr, /TASKBOARD_UNREADABLE/, 'the gate must not refuse a row that is in the journal')
})
