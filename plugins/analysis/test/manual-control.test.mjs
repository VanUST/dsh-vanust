/*
PROOF: the panel's manual-control verbs write through the same rules the model tools use
Behavior: the /analysis command creates and edits a requirement, removes it from the plan with
  confirmation and a reason (the row, the history entry and the trace stay), creates an
  initiative from a title and removes it with confirmation and a tombstone; a decision closes a
  requirement as deferred or rejected with the owner's reason written to the journal; an
  acceptance carries proofRuns through the same admission the tool uses, so a run the case
  library does not accept is refused and nothing is written; a removed requirement stays in the
  replay view as a row marked deleted, read from its tombstone. (CT-WRITE) The agent's intake tool
  drafts but is refused with human_origin_required on confirm and archive; those two are the
  panel's acts.
Fails when: the panel can only edit what already exists (no create, no remove, no initiative),
  a removal erases the requirement row or its trace, a decision or removal needs no confirmation
  or writes no journal entry, or an inadmissible run is accepted through the panel.
Production path: plugins/analysis/analysis.mjs (the analysis command's create/remove/decision
  verbs, proofRuns forwarding) over plugins/analysis/store.mjs (createInitiative,
  archiveRequirement, decideRequirement, removeInitiative).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../analysis.mjs'
import { createService } from '../store.mjs'
import { requirementVerdictOf, runVerdictOf } from '../../test-cases/lib/acceptance.mjs'
import { independentRun, ownerDocument } from './proof-fixture.mjs'

const HUMAN = { what: 'ручное управление', why: 'владелец сам правит план', status: 'проверено', fromYou: 'хочу сам' }
const REQUIREMENT = {
  id: 'R-1',
  kind: 'FR',
  text: 'The owner creates a requirement from the panel.',
  acceptance: ['the requirement appears in the plan'],
  capability: 'the owner writes the plan himself',
  status: 'unverified',
}

function harness(cwd, { events = [], cases } = {}) {
  const commands = new Map()
  const registry = new Map()
  const tools = new Map()
  const handlers = []
  registry.set('ccProjectState', {
    open: () => ({ journal: async (event) => { events.push(event) } }),
    regenerateViews: async () => ({ ok: true }),
  })
  if (cases !== undefined) registry.set('cases', cases)
  // The board's own close door: deleteRequirement closes the rows through it, never by editing files.
  registry.set('taskboard', {
    get: (cwd, id) => ({ id, revision: 1, status: 'active', chatId: 'owner-session' }),
    update: (cwd, input) => ({ ok: true, task: { id: input.id, revision: 2 } }),
  })
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} },
    get(name) { return registry.get(name) },
    commands: { register(command) { commands.set(command.name, command); return () => {} } },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} } },
    on(event, handler) { if (event === 'agent/created') handlers.push(handler) },
  }
  apply(ctx)
  // The root agent the plugin mounts its model tools for: the same shape mirror.test builds.
  const root = {
    session: { id: 'owner-session', header: { cwd, delegationDepth: 0 } },
    ctx: { tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard() {} }, systemPrompt: { section() {} } },
  }
  for (const handler of handlers) handler({ agent: root })
  const command = commands.get('analysis')
  const call = async (op) => {
    const out = await command.handler({ rawInput: JSON.stringify(op), agent: { id: 'owner-session', session: { header: { cwd } } } })
    return out.kind === 'success' ? { ok: true, value: JSON.parse(out.text) } : { ok: false, text: out.text }
  }
  return { call, service: registry.get('analysis'), events, tools, root }
}

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'manual-control-'))
  const service = createService({}, { warn() {}, info() {} })
  const made = service.upsert(cwd, {
    initiative: 'panel',
    expectedRev: 0,
    human: HUMAN,
    patch: {
      title: 'Panel control',
      requestedSolution: 'let the owner write the plan',
      businessOutcome: { problem: 'the owner waits for the agent', outcome: 'the owner writes', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'manual control', actors: ['owner'], steps: ['open the panel'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'panel', responsibility: 'owner writes', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      sizing: { class: 'L1', reasons: ['one write path'] },
      requirements: [REQUIREMENT],
      trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  return { cwd, rev: made.rev }
}

const readRecord = async (cwd) => JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'panel.json'), 'utf8'))

test('the panel creates and edits a requirement and removes it from the plan, keeping row and trace', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'manual-control-'))
  const { call, service, events } = harness(cwd)
  const created = await call({
    op: 'upsert', initiative: 'panel', expectedRev: 0,
    patch: {
      title: 'Panel control',
      requestedSolution: 'let the owner write the plan',
      businessOutcome: { problem: 'the owner waits', outcome: 'the owner writes', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'manual control', actors: ['owner'], steps: ['open'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'panel', responsibility: 'owner writes', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      sizing: { class: 'L1', reasons: ['one write path'] },
      requirements: [REQUIREMENT],
      trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      status: 'ready',
    },
  })
  assert.equal(created.ok, true, JSON.stringify(created))
  const edited = await call({ op: 'upsert', initiative: 'panel', expectedRev: created.value.rev, patch: { requirements: [{ id: 'R-1', text: 'The owner edits the requirement.', acceptance: ['the edited text is in the plan'] }] } })
  assert.equal(edited.ok, true, JSON.stringify(edited))
  const record = await readRecord(cwd)
  assert.equal(record.requirements[0].text, 'The owner edits the requirement.')
  const unconfirmed = await call({ op: 'requirement.remove', initiative: 'panel', requirementId: 'R-1', reason: 'not wanted', expectedRev: record.rev })
  assert.equal(unconfirmed.ok, false, JSON.stringify(unconfirmed))
  assert.match(unconfirmed.text, /confirmation_required/)
  const stillThere = await readRecord(cwd)
  assert.equal(stillThere.requirements[0].archivedAt, undefined)
  const removed = await call({ op: 'requirement.remove', initiative: 'panel', requirementId: 'R-1', reason: 'the owner dropped it', confirm: true, expectedRev: stillThere.rev })
  assert.equal(removed.ok, true, JSON.stringify(removed))
  // W8-T2: the panel verb is the owner's DELETE: the row and its trace leave the record, the
  // board closes its own rows through its own writer, and a tombstone explains the removal.
  const after = await readRecord(cwd)
  assert.equal(after.requirements.some((entry) => entry.id === 'R-1'), false, 'the requirement is gone')
  assert.equal(after.trace.some((entry) => entry.requirementId === 'R-1'), false, 'the trace row is gone')
  assert.equal(removed.value.rev, after.rev, 'the answer names the new revision')
  assert.deepEqual(removed.value.closedTasks, ['TASK-1'], 'the board closed the traced row first')
  assert.equal(removed.value.tombstone, '.removed.jsonl')
  const tombstone = await readFile(join(cwd, 'docs', 'analysis', '.removed.jsonl'), 'utf8')
  assert.match(tombstone, /"requirementId":"R-1"/)
  assert.match(tombstone, /"reason":"the owner dropped it"/)
  assert.equal(events.at(-1).code, 'requirement_removed')
  assert.equal(events.at(-1).reason, 'the owner dropped it')
  assert.equal(events.at(-1).by, 'human')
})

test('the panel creates an initiative and removes it with confirmation and a tombstone', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'manual-control-init-'))
  const { call, events } = harness(cwd)
  const created = await call({ op: 'initiative.create', initiative: 'fresh', title: 'A fresh initiative', human: HUMAN })
  assert.equal(created.ok, true, JSON.stringify(created))
  assert.equal(existsSync(join(cwd, 'docs', 'analysis', 'fresh.json')), true)
  const open = await call({ op: 'initiative.create', initiative: 'fresh', title: 'Again', human: HUMAN })
  assert.equal(open.ok, false, JSON.stringify(open))
  const unconfirmed = await call({ op: 'initiative.remove', initiative: 'fresh', reason: 'done', expectedRev: created.value.rev })
  assert.equal(unconfirmed.ok, false, JSON.stringify(unconfirmed))
  assert.match(unconfirmed.text, /confirmation_required/)
  const removed = await call({ op: 'initiative.remove', initiative: 'fresh', reason: 'the owner closed it', confirm: true, expectedRev: created.value.rev })
  assert.equal(removed.ok, true, JSON.stringify(removed))
  assert.equal(existsSync(join(cwd, 'docs', 'analysis', 'fresh.json')), false)
  const tombstone = await readFile(join(cwd, 'docs', 'analysis', '.removed.jsonl'), 'utf8')
  assert.match(tombstone, /"initiative":"fresh"/)
  assert.match(tombstone, /"reason":"the owner closed it"/)
  assert.equal(events.at(-1).code, 'initiative_removed')
})

test('a decision closes a requirement with the owner reason in the journal, and the status rules still fire', async () => {
  const { cwd, rev } = await workspace()
  const { call, events } = harness(cwd)
  const noDate = await call({ op: 'decision', initiative: 'panel', requirementId: 'R-1', status: 'deferred', reason: 'later', ownerQuote: 'позже', expectedRev: rev })
  assert.equal(noDate.ok, false, JSON.stringify(noDate))
  assert.match(noDate.text, /deferral_expires_required/)
  const deferred = await call({ op: 'decision', initiative: 'panel', requirementId: 'R-1', status: 'deferred', reason: 'waiting for the owner', ownerQuote: 'позже решим', expiresAt: '2027-01-01T00:00:00.000Z', expectedRev: rev })
  assert.equal(deferred.ok, true, JSON.stringify(deferred))
  assert.equal(deferred.value.status, 'deferred')
  assert.equal(events.at(-1).code, 'requirement_decision')
  assert.equal(events.at(-1).reason, 'waiting for the owner')
  assert.equal(events.at(-1).citation, 'позже решим')
  assert.equal(events.at(-1).by, 'human')
  const record = await readRecord(cwd)
  assert.equal(record.requirements[0].status, 'deferred')
  assert.equal(record.requirements[0].reason, 'waiting for the owner')
  const rejected = await call({ op: 'decision', initiative: 'panel', requirementId: 'R-1', status: 'rejected', reason: 'not needed', ownerQuote: 'не нужно', expectedRev: record.rev })
  assert.equal(rejected.ok, true, JSON.stringify(rejected))
  assert.equal((await readRecord(cwd)).requirements[0].status, 'rejected')
})

test('the panel accepts a measured run through proofRuns and refuses a run the library does not accept', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'manual-control-run-'))
  const bootstrap = createService({}, { warn() {}, info() {} })
  const made = bootstrap.upsert(cwd, {
    initiative: 'panel',
    expectedRev: 0,
    human: HUMAN,
    patch: {
      title: 'Accept from the card',
      requestedSolution: 'the owner accepts the run',
      businessOutcome: { problem: 'no panel acceptance', outcome: 'the owner accepts', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'accept', actors: ['owner'], steps: ['accept'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'panel', responsibility: 'accept', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      sizing: { class: 'L1', reasons: ['one door'] },
      requirements: [{ id: 'R-1', kind: 'FR', text: 'The owner accepts a measured run.', acceptance: ['the run writes evidence', 'the requirement becomes proven'], capability: 'the owner accepts', status: 'unverified', source: ownerDocument(cwd), criteria: [{ id: 'AC-1', text: 'the run writes evidence' }, { id: 'AC-2', text: 'the requirement becomes proven' }] }],
      trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      status: 'ready',
    },
  })
  assert.equal(made.ok, true, JSON.stringify(made))
  const run = independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'], analysisRecord: 'panel', requirementId: 'R-1' })
  const cases = { runVerdict: (cwd2, query = {}) => runVerdictOf(cwd2, { ...query, implementerPreset: query.implementerPreset || 'backend' }), requirementVerdict: (cwd2, query = {}) => requirementVerdictOf(cwd2, query) }
  const { call } = harness(cwd, { cases })
  const before = await readFile(join(cwd, 'docs', 'analysis', 'panel.json'), 'utf8')
  const foreign = await call({ op: 'upsert', initiative: 'panel', expectedRev: made.rev, patch: {}, proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-MISSING', runId: 'RUN-X' }] })
  assert.equal(foreign.ok, false, JSON.stringify(foreign))
  assert.match(foreign.text, /independent_evidence_required|case|admissible/i)
  assert.equal(await readFile(join(cwd, 'docs', 'analysis', 'panel.json'), 'utf8'), before)
  const accepted = await call({ op: 'upsert', initiative: 'panel', expectedRev: made.rev, patch: {}, proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: run.caseId, runId: run.runId }] })
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
  const record = await readRecord(cwd)
  const requirement = record.requirements.find((entry) => entry.id === 'R-1')
  assert.equal(requirement.status, 'proven')
  const evidence = record.trace.find((row) => row.requirementId === 'R-1').tasks.find((task) => task.taskId === 'TASK-1').evidence
  assert.deepEqual(evidence.map((entry) => entry.caseId + '/' + entry.runId), ['CASE-1/RUN-1'])
})

test('the agent intake tool drafts but cannot confirm or archive', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'manual-control-'))
  const { tools, root, service } = harness(cwd)
  const seeded = service.upsert(cwd, { initiative: 'panel', by: 'human', human: HUMAN, patch: { title: 'Panel control', requirements: [REQUIREMENT] } })
  assert.equal(seeded.ok, true, JSON.stringify(seeded))
  const intake = tools.get('analysis_intake')
  assert.ok(intake !== undefined, 'analysis_intake is not mounted for the root agent')
  const exec = { agent: root }
  const draft = await intake.execute({ initiative: 'panel', action: 'draft', id: 'R-2', text: 'The owner wants a second requirement.', quote: 'владелец просит второе требование', capability: 'The owner can see a second capability.', acceptance: ['the second capability is observable'], human: HUMAN }, exec)
  assert.equal(draft.ok, true, JSON.stringify(draft))
  // CT-WRITE: confirm and archive are the owner's acts; this tool is the agent door.
  const confirm = await intake.execute({ initiative: 'panel', action: 'confirm', id: 'R-2', human: HUMAN }, exec)
  assert.equal(confirm.ok, false, JSON.stringify(confirm))
  assert.equal(confirm.code, 'human_origin_required')
  const archive = await intake.execute({ initiative: 'panel', action: 'archive', human: HUMAN }, exec)
  assert.equal(archive.ok, false, JSON.stringify(archive))
  assert.equal(archive.code, 'human_origin_required')
})

test('replay reads the requirement tombstone and marks the removed row deleted', async () => {
  const { cwd, rev } = await workspace()
  const { call, tools, root } = harness(cwd)
  const removed = await call({ op: 'requirement.remove', initiative: 'panel', requirementId: 'R-1', reason: 'the owner dropped it', confirm: true, expectedRev: rev })
  assert.equal(removed.ok, true, JSON.stringify(removed))
  const read = tools.get('analysis_read')
  assert.ok(read !== undefined, 'analysis_read is mounted')
  const replay = await read.execute({ initiative: 'panel', selector: 'replay' }, { agent: root })
  assert.equal(replay.ok, true, JSON.stringify(replay))
  const deleted = (replay.requirements ?? []).find((entry) => entry.id === 'R-1')
  assert.ok(deleted !== undefined, JSON.stringify(replay.requirements))
  assert.equal(deleted.deleted, true)
  assert.equal(deleted.deletedReason, 'the owner dropped it')
  assert.equal(deleted.deletedBy, 'human')
  const record = await readRecord(cwd)
  assert.equal(record.requirements.some((entry) => entry.id === 'R-1'), false, 'the live record no longer holds the row')
})
