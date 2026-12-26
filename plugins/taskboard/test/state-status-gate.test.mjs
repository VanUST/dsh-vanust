/*
PROOF: a TASK status cannot move through the state command around the board's close checks
Behavior: /state {"op":"edit", ..., patch:{status:"done"}} on a TASK is refused with the board's
  own reason - needs_review when the row is not in review, needs_result without a result summary,
  needs_evidence without one evidence item - and with task_status_board_only once the row would
  pass, because the board is the one place a TASK transition happens; the state file keeps its
  status. The legal path is unchanged: task_close on a reviewed row with a result and evidence
  closes it as done.
Fails when: the state command accepts a TASK status the board's close would refuse.
Production path: plugins/project-state/index.mjs (the /state command) calling the taskboard's
  closeRefusal, the same rule closeOne uses.
*/

import { test } from 'node:test'

const HUMAN_FIXTURE = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply as applyState } from '../../project-state/index.mjs'
import { apply as applyBoard } from '../taskboard.mjs'

const clock = () => '2026-01-06T00:00:00.000Z'
/** The harness's negative control: with the variable set, the state close must fail. */
const NEGATIVE_CONTROL = process.env.CASE_NEGATIVE_CONTROL

/** Both plugins over one disposable workspace, sharing the service registry and the command. */
async function harness() {
  const cwd = await mkdtemp(join(tmpdir(), 'state-task-gate-'))
  const registry = new Map()
  const commands = new Map()
  const ctx = {
    logger: { warn() {}, info() {}, error() {} },
    provide(name, service) { registry.set(name, service); return () => {} },
    effect(fn) { const disposer = fn(); return typeof disposer === 'function' ? disposer : () => {} },
    on() {},
    get(name) { return registry.get(name) },
    tools: { register() { return () => {} } },
    commands: { register(definition) { commands.set(definition.name, definition) } },
  }
  applyState(ctx, { now: clock })
  applyBoard(ctx, { file: '.dsh/taskboard.json', linksFile: join(cwd, 'links.json'), lockWaitMs: 1000 })
  const state = registry.get('ccProjectState')
  const board = registry.get('taskboard')
  const invoke = (op) => commands.get('state').handler({ rawInput: JSON.stringify(op), agent: { session: { header: { cwd } } } })
  return { cwd, state, board, invoke }
}

test('the state command cannot close a TASK the board would refuse', async () => {
  const { cwd, state, invoke } = await harness()
  const active = await state.create(cwd, 'task', { title: 'Active, no result', status: 'active', reqId: 'REQ-1' })
  const notInReview = await invoke({ op: 'edit', id: active.id, expectedRevision: 1, patch: { status: 'done' } })
  assert.equal(notInReview.kind, 'error', notInReview.text)
  assert.match(notInReview.text, /needs_review/)
  // The negative control: with CASE_NEGATIVE_CONTROL set, the state command must NOT close.
  if (NEGATIVE_CONTROL !== undefined) assert.equal(notInReview.kind, 'success', `negative control "${NEGATIVE_CONTROL}": the state command must not close a TASK`)
  assert.equal((await state.get(cwd, active.id)).frontmatter.status, 'active', 'a refused close writes nothing')

  const review = await state.create(cwd, 'task', { title: 'In review, no result', status: 'review', reqId: 'REQ-1' })
  const noResult = await invoke({ op: 'edit', id: review.id, expectedRevision: 1, patch: { status: 'done' } })
  assert.equal(noResult.kind, 'error', noResult.text)
  assert.match(noResult.text, /needs_result/)

  const summaryOnly = await state.create(cwd, 'task', { title: 'Summary only', status: 'review', reqId: 'REQ-1', resultSummary: 'done' })
  const noEvidence = await invoke({ op: 'edit', id: summaryOnly.id, expectedRevision: 1, patch: { status: 'done' } })
  assert.equal(noEvidence.kind, 'error', noEvidence.text)
  assert.match(noEvidence.text, /needs_evidence/)

  const complete = await state.create(cwd, 'task', {
    title: 'Complete',
    status: 'review',
    reqId: 'REQ-1',
    resultSummary: 'done',
    resultEvidence: ['node --test'],
  })
  const boardOnly = await invoke({ op: 'edit', id: complete.id, expectedRevision: 1, patch: { status: 'done' } })
  assert.equal(boardOnly.kind, 'error', boardOnly.text)
  assert.match(boardOnly.text, /task_status_board_only/)
  assert.equal((await state.get(cwd, complete.id)).frontmatter.status, 'review', 'the state row stays review')
})

test('the board close with a result and evidence still works', async () => {
  const { cwd, board } = await harness()
  const created = board.create(cwd, { human: HUMAN_FIXTURE, title: 'Legal close', role: 'BACKEND', reqId: 'REQ-1', chatId: 'chat-1' })
  await board.flushMirror(cwd, { views: false })
  const reviewed = board.update(cwd, {
    id: created.id,
    expectedRevision: created.revision,
    chatId: 'chat-1',
    patch: { status: 'review', result: { summary: 'shipped', evidence: ['node --test'] } },
  })
  assert.equal(reviewed.ok, true, JSON.stringify(reviewed))
  // The row covers REQ-1, so the close carries the run a requirement task now needs.
  const closed = board.close(cwd, { id: created.id, chatId: 'chat-1', parentSessionId: 'root', result: { summary: 'shipped', evidence: ['node --test'], runs: [{ caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1'] }] } })
  assert.equal(closed.ok, true, JSON.stringify(closed))
  assert.equal(closed.task.status, 'done')
})
