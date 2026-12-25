/* R-BUG-2: analysis file write validates field limits; service execution write keeps semantic fingerprint stable. */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService, LIMITS, normalizeRecord, fingerprintOf } from '../../../plugins/analysis/store.mjs'
const HUMAN = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const requirement = (overrides = {}) => ({ id: 'FR1', kind: 'FR', text: 'The owner can see the behavior.', capability: 'The owner runs the check.', acceptance: ['The result is visible.'], status: 'planned', source: { kind: 'owner', by: 'owner', quote: 'owner stated it' }, ...overrides })
const readyPatch = (req) => ({ status: 'ready', title: 'B1 check', requestedSolution: 'Check the service write.', businessOutcome: { problem: 'fingerprint can drift', outcome: 'it stays stable', successMetrics: ['same hash'] }, process: { current: [{ id: 'P-1', name: 'write', actors: ['root'] }], target: [] }, architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'analysis store', responsibility: 'write', owner: 'BACKEND', owns: [], dependsOn: [] }] }, invariants: [{ id: 'I-1', text: 'The fingerprint stays stable.' }], sizing: { class: 'L1', reasons: ['one field'] }, requirements: [req], trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }] })
let failed = null; let step = 'start'; const dir = mkdtempSync(join(tmpdir(), 'h26-rbug2-'))
try {
  const service = createService({}, { warn() {}, info() {} })
  step = 'limit-is-not-silent'
  const tooLong = await service.upsert(dir, { human: HUMAN, initiative: 'b1', expectedRev: 0, patch: { title: 'x'.repeat((LIMITS.title ?? 1000) + 20), requirements: [requirement()] } })
  assert.equal(tooLong.ok, false, 'a field over the limit is refused, not silently accepted')
  assert.ok(/limit|long|title/i.test(String(tooLong.message ?? '') + ' ' + String(tooLong.code ?? '')), 'the refusal names the oversized field/limit')

  step = 'service-write-keeps-semantic-fingerprint'
  const made = await service.upsert(dir, { human: HUMAN, initiative: 'b1', expectedRev: 0, patch: readyPatch(requirement()) })
  assert.equal(made.ok, true, 'the fixture record is written: ' + JSON.stringify(made))
  const first = await service.read(dir, { initiative: 'b1' })
  const record = first.record ?? first
  assert.ok(record.fingerprint, 'the stored record has a fingerprint')
  const normalized = normalizeRecord(record, record.initiative ?? 'b1')
  assert.equal(fingerprintOf(normalized), record.fingerprint, 'the stored fingerprint equals the semantic fingerprint of the normalized record')
  step = 'execution-state-keeps-fingerprint'
  const before = record.fingerprint
  const moved = await service.upsert(dir, { human: HUMAN, initiative: 'b1', expectedRev: record.rev, patch: { requirements: [requirement({ status: 'unverified' })] } })
  assert.equal(moved.ok, true, 'an open execution-state write succeeds: ' + JSON.stringify(moved))
  const afterExec = service.read(dir, { initiative: 'b1' }); const execRecord = afterExec.record ?? afterExec
  assert.equal(execRecord.fingerprint, before, 'planned to unverified (open) keeps the semantic fingerprint')
  const changed = await service.upsert(dir, { human: HUMAN, initiative: 'b1', expectedRev: execRecord.rev, patch: { requirements: [requirement({ text: 'The owner can see the changed behavior.', status: 'unverified' })] } })
  assert.equal(changed.ok, true, 'a semantic service write succeeds: ' + JSON.stringify(changed))
  const second = await service.read(dir, { initiative: 'b1' }); const after = second.record ?? second
  assert.equal(fingerprintOf(normalizeRecord(after, 'b1')), after.fingerprint, 'the service write stores the same semantic fingerprint the reader computes')
  assert.notEqual(after.fingerprint, before, 'a semantic text change moves the fingerprint')
  console.log(JSON.stringify({ ok: true, check: 'h26-rbug2', limit: 'refused', fingerprint: 'stable' }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h26-rbug2', failedAt: step, message: e instanceof Error ? e.message.slice(0, 800) : String(e) })) } finally { rmSync(dir, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
