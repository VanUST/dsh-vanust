/*
PROOF: the plan-completion verdict author role comes from the harness session, not the patch, on both write doors
Behavior: analysis_upsert and the /analysis panel upsert derive the author role from the calling session;
  a non-architect session claiming role "architect" in the patch is refused with architect_verdict_role_required
  and writes nothing; an architect session stores role "architect" and its session id even when the patch
  names another role.
Fails when: the patch's role is trusted, the panel path skips the session check, or a refused write lands.
Production path: plugins/analysis/lib/analysis-apply-tools.mjs, analysis-apply-command.mjs,
  analysis-completion-rules.mjs (authorPlanVerdictFor).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../analysis.mjs'
import { ownerDocument } from './proof-fixture.mjs'

const HUMAN = { what: 'проверка автора', why: 'роль вердикта из сессии', status: 'проверено', fromYou: 'ничего' }

function harness(cwd) {
  const commands = new Map(), registry = new Map(), tools = new Map(), handlers = []
  const ctx = { logger: { warn() {}, info() {} }, provide(n, s) { registry.set(n, s); return s },
    effect(fn) { const out = fn(); return typeof out === 'function' ? out : () => {} }, get(n) { return registry.get(n) },
    commands: { register(command) { commands.set(command.name, command); return () => {} } },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard() {} },
    on(event, handler) { if (event === 'agent/created') handlers.push(handler) } }
  apply(ctx)
  const root = { session: { id: 'root', header: { id: 'root', cwd, delegationDepth: 0, agentPreset: 'backend' } },
    ctx: { tools: { register(tool) { tools.set(tool.name, tool); return () => {} }, guard() {} }, systemPrompt: { section() {} } } }
  for (const handler of handlers) handler({ agent: root })
  const agent = (preset) => ({ id: 'sess-' + preset, session: { id: 'sess-' + preset, header: { id: 'sess-' + preset, cwd, agentPreset: preset } } })
  return { service: registry.get('analysis'), commands, tools, agent }
}

async function record(service, cwd) {
  const made = await service.upsert(cwd, { initiative: 'init', expectedRev: 0, human: HUMAN, patch: {
    title: 'Plan verdict authority', requestedSolution: 'session role', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'p', actors: ['root'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'r', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one'] },
    requirements: [{ id: 'R-1', kind: 'FR', text: 'Parked.', acceptance: ['a'], capability: 'The owner can revisit.', status: 'deferred', reason: 'next', expiresAt: '2027-01-01T00:00:00.000Z', ownerQuote: 'park it', source: ownerDocument(cwd), criteria: [{ id: 'AC-1', text: 'a' }] }],
    trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-1', status: 'deferred', tasks: [] }], status: 'ready' } })
  assert.equal(made.ok, true, JSON.stringify(made))
  return made.rev
}

const patch = (role) => ({ architectVerdict: { verdict: 'approved', planFingerprint: 'p', registryFingerprint: 'r', role, sessionId: 'forged' } })

test('analysis_upsert takes the plan verdict author from the session and refuses a non-architect claim', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'verdict-authority-tool-'))
  const { service, tools, agent } = harness(cwd)
  const rev = await record(service, cwd)
  const refused = await tools.get('analysis_upsert').execute({ initiative: 'init', expectedRev: rev, human: HUMAN, patch: patch('architect') }, { agent: agent('backend'), signal: new AbortController().signal })
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'architect_verdict_role_required', JSON.stringify(refused))
  const afterRefusal = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'init.json'), 'utf8'))
  assert.equal(afterRefusal.architectVerdict, undefined, 'a refused verdict was recorded')
  const accepted = await tools.get('analysis_upsert').execute({ initiative: 'init', expectedRev: rev, human: HUMAN, patch: patch('backend') }, { agent: agent('architect'), signal: new AbortController().signal })
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
  const stored = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'init.json'), 'utf8')).architectVerdict
  assert.equal(stored.role, 'architect')
  assert.equal(stored.sessionId, 'sess-architect')
})

test('analysis_upsert lets the architect role write plan fields and decisions, and refuses other presets', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'architect-plan-write-'))
  const { service, tools, agent } = harness(cwd)
  const rev = await record(service, cwd)
  const draft = await service.upsert(cwd, { initiative: 'init', expectedRev: rev, human: HUMAN, by: 'human', patch: { status: 'draft' } })
  assert.equal(draft.ok, true, JSON.stringify(draft))
  const refused = await tools.get('analysis_upsert').execute({ initiative: 'init', expectedRev: draft.rev, human: HUMAN, patch: { title: 'Not the architect' } }, { agent: agent('backend'), signal: new AbortController().signal })
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'owner_only_field', JSON.stringify(refused))
  const plan = {
    title: 'Plan recorded by the architect',
    requestedSolution: 'record the prepared plan',
    businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
    process: { target: [{ id: 'P-2', name: 'record the plan', actors: ['architect'], steps: ['write the plan'] }] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 's', responsibility: 'r', owner: 'BACKEND', owns: [], dependsOn: [] }, { id: 'C-2', name: 'plan', responsibility: 'record the plan', owner: 'BACKEND', owns: [], dependsOn: [] }] },
    sizing: { class: 'L2', reasons: ['the plan changes'] },
    decisions: [{ id: 'ARCH-PLAN-1', decision: 'The architect records the plan; the owner approves it.', rationale: 'The prepared plan must be written.', alternatives: ['owner-only stays - blocks the prepared plan'], requirementIds: ['R-1'], forecast: 'the plan is recorded', falsification: 'the architect write is refused' }],
  }
  const accepted = await tools.get('analysis_upsert').execute({ initiative: 'init', expectedRev: draft.rev, human: HUMAN, patch: plan }, { agent: agent('architect'), signal: new AbortController().signal })
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'init.json'), 'utf8'))
  assert.equal(after.title, plan.title)
  assert.ok(after.architecture.components.some((component) => component.id === 'C-2'))
  assert.equal(after.decisions[0].id, 'ARCH-PLAN-1')
})

test('the panel apply path derives the plan verdict author from the session too', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'verdict-authority-panel-'))
  const { service, commands, agent } = harness(cwd)
  const rev = await record(service, cwd)
  const command = commands.get('analysis')
  const refused = await command.handler({ rawInput: JSON.stringify({ op: 'upsert', initiative: 'init', expectedRev: rev, patch: patch('architect') }), agent: agent('backend') })
  assert.equal(refused.kind, 'error')
  assert.match(refused.text, /architect_verdict_role_required/)
  const afterRefusal = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'init.json'), 'utf8'))
  assert.equal(afterRefusal.architectVerdict, undefined, 'the panel bypassed the role check')
  const accepted = await command.handler({ rawInput: JSON.stringify({ op: 'upsert', initiative: 'init', expectedRev: rev, patch: patch('backend') }), agent: agent('architect') })
  assert.equal(accepted.kind, 'success', JSON.stringify(accepted))
  const stored = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', 'init.json'), 'utf8')).architectVerdict
  assert.equal(stored.role, 'architect')
  assert.equal(stored.sessionId, 'sess-architect')
})
