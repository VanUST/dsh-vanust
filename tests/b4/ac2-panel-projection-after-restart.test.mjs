/*
PROOF: the panel projection is rebuilt from the journal on load and after every confirmed write
Behavior: on a one-time copy of the product tree, a separate writer process creates five rows and
  is SIGKILLed inside what used to be the 2 s projection window. The journal is read back, the
  projection is read immediately after the kill and again after a fresh service opens the same
  workspace. The projection must hold the journal's rows at the kill and after the restart: no
  timer window in which a confirmed row is missing, and no need for a later write to catch up.
Fails when: `.dsh/taskboard.rows.json` has fewer rows than the journal at the kill, a restart does
  not rebuild it from the journal, or the restarted service serves a different number of rows.
Production path: plugins/taskboard/taskboard.mjs (ROWS_WINDOW_MS, scheduleRows, writeRowsNow,
  load/restore path) with the journal in plugins/taskboard/lib/store.mjs.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boardWorkspace, jsonOf, kitCopy, runRepro } from './harness.mjs'

test('AC-2: after a killed writer and a restart the panel projection holds the journal\'s rows', (t) => {
  const kit = kitCopy(t)
  const dir = boardWorkspace(t, 'b4-panel-')
  const run = runRepro(kit, 'repro-panel-projection.mjs', dir)
  const out = jsonOf(run.stdout)

  assert.equal(out.journalRows, 5, 'the five acknowledged rows are confirmed in the journal')
  assert.equal(out.restartedListRows, out.journalRows, 'the restarted service lists the same rows as the journal')
  assert.equal(out.atKill.rowsFileRows, out.journalRows, `the projection already misses rows at the kill (projection ${out.atKill.rowsFileRows}, journal ${out.journalRows}); there is still a timer window`)
  assert.equal(out.afterRestart.rowsFileRows, out.journalRows, `a restart did not rebuild the projection (projection ${out.afterRestart.rowsFileRows}, journal ${out.journalRows})`)
})
