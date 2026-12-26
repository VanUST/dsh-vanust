/*
PROOF: a requirement status and its trace row are one answer
Behavior: analysis_upsert that changes a requirement status writes the matching trace status in
  the same revision (deferred -> deferred, back to unverified -> planned); a hand-edited record
  whose requirement is not proven but whose trace row still says proven is refused by
  checkRecord with trace_claims_proof.
Fails when: the requirement moves to deferred (or back) while its trace row keeps the old status,
  or a stale `proven` trace row stands beside an unproven requirement without a finding.
Production path: scripts/ledger/analysis/store.mjs (traceStatusForRequirement, the upsert sync, and
  checkRecord's trace consistency).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkRecord, createService } from '../../../scripts/ledger/analysis/store.mjs'

const HUMAN = { what: 'запись проверяет поведение', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const service = () => createService({}, { warn() {}, info() {} })
const requirement = (overrides = {}) => ({
  id: 'R-1',
  kind: 'FR',
  text: 'The owner sees one status for the requirement and its trace row.',
  acceptance: ['the trace row follows the requirement'],
  capability: 'The owner can read one status for the requirement and its trace row.',
  status: 'planned',
  ...overrides,
})

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-trace-status-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  return cwd
}

test('a requirement status change writes the trace status in the same revision', async () => {
  const cwd = await workspace()
  const made = await service().upsert(cwd, { human: HUMAN, initiative: 'trace-sync', patch: {
    title: 'Trace sync',
    requirements: [requirement()],
    trace: [{ requirementId: 'R-1', status: 'planned', tasks: [] }],
  } })
  assert.equal(made.ok, true, JSON.stringify(made))
  assert.equal(made.record.trace[0].status, 'planned')

  const deferred = await service().upsert(cwd, { human: HUMAN, initiative: 'trace-sync', expectedRev: made.rev, patch: {
    requirements: [requirement({ status: 'deferred', reason: 'the owner waits for the date', expiresAt: '2027-03-01T00:00:00.000Z', ownerQuote: 'wait for the date' })],
  } })
  assert.equal(deferred.ok, true, JSON.stringify(deferred))
  assert.equal(deferred.record.trace[0].status, 'deferred', JSON.stringify(deferred.record.trace))
  assert.equal(deferred.record.trace[0].reason, 'the owner waits for the date')

  const reopened = await service().upsert(cwd, { human: HUMAN, initiative: 'trace-sync', expectedRev: deferred.rev, patch: {
    requirements: [requirement({ status: 'unverified' })],
  } })
  assert.equal(reopened.ok, true, JSON.stringify(reopened))
  assert.equal(reopened.record.trace[0].status, 'planned', JSON.stringify(reopened.record.trace))
})

test('a trace row that still claims proven beside an unproven requirement is a finding', async () => {
  const cwd = await workspace()
  const made = await service().upsert(cwd, { human: HUMAN, initiative: 'trace-check', patch: {
    title: 'Trace check',
    requirements: [requirement()],
    trace: [{ requirementId: 'R-1', status: 'planned', tasks: [] }],
  } })
  assert.equal(made.ok, true, JSON.stringify(made))
  const record = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'trace-check.json'), 'utf8'))
  record.trace[0].status = 'proven'
  const check = checkRecord(record)
  assert.ok(check.findings.some((finding) => finding.code === 'trace_claims_proof'), JSON.stringify(check.findings))
})
