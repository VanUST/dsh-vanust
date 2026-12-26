/*
PROOF: one close answers with every blocker and takes its own row's corrections
Behavior: a task that is level independent with no criteria, declares L1 over an L2 diff and owes
  a run returns ONE refusal whose findings name every blocker (CRITERIA_REQUIRED, class_mismatch,
  needs_result, needs_run), each with the action that clears it, and writes nothing; a close that
  carries changeClass: "L2" records it and closes in the same call; a close that carries criteria
  hands them to the independent case gate in that call, so the gate asks for coverage of AC-1
  instead of refusing with CRITERIA_REQUIRED; a declared class still lighter than the measured one
  is refused even when the criteria are supplied, because the findings do not turn a refusal into
  an acceptance; a batch applies each row's own correction and closes every corrected row in one
  call, while a row that is still wrong comes back with its findings and leaves the other rows'
  acceptances in place; a close may not lower the verification level.
Fails when: the close answers with its first blocker only; a supplied changeClass or criteria is
  ignored (the old task_update + second close chain returns); the corrected criteria are not the
  ones the case gate counts; a lighter class closes anyway; a batch drops the row's findings or
  closes a row whose correction is still wrong; a close lowers the level it is accepted against.
Production path: scripts/ledger/taskboard/service.mjs (closeOne, closeCorrections, closeBlocked,
  caseGateFinding, closeMany, beforeClose).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../../../scripts/ledger/taskboard/service.mjs'

const AT = '2026-01-05T00:00:00.000Z'

function harness(rows) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-close-one-call-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: rows }, null, 2) + '\n')
  const asked = []
  const registry = new Map()
  // The case gate of the real plugin: the level decides, and criteria coverage is counted over the
  // criteria the row will be written with. Kept here as the smallest stand-in for a library.
  registry.set('cases', {
    gateForTask(cwd, taskId, context) {
      asked.push({ taskId, context })
      if (context?.verification !== 'independent') return { ok: true, blockers: [] }
      const criteria = Array.isArray(context.criteria) ? context.criteria : []
      if (criteria.length === 0) return { ok: false, code: 'CRITERIA_REQUIRED', message: 'this task is level independent and states no criteria', coverage: [] }
      return {
        ok: false,
        code: 'CRITERIA_UNCOVERED',
        message: 'not every criterion is covered: ' + criteria.map((entry) => entry.id).join(', '),
        coverage: criteria.map((entry) => ({ id: entry.id, text: entry.text, covered: false, caseId: null })),
      }
    },
  })
  registry.set('changeClass', { classify: () => 'L2' })
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) { return registry.get(name) },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard'), asked, board: () => JSON.parse(readFileSync(join(dir, '.dsh', 'taskboard.json'), 'utf8')) }
}

const row = (id, over = {}) => ({
  id,
  revision: 1,
  title: id,
  status: 'review',
  role: 'BACKEND',
  preset: 'backend',
  chatId: 'chat-1',
  parentSessionId: 'sess-1',
  priority: 'normal',
  caseIds: [],
  childSessionIds: [],
  createdAt: AT,
  updatedAt: AT,
  ...over,
})

const closeArgs = { chatId: 'chat-1', parentSessionId: 'sess-1' }
const codes = (refusal) => (Array.isArray(refusal.findings) ? refusal.findings.map((entry) => entry.code) : [])

test('one close names every blocker at once and writes nothing', () => {
  const { dir, service, board } = harness([
    row('task-multi', { verification: 'independent', criteria: [], changeClass: 'L1', reqIds: ['REQ-1'] }),
  ])
  const closed = service.close(dir, { ...closeArgs, id: 'task-multi' })
  assert.equal(closed.ok, false, JSON.stringify(closed))
  assert.equal(closed.code, 'CRITERIA_REQUIRED', 'the first blocker keeps its own code')
  assert.deepEqual(codes(closed), ['CRITERIA_REQUIRED', 'class_mismatch', 'needs_result', 'needs_run'], JSON.stringify(closed.findings))
  for (const finding of closed.findings) {
    assert.equal(typeof finding.action, 'string', 'a blocker without an action is a dead end: ' + finding.code)
    assert.notEqual(finding.action.trim(), '', 'empty action for ' + finding.code)
  }
  assert.match(closed.findings[1].action, /changeClass: "L2"/)
  assert.match(closed.message, /class_mismatch|changeClass L1/)
  assert.equal(board().tasks[0].status, 'review', 'a refused close wrote the row')
})

test('a close records changeClass and closes in the same call', () => {
  const { dir, service, board } = harness([
    row('task-fix', { verification: 'proof', changeClass: 'L1', result: { summary: 'done', evidence: ['node x.mjs'] } }),
  ])
  const closed = service.close(dir, { ...closeArgs, id: 'task-fix', changeClass: 'L2' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.status, 'done')
  assert.equal(closed.task.changeClass, 'L2', 'the close did not record the declared class')
  assert.equal(board().tasks[0].changeClass, 'L2')
})

test('criteria supplied with the close are the ones the independent gate counts', () => {
  const { dir, service, asked } = harness([
    row('task-criteria', { verification: 'independent', criteria: [], changeClass: 'L2', result: { summary: 'done', evidence: ['node x.mjs'] } }),
  ])
  const closed = service.close(dir, { ...closeArgs, id: 'task-criteria', criteria: [{ id: 'AC-1', text: 'the product closes one task' }] })
  assert.equal(closed.ok, false)
  assert.equal(closed.code, 'CRITERIA_UNCOVERED', JSON.stringify(closed))
  assert.deepEqual(asked[0].context.criteria, [{ id: 'AC-1', text: 'the product closes one task' }], 'the gate did not see the supplied criteria')
  assert.deepEqual(closed.coverage.map((entry) => entry.id), ['AC-1'])
})

test('a class still lighter than the measured diff is refused beside the criteria blocker', () => {
  const { dir, service, board } = harness([
    row('task-lighter', { verification: 'independent', criteria: [], changeClass: 'L1', result: { summary: 'done', evidence: ['node x.mjs'] } }),
  ])
  const closed = service.close(dir, { ...closeArgs, id: 'task-lighter', changeClass: 'L1', criteria: [{ id: 'AC-1', text: 'x' }] })
  assert.equal(closed.ok, false)
  assert.ok(codes(closed).includes('class_mismatch'), JSON.stringify(closed.findings))
  assert.ok(codes(closed).includes('CRITERIA_UNCOVERED'), JSON.stringify(closed.findings))
  assert.equal(board().tasks[0].changeClass, 'L1', 'a refused close wrote the class')
  assert.deepEqual(board().tasks[0].criteria, [], 'a refused close wrote the criteria')
})

test('a close may not lower the verification level', () => {
  const { dir, service, asked, board } = harness([
    row('task-lower', { verification: 'independent', criteria: [{ id: 'AC-1', text: 'x' }], changeClass: 'L2', result: { summary: 'done', evidence: ['node x.mjs'] } }),
  ])
  const closed = service.close(dir, { ...closeArgs, id: 'task-lower', verification: 'case' })
  assert.equal(closed.ok, false)
  assert.ok(codes(closed).includes('verification_lowered'), JSON.stringify(closed.findings))
  assert.equal(asked[0].context.verification, 'independent', 'the gate judged the lowered level, not the recorded one')
  assert.equal(board().tasks[0].verification, 'independent')
})

test('a close records a raised verification level and closes with it', () => {
  const { dir, service, board } = harness([
    row('task-raise', { verification: 'proof', changeClass: 'L2', result: { summary: 'done', evidence: ['node x.mjs'] } }),
  ])
  const closed = service.close(dir, { ...closeArgs, id: 'task-raise', verification: 'case' })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.verification, 'case', 'the close dropped the raised level')
  assert.equal(board().tasks[0].verification, 'case')
})

test('a batch applies each row correction and closes every corrected row in one call', () => {
  const { dir, service, board } = harness([
    row('task-a', { verification: 'proof', changeClass: 'L1', result: { summary: 'done', evidence: ['node a.mjs'] } }),
    row('task-b', { verification: 'proof', changeClass: 'L2' }),
  ])
  const closed = service.closeMany(dir, {
    ...closeArgs,
    ids: ['task-a', 'task-b'],
    results: [
      { id: 'task-a', changeClass: 'L2' },
      { id: 'task-b', changeClass: 'L2', summary: 'done', evidence: ['node b.mjs'] },
    ],
  })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.closed, 2)
  const rows = board().tasks
  assert.equal(rows.find((entry) => entry.id === 'task-a').changeClass, 'L2')
  assert.equal(rows.find((entry) => entry.id === 'task-b').status, 'done')
})

test('a batch row whose correction is still wrong comes back with its findings and leaves the other row closed', () => {
  const { dir, service } = harness([
    row('task-good', { verification: 'proof', changeClass: 'L1', result: { summary: 'done', evidence: ['node a.mjs'] } }),
    row('task-bad', { verification: 'independent', criteria: [], changeClass: 'L1', result: { summary: 'done', evidence: ['node b.mjs'] } }),
  ])
  const closed = service.closeMany(dir, {
    ...closeArgs,
    ids: ['task-good', 'task-bad'],
    results: [
      { id: 'task-good', changeClass: 'L2' },
      { id: 'task-bad', changeClass: 'L1' },
    ],
  })
  assert.equal(closed.ok, false)
  const good = closed.results.find((entry) => entry.id === 'task-good')
  const bad = closed.results.find((entry) => entry.id === 'task-bad')
  assert.equal(good.ok, true, JSON.stringify(good))
  assert.equal(bad.ok, false, JSON.stringify(bad))
  assert.ok(Array.isArray(bad.findings), 'the refused batch row dropped its findings: ' + JSON.stringify(bad))
  assert.ok(bad.findings.some((entry) => entry.code === 'class_mismatch'), JSON.stringify(bad.findings))
  assert.ok(bad.findings.some((entry) => entry.code === 'CRITERIA_REQUIRED'), JSON.stringify(bad.findings))
})
