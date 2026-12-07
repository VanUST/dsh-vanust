/*
PROOF: both C1 reproductions stop reproducing on a one-time copy of the fixed product
Behavior: on one copy of the product tree, the two C1 reproducers are run on separate throwaway
  boards: the export one (victim row missing after the export passes 512 KiB) and the panel one
  (projection short of the journal after a killed writer and a restart). Both must print
  NOT REPRODUCED; the export must hold the victim and the gate must answer green, and the
  projection must equal the journal both at the kill and after the restart.
Fails when: either reproduction still reports REPRODUCED, the victim stays out of the export, or
  the projection stays short of the journal.
Production path: plugins/taskboard/taskboard.mjs (board write, export, rows projection) with
  reports/c1/repro-export-loss.mjs and reports/c1/repro-panel-projection.mjs.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boardWorkspace, jsonOf, kitCopy, runRepro } from './harness.mjs'

test('AC-4: neither C1 reproduction reproduces on the fixed tree', (t) => {
  const kit = kitCopy(t)

  const exportDir = boardWorkspace(t, 'b4-both-export-')
  const exportRun = runRepro(kit, 'repro-export-loss.mjs', exportDir)
  const exportOut = jsonOf(exportRun.stdout)
  assert.doesNotMatch(exportRun.stdout, /REPRODUCED: the confirmed row is missing/, 'the export reproduction still reports REPRODUCED')
  assert.match(exportRun.stdout, /NOT REPRODUCED/, 'the export reproducer must report NOT REPRODUCED')
  assert.equal(exportOut.victimInExport, true, 'the confirmed victim row is still missing from the export')
  assert.equal(exportOut.exportRows, exportOut.journalRows, 'the export and the journal disagree on the row count')
  assert.equal(exportOut.gateExitCode, 0, `the case gate still refuses the export: exit ${exportOut.gateExitCode}: ${exportOut.gateStderr}`)

  const panelDir = boardWorkspace(t, 'b4-both-panel-')
  const panelRun = runRepro(kit, 'repro-panel-projection.mjs', panelDir)
  const panelOut = jsonOf(panelRun.stdout)
  assert.doesNotMatch(panelRun.stdout, /REPRODUCED: the panel projection misses confirmed rows/, 'the projection reproduction still reports REPRODUCED')
  assert.match(panelRun.stdout, /NOT REPRODUCED/, 'the projection reproducer must report NOT REPRODUCED')
  assert.equal(panelOut.atKill.rowsFileRows, panelOut.journalRows, 'the projection misses rows at the kill')
  assert.equal(panelOut.afterRestart.rowsFileRows, panelOut.journalRows, 'the projection is still short after the restart')
})
