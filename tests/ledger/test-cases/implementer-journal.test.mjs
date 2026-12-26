/*
PROOF: case_gate names the implementer of a closed task whose board row is gone
Behavior: the implementer preset is read from the board row first; when the row is absent, the
  journal record state/task/<id>.md is used, matched by file name or by its boardId frontmatter.
  A case question derives the task from the case's linkedTaskId; an unknown task id stays
  IMPLEMENTER_UNKNOWN (fail closed).
Fails when: a closed task with a journal record is IMPLEMENTER_UNKNOWN, or an unknown task id
  resolves to a preset.
Production path: scripts/ledger/test-cases/lib/acceptance.mjs (gateRows, acceptanceOf,
  journalTaskPreset).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gateRows } from '../../../scripts/ledger/test-cases/lib/acceptance.mjs'

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'implementer-journal-'))
  mkdirSync(join(root, 'docs', 'cases'), { recursive: true })
  mkdirSync(join(root, 'state', 'task'), { recursive: true })
  writeFileSync(join(root, 'state', 'task', 'TASK-1.md'), [
    '---',
    'id: TASK-1',
    'kind: task',
    'status: done',
    'boardId: task-board-1',
    'role: BACKEND',
    'preset: backend',
    '---',
    '',
    'Closed task body.',
    '',
  ].join('\n'))
  return root
}

function record(linkedTaskId) {
  return {
    id: 'case-journal',
    status: 'verified',
    automated: true,
    purpose: 'acceptance',
    linkedTaskId,
    authorPreset: 'orchestrator',
    lastVerified: { at: '2026-12-08T00:00:00.000Z', source: 'runner', runId: 'run-1', runBy: { preset: 'reviewer' } },
    runs: [{ runId: 'run-1', mode: 'green', exitCode: 0, passed: true }],
  }
}

test('a closed task whose board row is gone names its implementer from state/task', () => {
  const root = fixture()
  const dir = join(root, 'docs', 'cases')
  const rows = [{ id: 'case-journal', record: record('task-board-1') }]
  const byCase = gateRows(rows, { workspace: root, dir, id: 'case-journal' })
  assert.equal(byCase.implementerPreset, 'backend', JSON.stringify(byCase.evidence))
  assert.equal(byCase.evidence[0].reasons.includes('IMPLEMENTER_UNKNOWN'), false, JSON.stringify(byCase.evidence[0].reasons))
  const byBoardId = gateRows(rows, { workspace: root, dir, taskId: 'task-board-1' })
  assert.equal(byBoardId.implementerPreset, 'backend', JSON.stringify(byBoardId.blockers))
  const byJournalId = gateRows(rows, { workspace: root, dir, taskId: 'TASK-1' })
  assert.equal(byJournalId.implementerPreset, 'backend', JSON.stringify(byJournalId.blockers))
})

test('an unknown task id stays IMPLEMENTER_UNKNOWN', () => {
  const root = fixture()
  const dir = join(root, 'docs', 'cases')
  const rows = [{ id: 'case-journal', record: record('task-nope') }]
  const result = gateRows(rows, { workspace: root, dir, id: 'case-journal' })
  assert.equal(result.implementerPreset, undefined)
  assert.ok(result.evidence[0].reasons.includes('IMPLEMENTER_UNKNOWN'), JSON.stringify(result.evidence[0].reasons))
})
