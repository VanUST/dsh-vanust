/*
PROOF: the completion-context plan fingerprint includes the approved plan items of the ledger
Behavior: completionContext(cwd).plan.files lists each approved state/plan/PLAN-nnn.md and hashes
  its bytes; editing an approved item changes the fingerprint, while editing a proposed item or
  removing an approved one changes only when the approved set changes; the legacy PLAN.md files
  stay in the list and keep their bytes in the fingerprint.
Fails when: an approved item is absent from the fingerprint, an approved edit leaves the
  fingerprint unchanged, or a proposed item moves the fingerprint.
Production path: scripts/ledger/project-state/lib/completion-context.mjs and the plan entity fields in
  scripts/ledger/project-state/lib/plan-fields.mjs through createStateService.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService } from '../../../scripts/ledger/project-state/lib/core.mjs'
import { completionContext } from '../../../scripts/ledger/project-state/lib/completion-context.mjs'

const clock = () => '2026-12-15T00:00:00.000Z'

test('completion fingerprint follows approved plan items and ignores their proposals', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'completion-plan-'))
  await writeFile(join(cwd, 'PLAN.md'), '# План\n')
  const state = createStateService({ cwd, now: clock })
  await state.ready
  const plan = await state.create('plan', { title: 'Item', recordId: 'rec', itemId: 'R-1', role: 'architect', verification: 'proof' })
  const proposal = await state.create('plan', { title: 'Proposal', recordId: 'rec', itemId: 'R-2', role: 'architect' })
  const withProposal = completionContext(cwd)
  assert.deepEqual(withProposal.plan.files, ['PLAN.md'])
  const approved = await state.update(plan.id, { expectedRevision: 1, origin: 'human', status: 'approved' })
  assert.equal(approved.ok, true, JSON.stringify(approved))
  const ctx = completionContext(cwd)
  assert.deepEqual(ctx.plan.files, ['PLAN.md', 'state/plan/PLAN-001.md'])
  assert.notEqual(ctx.plan.fingerprint, withProposal.plan.fingerprint, 'an approved item enters the fingerprint')
  assert.equal((await state.update(proposal.id, { expectedRevision: 1, origin: 'human', title: 'Proposal edited' })).ok, true)
  assert.equal(completionContext(cwd).plan.fingerprint, ctx.plan.fingerprint, 'a proposal edit does not move the fingerprint')
  assert.equal((await state.update(plan.id, { expectedRevision: 2, origin: 'human', title: 'Item edited' })).ok, true)
  assert.notEqual(completionContext(cwd).plan.fingerprint, ctx.plan.fingerprint, 'an approved item edit moves the fingerprint')
  assert.equal((await state.update(plan.id, { expectedRevision: 3, origin: 'human', status: 'rejected' })).ok, true)
  assert.equal(completionContext(cwd).plan.files.includes('state/plan/PLAN-001.md'), false, 'a rejected item leaves the approved set')
})
