/*
PROOF: document intake parses a pasted plan-format document into entities, previews added/changed/removed, commits idempotently and serves /analysis document-intake.
Behavior: parseDocument returns items/requirements/cases/decisions with explicit id or folded-title slug, own raw text and no document path/hash/span; preview groups added/changed/removed by kind and reports unrecognized regions; commit writes only added/changed requirements (capability and acceptance required), cases and decisions, never deletes absent entities, and a second commit writes nothing; the /analysis command serves preview and commit.
Fails when: a document identity is persisted, absence deletes an entity, a half requirement is stored, a second commit changes a file, or the panel op is missing.
Production path: scripts/lib/plan/intake.mjs, plugins/analysis/lib/analysis-document-intake.mjs, analysis-apply-command.mjs, plugins/test-cases/lib/document-case.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../store.mjs'
import { apply } from '../analysis.mjs'
import { parseDocument } from '../../../scripts/lib/plan/intake.mjs'
import { commitDocumentCase } from '../../test-cases/lib/document-case.mjs'
import { createStateService } from '../../project-state/lib/core.mjs'

const HUMAN = { what: 'document intake test', why: 'the owner pastes a plan', status: 'checked', fromYou: 'paste the plan' }
const INIT = 'intake-test'

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-intake-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases'), { recursive: true })
  const service = createService({}, { warn() {}, info() {} })
  const requirement = (id, capability, check) => ({ id, kind: 'FR', text: capability, capability, acceptance: [check], status: 'unverified', source: { kind: 'owner', by: 'owner', quote: capability } })
  const trace = (id) => ({ requirementId: id, processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] })
  const made = await service.upsert(cwd, { initiative: INIT, expectedRev: 0, human: HUMAN, by: 'human', patch: {
    title: 'Document intake', requestedSolution: 'parse and commit', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'p', actors: ['owner'], steps: ['paste'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'r', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one'] }, status: 'draft',
    requirements: [requirement('R-OLD', 'Old capability', 'AC-1: old check'), requirement('R-GONE', 'Gone capability', 'AC-1: gone check')],
    trace: [trace('R-OLD'), trace('R-GONE')],
    decisions: [{ id: 'DEC-OLD', decision: 'Old decision', rationale: 'old reason', alternatives: ['old path - rejected because old'], requirementIds: ['R-OLD'] }, { id: 'DEC-GONE', decision: 'Gone decision', rationale: 'gone', alternatives: [], requirementIds: [] }],
  } })
  assert.equal(made.ok, true, JSON.stringify(made))
  return { cwd, service }
}

const DOC = `# Plan
**Initiative:** intake-test

### W1 — Wave one (L1)
**W1-T1 · Do the work · BACKEND · L1** — Objective: work. Accept: the work shows.

### Requirement: Updated capability
id: R-OLD
capability: The owner can preview a pasted document before committing it.
acceptance: AC-1: preview returns the added requirement

### Requirement: Added capability
id: R-NEW
capability: The owner can see which entities are new.
acceptance: AC-1: the preview lists added requirements

### Requirement: Half requirement
id: R-BAD
title: Missing capability and acceptance

### Case: Old case
id: case-old
requirement: Old case requirement
expected: The changed outcome
reason: documented case

### Case: New case
id: case-new
requirement: New case requirement
expected: The new outcome
reason: documented case

### Decision: Updated decision
id: DEC-OLD
decision: Absence is reported, never applied.
rationale: A pasted document is partial.
alternatives: deleting absent rows - rejected because it loses the record
requirementIds: R-OLD

### Plan item: Wire the intake
id: PLAN-I1
verification: case
completionCondition: the preview and commit agree and the item is approved
stopReasons: a link does not resolve; a requirement is refused
batchId: B-1
requirements: R-NEW
cases: case-new
order: 1

### Plan item: Unresolved link
id: PLAN-BAD
verification: proof
completionCondition: never while the link is missing
links: req:R-MISSING

## Unparseable region
### Requirement
UNPARSEABLE-UNIQUE-TEXT
`

test('parseDocument gives stable identity, own raw text and no document identity', () => {
  const parsed = parseDocument(DOC)
  const req = parsed.requirements.find((row) => row.id === 'R-NEW')
  assert.ok(req !== undefined)
  assert.equal(req.raw.includes('R-NEW'), true)
  assert.equal(req.raw.includes('UNPARSEABLE-UNIQUE-TEXT'), false)
  assert.equal(parsed.requirements.some((row) => row.id === 'R-BAD' && row.title === 'Missing capability and acceptance'), true, 'explicit id wins over the slug')
  const noId = parseDocument('### Requirement: The Földer Title\ncapability: A capability\nacceptance: AC-1: a check\n')
  assert.equal(noId.requirements[0].id, 'the-földer-title', 'no id falls back to the folded-title slug')
  assert.equal(noId.requirements[0].raw.includes('Földer'), true)
  const sluggedPlan = parseDocument('### Plan item: The Földer Plan\nverification: proof\ncompletionCondition: done\nstopReasons: one; two\nbatchId: B-2\n')
  assert.equal(sluggedPlan.items[0].id, 'the-földer-plan')
  assert.equal(sluggedPlan.items[0].verification, 'proof')
  assert.equal(sluggedPlan.items[0].completionCondition, 'done')
  assert.deepEqual(sluggedPlan.items[0].stopReasons, ['one', 'two'])
  assert.equal(sluggedPlan.items[0].batchId, 'B-2')
  assert.equal(parsed.items.some((row) => row.id === 'W1-T1'), true)
  const wire = parsed.items.find((row) => row.id === 'PLAN-I1')
  assert.equal(wire.verification, 'case')
  assert.equal(wire.completionCondition, 'the preview and commit agree and the item is approved')
  assert.deepEqual(wire.stopReasons, ['a link does not resolve', 'a requirement is refused'])
  assert.equal(wire.batchId, 'B-1')
  assert.deepEqual(wire.links, [{ kind: 'req', id: 'R-NEW' }, { kind: 'case', id: 'case-new' }])
  assert.equal(parsed.items.some((row) => row.id === 'PLAN-BAD' && row.links.some((link) => link.id === 'R-MISSING')), true)
  assert.equal(parsed.cases.some((row) => row.id === 'case-new'), true)
  assert.equal(parsed.decisions.some((row) => row.id === 'DEC-OLD'), true)
  assert.equal(parsed.unrecognized.some((row) => row.heading === '### Requirement' && row.reason.includes('not guessed')), true)
  for (const entity of [...parsed.items, ...parsed.requirements, ...parsed.cases, ...parsed.decisions]) {
    assert.equal('path' in entity, false)
    assert.equal('line' in entity, false)
    assert.equal('span' in entity, false)
    assert.equal(typeof entity.raw, 'string')
  }
})

test('preview and commit add, change, report removed, refuse half requirements and stay idempotent', async () => {
  const { cwd, service } = await workspace()
  assert.equal(commitDocumentCase(cwd, { id: 'case-old', title: 'Old case', requirement: 'Old case requirement', expected: 'The old outcome' }).action, 'created')
  assert.equal(commitDocumentCase(cwd, { id: 'case-gone', title: 'Gone case', requirement: 'Gone requirement', expected: 'Gone outcome' }).action, 'created')
  const core = createStateService({ cwd })
  await core.ready
  const seeded = await core.create('plan', { title: 'Gone item', recordId: INIT, itemId: 'PLAN-GONE', origin: 'human' })
  assert.equal(seeded.ok, true, JSON.stringify(seeded))
  const preview = await service.documentIntake(cwd, { action: 'preview', text: DOC })
  assert.equal(preview.ok, true, JSON.stringify(preview))
  assert.equal(preview.initiative, INIT)
  assert.equal(preview.rev, 1, 'the preview carries the revision it was computed from')
  assert.equal(preview.added.items.some((row) => row.id === 'PLAN-I1' && row.verification === 'case' && row.completionCondition.includes('approved') && row.stopReasons.length === 2 && row.batchId === 'B-1'), true)
  assert.equal(preview.added.items.some((row) => row.id === 'PLAN-BAD' && Array.isArray(row.unresolvedLinks) && row.unresolvedLinks.some((link) => link.id === 'R-MISSING')), true)
  assert.equal(preview.removed.items.some((row) => row.id === 'PLAN-GONE'), true)
  assert.equal(preview.added.requirements.some((row) => row.id === 'R-NEW'), true)
  assert.equal(preview.changed.requirements.some((row) => row.id === 'R-OLD'), true)
  assert.equal(preview.removed.requirements.some((row) => row.id === 'R-GONE'), true)
  assert.equal(preview.added.cases.some((row) => row.id === 'case-new'), true)
  assert.equal(preview.changed.cases.some((row) => row.id === 'case-old'), true)
  assert.equal(preview.removed.cases.some((row) => row.id === 'case-gone'), true)
  assert.equal(preview.changed.decisions.some((row) => row.id === 'DEC-OLD'), true)
  assert.equal(preview.removed.decisions.some((row) => row.id === 'DEC-GONE'), true)
  assert.equal(preview.refused.requirements.some((row) => row.id === 'R-BAD' && row.code === 'intake_capability_required'), true)
  assert.equal(preview.unrecognized.some((row) => row.heading === '### Requirement' && row.reason.includes('not guessed')), true)

  const first = await service.documentIntake(cwd, { action: 'commit', text: DOC, expectedRev: preview.rev, documentHash: preview.documentHash })
  assert.equal(first.ok, true, JSON.stringify(first))
  const wireWritten = first.committed.items.written.find((row) => row.id === 'PLAN-I1')
  assert.equal(wireWritten?.action, 'created', JSON.stringify(first.committed.items))
  assert.equal(wireWritten?.status, 'proposed')
  assert.equal(first.committed.items.unapproved.some((row) => row.id === 'PLAN-BAD' && row.code === 'plan_link_unresolved'), true, JSON.stringify(first.committed.items))
  const wireFile = await readFile(join(cwd, 'state', 'plan', wireWritten.planId + '.md'), 'utf8')
  assert.match(wireFile, /^status: proposed$/m)
  assert.match(wireFile, /^\s+- kind: req$/m)
  assert.match(wireFile, /^\s+- kind: test$/m)
  assert.match(wireFile, /^\s+id: TEST-001$/m)
  const newReq = (await core.list('req')).rows.find((row) => row.analysisRef?.requirementId === 'R-NEW')
  assert.ok(newReq !== undefined, 'the linked requirement was mirrored before the plan item')
  assert.match(wireFile, new RegExp('id: ' + newReq.id))
  assert.equal((await core.list('task')).rows.length, 0, 'intake created no tasks')
  assert.equal((await core.get(seeded.id)).frontmatter.status, 'proposed', 'an absent plan item was not deleted')
  assert.equal(first.committed.requirements.written.includes('R-NEW'), true)
  assert.equal(first.committed.requirements.written.includes('R-OLD'), true)
  assert.equal(first.committed.requirements.written.includes('R-BAD'), false)
  assert.equal(first.committed.cases.written.some((row) => row.id === 'case-new' && row.action === 'created'), true)
  assert.equal(first.committed.cases.written.some((row) => row.id === 'case-old' && row.action === 'updated'), true)
  assert.equal(first.committed.decisions.written.includes('DEC-OLD'), true)
  assert.equal(first.committed.items.previewOnly, undefined, 'plan items are committed through the state core')
  const recordAfter = await readFile(join(cwd, 'docs', 'analysis', INIT + '.json'), 'utf8')
  const record = JSON.parse(recordAfter)
  assert.equal(record.requirements.some((row) => row.id === 'R-NEW' && row.capability !== '' && row.acceptance.length > 0), true)
  for (const id of ['R-NEW', 'R-OLD']) {
    const landed = record.requirements.find((row) => row.id === id)
    assert.equal(landed?.draft, false, id + ' lands confirmed at intake, not as a draft')
    assert.equal(landed?.source?.by, 'owner', id + ' carries the owner origin')
    assert.equal(landed?.source?.kind, 'document', id + ' keeps the document as its source, not an owner quote')
    assert.equal(landed?.source?.document?.sha256, createHash('sha256').update(DOC, 'utf8').digest('hex'), id + ' stores the document hash separately')
  }
  assert.equal(record.status, 'ready', 'the owner commit keeps the record ready')
  assert.equal(record.requirements.some((row) => row.id === 'R-BAD'), false, 'a half requirement was stored')
  assert.equal(record.requirements.some((row) => row.id === 'R-GONE'), true, 'an absent requirement was deleted')
  assert.equal(record.decisions.some((row) => row.id === 'DEC-GONE'), true, 'an absent decision was deleted')
  assert.equal((await readdir(join(cwd, 'docs', 'cases'))).includes('case-gone.json'), true, 'an absent case was deleted')
  const caseAfter = await readFile(join(cwd, 'docs', 'cases', 'case-new.json'), 'utf8')
  const docHash = createHash('sha256').update(DOC, 'utf8').digest('hex')
  for (const bytes of [recordAfter, caseAfter]) {
    assert.equal(bytes.includes(cwd), false, 'the local workspace path was persisted')
    assert.equal(bytes.includes('UNPARSEABLE-UNIQUE-TEXT'), false, 'an unrecognized region was persisted')
  }
  assert.equal(caseAfter.includes(docHash), false, 'the case does not carry the document hash')
  const sourceDocument = JSON.parse(recordAfter).requirements.find((row) => row.id === 'R-NEW')?.source?.document
  assert.equal(sourceDocument?.sha256, docHash.replace(/^sha256:/, ''), 'the document source carries its own hash')

  const journalAfterFirst = await readFile(join(cwd, 'state', 'events.jsonl'), 'utf8')
  const second = await service.documentIntake(cwd, { action: 'commit', text: DOC, expectedRev: first.rev, documentHash: first.documentHash })
  assert.equal(await readFile(join(cwd, 'state', 'events.jsonl'), 'utf8'), journalAfterFirst, 'a repeat appends nothing to the journal')
  assert.equal(second.committed.items.written.length, 0)
  assert.equal(second.changed.items.length, 0)
  assert.equal(second.removed.items.some((row) => row.id === 'PLAN-GONE'), true)
  assert.equal(second.committed.requirements.written.length, 0)
  assert.equal(second.committed.cases.written.length, 0)
  assert.equal(second.committed.decisions.written.length, 0)
  assert.equal(second.changed.requirements.length, 0)
  assert.equal(second.changed.cases.length, 0)
  assert.equal(second.changed.decisions.length, 0)
  assert.equal(second.added.requirements.some((row) => row.id === 'R-BAD'), true, 'the refused half requirement is reported again, never stored')
  const changedDoc = DOC.replace('verification: case', 'verification: independent').replace('the preview and commit agree and the item is approved', 'the plan item is checked independently')
  const changedPreview = await service.documentIntake(cwd, { action: 'preview', text: changedDoc })
  const changedItem = changedPreview.changed.items.find((row) => row.id === 'PLAN-I1')
  assert.equal(changedItem?.changes.includes('verification'), true, JSON.stringify(changedPreview.changed.items))
  assert.equal(changedItem?.changes.includes('completionCondition'), true)
  const changedCommit = await service.documentIntake(cwd, { action: 'commit', text: changedDoc, expectedRev: changedPreview.rev, documentHash: changedPreview.documentHash })
  const changedWritten = changedCommit.committed.items.written.find((row) => row.id === 'PLAN-I1')
  assert.equal(changedWritten?.action, 'updated')
  assert.equal(changedWritten?.status, 'proposed')
  const changedFile = await readFile(join(cwd, 'state', 'plan', wireWritten.planId + '.md'), 'utf8')
  assert.match(changedFile, /^verification: independent$/m)
  assert.match(changedFile, /^revision: 2$/m)
})

test('a refused plan item keeps the intake requirement unconfirmed and stores no completed operation', async () => {
  const { cwd, service } = await workspace()
  const doc = `# Plan
**Initiative:** intake-test

### Requirement: Plan item refusal
id: R-ITEM
capability: The owner sees a refused plan item.
acceptance: AC-1: the requirement stays a draft

### Plan item: Bad verification
id: PLAN-BAD-V
verification: impossible
`
  const preview = await service.documentIntake(cwd, { action: 'preview', text: doc })
  const result = await service.documentIntake(cwd, { action: 'commit', text: doc, expectedRev: preview.rev, documentHash: preview.documentHash, operationId: 'op-bad-plan', by: 'human' })
  assert.ok((result?.committed?.items?.refused ?? []).length > 0, 'the refused plan item is visible')
  const record = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', INIT + '.json'), 'utf8'))
  assert.equal(record.requirements.find((row) => row.id === 'R-ITEM')?.draft, true, 'a refused plan item keeps the requirement unconfirmed')
  assert.equal((record.consentOperations ?? []).some((op) => op.id === 'op-bad-plan'), false, 'no completed operation is stored')
})

test('the /analysis command serves document-intake preview and commit', async () => {
  const { cwd } = await workspace()
  const commands = new Map(), registry = new Map(), tools = new Map(), handlers = []
  const ctx = { logger: { warn() {}, info() {} }, provide(name, value) { registry.set(name, value); return value }, effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} }, get(name) { return registry.get(name) }, commands: { register(command) { commands.set(command.name, command); return () => {} } }, tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard() {} }, on(event, handler) { if (event === 'agent/created') handlers.push(handler) } }
  apply(ctx)
  const agent = { id: 'panel-owner', session: { id: 'panel-owner', header: { id: 'panel-owner', cwd, agentPreset: 'orchestrator' } } }
  for (const handler of handlers) handler({ agent: { ...agent, ctx: { tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard() {} }, systemPrompt: { section() {} } } } })
  const command = commands.get('analysis')
  const preview = await command.handler({ rawInput: JSON.stringify({ op: 'document-intake', action: 'preview', text: DOC }), agent })
  assert.equal(preview.kind, 'success', preview.text)
  const previewed = JSON.parse(preview.text)
  assert.equal(previewed.rev, 1, 'the command preview carries the revision the panel sends back')
  assert.equal(previewed.added.requirements.some((row) => row.id === 'R-NEW'), true)
  assert.equal(previewed.added.items.some((row) => row.id === 'PLAN-I1'), true)
  const commit = await command.handler({ rawInput: JSON.stringify({ op: 'document-intake', action: 'commit', text: DOC, expectedRev: previewed.rev, documentHash: previewed.documentHash }), agent })
  assert.equal(commit.kind, 'success', commit.text)
  const committed = JSON.parse(commit.text)
  assert.equal(committed.committed.requirements.written.includes('R-NEW'), true)
  assert.equal(committed.committed.items.written.some((row) => row.id === 'PLAN-I1'), true)
})

test('a failed commit leaves a changed confirmed requirement as a draft and the same operationId confirms it on retry', async () => {
  const { cwd, service } = await workspace()
  const current = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', INIT + '.json'), 'utf8'))
  const ready = await service.upsert(cwd, { initiative: INIT, expectedRev: current.rev, by: 'human', human: HUMAN, patch: { status: 'ready' }, resolveImpacts: 'all' })
  assert.equal(ready.ok, true, JSON.stringify(ready))
  const doc = `# Plan
**Initiative:** intake-test

### Requirement: Changed capability
id: R-OLD
capability: Changed capability
acceptance: AC-1: new check

### Case: Retry case
id: case-retry
requirement: Retry case requirement
expected: The changed requirement is confirmed on retry
reason: documented case
`
  const preview = await service.documentIntake(cwd, { action: 'preview', text: doc })
  const caseDir = join(cwd, 'docs', 'cases')
  // A directory where the case file would be refuses the write on every platform; chmod 0o555
  // does not stop writes on Windows.
  await mkdir(join(caseDir, 'case-retry.json'), { recursive: true })
  let failed
  try {
    failed = await service.documentIntake(cwd, { action: 'commit', text: doc, expectedRev: preview.rev, documentHash: preview.documentHash, operationId: 'op-changed', by: 'human' })
  } catch (error) {
    failed = { ok: false, code: 'write_failed', message: error instanceof Error ? error.message : String(error) }
  }
  await rm(join(caseDir, 'case-retry.json'), { recursive: true, force: true })
  const afterFail = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', INIT + '.json'), 'utf8'))
  assert.equal(afterFail.requirements.find((row) => row.id === 'R-OLD')?.draft, true, 'the changed requirement is a draft before consent')
  assert.equal((afterFail.consentOperations ?? []).some((op) => op.id === 'op-changed'), false, 'no completed operation on failure')
  assert.ok(failed.ok !== false || failed.committed?.cases?.refused?.length > 0)
  const again = await service.documentIntake(cwd, { action: 'preview', text: doc })
  const retried = await service.documentIntake(cwd, { action: 'commit', text: doc, expectedRev: again.rev, documentHash: again.documentHash, operationId: 'op-changed', by: 'human' })
  assert.notEqual(retried.ok, false, JSON.stringify(retried))
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', INIT + '.json'), 'utf8'))
  assert.equal(after.requirements.find((row) => row.id === 'R-OLD')?.draft, false, 'the retry confirms the changed requirement')
  assert.equal(after.status, 'ready')
  assert.equal((after.consentOperations ?? []).filter((op) => op.id === 'op-changed').length, 1)
})
