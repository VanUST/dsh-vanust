/*
PROOF: the Analysis Record no longer carries spec/specProposal and the panel no longer has spec.confirm
Behavior: an old record without these fields reads unchanged with the same fingerprint; a human write
  carrying spec or specProposal is refused as an unknown field and the file keeps its bytes and rev;
  analysisSchema names neither field and has no spec shape; the /analysis command refuses spec.confirm
  as an unknown op; the service exposes no confirmSpec.
Fails when: spec/specProposal is accepted or normalized, an old record gains them, the schema still
  advertises the SPEC shape, or the old command is still served.
Production path: plugins/analysis/lib/analysis-check.mjs, analysis-mask.mjs, analysis-validate.mjs,
  analysis-schema.mjs, analysis-service-actions.mjs, analysis-apply-command.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../analysis.mjs'
import { createService } from '../store.mjs'
import { analysisSchema } from '../lib/analysis-schema.mjs'

const HUMAN = { what: 'old record without spec', why: 'removing the SPEC API', status: 'checked', fromYou: 'record it' }
const INIT = 'no-spec'

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-no-spec-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  const service = createService({}, { warn() {}, info() {} })
  const made = await service.upsert(cwd, { initiative: INIT, expectedRev: 0, human: HUMAN, by: 'human', patch: {
    title: 'No SPEC record', requestedSolution: 'read the record', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'read', actors: ['owner'], steps: ['read'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'service', responsibility: 'read', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one'] }, status: 'draft',
    requirements: [{ id: 'R-1', kind: 'FR', text: 'The record reads.', acceptance: ['AC-1: reads'], capability: 'read', status: 'unverified', source: { kind: 'owner', by: 'owner', quote: 'read' } }],
    trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
  } })
  assert.equal(made.ok, true, JSON.stringify(made))
  return { cwd, service, rev: made.rev }
}

test('an old record without spec reads with the same fingerprint and spec fields are refused on write', async () => {
  const { cwd, service, rev } = await workspace()
  const path = join(cwd, 'docs', 'analysis', INIT + '.json')
  const before = await readFile(path, 'utf8')
  const raw = JSON.parse(before)
  assert.equal('spec' in raw, false)
  assert.equal('specProposal' in raw, false)
  const read = service.read(cwd, { initiative: INIT })
  assert.equal(read.ok, true, JSON.stringify(read))
  assert.equal(read.record.fingerprint, raw.fingerprint)
  const refusedSpec = await service.upsert(cwd, { initiative: INIT, expectedRev: rev, human: HUMAN, by: 'human', patch: { spec: { package: { id: 'PKG-1' }, step: { id: 'STEP-1' } } } })
  assert.equal(refusedSpec.ok, false, JSON.stringify(refusedSpec))
  assert.equal(refusedSpec.code, 'unknown_field')
  const refusedProposal = await service.upsert(cwd, { initiative: INIT, expectedRev: rev, human: HUMAN, by: 'human', patch: { specProposal: { spec: {} } } })
  assert.equal(refusedProposal.ok, false, JSON.stringify(refusedProposal))
  assert.equal(refusedProposal.code, 'unknown_field')
  assert.equal(await readFile(path, 'utf8'), before, 'a refused write changed nothing')
})

test('the schema and the panel command no longer serve the SPEC API', async () => {
  const schema = analysisSchema()
  assert.equal('spec' in schema.shape, false)
  assert.equal(schema.shape.record.includes('spec'), false)
  assert.equal(schema.shape.record.includes('specProposal'), false)
  const commands = new Map(), registry = new Map(), tools = new Map()
  const ctx = { logger: { warn() {}, info() {} }, provide(name, value) { registry.set(name, value); return value },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} }, get(name) { return registry.get(name) },
    commands: { register(command) { commands.set(command.name, command); return () => {} } },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard() {} },
    on() {} }
  apply(ctx)
  assert.equal(typeof registry.get('analysis').confirmSpec, 'undefined')
  const { cwd } = await workspace()
  const command = commands.get('analysis')
  const refused = await command.handler({ rawInput: JSON.stringify({ op: 'spec.confirm', initiative: 'x', expectedRev: 1 }), agent: { id: 'owner-session', session: { header: { cwd } } } })
  assert.equal(refused.kind, 'error')
  assert.match(refused.text, /unknown op "spec\.confirm"/)
})
