/*
PROOF: the panel's manual-control verbs write through the same rules the model tools use
Behavior: the /analysis command creates and edits a requirement, removes it from the plan with
  confirmation and a reason (the row, the history entry and the trace stay), creates an
  initiative from a title and removes it with confirmation and a tombstone; a decision closes a
  requirement as deferred or rejected with the owner's reason written to the journal; an
  acceptance carries proofRuns through the same admission the tool uses, so a run the case
  library does not accept is refused and nothing is written.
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
import { independentRun, ownerDocument } from './proof-fixture.mjs'
import { runVerdictOf } from '../../test-cases/lib/acceptance.mjs'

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
  registry.set('ccProjectState', {
    open: () => ({ journal: async (event) => { events.push(event) } }),
    regenerateViews: async () => ({ ok: true }),
  })
  if (cases !== undefined) registry.set('cases', cases)
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} },
    get(name) { return registry.get(name) },
    commands: { register(command) { commands.set(command.name, command); return () => {} } },
    tools: { register() { return () => {} } },
    on() {},
  }
  apply(ctx)
  const command = commands.get('analysis')
  const call = async (op) => {
    const out = await command.handler({ rawInput: JSON.stringify(op), agent: { id: 'owner-session', session: { header: { cwd } } } })
    return out.kind === 'success' ? { ok: true, value: JSON.parse(out.text) } : { ok: false, text: out.text }
  }
  return { call, service: registry.get('analysis'), events }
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
  const after = await readRecord(cwd)
  const row = after.requirements.find((entry) => entry.id === 'R-1')
  assert.equal(row.archivedAt, removed.value.archivedAt)
  assert.equal(row.archiveReason, 'the owner dropped it')
  assert.equal(after.trace.find((entry) => entry.requirementId === 'R-1').tasks[0].taskId, 'TASK-1', 'the trace is kept')
  assert.equal(service.activeRequirements(after).some((entry) => entry.id === 'R-1'), false, 'the requirement left the active plan')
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
  const run = independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'] })
  const cases = { runVerdict: (cwd2, query = {}) => runVerdictOf(cwd2, { ...query, implementerPreset: query.implementerPreset || 'backend' }) }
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
