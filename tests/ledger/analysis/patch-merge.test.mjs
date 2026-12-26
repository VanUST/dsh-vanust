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
  requirement is not deleted by dropping it from the array. (5) CT-WRITE: a patch that names an
  explicit agent origin may carry requirements[].status, trace and the human layer only; a title,
  a requirement text, a basis or a plan field is refused as owner_only_field naming the field, and
  nothing is written; the same patch with by:'human' writes every field. (6) S4: an agent re-readies
  a reopened record when the impact it resolves came from its own execution state (analysis_impact),
  and the revision history records action 're-ready' with the resolved count; an impact from an
  owner-authored change refuses the agent with owner_confirm_required, leaves the bytes and the
  revision unchanged, and is resolved by the owner's human-origin write.
Fails when: a source-only edit leaves specHash empty (the basis never acts), the binding is
  recomputed for an edited text (an old approval would cover new text), a one-requirement patch
  drops the other requirements' task links, a status-only row resets the rest of its fields, an
  incomplete patch produces unknown requirementId, a removed task link slips past the guard, an
  agent patch writes an owner field, or a human patch is refused.
Production path: scripts/ledger/analysis/store.mjs (mergePatchByIds, bindAuthority, authorityOf,
  createService().upsert).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { authorityOf, createService } from '../../../scripts/ledger/analysis/store.mjs'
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

test('an agent patch may name execution state only, and the refusal names the field', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const path = join(cwd, 'docs', 'analysis', INITIATIVE + '.json')
    const bytes = await readFile(path)
    const refusedPatches = [
      ['title', { title: 'The agent renamed the record' }],
      ['requirements[0].text', { requirements: [{ id: 'FR1', text: 'The agent rewrote the requirement.' }] }],
      ['requirements[0].acceptance', { requirements: [{ id: 'FR1', acceptance: ['the agent moved the criteria'] }] }],
      ['requirements[0].source', { requirements: [{ id: 'FR1', source: { by: 'owner', quote: 'the agent says so' } }] }],
      ['requirements[0].kind', { requirements: [{ id: 'FR1', kind: 'NFR' }] }],
      ['sizing', { sizing: { class: 'L2', reasons: ['the agent decided'] } }],
    ]
    for (const [field, patch] of refusedPatches) {
      const refused = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev, by: 'agent', patch })
      assert.equal(refused.ok, false, `an agent patch of ${field} was written`)
      assert.equal(refused.code, 'owner_only_field', JSON.stringify(refused))
      assert.equal(refused.field, field)
      assert.ok(String(refused.message).includes(field), `the refusal does not name ${field}: ${refused.message}`)
    }
    assert.deepEqual(await readFile(path), bytes, 'a refused agent write changed the record bytes')
    const after = await read(cwd)
    assert.equal(after.rev, before.rev, 'a refused agent write moved the revision')
    assert.equal(after.title, before.title)
    assert.equal(after.requirements[0].text, before.requirements[0].text)
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('an agent patch of status, trace and the human layer is accepted', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const allowed = await service().upsert(cwd, {
      human: { ...HUMAN, status: 'проверено агентом' },
      initiative: INITIATIVE,
      expectedRev: before.rev,
      by: 'agent',
      patch: {
        requirements: [{ id: 'FR1', status: 'planned' }],
        // A named trace row merges field by field, and a tasks array replaces the stored one, so
        // the agent keeps the linked task and adds its own.
        trace: [{ requirementId: 'FR1', status: 'planned', tasks: [...before.trace[0].tasks, { taskId: 'TASK-2', role: 'backend', at: new Date().toISOString(), evidence: [] }] }],
      },
    })
    assert.equal(allowed.ok, true, JSON.stringify(allowed))
    const after = await read(cwd)
    assert.equal(after.requirements[0].status, 'planned')
    assert.equal(after.requirements[0].text, before.requirements[0].text, 'the status patch did not touch the text')
    assert.deepEqual(after.trace.find((entry) => entry.requirementId === 'FR1').tasks.map((task) => task.taskId).sort(), ['TASK-1', 'TASK-2'])
    assert.equal(after.human.status, 'проверено агентом', 'the mechanical human layer is agent-writable')
    assert.equal(after.updatedBy, 'agent')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('the architect role may record the plan fields and decisions on a draft; other agents and requirement text stay restricted', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const draft = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: before.rev, by: 'human', patch: { status: 'draft' } })
    assert.equal(draft.ok, true, JSON.stringify(draft))
    const current = await read(cwd)
    const refused = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: current.rev, by: 'agent', patch: { title: 'Not the architect' } })
    assert.equal(refused.code, 'owner_only_field', JSON.stringify(refused))
    const plan = {
      title: 'The owner plan recorded by the architect',
      requestedSolution: 'record the plan in the analysis',
      businessOutcome: { problem: 'the plan is hidden', outcome: 'the plan is recorded', successMetrics: [] },
      process: { target: [{ id: 'P-2', name: 'architect records the plan', actors: ['architect'], steps: ['write the plan fields'] }] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'card', responsibility: 'show the proof', owner: 'BACKEND', owns: [], dependsOn: [] }, { id: 'C-2', name: 'analysis', responsibility: 'record the plan', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      sizing: { class: 'L2', reasons: ['the plan changes the record'] },
      decisions: [{ id: 'ARCH-PLAN-1', decision: 'The architect records the plan; the owner approves the snapshot.', rationale: 'The role needs to record the prepared fields.', alternatives: ['owner-only stays - blocks the prepared plan'], requirementIds: ['FR1'], forecast: 'the plan is recorded', falsification: 'the architect write is refused' }],
    }
    const allowed = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: current.rev, by: 'agent', role: 'architect', patch: plan })
    assert.equal(allowed.ok, true, JSON.stringify(allowed))
    const after = await read(cwd)
    assert.equal(after.title, plan.title)
    assert.ok(after.architecture.components.some((component) => component.id === 'C-2'))
    assert.equal(after.decisions[0].id, 'ARCH-PLAN-1')
    assert.equal(after.status, 'draft', 'the owner still approves the new snapshot')
    const text = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: after.rev, by: 'agent', role: 'architect', patch: { requirements: [{ id: 'FR1', text: 'The architect may not rewrite the owner requirement.' }] } })
    assert.equal(text.code, 'owner_only_field', JSON.stringify(text))
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('a human-origin patch writes the fields an agent may not', async () => {
  const cwd = await workspace()
  try {
    const before = await read(cwd)
    const allowed = await service().upsert(cwd, {
      human: HUMAN,
      initiative: INITIATIVE,
      expectedRev: before.rev,
      by: 'human',
      patch: { title: 'The owner renamed the record', requirements: [{ id: 'FR1', text: 'The owner rewrote the requirement text.' }] },
    })
    assert.equal(allowed.ok, true, JSON.stringify(allowed))
    const after = await read(cwd)
    assert.equal(after.title, 'The owner renamed the record')
    assert.equal(after.requirements[0].text, 'The owner rewrote the requirement text.')
    assert.equal(after.updatedBy, 'human')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('the orchestrator re-readies a record after an impact it caused, and the history shows the resolution', async () => {
  const cwd = await workspace()
  try {
    const ready = await read(cwd)
    assert.equal(ready.status, 'ready')
    // analysis_impact is the agent's own question: what does this change affect? It reopens the
    // record without touching a word the owner wrote.
    const impact = service().impact(cwd, { initiative: INITIATIVE, expectedRev: ready.rev, change: 'the card layout moves', kind: 'requirement', requirementId: 'FR1' })
    assert.equal(impact.ok, true, JSON.stringify(impact))
    const reopened = await read(cwd)
    assert.equal(reopened.status, 'draft', 'the impact did not reopen the record')
    assert.equal(reopened.pendingImpacts.length, 1)
    assert.equal(reopened.pendingImpacts[0].by, 'agent')
    const resolved = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: reopened.rev, by: 'agent', patch: { status: 'ready' }, resolveImpacts: 'all' })
    assert.equal(resolved.ok, true, JSON.stringify(resolved))
    const after = await read(cwd)
    assert.equal(after.status, 'ready')
    assert.equal(after.pendingImpacts.length, 0)
    const entry = after.history[after.history.length - 1]
    assert.equal(entry.action, 're-ready')
    assert.match(entry.summary, /returned the record to ready/)
    assert.match(entry.summary, /resolved 1 impact\(s\)/)
    assert.equal(after.updatedBy, 'agent')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('an owner-authored change is not resolved by the agent: it waits for the owner', async () => {
  const cwd = await workspace()
  try {
    const path = join(cwd, 'docs', 'analysis', INITIATIVE + '.json')
    const ready = await read(cwd)
    const owner = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: ready.rev, by: 'human', patch: { requirements: [{ id: 'FR1', text: 'The owner rewrote the requirement text.' }] } })
    assert.equal(owner.ok, true, JSON.stringify(owner))
    const reopened = await read(cwd)
    assert.equal(reopened.status, 'draft')
    assert.equal(reopened.pendingImpacts.length, 1)
    assert.equal(reopened.pendingImpacts[0].by, 'human')
    const bytes = await readFile(path)
    const blocked = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: reopened.rev, by: 'agent', patch: { status: 'ready' }, resolveImpacts: 'all' })
    assert.equal(blocked.ok, false, 'an agent resolved an owner-authored change')
    assert.equal(blocked.code, 'owner_confirm_required')
    assert.match(String(blocked.message), /owner/)
    assert.deepEqual(await readFile(path), bytes, 'the refused write changed the record bytes')
    assert.equal((await read(cwd)).rev, reopened.rev, 'the refused write moved the revision')
    // The owner confirms from the panel: the same resolution is accepted with human origin.
    const confirmed = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: reopened.rev, by: 'human', patch: { status: 'ready' }, resolveImpacts: 'all' })
    assert.equal(confirmed.ok, true, JSON.stringify(confirmed))
    const after = await read(cwd)
    assert.equal(after.status, 'ready')
    assert.equal(after.pendingImpacts.length, 0)
    assert.equal(after.updatedBy, 'human')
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

test('an agent draft proposal is accepted beside a ready record and stays a draft', async () => {
  const cwd = await workspace()
  try {
    const current = await read(cwd)
    const proposal = { id: 'FR-PROPOSED', kind: 'FR', text: 'The agent proposes a new requirement.', acceptance: ['AC-1: the draft is visible'], capability: 'The owner can review the proposal.', draft: true, source: { kind: 'proposal', by: 'agent', quote: 'agent proposal text' } }
    const made = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, expectedRev: current.rev, by: 'agent', patch: { requirements: [proposal] } })
    assert.equal(made.ok, true, JSON.stringify(made))
    const after = await read(cwd)
    assert.equal(after.status, 'ready')
    const stored = after.requirements.find((row) => row.id === 'FR-PROPOSED')
    assert.equal(stored?.draft, true, 'the proposal is stored as a draft, not confirmed')
    assert.equal(stored?.source?.kind, 'proposal')
    assert.equal(after.requirements.find((row) => row.id === 'FR1')?.text, current.requirements.find((row) => row.id === 'FR1')?.text, 'the owner requirement stayed unchanged')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
