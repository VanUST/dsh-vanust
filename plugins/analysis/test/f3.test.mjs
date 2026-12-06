/*
PROOF: a normalization-added contract field does not fake a hand edit, and evidence is what the case measured
Behavior: a record written before contracts carried register reads as a LEGACY (0.1.29) fingerprint,
  not fingerprint_mismatch; recordEvidence with a forged coveredCriterionIds set writes only the case
  criterion and does not prove a requirement with four criteria.
Fails when: adding register to normalization moves the semantic hash of an old record, or a caller
  can widen a one-criterion case to AC-1..AC-4.
Production path: plugins/analysis/store.mjs (LEGACY_FINGERPRINT_VERSIONS/legacySemanticView,
  admitCloseRuns coveredCriterionIds).
*/
import { test } from 'node:test'

const HUMAN_FIXTURE = { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fingerprintOf } from '../store.mjs'
import { independentRun, independentService, ownerDocument } from './proof-fixture.mjs'

const service = () => independentService()

async function record() {
  const cwd = await mkdtemp(join(tmpdir(), 'f3-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  const made = await service().upsert(cwd, { human: HUMAN_FIXTURE,
    initiative: 'f3', patch: {
      title: 'F3', requestedSolution: 'prove', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: ['m'] },
      process: { current: [{ id: 'P-1', name: 'w', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'additive', components: [{ id: 'C-1', name: 's', responsibility: 'w', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      contracts: [{ id: 'K-1', name: 'API', between: ['C-1'], change: 'none', description: 'd' }],
      invariants: [{ id: 'I-1', text: 'one' }],
      requirements: [{ id: 'FR1', kind: 'FR', text: 'A.', acceptance: ['one', 'two', 'three', 'four'], capability: 'The owner can use it.', status: 'unverified', source: ownerDocument(cwd), criteria: [{ id: 'AC-1', text: 'one' }, { id: 'AC-2', text: 'two' }, { id: 'AC-3', text: 'three' }, { id: 'AC-4', text: 'four' }] }],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      sizing: { class: 'L1', reasons: ['one'] }, status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  return { cwd, rev: made.rev }
}

test('a record written before register reads as legacy, not a hand edit', async () => {
  const { cwd } = await record()
  const path = join(cwd, 'docs', 'analysis', 'f3.json')
  const raw = JSON.parse(await readFile(path, 'utf8'))
  for (const contract of raw.contracts) delete contract.register
  raw.fingerprint = fingerprintOf(raw)
  await writeFile(path, JSON.stringify(raw, null, 2) + '\n')
  const read = service().read(cwd, { initiative: 'f3' })
  assert.equal(read.ok, true, JSON.stringify(read))
  assert.equal(read.fingerprintMatches, true, JSON.stringify(read))
  assert.equal(read.legacyFingerprint.version, '0.1.29')
})

test('a caller cannot widen a one-criterion case to a proof of four criteria', async () => {
  const { cwd } = await record()
  // ONE independent measured case over AC-1 only; the caller below claims all four.
  independentRun(cwd, { taskId: 'TASK-1' })
  const out = service().recordEvidence(cwd, {
    taskId: 'TASK-1',
    runs: [{ caseId: 'CASE-1', runId: 'RUN-1', coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4'] }],
    dryRun: false,
  })
  assert.equal(out.ok, true, JSON.stringify(out))
  assert.deepEqual(out.proven, [], JSON.stringify(out))
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'f3.json'), 'utf8'))
  assert.equal(after.requirements[0].status, 'unverified')
  assert.equal(after.trace[0].tasks[0].evidence[0].coveredCriterionIds.join(','), 'AC-1')
})
