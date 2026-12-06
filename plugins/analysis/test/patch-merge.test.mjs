/*
PROOF: a basis added to an existing requirement acts at once, and a partial patch keeps the trace
Behavior: analysis_upsert's patch names what it changes. (1) A document basis written onto an
  existing requirement is bound to the text it now carries (source.specHash) in that same revision,
  so authorityOf reports approved without a caller computing the hash; a later text edit does NOT
  inherit that approval - the stored binding stops matching, which is the protection the fix must
  keep. (2) A requirements array that carries only ONE requirement adds or edits that requirement
  and leaves the stored ones - and their task links in trace - in place, so a caller never has to
  resend the whole list to keep the record valid.
  (3) A NAMED ROW IS A PATCH FIELD BY FIELD: a status-only requirement row retires it while keeping
  its text, criteria and source, and a trace row without tasks keeps its mapping and links; the
  other requirements and trace rows stay. (4) An explicit task removal is still refused, and a
  requirement is not deleted by dropping it from the array.
Fails when: a source-only edit leaves specHash empty (the basis never acts), the binding is
  recomputed for an edited text (an old approval would cover new text), a one-requirement patch
  drops the other requirements' task links, a status-only row resets the rest of its fields, an
  incomplete patch produces unknown requirementId, or a removed task link slips past the guard.
Production path: plugins/analysis/store.mjs (mergePatchByIds, bindAuthority, authorityOf,
  createService().upsert).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { authorityOf, createService } from '../store.mjs'
import { ownerDocument } from './proof-fixture.mjs'

const HUMAN = { what: 'запись проверяет поведение', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const reason = 'not needed: covered by FR1'
const INITIATIVE = 'patch-merge'
const service = () => createService({}, { warn() {}, info() {} })

const requirement = (overrides = {}) => ({
  id: 'FR1',
  kind: 'FR',
  text: 'The owner sees the panel evidence in one card.',
  acceptance: ['the card names the case and its run'],
  capability: 'The owner can read the proof without opening the record.',
  status: 'unverified',
  tier: 'normal',
  ...overrides,
})

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-patch-merge-'))
  const created = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, patch: {
    title: 'Panel evidence card',
    requestedSolution: 'show the proof in the card',
    businessOutcome: { problem: 'the proof is hidden', outcome: 'the proof is in the card', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'read the card', actors: ['owner'], steps: ['open the card'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'card', responsibility: 'show the proof', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one card'] },
    requirements: [requirement({ source: { by: 'owner', quote: 'owner said so' } })],
    trace: [{ requirementId: 'FR1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
    status: 'ready',
  } })
  assert.equal(created.ok, true, JSON.stringify(created))
  return cwd
}

const read = async (cwd) => JSON.parse(await readFile(join(cwd, 'docs', 'analysis', INITIATIVE + '.json'), 'utf8'))

test('a document basis added to an existing requirement acts at once, and does not cover a later text edit', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const document = ownerDocument(cwd)
    // THE SOURCE IS THE ONLY CHANGE: no capability, no text, no criteria.
    const relabel = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev,
      patch: { requirements: [{ ...before.requirements[0], source: document }] } })
    assert.equal(relabel.ok, true, JSON.stringify(relabel))
    const after = await read(cwd)
    const bound = after.requirements[0]
    assert.equal(typeof bound.source.specHash, 'string', 'the basis carries its binding')
    assert.equal(authorityOf(bound, { cwd, resolveMessage: () => false }).approved, true, JSON.stringify(bound.source))

    // THE PROTECTION: a new text is not covered by the stored binding.
    const edited = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: after.rev,
      patch: { requirements: [{ ...bound, text: 'The owner sees the panel evidence and its history.' }] } })
    assert.equal(edited.ok, true, JSON.stringify(edited))
    const changed = (await read(cwd)).requirements[0]
    const verdict = authorityOf(changed, { cwd, resolveMessage: () => false })
    assert.equal(verdict.approved, false, 'an old approval must not cover a new text')
    assert.equal(verdict.code, 'authority_text_changed')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('a patch that carries one requirement keeps the others and their task links', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const added = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev,
      patch: { requirements: [requirement({ id: 'FR2', text: 'The owner edits the criteria without leaving the card.', newRequirementWhy: 'FR1 names the card; FR2 names editing its criteria.' })] } })
    assert.equal(added.ok, true, JSON.stringify(added))
    const after = await read(cwd)
    assert.deepEqual(after.requirements.map((entry) => entry.id), ['FR1', 'FR2'], 'the stored requirement is kept')
    const row = after.trace.find((entry) => entry.requirementId === 'FR1')
    assert.equal(row !== undefined, true, 'the trace row of the untouched requirement is kept')
    assert.deepEqual(row.tasks.map((task) => task.taskId), ['TASK-1'], 'its task link is kept')

    // A second patch edits only the new requirement; the first still keeps its link.
    const edited = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: after.rev,
      patch: { requirements: [{ ...after.requirements.find((entry) => entry.id === 'FR2'), text: 'The owner edits criteria in the card.' }] } })
    assert.equal(edited.ok, true, JSON.stringify(edited))
    const finalRecord = await read(cwd)
    assert.deepEqual(finalRecord.requirements.map((entry) => entry.id), ['FR1', 'FR2'])
    assert.equal(finalRecord.trace.find((entry) => entry.requirementId === 'FR1').tasks.length, 1)
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('a patch that carries one trace row keeps the other rows and their tasks', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const added = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev,
      patch: { requirements: [requirement({ id: 'FR2', text: 'The owner edits criteria in place.', newRequirementWhy: 'FR1 names the card; FR2 names editing criteria.' })] } })
    assert.equal(added.ok, true, JSON.stringify(added))
    const withRow = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: added.rev,
      patch: { trace: [{ requirementId: 'FR2', status: 'planned', tasks: [{ taskId: 'TASK-2', evidence: [] }] }] } })
    assert.equal(withRow.ok, true, JSON.stringify(withRow))
    const after = await read(cwd)
    assert.deepEqual(after.trace.map((entry) => entry.requirementId), ['FR1', 'FR2'])
    assert.deepEqual(after.trace.find((entry) => entry.requirementId === 'FR1').tasks.map((task) => task.taskId), ['TASK-1'])
    assert.deepEqual(after.trace.find((entry) => entry.requirementId === 'FR2').tasks.map((task) => task.taskId), ['TASK-2'])
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('a status-only requirement row retires it and keeps its text, criteria, source and the rest', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const added = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev,
      patch: { requirements: [requirement({ id: 'FR2', text: 'The owner retires a requirement without losing the others.', newRequirementWhy: 'FR1 names the card; FR2 names retiring it.' })] } })
    assert.equal(added.ok, true, JSON.stringify(added))
    const withTrace = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: added.rev,
      patch: { trace: [{ requirementId: 'FR2', tasks: [{ taskId: 'TASK-2', evidence: [] }] }] } })
    assert.equal(withTrace.ok, true, JSON.stringify(withTrace))
    const stored = (await read(cwd)).requirements.find((entry) => entry.id === 'FR2')
    // THE RETIREMENT IS ONE FIELD. The patch names the status and the reason, and nothing else.
    const retired = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: withTrace.rev,
      patch: { requirements: [{ id: 'FR2', status: 'rejected', reason }] } })
    assert.equal(retired.ok, true, JSON.stringify(retired))
    const after = await read(cwd)
    const row = after.requirements.find((entry) => entry.id === 'FR2')
    assert.equal(row.status, 'rejected', 'the status-only row did not retire the requirement')
    assert.equal(row.text, stored.text, 'the status-only patch reset the text')
    assert.equal(row.capability, stored.capability, 'the status-only patch reset the capability')
    assert.deepEqual(row.acceptance, stored.acceptance, 'the status-only patch reset the criteria')
    assert.deepEqual(after.requirements.map((entry) => entry.id), ['FR1', 'FR2'])
    assert.deepEqual(after.trace.find((entry) => entry.requirementId === 'FR1').tasks.map((task) => task.taskId), ['TASK-1'])
    assert.deepEqual(after.trace.find((entry) => entry.requirementId === 'FR2').tasks.map((task) => task.taskId), ['TASK-2'])
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('a status-only trace row keeps its mapping and tasks and the other rows', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const added = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev,
      patch: { requirements: [requirement({ id: 'FR2', text: 'The owner traces two requirements.', newRequirementWhy: 'FR1 names the card; FR2 names tracing it.' })] } })
    assert.equal(added.ok, true, JSON.stringify(added))
    const withRow = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: added.rev,
      patch: { trace: [{ requirementId: 'FR2', processId: 'P-1', componentId: 'C-1', tasks: [{ taskId: 'TASK-2', evidence: [] }] }] } })
    assert.equal(withRow.ok, true, JSON.stringify(withRow))
    const stored = (await read(cwd)).trace.find((entry) => entry.requirementId === 'FR2')
    // THE PATCH NAMES ONLY THE STATUS; the mapping and the task links are the stored row's.
    const changed = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: withRow.rev,
      patch: { trace: [{ requirementId: 'FR2', status: 'planned' }] } })
    assert.equal(changed.ok, true, JSON.stringify(changed))
    const after = await read(cwd)
    const row = after.trace.find((entry) => entry.requirementId === 'FR2')
    assert.equal(row.status, 'planned')
    assert.equal(row.processId, stored.processId, 'the status-only trace row reset the process mapping')
    assert.equal(row.componentId, stored.componentId, 'the status-only trace row reset the component mapping')
    assert.deepEqual(row.tasks.map((task) => task.taskId), ['TASK-2'], 'the status-only trace row reset the task links')
    assert.deepEqual(after.trace.map((entry) => entry.requirementId), ['FR1', 'FR2'])
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('an incomplete patch keeps unnamed requirements referenced by its trace row (no unknown requirementId)', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const added = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev,
      patch: { requirements: [requirement({ id: 'FR2', text: 'The owner names one requirement, the trace names another.', newRequirementWhy: 'FR1 names the card; FR2 names the incomplete patch.' })], trace: [{ requirementId: 'FR2', tasks: [{ taskId: 'TASK-2', evidence: [] }] }] } })
    assert.equal(added.ok, true, JSON.stringify(added))
    // The patch names FR2's status but the trace row of FR1, which this patch does not name.
    const patched = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: added.rev,
      patch: { requirements: [{ id: 'FR2', status: 'unverified' }], trace: [{ requirementId: 'FR1', status: 'planned' }] } })
    assert.equal(patched.ok, true, JSON.stringify(patched))
    const after = await read(cwd)
    assert.deepEqual(after.requirements.map((entry) => entry.id), ['FR1', 'FR2'])
    assert.deepEqual(after.trace.map((entry) => entry.requirementId), ['FR1', 'FR2'])
    assert.deepEqual(after.trace.find((entry) => entry.requirementId === 'FR1').tasks.map((task) => task.taskId), ['TASK-1'])
    assert.deepEqual(after.trace.find((entry) => entry.requirementId === 'FR2').tasks.map((task) => task.taskId), ['TASK-2'])
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('an explicit task removal is still refused, and dropping a requirement does not delete it', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const removed = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev,
      patch: { trace: [{ requirementId: 'FR1', tasks: [] }] } })
    assert.equal(removed.ok, false, JSON.stringify(removed))
    assert.equal(removed.code, 'trace_task_removal', JSON.stringify(removed))
    // A caller that names a NEW requirement has not dropped FR1: the array is a patch, not a replace.
    const added = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev,
      patch: { requirements: [requirement({ id: 'FR2', text: 'The owner adds a requirement without deleting FR1.', newRequirementWhy: 'FR1 names the card; FR2 names the addition.' })] } })
    assert.equal(added.ok, true, JSON.stringify(added))
    const after = await read(cwd)
    assert.deepEqual(after.requirements.map((entry) => entry.id), ['FR1', 'FR2'], 'an unnamed requirement was deleted')
    assert.deepEqual(after.trace.find((entry) => entry.requirementId === 'FR1').tasks.map((task) => task.taskId), ['TASK-1'])
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
