/*
PURPOSE   R-BUG-4 (B3): every board row change is journaled so a partially applied refusal
          cannot make the later close fail TASK_JOURNAL_MISMATCH; reconcile keeps the child's
          saved result when the child becomes blocked; an interrupted task_wait returns the last
          saved result after the row's result disappears.
INPUTS    Real taskboard createService on temporary boards, and waitForTask from the orchestrator.
OUTPUTS   exit 0 with ok true and coveredCriterionIds AC-1..AC-2; exit 1 names the failed step.
*/
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../plugins/taskboard/taskboard.mjs'
import { waitForTask } from '../../../plugins/orchestrator/lib/child-wait.mjs'
const HUMAN = { what: 'B3', why: 'B3 observe', status: 'открыто', fromYou: 'ничего' }
const logger = { warn() {}, info() {}, error() {} }
let failed = null; let step = 'start'; const dirs = []
try {
  step = 'journal-on-partial-refusal'
  const cwd = mkdtempSync(join(tmpdir(), 'h29-b3-')); dirs.push(cwd)
  const service = createService({ file: '.dsh/taskboard.json' }, logger, { rootOf: () => 'chat-1', childLiveness: (id) => id === 'S-VANISHED' ? 'gone' : 'alive' })
  const created = service.create(cwd, { human: HUMAN, title: 'B3 board', role: 'BACKEND', owner: { kind: 'agent', label: 'BACKEND', sessionId: 'S-1' }, reqId: '', chatId: 'chat-1' })
  const id = created.id
  service.update(cwd, { id, chatId: 'chat-1', patch: { status: 'active' } })
  const before = readFileSync(join(cwd, '.dsh', 'taskboard.events.ndjson'), 'utf8').trim().split('\n').length
  const refused = service.update(cwd, { id, chatId: 'chat-1', patch: { human: HUMAN, status: 'paused' } })
  const after = readFileSync(join(cwd, '.dsh', 'taskboard.events.ndjson'), 'utf8').trim().split('\n').length
  assert.equal(refused.ok, false, 'the human+use_pause update is refused: ' + JSON.stringify(refused))
  assert.equal(refused.code, 'use_pause', 'the refusal names use_pause')
  assert.ok(after > before, 'the partial write that the refusal leaves is journaled')
  const saved = service.update(cwd, { id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'done', evidence: ['probe'] } } })
  assert.equal(saved.ok, true, 'the later review write succeeds: ' + JSON.stringify(saved))
  const closed = service.close(cwd, { id, chatId: 'chat-1', parentSessionId: 'sess-1' })
  assert.equal(closed.ok, true, 'the close does not get TASK_JOURNAL_MISMATCH: ' + JSON.stringify(closed))

  step = 'reconcile-keeps-child-result'
  const cwd2 = mkdtempSync(join(tmpdir(), 'h29-b3-rec-')); dirs.push(cwd2)
  let live = 'alive'
  const service2 = createService({ file: '.dsh/taskboard.json' }, logger, { rootOf: () => 'chat-1', childLiveness: (id2) => id2 === 'S-VANISHED' ? live : 'alive' })
  const t2 = service2.create(cwd2, { human: HUMAN, title: 'B3 reconcile', role: 'BACKEND', owner: { kind: 'agent', label: 'BACKEND', sessionId: 'S-1' }, chatId: 'chat-1' })
  service2.linkChild(cwd2, { id: t2.id, sessionId: 'S-VANISHED', label: 'TESTER', role: 'TESTER', chatId: 'chat-1' })
  service2.saveOutcome(cwd2, { id: t2.id, resultSummary: 'работа TESTER сохранена', status: 'active' })
  live = 'gone'
  service2.list(cwd2, { chatId: 'chat-1' })
  const blocked = service2.get(cwd2, t2.id)
  assert.equal(blocked.status, 'blocked', 'the vanished child row becomes blocked: ' + JSON.stringify(blocked.status))
  assert.equal(blocked.result?.summary, 'работа TESTER сохранена', 'reconcile keeps the saved child result')

  step = 'interrupted-wait-returns-saved-result'
  const controller = new AbortController()
  let row = { id: 'T', status: 'active', resultSummary: 'сохранённый результат', childSessionIds: ['C'], children: [{ sessionId: 'C', status: 'active' }] }
  const pending = waitForTask({ get: () => row, taskId: 'T', timeoutMs: 5000, pollMs: 20, signal: controller.signal, save: async () => {} })
  setTimeout(() => { row = { ...row, resultSummary: undefined } }, 30)
  setTimeout(() => controller.abort(), 70)
  const waited = await pending
  assert.equal(waited.interrupted, true, 'the wait is interrupted')
  assert.equal(waited.result, 'сохранённый результат', 'the interrupted wait returns the last saved result')
  assert.equal(waited.status, 'active', 'the saved state survives')
  console.log(JSON.stringify({ ok: true, check: 'h29-b3', journalGrew: after - before, reconcile: 'blocked keeps result', interrupted: 'keeps result' }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h29-b3', failedAt: step, message: e instanceof Error ? e.message.slice(0, 900) : String(e) })) } finally { for (const d of dirs) rmSync(d, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
