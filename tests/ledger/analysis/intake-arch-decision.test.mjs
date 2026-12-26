/*
PROOF: a document decision with an explicit ARCH- id reaches the record through owner confirmation
Behavior: parsePlan reads ARCH-<NAME> decision ids in a pipe-table row and an E-D block (D<n> still
  works), an invalid ARCH id is reported; parseDocument carries id, decision text, rationale and
  requirementIds; preview shows the decision and commit writes decisions[] with that exact id,
  existing requirementIds and human origin; a repeated commit adds nothing; an unknown requirement
  id refuses the decision with a reason.
Fails when: ARCH- rows/blocks are dropped, an invalid id is accepted silently, requirementIds are
  lost, commit duplicates a decision, or an unknown requirement id is written.
Production path: scripts/lib/plan/parse.mjs, scripts/lib/plan/intake.mjs,
  scripts/ledger/analysis/lib/analysis-document-intake.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'
import { parsePlan } from '../../../scripts/lib/plan/parse.mjs'
import { parseDocument } from '../../../scripts/lib/plan/intake.mjs'

const HUMAN = { what: 'record the architect decision', why: 'owner approves the shown text', status: 'checked', fromYou: 'approve ARCH-PLANEXEC' }
const INIT = 'arch-decision'

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-arch-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases'), { recursive: true })
  const service = createService({}, { warn() {}, info() {} })
  const made = await service.upsert(cwd, { initiative: INIT, expectedRev: 0, human: HUMAN, by: 'human', patch: {
    title: 'Architect decision', requestedSolution: 'record the decision', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'record', actors: ['owner'], steps: ['approve'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'service', responsibility: 'record', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one'] }, status: 'draft',
    requirements: [{ id: 'R-PLANEXEC', kind: 'FR', text: 'Execution conditions live in the plan item.', acceptance: ['AC-1: recorded'], capability: 'plan item', status: 'unverified', source: { kind: 'owner', by: 'owner', quote: 'plan item' } }],
    trace: [{ requirementId: 'R-PLANEXEC', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    decisions: [],
  } })
  assert.equal(made.ok, true, JSON.stringify(made))
  return { cwd, service, rev: made.rev }
}

const TABLE_DOC = `# Plan
**Initiative:** arch-decision

| ID | Decision | Rationale | Requirements |
|---|---|---|---|
| ARCH-PLANEXEC | Условия исполнения и связи храню в пункте плана. | Архитектор предложил модель. | R-PLANEXEC |
`

test('the parser reads ARCH- decision ids in a table row and an E-D block, and reports an invalid one', () => {
  const parsed = parsePlan(TABLE_DOC)
  const row = parsed.decisions.find((entry) => entry.id === 'ARCH-PLANEXEC')
  assert.ok(row !== undefined, JSON.stringify(parsed.decisions))
  assert.equal(row.text.includes('Условия исполнения'), true)
  const block = parsePlan('E-D1\nOld decision\nOld recommendation\n\nARCH-PLAN-2\nNew decision\nArchitect rationale\n')
  assert.equal(block.decisions.some((entry) => entry.id === 'E-D1' && entry.text === 'Old decision'), true)
  const arch = block.decisions.find((entry) => entry.id === 'ARCH-PLAN-2')
  assert.ok(arch !== undefined, JSON.stringify(block.decisions))
  assert.equal(arch.text, 'New decision')
  assert.equal(arch.recommendation, 'Architect rationale')
  const invalid = parsePlan('| ID | Decision |\n|---|---|\n| ARCH- | broken id |\n')
  assert.equal(invalid.decisions.some((entry) => entry.id === 'ARCH-'), false)
  assert.ok(invalid.gaps.some((line) => /invalid id/.test(line)), JSON.stringify(invalid.gaps))
  const heading = parseDocument('### Decision: ARCH-PLAN-2 — New decision\nrationale: Architect rationale\nrequirements: R-PLANEXEC\n')
  assert.equal(heading.decisions[0]?.id, 'ARCH-PLAN-2')
  assert.equal(heading.decisions[0]?.decision, 'New decision')
  assert.equal(heading.decisions[0]?.rationale, 'Architect rationale')
  assert.deepEqual(heading.decisions[0]?.requirementIds, ['R-PLANEXEC'])
  const documentInvalid = parseDocument('## Decisions\n| ID | Decision |\n|---|---|\n| ARCH- | broken id |\n')
  assert.equal(documentInvalid.decisions.some((entry) => entry.id === 'ARCH-'), false)
  assert.ok(documentInvalid.unrecognized.some((entry) => /invalid/.test(entry.reason)), JSON.stringify(documentInvalid.unrecognized))
})

test('intake preview and commit record ARCH-PLANEXEC with id, text, rationale, requirementIds and human origin', async () => {
  const { cwd, service, rev } = await workspace()
  const preview = await service.documentIntake(cwd, { action: 'preview', text: TABLE_DOC })
  assert.equal(preview.ok, true, JSON.stringify(preview))
  assert.equal(preview.rev, rev)
  const shown = preview.added.decisions.find((row) => row.id === 'ARCH-PLANEXEC')
  assert.ok(shown !== undefined, JSON.stringify(preview.added.decisions))
  assert.equal(shown.decision, 'Условия исполнения и связи храню в пункте плана.')
  assert.equal(shown.rationale, 'Архитектор предложил модель.')
  assert.deepEqual(shown.requirementIds, ['R-PLANEXEC'])
  const commit = await service.documentIntake(cwd, { action: 'commit', text: TABLE_DOC, expectedRev: preview.rev, documentHash: preview.documentHash })
  assert.equal(commit.ok, true, JSON.stringify(commit))
  assert.equal(commit.committed.decisions.written.includes('ARCH-PLANEXEC'), true)
  const recordPath = join(cwd, 'docs', 'analysis', INIT + '.json')
  const record = JSON.parse(await readFile(recordPath, 'utf8'))
  const stored = record.decisions.find((row) => row.id === 'ARCH-PLANEXEC')
  assert.ok(stored !== undefined, JSON.stringify(record.decisions))
  assert.equal(stored.decision, 'Условия исполнения и связи храню в пункте плана.')
  assert.equal(stored.rationale, 'Архитектор предложил модель.')
  assert.deepEqual(stored.requirementIds, ['R-PLANEXEC'])
  assert.equal(record.updatedBy, 'human')
  const repeatPreview = await service.documentIntake(cwd, { action: 'preview', text: TABLE_DOC })
  assert.equal(repeatPreview.added.decisions.length, 0)
  assert.equal(repeatPreview.changed.decisions.length, 0)
  const repeat = await service.documentIntake(cwd, { action: 'commit', text: TABLE_DOC, expectedRev: repeatPreview.rev, documentHash: repeatPreview.documentHash })
  assert.equal(repeat.ok, true, JSON.stringify(repeat))
  assert.equal(repeat.committed.decisions.written.length, 0)
  const after = JSON.parse(await readFile(recordPath, 'utf8'))
  assert.equal(after.decisions.filter((row) => row.id === 'ARCH-PLANEXEC').length, 1)
})

test('a decision naming a requirement outside the record is refused with a reason', async () => {
  const { cwd, service } = await workspace()
  const doc = TABLE_DOC.replace('| R-PLANEXEC |', '| R-MISSING |')
  const preview = await service.documentIntake(cwd, { action: 'preview', text: doc })
  assert.equal(preview.added.decisions.length, 0)
  const refused = preview.refused.decisions.find((row) => row.id === 'ARCH-PLANEXEC')
  assert.equal(refused?.code, 'decision_requirement_unknown')
  assert.match(String(refused?.message), /R-MISSING/)
})
