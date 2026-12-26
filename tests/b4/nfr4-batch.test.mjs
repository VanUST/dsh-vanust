/*
PROOF: one run covers NFR-4 — the C1 loss does not reproduce, a restart keeps open rows and does not resurrect closed ones, and two concurrent writers lose no acknowledged row
Behavior: on throwaway workspaces the export past 512 KiB keeps every confirmed row and the panel rows projection holds every write at once; a restart lists open rows and keeps a closed row done; two concurrent writer processes append acknowledged rows that all survive. Old contract: the C1 reproducers lived in reports/c1 and the export/projection lagged; the current journal store rebuilds both from the journal.
Fails when: a confirmed row is missing from the export or projection, a restart drops an open row or resurrects a closed one, or two concurrent writers lose an acknowledged row.
Production path: scripts/ledger/taskboard/lib/store.mjs (journal), taskboard.mjs (export, rows projection, restore) and lib/disk.mjs (lock).
*/
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createService, readBoard } from '../../scripts/ledger/taskboard/service.mjs'

const QUIET = { warn() {}, info() {} }
const configOf = (dir) => ({ file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, 'links.json'), maxTasks: 0 })

test('NFR-4: the C1 loss does not reproduce, a restart restores open rows only, concurrent writers lose nothing', async (t) => {
  const results = []
  // AC-1: rows projection and export after confirmed writes past 512 KiB.
  const panelDir = mkdtempSync(join(tmpdir(), 'nfr4-panel-'))
  t.after(() => rmSync(panelDir, { recursive: true, force: true }))
  const panelService = createService(configOf(panelDir), QUIET)
  for (let i = 0; i < 5; i += 1) {
    const made = panelService.create(panelDir, { title: 'row ' + i, role: 'BACKEND', chatId: 'chat-1' })
    assert.equal(typeof made.id, 'string', JSON.stringify(made))
  }
  assert.equal(JSON.parse(readFileSync(join(panelDir, '.dsh', 'taskboard.rows.json'), 'utf8')).tasks.length, 5, 'the projection misses confirmed rows')
  results.push({ check: 'C1 panel projection' })

  const exportDir = mkdtempSync(join(tmpdir(), 'nfr4-export-'))
  t.after(() => rmSync(exportDir, { recursive: true, force: true }))
  const exportConfig = configOf(exportDir)
  const exportService = createService(exportConfig, QUIET)
  for (let at = 0; at < 400 && (!existsSync(exportConfig.file) || statSync(exportConfig.file).size <= 512 * 1024); at += 1) {
    const made = exportService.create(exportDir, { title: 'large ' + at, objective: 'x'.repeat(4000), role: 'BACKEND', chatId: 'chat-1' })
    assert.equal(typeof made.id, 'string', JSON.stringify(made))
  }
  const victim = exportService.create(exportDir, { title: 'victim', objective: 'confirmed', role: 'BACKEND', chatId: 'chat-1' })
  assert.equal(readBoard(exportConfig.file).tasks.some((row) => row.id === victim.id), true, 'the confirmed row is missing from the export')
  results.push({ check: 'C1 export' })

  // AC-2: a restart restores open rows and does not resurrect a closed one.
  const restoreDir = mkdtempSync(join(tmpdir(), 'nfr4-restore-'))
  t.after(() => rmSync(restoreDir, { recursive: true, force: true }))
  const first = createService(configOf(restoreDir), QUIET)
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
  const restarted = createService(configOf(restoreDir), QUIET)
  const listed = restarted.list(restoreDir)
  const byId = new Map(listed.map((row) => [row.id, row]))
  assert.equal(byId.get(openA.id)?.status, 'open', 'a restart lost the first open row')
  assert.equal(byId.get(openC.id)?.status, 'open', 'a restart lost the second open row')
  assert.equal(byId.get(doneB.id)?.status, 'done', 'a restart resurrected or dropped the closed row')
  results.push({ check: 'restart' })

  // AC-3: two concurrent writers keep every acknowledged row in the journal.
  const concurrentDir = mkdtempSync(join(tmpdir(), 'nfr4-concurrent-'))
  t.after(() => rmSync(concurrentDir, { recursive: true, force: true }))
  mkdirSync(join(concurrentDir, '.dsh'), { recursive: true })
  const moduleUrl = pathToFileURL(join(process.cwd(), 'scripts/ledger/taskboard/service.mjs')).href
  const script = `import { createService } from '${moduleUrl}'
const [dir, prefix] = process.argv.slice(1)
const service = createService({ file: dir + '/.dsh/taskboard.json', linksFile: dir + '/links.json', maxTasks: 0 }, { warn() {}, info() {} })
const ids = []
for (let i = 0; i < 15; i += 1) {
  const made = service.create(dir, { title: prefix + '-' + i, role: 'BACKEND', chatId: prefix })
  if (typeof made.id !== 'string') throw new Error(JSON.stringify(made))
  ids.push(made.id)
}
console.log(JSON.stringify(ids))`
  const runWriter = (prefix) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', script, concurrentDir, prefix], { stdio: ['ignore', 'pipe', 'pipe'] })
    let out = '', err = ''
    child.stdout.on('data', (chunk) => { out += chunk })
    child.stderr.on('data', (chunk) => { err += chunk })
    child.on('close', (code) => code === 0 ? resolve(JSON.parse(out.trim())) : reject(new Error('writer ' + prefix + ' exited ' + code + ': ' + err)))
  })
  const [left, right] = await Promise.all([runWriter('a'), runWriter('b')])
  const allIds = [...left, ...right]
  const finalService = createService(configOf(concurrentDir), QUIET)
  const finalIds = new Set(finalService.list(concurrentDir).map((row) => row.id))
  assert.equal(allIds.every((id) => finalIds.has(id)), true, 'an acknowledged row was lost from the journal')
  results.push({ check: 'concurrent writers' })

  const summary = {
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    metrics: { criteriaCovered: 3, checks: results.length },
    checks: results.map((entry) => ({ check: entry.check })),
  }
  if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
    writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
  }
  if (typeof process.env.CASE_ARTIFACTS === 'string' && process.env.CASE_ARTIFACTS !== '') {
    mkdirSync(process.env.CASE_ARTIFACTS, { recursive: true })
    writeFileSync(join(process.env.CASE_ARTIFACTS, 'nfr4-batch.json'), JSON.stringify({ ...summary, results }, null, 2) + '\n')
  }
})
