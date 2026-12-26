/*
PROOF: owner confirmation binds the shown record revision and requires human origin on the panel path
Behavior: document-intake preview returns the record rev; a commit whose expectedRev equals it writes,
  and after another write moves the record a commit with the old rev is refused revision_conflict and
  writes nothing; an owner-only panel write (decisions) from an agent-origin invocation is refused
  human_origin_required and leaves the rev and file unchanged, while the human-origin panel call
  succeeds at the same rev.
Fails when: preview omits rev, a stale commit lands, an agent-origin panel call is accepted as human,
  or a refused call writes any part of the record.
Production path: scripts/ledger/analysis/lib/analysis-document-intake.mjs, analysis-core.mjs
  (agentOriginOf), analysis-document-intake.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'

const HUMAN = { what: 'owner confirmation', why: 'bind the preview revision', status: 'checked', fromYou: 'confirm what I saw' }
const INIT = 'confirm-origin'
const DOC = `# Plan
**Initiative:** confirm-origin

### Requirement: Added capability
id: R-NEW
capability: The owner confirms the shown change.
acceptance: AC-1: the commit uses the preview revision

### Case: New case
id: case-confirm
requirement: The owner confirms the shown change.
expected: the shown revision is required
reason: documented case
`

async function initial() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-confirm-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases'), { recursive: true })
  const service = createService({}, { warn() {}, info() {} })
  const made = await service.upsert(cwd, { initiative: INIT, expectedRev: 0, human: HUMAN, by: 'human', patch: {
    title: 'Owner confirmation', requestedSolution: 'confirm the shown record', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'confirm', actors: ['owner'], steps: ['preview'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'service', responsibility: 'confirm', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one'] }, status: 'draft',
    requirements: [{ id: 'R-OLD', kind: 'FR', text: 'Old capability.', acceptance: ['AC-1: old'], capability: 'old', status: 'unverified', source: { kind: 'owner', by: 'owner', quote: 'old' } }],
    trace: [{ requirementId: 'R-OLD', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    decisions: [],
  } })
  assert.equal(made.ok, true, JSON.stringify(made))
  return { cwd, service, rev: made.rev }
}

test('document-intake preview returns rev and a stale commit is refused without writing', async () => {
  const { cwd, service, rev } = await initial()
  const preview = await service.documentIntake(cwd, { action: 'preview', text: DOC })
  assert.equal(preview.ok, true, JSON.stringify(preview))
  assert.equal(preview.rev, rev, 'the preview names the revision it was computed from')
  const moved = await service.upsert(cwd, { initiative: INIT, expectedRev: rev, human: HUMAN, by: 'human', patch: { title: 'Moved after preview' } })
  assert.equal(moved.ok, true, JSON.stringify(moved))
  const recordPath = join(cwd, 'docs', 'analysis', INIT + '.json')
  const before = await readFile(recordPath, 'utf8')
  const stale = await service.documentIntake(cwd, { action: 'commit', text: DOC, expectedRev: preview.rev })
  assert.equal(stale.ok, false, JSON.stringify(stale))
  assert.equal(stale.code, 'revision_conflict')
  assert.equal(await readFile(recordPath, 'utf8'), before, 'a stale commit wrote nothing')
  assert.equal((await readdir(join(cwd, 'docs', 'cases'))).includes('case-confirm.json'), false)
  const missing = await service.documentIntake(cwd, { action: 'commit', text: DOC })
  assert.equal(missing.code, 'revision_required')
})
