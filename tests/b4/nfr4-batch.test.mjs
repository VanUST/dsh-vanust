/*
PROOF: one run covers NFR-4 — the C1 loss does not reproduce, a restart keeps open rows and does
not resurrect closed ones, and two concurrent writers lose no acknowledged row
Behavior: on a one-time copy of the product tree, run the two C1 reproducers (the export that stops
  at 512 KiB and the panel projection killed inside its window), then restart a board and check
  that open rows survive while a closed row stays closed, then run the C1 held crash/concurrency
  probe over two writers. The summary names NFR-4's criteria AC-1..AC-3.
Fails when: any C1 reproduction still prints REPRODUCED, a restart drops an open row or resurrects
  a closed one, or two concurrent writers lose an acknowledged row.
Production path: plugins/taskboard/taskboard.mjs (board write, export, projection, lock, restore)
  and plugins/taskboard/lib/store.mjs (journal), driven by reports/c1/repro-export-loss.mjs,
  repro-panel-projection.mjs and held-crash-concurrency.mjs.
*/

import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boardWorkspace, jsonOf, kitCopy, runRepro } from './harness.mjs'

const QUIET = { warn() {}, info() {}, error() {} }
const serviceAt = async (kit, dir) => {
  const { createService } = await import(pathToFileURL(join(kit, 'plugins', 'taskboard', 'taskboard.mjs')).href)
  return createService({ file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, 'links.json'), maxTasks: 0 }, QUIET)
}

test('NFR-4: the C1 loss does not reproduce, a restart restores open rows only, concurrent writers lose nothing', async (t) => {
  const kit = kitCopy(t)
  const results = []

  // AC-1, C1 scenario (derived files of a confirmed row after the interruption).
  const panelDir = boardWorkspace(t, 'nfr4-panel-')
  const panelRun = runRepro(kit, 'repro-panel-projection.mjs', panelDir)
  const panel = jsonOf(panelRun.stdout)
  results.push({ check: 'C1 panel projection', stdout: panelRun.stdout })
  assert.doesNotMatch(panelRun.stdout, /REPRODUCED: the panel projection misses confirmed rows/, 'the C1 panel loss still reproduces')
  assert.match(panelRun.stdout, /NOT REPRODUCED/, 'the panel reproducer must report NOT REPRODUCED')
  assert.equal(panel.atKill.rowsFileRows, panel.journalRows, 'the projection misses confirmed rows at the kill')
  assert.equal(panel.afterRestart.rowsFileRows, panel.journalRows, 'the projection is short after the restart')

  const exportDir = boardWorkspace(t, 'nfr4-export-')
  const exportRun = runRepro(kit, 'repro-export-loss.mjs', exportDir)
  const exportOut = jsonOf(exportRun.stdout)
  results.push({ check: 'C1 export', stdout: exportRun.stdout })
  assert.doesNotMatch(exportRun.stdout, /REPRODUCED: the confirmed row is missing/, 'the C1 export loss still reproduces')
  assert.equal(exportOut.victimInExport, true, 'the confirmed row is missing from the export')
  assert.equal(exportOut.gateExitCode, 0, `the case gate still refuses the export: ${exportOut.gateStderr}`)

  // AC-2: a restart restores open rows and does not resurrect a closed one.
  const restoreDir = boardWorkspace(t, 'nfr4-restore-')
  const first = await serviceAt(kit, restoreDir)
  const openA = first.create(restoreDir, { title: 'open-a', role: 'BACKEND', chatId: 'chat-1' })
  assert.equal(typeof openA.id, 'string', JSON.stringify(openA))
  const doneB = first.create(restoreDir, { title: 'done-b', role: 'BACKEND', chatId: 'chat-1' })
  assert.equal(typeof doneB.id, 'string', JSON.stringify(doneB))
  const toReview = first.update(restoreDir, { id: doneB.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'accepted', evidence: ['node --test'] } } })
  assert.equal(toReview.ok, true, JSON.stringify(toReview))
  const closed = first.close(restoreDir, { id: doneB.id, chatId: 'chat-1', parentSessionId: 'root', result: { summary: 'accepted', evidence: ['node --test'] } })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  const openC = first.create(restoreDir, { title: 'open-c', role: 'BACKEND', chatId: 'chat-1' })
  assert.equal(typeof openC.id, 'string', JSON.stringify(openC))

  const restarted = await serviceAt(kit, restoreDir)
  const listed = restarted.list(restoreDir)
  const byId = new Map(listed.map((row) => [row.id, row]))
  assert.equal(byId.get(openA.id)?.status, 'open', 'a restart lost the first open row')
  assert.equal(byId.get(openC.id)?.status, 'open', 'a restart lost the second open row')
  assert.equal(byId.get(doneB.id)?.status, 'done', 'a restart resurrected or dropped the closed row')
  results.push({ check: 'restart', rows: listed.map((row) => ({ id: row.id, status: row.status })) })

  // AC-3: two concurrent writers plus kill -9 windows keep every acknowledged row.
  const held = spawnSync(process.execPath, [join(kit, 'reports', 'c1', 'held-crash-concurrency.mjs'), '--kit', kit, '--count', '40'], {
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 16 * 1024 * 1024,
  })
  results.push({ check: 'concurrent writers', exit: held.status, stdout: (held.stdout ?? '').slice(-4000) })
  assert.equal(held.status, 0, `the C1 held probe found a lost row: ${(held.stdout ?? '').slice(-3000)}`)
  assert.match(held.stdout ?? '', /HELD: no acknowledged row was lost from the journal/)

  const summary = {
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    metrics: { criteriaCovered: 3, checks: results.length },
    checks: results.map((entry) => ({ check: entry.check })),
  }
  if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
    writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)
  }
  if (typeof process.env.CASE_ARTIFACTS === 'string' && process.env.CASE_ARTIFACTS !== '') {
    mkdirSync(process.env.CASE_ARTIFACTS, { recursive: true })
    writeFileSync(join(process.env.CASE_ARTIFACTS, 'nfr4-batch.json'), `${JSON.stringify({ ...summary, results }, null, 2)}\n`)
  }
})
