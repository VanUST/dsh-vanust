/*
PROOF: a deferral without an expiry or without the owner's quote is refused, and a case with no
link to a current criterion of the requirement is refused when the close tries to write evidence
Behavior: an existing record is patched to deferred with a reason and an ownerQuote but no
  expiresAt -> refused and the requirement keeps its status; the same with an expiresAt but no
  ownerQuote -> refused. A close presents a case the library accepted but which carries no
  criterionId, so it is not linked to a current criterion of the requirement; the close is refused
  and no evidence object is written.
Fails when: a deferral without a deadline or without the owner's words is accepted, or a case that
  names no current criterion still writes evidence; the record changes on any refusal.
Production path: scripts/ledger/analysis/store.mjs (requirement write and the evidence write) and
  scripts/ledger/taskboard/service.mjs (close), per ARCH-STATUS-1, ARCH-EVIDENCE-1 and AC-4.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  acceptedCase, analysisPatch, closeArgs, createAnalysis, mountTaskboard,
  requirement, runRef, seedRecord, traceRow, workspace,
} from './harness.mjs'

// planned is the legacy word the contract reads as unverified, so the test reaches the rule
// instead of failing at the status word first.
const pending = () => requirement({ id: 'FR1', acceptance: ['it is checked'], status: 'planned' })

async function seeded(t) {
  const cwd = workspace(t)
  const analysis = createAnalysis()
  const made = seedRecord(analysis, cwd, { patch: analysisPatch({ requirements: [pending()], trace: [traceRow()] }) })
  assert.equal(made.ok, true, made.message)
  return { cwd, analysis }
}

test('AC-4: a deferral without expiresAt or without the owner quote is refused', async (t) => {
  const { cwd, analysis } = await seeded(t)
  const rev = analysis.read(cwd, { initiative: 'evidence' }).rev

  const noExpiry = analysis.upsert(cwd, {
    initiative: 'evidence',
    expectedRev: rev,
    patch: {
      requirements: [{
        ...pending(),
        status: 'deferred',
        reason: 'park it',
        ownerQuote: 'Owner: park it',
        source: { by: 'owner', quote: 'Owner: park it' },
      }],
    },
  })
  assert.equal(noExpiry.ok, false, 'a deferral without expiresAt must be refused')
  const afterNoExpiry = analysis.read(cwd, { initiative: 'evidence' })
  assert.equal(afterNoExpiry.record.requirements[0].status, 'planned', 'a refused deferral writes nothing')

  const noQuote = analysis.upsert(cwd, {
    initiative: 'evidence',
    expectedRev: afterNoExpiry.rev,
    patch: {
      requirements: [{
        ...pending(),
        status: 'deferred',
        reason: 'park it',
        expiresAt: '2026-12-20T00:00:00.000Z',
        source: { by: 'agent' },
      }],
    },
  })
  assert.equal(noQuote.ok, false, 'a deferral without the owner quote must be refused')
  assert.equal(analysis.read(cwd, { initiative: 'evidence' }).record.requirements[0].status, 'planned')

  // THE CONTROL: the same record with both the deadline and the owner's words is accepted, so the
  // two refusals above are about the missing field, not about the write path being closed.
  const valid = analysis.upsert(cwd, {
    initiative: 'evidence',
    expectedRev: analysis.read(cwd, { initiative: 'evidence' }).rev,
    patch: {
      requirements: [{
        ...pending(),
        status: 'deferred',
        reason: 'park it',
        expiresAt: '2026-12-20T00:00:00.000Z',
        ownerQuote: 'Owner: park it until December 20',
        source: { by: 'owner', quote: 'Owner: park it until December 20' },
      }],
    },
  })
  assert.equal(valid.ok, true, `a complete deferral must be accepted: ${valid.message ?? ''}`)
  assert.equal(analysis.read(cwd, { initiative: 'evidence' }).record.requirements[0].status, 'deferred')
})

test('AC-4: a case with no link to a current criterion of the requirement cannot write evidence', async (t) => {
  const cwd = workspace(t)
  const analysis = createAnalysis()
  const made = seedRecord(analysis, cwd, { patch: analysisPatch({ requirements: [requirement()], trace: [traceRow()] }) })
  assert.equal(made.ok, true, made.message)
  acceptedCase(cwd, { criterionId: 'AC-1', runId: 'run-a', omitCriterion: true })
  const board = mountTaskboard(cwd, { analysis })

  const closed = board.close(cwd, closeArgs({
    id: 'task-1',
    result: { summary: 'accepted', evidence: ['node --test tests/b1'], runs: [runRef({ coveredCriterionIds: ['AC-1'] })] },
  }))
  assert.equal(closed.ok, false, 'a case that names no current criterion must be refused at the evidence write')

  const read = analysis.read(cwd, { initiative: 'evidence' })
  assert.equal(read.record.requirements[0].status, 'planned', 'a refused close leaves the requirement unproven')
  const task = read.record.trace.find((row) => row.requirementId === 'FR1').tasks.find((entry) => entry.taskId === 'task-1')
  assert.deepEqual(task.evidence, [], 'a refused close writes no evidence')
})
