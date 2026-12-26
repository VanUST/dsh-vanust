/*
PROOF: the Analysis Record is the one owner of the evidence-debt number
Behavior: debt(cwd) walks docs/analysis/*.json once and answers count, threshold
  (DEBT_THRESHOLD), items oldest first with initiative/requirementId/text/createdAt, and
  lastTracedClosure naming the most recent closed task the trace names together with whether
  that closure proved its requirement. A requirement is unproven while its status is planned;
  proven, deferred and rejected requirements are not in the list. No item carries a computed
  age: createdAt is the record's stored date, so the response is deterministic for unchanged
  records.
Fails when: the number is derived from a second status word, an item loses its initiative or
  stored date, the list is ordered newest first, the latest closure is not the newest traced
  task, or a closed task that proved nothing reports proved:true.
Production path: scripts/ledger/analysis/store.mjs (DEBT_THRESHOLD, createService().debt), read by the
  orchestrator's debt_limit gate, the state projections, the state feed and the panel.
*/

import { test } from 'node:test'

const HUMAN_FIXTURE = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DEBT_THRESHOLD } from '../../../scripts/ledger/analysis/store.mjs'
import { independentRun, independentService, ownerDocument } from './proof-fixture.mjs'

// The recorded behaviour now needs an independent measured run: the fixture writes one, and the
// service carries the real case library verdict, so debt is read over a record a close could prove.
const service = () => independentService()
const definition = {
  process: { current: [{ id: 'P-1', name: 'write the record', actors: ['root'] }], target: [] },
  architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'analysis store', responsibility: 'own the number', owner: 'BACKEND', owns: [], dependsOn: [] }] },
}

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-debt-'))
  return { cwd, service: service() }
}

test('debt counts planned requirements with their initiative and stored date, oldest first', async () => {
  const { cwd, service } = await workspace()
  try {
    const alpha = await service.upsert(cwd, { human: HUMAN_FIXTURE, initiative: 'alpha', proofRuns: [{ ...independentRun(cwd, { taskId: 'TASK-9', analysisRecord: 'alpha', requirementId: 'FR2' }), requirementId: 'FR2' }], patch: {
      ...definition,
      title: 'Alpha',
      requirements: [
        { id: 'FR1', kind: 'FR', text: 'still planned', acceptance: ['a'], capability: 'The owner can still plan this capability.', status: 'planned' },
        { id: 'FR2', kind: 'FR', text: 'proven', acceptance: ['b'], capability: 'The owner can rely on this proven capability.', status: 'proven', source: ownerDocument(cwd) },
        { id: 'FR3', kind: 'FR', text: 'deferred with a live deadline', acceptance: ['c'], capability: 'The owner can park this capability for later.', status: 'deferred', reason: 'later', expiresAt: '2027-01-01T00:00:00.000Z', ownerQuote: 'Owner: park it until the next revision' },
      ],
      trace: [{ requirementId: 'FR2', status: 'proven', tasks: [{ taskId: 'TASK-9', evidence: [] }] }],
    } })
    assert.equal(alpha.ok, true, alpha.message)
    const beta = await service.upsert(cwd, { human: HUMAN_FIXTURE, initiative: 'beta', patch: {
      title: 'Beta',
      requirements: [{ id: 'FR1', kind: 'FR', text: 'second planned', acceptance: ['d'], capability: 'The owner can plan a second capability.', status: 'planned' }],
    } })
    assert.equal(beta.ok, true, beta.message)

    const debt = service.debt(cwd)
    assert.equal(debt.ok, true)
    assert.equal(debt.count, 2, 'only the two planned requirements are unproven')
    assert.equal(debt.threshold, DEBT_THRESHOLD)
    assert.deepEqual(debt.items.map((item) => `${item.initiative}/${item.requirementId}`), ['alpha/FR1', 'beta/FR1'])
    assert.equal(debt.items[0].text, 'still planned')
    const alphaRecord = service.read(cwd, { initiative: 'alpha' })
    assert.equal(debt.items[0].createdAt, alphaRecord.record.createdAt, 'the item carries the stored date, not an age')
    assert.equal('age' in debt.items[0], false, 'the projection must not compute an age')
    assert.deepEqual(service.debt(cwd), debt, 'unchanged records give the same answer')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('a draft requirement is not debt until the owner confirms it', async () => {
  const { cwd, service } = await workspace()
  try {
    const made = await service.upsert(cwd, { human: HUMAN_FIXTURE, initiative: 'alpha', patch: {
      title: 'Alpha',
      requirements: [{ id: 'FR1', kind: 'FR', text: 'planned', acceptance: ['a'], capability: 'The owner can plan the first capability.', status: 'planned' }],
    } })
    assert.equal(made.ok, true, made.message)
    const draft = await service.draftRequirement(cwd, { initiative: 'alpha', quote: 'владелец просит это', text: 'draft from the owner', capability: 'The owner sees the drafted capability.', acceptance: ['the draft is observable'], source: ownerDocument(cwd), human: HUMAN_FIXTURE })
    assert.equal(draft.ok, true, JSON.stringify(draft))
    assert.equal(service.debt(cwd).count, 1, 'the draft waits for confirmation and is not owed')
    assert.equal(service.debt(cwd).items.some((item) => item.requirementId === 'REQ-002'), false)
    const confirmed = await service.confirmRequirement(cwd, { initiative: 'alpha', id: 'REQ-002', human: HUMAN_FIXTURE })
    assert.equal(confirmed.ok, true, JSON.stringify(confirmed))
    assert.equal(service.debt(cwd).count, 2, 'once confirmed it is an open requirement')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('lastTracedClosure is the newest closed task the trace names, with whether it proved the requirement', async () => {
  const { cwd, service } = await workspace()
  try {
    const made = await service.upsert(cwd, { human: HUMAN_FIXTURE, initiative: 'alpha', proofRuns: [{ ...independentRun(cwd, { taskId: 'TASK-1', analysisRecord: 'alpha', requirementId: 'FR1' }), requirementId: 'FR1' }], patch: {
      ...definition,
      title: 'Alpha',
      requirements: [
        { id: 'FR1', kind: 'FR', text: 'proved first', acceptance: ['a'], capability: 'The owner can rely on the first proven capability.', status: 'proven', source: ownerDocument(cwd) },
        { id: 'FR2', kind: 'FR', text: 'still planned', acceptance: ['b'], capability: 'The owner can plan the second capability.', status: 'planned' },
      ],
      trace: [
        { requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'proven', tasks: [{ taskId: 'TASK-1', role: 'BACKEND', at: '2026-01-01T00:00:00.000Z', evidence: ['proof'] }] },
        { requirementId: 'FR2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-2', role: 'BACKEND', at: '2026-02-01T00:00:00.000Z', evidence: [] }] },
      ],
    } })
    assert.equal(made.ok, true, made.message)

    const newest = service.debt(cwd, { closedTaskIds: ['TASK-1', 'TASK-2'] })
    assert.equal(newest.lastTracedClosure.taskId, 'TASK-2', 'the newest traced close is the one that counts')
    assert.equal(newest.lastTracedClosure.proved, false, 'a close of a still-planned requirement proves nothing')

    const proved = service.debt(cwd, { closedTaskIds: ['TASK-1'] })
    assert.equal(proved.lastTracedClosure.taskId, 'TASK-1')
    assert.equal(proved.lastTracedClosure.proved, true, 'a proven requirement with task evidence is a proof')

    const untraced = service.debt(cwd, { closedTaskIds: ['TASK-404'] })
    assert.equal(untraced.lastTracedClosure, null, 'a close the trace never named is not a closure of this debt')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
