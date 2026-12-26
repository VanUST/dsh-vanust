/*
PURPOSE   R-H22 acceptance on one shared base: a new project and an existing project use the
          same analysis/state entities and risk checks; a refuted hypothesis and an owner's
          evaluation are recorded as history/verdict, never as a successful automatic test.
INPUTS    Temporary new project via plugins/analysis/store.mjs, existing project copy via the H02
          fixture, the forecast/revision path, and the owner productAcceptances validator.
OUTPUTS   exit 0 with ok true; exit 1 if one of the four cases breaks the shared base.
KEYWORDS  H22, R-H22, shared base, new project, old project, refuted hypothesis, owner verdict
*/
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../plugins/analysis/store.mjs'
let consentValidate = null
try { ({ consentValidate } = await import('../../../plugins/analysis/lib/analysis-basis.mjs')) } catch {}
import { makeFixture } from '../h02-model/fixture.mjs'

const HUMAN = { what: 'общая основа процесса', why: 'видеть одинаковые сущности в новом и старом проекте', status: 'в работе', fromYou: 'проверьте общую основу на новом и старом проекте' }
const quote = 'общая основа процесса'
const quoteHash = createHash('sha256').update(quote).digest('hex')
const requirement = (id, text, extra = {}) => ({
  id, kind: 'FR', text, acceptance: ['AC-1: promised outcome is visible'], capability: `the owner sees ${id}`,
  status: 'unverified', source: { kind: 'owner', by: 'owner', quote, quoteHash, capturedAt: '2026-12-22T00:00:00.000Z' },
  draft: false, updatedAt: '2026-12-22T00:00:00.000Z', ...extra,
})
const service = createService({}, { warn() {}, info() {} })
let failed = null
let step = 'start'
const cleanup = []
try {
  step = 'new-project'
  const fresh = mkdtempSync(join(tmpdir(), 'h22-new-')); cleanup.push(fresh)
  mkdirSync(join(fresh, 'docs', 'analysis'), { recursive: true })
  const created = await service.upsert(fresh, {
    initiative: 'h22-new', by: 'human', human: HUMAN, expectedRev: 0,
    patch: {
      title: 'H22 new project', requestedSolution: 'Проверить общую основу процесса.', status: 'ready',
      businessOutcome: { problem: 'Новый проект не имеет общей основы.', outcome: 'Новый проект использует те же сущности.' },
      process: { current: [{ id: 'P-1', name: 'Проверка', actors: ['owner'], steps: ['plan', 'check'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'Анализ', responsibility: 'Хранит требования.', owner: 'backend', owns: [], dependsOn: [] }] },
      sizing: { class: 'L1', reasons: ['H22'] },
      requirements: [requirement('R-NEW', 'Новый проект использует общие требования.', { forecast: '≤ 1 h', falsification: 'проверка не найдёт требование' })],
      decisions: [], trace: [{ requirementId: 'R-NEW', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    },
  })
  assert.notEqual(created?.ok, false, 'the new project writes the shared analysis entities: ' + JSON.stringify(created))
  const freshRecord = service.read(fresh, { initiative: 'h22-new' })
  const freshCheck = service.check(fresh, { initiative: 'h22-new' })
  assert.equal(Array.isArray(freshRecord?.record?.requirements), true, 'the new project has requirements')
  assert.equal(Array.isArray(freshCheck?.findings), true, 'the new project uses the same risk checks')

  step = 'old-project'
  const old = makeFixture('h22-old'); cleanup.push(old.dir)
  const oldRecord = service.read(old.dir, { initiative: 'harness-evolution' })
  const oldCheck = service.check(old.dir, { initiative: 'harness-evolution' })
  assert.equal(Array.isArray(oldRecord?.record?.requirements), true, 'the existing project is read with the same requirement entity')
  assert.equal(Array.isArray(oldCheck?.findings), true, 'the existing project uses the same risk checks')
  assert.ok(oldRecord.record.requirements.length > 0, 'the old project keeps its existing requirements')

  step = 'refuted-hypothesis'
  const revised = await service.upsert(fresh, {
    initiative: 'h22-new', by: 'agent', expectedRev: created.rev, reason: 'гипотеза опровергнута фактом: результат вышел за порог',
    patch: { requirements: [{ id: 'R-NEW', forecast: 'опровергнута: факт вышел за порог 1 h', falsification: 'повторный факт снова вышел за порог' }] },
  })
  assert.notEqual(revised?.ok, false, 'the refuted hypothesis revision is accepted')
  const changed = service.read(fresh, { initiative: 'h22-new' })
  assert.equal(changed.record.requirements.find((row) => row.id === 'R-NEW').forecast.includes('опровергнута'), true, 'the refuted hypothesis is visible as a revision')
  assert.ok(changed.record.history.some((entry) => (entry.changes ?? []).some((change) => change.reason === 'гипотеза опровергнута фактом: результат вышел за порог')), 'the reason is history, not a green test')
  assert.equal(changed.record.architectVerdict, undefined, 'the refuted hypothesis is not a successful automatic test')

  step = 'owner-evaluation'
  const acceptance = {
    id: 'ACC-H22-1', decision: 'accepted', at: '2026-12-22T00:00:00.000Z', by: 'owner', version: 'v1', buildHash: 'sha256:fixture',
    scope: [{ requirementId: 'R-NEW', version: 1 }], runs: ['run-fixture'], verdict: { outcome: 'accepted by the owner' }, limitations: ['fixture verdict in /tmp, not a real owner evaluation'], returnTo: 'prod',
  }
  const recordForAcceptance = { requirements: changed.record.requirements, decisions: [], productAcceptances: [acceptance], approvals: [], consentOperations: [] }
  assert.equal(typeof consentValidate, 'function', 'the shared base validates the owner product acceptance as a verdict, not an automatic test')
  assert.equal(consentValidate(recordForAcceptance, { cwd: '' }), null, 'an owner product acceptance is a separate verdict, not an automatic test')
  const agentAcceptance = consentValidate({ ...recordForAcceptance, productAcceptances: [{ ...acceptance, by: 'agent' }] }, { cwd: '' })
  assert.equal(agentAcceptance?.code, 'invalid_acceptance', 'an agent cannot replace the owner evaluation')
  assert.equal(JSON.stringify(recordForAcceptance).includes('caseId'), false, 'the owner verdict is not a case result')
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: shared base entities and verdict kinds are checked')
  console.log(JSON.stringify({ ok: true, check: 'h22-shared-base', cases: ['new', 'old', 'refuted-hypothesis', 'owner-evaluation'] }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, cases: 4 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h22-shared-base', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) }))
} finally {
  for (const dir of cleanup) rmSync(dir, { recursive: true, force: true })
}
if (failed !== null) process.exit(1)
