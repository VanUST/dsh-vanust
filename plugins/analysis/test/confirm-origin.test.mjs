/*
PROOF: owner confirmation binds the shown record revision and requires human origin on the panel path
Behavior: document-intake preview returns the record rev; a commit whose expectedRev equals it writes,
  and after another write moves the record a commit with the old rev is refused revision_conflict and
  writes nothing; an owner-only panel write (decisions) from an agent-origin invocation is refused
  human_origin_required and leaves the rev and file unchanged, while the human-origin panel call
  succeeds at the same rev.
Fails when: preview omits rev, a stale commit lands, an agent-origin panel call is accepted as human,
  or a refused call writes any part of the record.
Production path: plugins/analysis/lib/analysis-apply-command.mjs, analysis-core.mjs
  (agentOriginOf), analysis-document-intake.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../store.mjs'
import { apply } from '../analysis.mjs'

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

function panel(cwd) {
  const commands = new Map(), registry = new Map(), tools = new Map(), handlers = []
  const ctx = { logger: { warn() {}, info() {} }, provide(name, value) { registry.set(name, value); return value },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} }, get(name) { return registry.get(name) },
    commands: { register(command) { commands.set(command.name, command); return () => {} } },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard() {} },
    on(event, handler) { if (event === 'agent/created') handlers.push(handler) } }
  apply(ctx)
  return { command: commands.get('analysis'), service: registry.get('analysis') }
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

test('an agent-origin panel write of decisions is refused; the human panel call succeeds at the same rev', async () => {
  const { cwd } = await initial()
  const { command, service } = panel(cwd)
  const recordPath = join(cwd, 'docs', 'analysis', INIT + '.json')
  const loaded = service.read(cwd, { initiative: INIT })
  assert.equal(loaded.ok, true, JSON.stringify(loaded))
  const rev = loaded.rev
  const before = await readFile(recordPath, 'utf8')
  const op = { op: 'upsert', initiative: INIT, expectedRev: rev, patch: { decisions: [{ id: 'DEC-1', decision: 'The decision the owner confirmed.', rationale: 'the shown text', alternatives: ['other - rejected'], requirementIds: ['R-OLD'] }] } }
  for (const agent of [
    { id: 'agent-session', session: { header: { id: 'agent-session', cwd, origin: 'agent' } } },
    { id: 'child-session', session: { header: { id: 'child-session', cwd, origin: 'subagent' } } },
  ]) {
    const refused = await command.handler({ rawInput: JSON.stringify(op), agent })
    assert.equal(refused.kind, 'error', refused.text)
    assert.match(refused.text, /human_origin_required/)
    assert.equal(await readFile(recordPath, 'utf8'), before, 'the agent-origin call wrote nothing')
  }
  const intakeRefused = await service.documentIntake(cwd, { action: 'commit', text: DOC, expectedRev: rev, by: 'agent' })
  assert.equal(intakeRefused.code, 'human_origin_required')
  assert.equal(await readFile(recordPath, 'utf8'), before)
  const human = await command.handler({ rawInput: JSON.stringify(op), agent: { id: 'owner-session', session: { header: { id: 'owner-session', cwd } } } })
  assert.equal(human.kind, 'success', human.text)
  const after = JSON.parse(await readFile(recordPath, 'utf8'))
  assert.equal(after.rev, rev + 1)
  assert.equal(after.decisions[0].id, 'DEC-1')
})
