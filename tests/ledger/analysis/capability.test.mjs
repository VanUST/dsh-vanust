/*
PROOF: a requirement is a capability, and the write path refuses an action
Behavior: analysis_upsert refuses a NEW requirement or a CHANGED text without capability
  (capability_required), refuses a capability or text that names a file, command or tool
  (capability_action), and asks a new requirement on an existing record for newRequirementWhy
  naming the existing requirement it is not covered by. A status-only write to an existing record
  is not a text change, so an old requirement without capability keeps reading: checkRecord adds
  a capability_missing WARNING and readiness stays ok. A hand edit that inserts a capability is
  caught by the semantic fingerprint.
Fails when: a new action is written as a requirement, a text change skips the capability, a
  status-only patch is refused, an old record becomes unreadable or unready, a new requirement
  passes without naming an existing one, or a hand-added capability is accepted.
Production path: scripts/ledger/analysis/store.mjs (normalizeRequirements, requirementSpecHash,
  requirementWriteRefusal in upsert, checkRecord) and the analysis_upsert tool description.
*/

import { test } from 'node:test'

const HUMAN_FIXTURE = { what: 'запись проверяет поведение', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService, fingerprintOf } from '../../../scripts/ledger/analysis/store.mjs'

const logger = { warn() {}, info() {} }
const service = () => createService({}, logger)
const requirement = (overrides = {}) => ({
  id: 'FR1',
  kind: 'FR',
  text: 'The owner can see the configured budget and the gate refuses a silent pass.',
  acceptance: ['the budget is visible', 'a silent pass is refused'],
  capability: 'The owner can see the configured budget and rely on the gate refusing a silent pass.',
  status: 'planned',
  ...overrides,
})

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-capability-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  return cwd
}

async function createRecord(cwd, requirements = [requirement()]) {
  return service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, initiative: 'capability', patch: { title: 'Capability', requirements } })
}

/** A complete ready record with one requirement, then the capability removed as an old write left it. */
async function oldRecord(cwd) {
  const made = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE,
    initiative: 'old-capability',
    patch: {
      title: 'Old capability',
      requestedSolution: 'Keep an old record readable while the capability is introduced.',
      businessOutcome: { problem: 'an old record has no capability', outcome: 'it still reads with a warning', successMetrics: ['readiness stays ok'] },
      process: { current: [{ id: 'P-1', name: 'write the old record', actors: ['root'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'analysis store', responsibility: 'read compatibility', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      invariants: [{ id: 'I-1', text: 'An old record is not rewritten by the read path.' }],
      requirements: [requirement()],
      trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
      sizing: { class: 'L1', reasons: ['one field'] },
      status: 'ready',
    },
  })
  assert.equal(made.ok, true, made.message)
  const path = join(cwd, 'docs', 'analysis', 'old-capability.json')
  const raw = JSON.parse(await readFile(path, 'utf8'))
  delete raw.requirements[0].capability
  raw.fingerprint = fingerprintOf(raw)
  await writeFile(path, JSON.stringify(raw, null, 2) + '\n')
  return service().read(cwd, { initiative: 'old-capability' })
}

test('a new requirement needs a capability; a file, command or tool is capability_action', async () => {
  const cwd = await workspace()
  try {
    const missing = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, initiative: 'capability', patch: { title: 'Capability', requirements: [requirement({ capability: '' })] } })
    assert.equal(missing.ok, false)
    assert.equal(missing.code, 'capability_required')
    const file = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, initiative: 'capability', patch: { title: 'Capability', requirements: [requirement({ capability: 'The owner can run make verify.' })] } })
    assert.equal(file.ok, false)
    assert.equal(file.code, 'capability_action')
    const path = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, initiative: 'capability', patch: { title: 'Capability', requirements: [requirement({ capability: 'The owner can edit scripts/ledger/analysis/store.mjs.' })] } })
    assert.equal(path.ok, false)
    assert.equal(path.code, 'capability_action')
    const tool = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, initiative: 'capability', patch: { title: 'Capability', requirements: [requirement({ capability: 'The owner can call analysis_upsert.' })] } })
    assert.equal(tool.ok, false)
    assert.equal(tool.code, 'capability_action')
    const text = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, initiative: 'capability', patch: { title: 'Capability', requirements: [requirement({ text: 'Add a flag to store.mjs.' })] } })
    assert.equal(text.ok, false)
    assert.equal(text.code, 'capability_action')
    assert.equal((await service().read(cwd, { initiative: 'capability' })).exists, false, 'a refused write creates nothing')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('a new requirement on an existing record needs newRequirementWhy naming an existing requirement', async () => {
  const cwd = await workspace()
  try {
    const first = await createRecord(cwd)
    assert.equal(first.ok, true, first.message)
    const missing = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE,
      initiative: 'capability',
      expectedRev: first.rev,
      patch: { requirements: [requirement(), requirement({ id: 'FR2', text: 'The owner can also see the history.' })] },
    })
    assert.equal(missing.ok, false)
    assert.equal(missing.code, 'new_requirement_why_required')
    const invalid = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE,
      initiative: 'capability',
      expectedRev: first.rev,
      patch: { requirements: [requirement(), requirement({ id: 'FR2', text: 'The owner can also see the history.', newRequirementWhy: 'nothing covers it' })] },
    })
    assert.equal(invalid.ok, false)
    assert.equal(invalid.code, 'new_requirement_why_invalid')
    const accepted = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE,
      initiative: 'capability',
      expectedRev: first.rev,
      patch: { requirements: [requirement(), requirement({ id: 'FR2', text: 'The owner can also see the history.', newRequirementWhy: 'FR1 covers the current budget; FR2 adds the history.' })] },
    })
    assert.equal(accepted.ok, true, accepted.message)
    assert.equal(accepted.record?.requirements?.find((row) => row.id === 'FR2')?.newRequirementWhy, 'FR1 covers the current budget; FR2 adds the history.')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('a text change needs a capability; a status-only change does not', async () => {
  const cwd = await workspace()
  try {
    const first = await createRecord(cwd)
    const changed = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE,
      initiative: 'capability',
      expectedRev: first.rev,
      patch: { requirements: [{ ...requirement(), text: 'The owner can see the budget and the history.', capability: '' }] },
    })
    assert.equal(changed.ok, false)
    assert.equal(changed.code, 'capability_required')
    const statusOnly = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE,
      initiative: 'capability',
      expectedRev: first.rev,
      // A deferral is a dated owner decision (ARCH-STATUS-1); the capability rule is what this
      // test asks about, so the fixture supplies the deadline and the owner's words.
      patch: { requirements: [{ ...requirement(), status: 'deferred', reason: 'parked for the next revision', expiresAt: '2027-01-01T00:00:00.000Z', ownerQuote: 'Owner: park it for the next revision' }] },
    })
    assert.equal(statusOnly.ok, true, statusOnly.message)
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('an old record without capability still reads, warns capability_missing and is not rewritten', async () => {
  const cwd = await workspace()
  try {
    const read = await oldRecord(cwd)
    assert.equal(read.ok, true)
    assert.equal(read.readiness.ok, true, 'a warning must not make the record unready')
    assert.ok(read.readiness.findings.some((finding) => finding.code === 'capability_missing' && finding.severity === 'warning'))
    assert.equal(read.record.requirements.every((row) => row.capability === undefined), true)
    const written = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, initiative: 'old-capability', expectedRev: read.rev, patch: { title: 'Capability read compatibility' } })
    assert.equal(written.ok, true, written.message)
    const after = service().read(cwd, { initiative: 'old-capability' })
    assert.equal(after.record.requirements.every((row) => row.capability === undefined), true, 'the write did not invent a capability')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('an old requirement stays untouched while a new one on the same record is justified', async () => {
  const cwd = await workspace()
  try {
    const before = await oldRecord(cwd)
    const requirements = [...before.record.requirements, {
      id: 'FR-99',
      kind: 'FR',
      text: 'The owner can see the new capability.',
      acceptance: ['the new capability is observable'],
      capability: 'The owner can see the new capability.',
      newRequirementWhy: 'FR1 covers the old view, not this new capability.',
      status: 'planned',
    }]
    const written = await service().upsert(cwd, { human: HUMAN_FIXTURE, human: HUMAN_FIXTURE, initiative: 'old-capability', expectedRev: before.rev, patch: { requirements } })
    assert.equal(written.ok, true, written.message)
    const after = service().read(cwd, { initiative: 'old-capability' })
    assert.equal(after.record.requirements.find((row) => row.id === 'FR-99').capability, 'The owner can see the new capability.')
    assert.equal(after.record.requirements.filter((row) => row.id !== 'FR-99').every((row) => row.capability === undefined), true, 'the old requirements were not rewritten')
    assert.ok(after.readiness.findings.some((finding) => finding.code === 'capability_missing' && finding.severity === 'warning'))
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('a hand edit that adds a capability is caught by the fingerprint', async () => {
  const cwd = await workspace()
  try {
    const made = await createRecord(cwd)
    assert.equal(made.ok, true)
    const path = join(cwd, 'docs', 'analysis', 'capability.json')
    const raw = JSON.parse(await readFile(path, 'utf8'))
    raw.requirements[0].capability = 'The owner can silently pass the gate.'
    await writeFile(path, JSON.stringify(raw, null, 2) + '\n')
    const read = service().read(cwd, { initiative: 'capability' })
    assert.equal(read.fingerprintMatches, false)
    assert.ok(read.readiness.findings.some((finding) => finding.code === 'fingerprint_mismatch'))
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
