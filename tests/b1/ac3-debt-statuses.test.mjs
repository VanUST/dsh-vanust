/*
PROOF: the evidence debt counts unverified, violated and expired deferrals, excludes the closed and
backlog ones, changes by exactly one at the expiresAt boundary, and an agent cannot defer a must
Behavior: one record holds seven requirements on a fixed clock: unverified (debt), violated (debt),
  deferred whose expiresAt is in the past (debt), deferred whose expiresAt is in the future (not
  debt), withdrawn (not debt), superseded (not debt), and unverified with tier backlog (not debt).
  debt() is read at 2026-12-15 (3), one millisecond before the deferred expiresAt (2) and exactly
  at it (3). A separate write tries to defer a tier:"must" requirement with source.by "agent"; it
  is refused and the requirement keeps its status, while the same deferral recorded by the owner
  is accepted.
Fails when: debt counts a status it should exclude, misses violated or an expired deferral, mixes
  the two requirements on one side of the boundary, or lets an agent defer a must requirement.
Production path: scripts/ledger/analysis/store.mjs (debt, requirement write), per ARCH-STATUS-1 and AC-3.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analysisPatch, createAnalysis, requirement, seedRecord, traceRow, workspace } from './harness.mjs'

const BEFORE = Date.parse('2026-12-10T00:00:00.000Z') - 1
const AT = Date.parse('2026-12-10T00:00:00.000Z')
const LATER = Date.parse('2026-12-15T00:00:00.000Z')

const owner = (quote) => ({ by: 'owner', quote })
const agent = { by: 'agent' }

function sevenRequirements() {
  return [
    requirement({ id: 'FR1', text: 'unverified work', acceptance: ['it is checked'], status: 'unverified', source: agent }),
    requirement({ id: 'FR2', text: 'measured refusal', acceptance: ['the check fails'], status: 'violated', source: agent }),
    requirement({ id: 'FR3', text: 'expired deferral', acceptance: ['it is checked'], status: 'deferred', reason: 'awaiting the owner', expiresAt: '2026-12-10T00:00:00.000Z', ownerQuote: 'Owner: park it until December', source: owner('Owner: park it until December') }),
    requirement({ id: 'FR4', text: 'active deferral', acceptance: ['it is checked'], status: 'deferred', reason: 'awaiting the owner', expiresAt: '2026-12-20T00:00:00.000Z', ownerQuote: 'Owner: park it until December 20', source: owner('Owner: park it until December 20') }),
    requirement({ id: 'FR5', text: 'withdrawn work', acceptance: ['it is checked'], status: 'withdrawn', ownerQuote: 'Owner: we will not do this', source: owner('Owner: we will not do this') }),
    requirement({ id: 'FR6', text: 'replaced work', acceptance: ['it is checked'], status: 'superseded', by: 'FR1', source: owner('Owner: FR1 replaces it') }),
    requirement({ id: 'FR7', text: 'backlog work', acceptance: ['it is checked'], status: 'unverified', tier: 'backlog', source: agent }),
  ]
}

test('AC-3: debt counts unverified, violated and expired deferred, excludes closed and backlog ones, and moves by one at the boundary', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-01T00:00:00.000Z') })
  const cwd = workspace(t)
  const analysis = createAnalysis()
  const seeded = seedRecord(analysis, cwd, {
    patch: analysisPatch({ requirements: sevenRequirements(), trace: [] }),
  })
  assert.equal(seeded.ok, true, seeded.message)

  t.mock.timers.setTime(BEFORE)
  const before = analysis.debt(cwd)
  assert.equal(before.ok, true, before.message)
  assert.equal(before.count, 2, `one millisecond before expiresAt only unverified and violated are debt, got ${JSON.stringify(before.items)}`)
  assert.deepEqual(before.items.map((item) => item.requirementId).sort(), ['FR1', 'FR2'])

  t.mock.timers.setTime(AT)
  const at = analysis.debt(cwd)
  assert.equal(at.ok, true, at.message)
  assert.equal(at.count, 3, 'exactly at expiresAt the deferral returns to debt')
  assert.deepEqual(at.items.map((item) => item.requirementId).sort(), ['FR1', 'FR2', 'FR3'])
  assert.equal(at.count - before.count, 1, 'the boundary changes the number by exactly one deferral')

  t.mock.timers.setTime(LATER)
  const later = analysis.debt(cwd)
  assert.equal(later.count, 3, 'the expired deferral stays in debt; withdrawn, superseded, backlog and the active deferral stay out')
  for (const excluded of ['FR4', 'FR5', 'FR6', 'FR7']) {
    assert.equal(later.items.some((item) => item.requirementId === excluded), false, `${excluded} must not be debt`)
  }
})

test('AC-3: an agent cannot defer a must requirement, the owner can', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-01T00:00:00.000Z') })
  const cwd = workspace(t)
  const analysis = createAnalysis()
  const must = requirement({ id: 'FR1', acceptance: ['it is checked'], status: 'unverified', tier: 'must', source: agent })
  const seeded = seedRecord(analysis, cwd, { patch: analysisPatch({ requirements: [must], trace: [] }) })
  assert.equal(seeded.ok, true, seeded.message)
  const rev = analysis.read(cwd, { initiative: 'evidence' }).rev

  const agentDefer = analysis.upsert(cwd, {
    initiative: 'evidence',
    expectedRev: rev,
    patch: {
      requirements: [{
        ...must,
        status: 'deferred',
        reason: 'the agent wants to park it',
        expiresAt: '2026-12-20T00:00:00.000Z',
        ownerQuote: 'Owner: park it',
        source: agent,
      }],
    },
  })
  assert.equal(agentDefer.ok, false, 'an agent must not be able to defer a must requirement')
  const afterAgent = analysis.read(cwd, { initiative: 'evidence' })
  assert.equal(afterAgent.record.requirements[0].status, 'unverified', 'a refused deferral leaves the status alone')

  const ownerDefer = analysis.upsert(cwd, {
    initiative: 'evidence',
    expectedRev: afterAgent.rev,
    patch: {
      requirements: [{
        ...must,
        status: 'deferred',
        reason: 'the owner parked it',
        expiresAt: '2026-12-20T00:00:00.000Z',
        ownerQuote: 'Owner: park it until December 20',
        source: owner('Owner: park it until December 20'),
      }],
    },
  })
  assert.equal(ownerDefer.ok, true, `the owner may defer a must requirement: ${ownerDefer.message ?? ''}`)
  assert.equal(analysis.read(cwd, { initiative: 'evidence' }).record.requirements[0].status, 'deferred')
})
