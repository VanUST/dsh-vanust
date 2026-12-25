/*
PURPOSE   R-H56 independent acceptance: the reviewer preset is removed from the profile and the
          orchestrator preset list; a REVIEWER delegate is refused with a clear reason; single and
          batch review are addressed to the architect (role ARCHITECT, preset architect);
          architecture, terminology, plan and documentation say review is the architect's job and
          the orchestrator tests are updated.
INPUTS    profile/cordis.patch.yml, the orchestrator module and its review tool through the
          executable test harness, docs, HARNESS-PLAN.md and orchestrator tests.
OUTPUTS   exit 0 with ok true and CASE_SUMMARY metrics ok 1 coveredCriterionIds AC-1..AC-3; exit 1
          at the first failed expectation.
KEYWORDS  H14, R-H56, reviewer, architect, delegate_task, delegate_review, preset, AC-1, AC-2, AC-3
*/
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply, PRESET_IDS, presetForRole } from '../../../plugins/orchestrator/orchestrator.mjs'
import { createReviewTool } from '../../../plugins/orchestrator/lib/orch-apply-review.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

// AC-2: a single review through the real delegate_task harness asks for ARCHITECT/architect.
function orchestratorHarness() {
  const calls = { create: [], startActivation: [] }
  const taskboard = {
    create: (_cwd, input) => {
      calls.create.push(input)
      return { id: `task-h14-${calls.create.length}`, revision: 1, title: input.title, role: input.role, status: 'open', scope: [], nonScope: [], acceptance: [] }
    },
    agents: () => [],
    list: () => [],
    get: () => undefined,
    update: () => ({ ok: true }),
    note: () => ({ ok: true }),
    registerAgent: () => ({ ok: true }),
    linkChild: () => ({ ok: true }),
  }
  const services = new Map([
    ['taskboard', taskboard],
    ['roleModel', { primaryRouteFor: (role) => (role === 'architect' ? { provider: 'codex', model: 'architect-route' } : undefined) }],
  ])
  const created = []
  const ctx = {
    logger: { warn() {}, info() {} },
    provide() {},
    effect(fn) { fn(); return () => {} },
    on(event, handler) { if (event === 'agent/created') created.push(handler) },
    get(name) { return services.get(name) },
    systemPrompt: { getSectionOrder: () => undefined, section() {} },
    tools: { register() {}, guard() {} },
    subagents: {
      getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }),
      async startActivation() {
        calls.startActivation.push('child')
        return { childId: `child-h14-${calls.startActivation.length}` }
      },
      async sendMessage() {},
      interrupt() {},
    },
  }
  apply(ctx, {})
  const tools = new Map()
  const agent = {
    id: 'root-h14',
    session: { header: { id: 'root-h14', cwd: root, agentPreset: 'orchestrator', delegationDepth: 0 } },
    ctx: {
      on() {},
      systemPrompt: { getSectionOrder: () => 100, section() {} },
      tools: { register: (definition) => tools.set(definition.name, definition), guard() {} },
    },
  }
  for (const handler of created) handler({ agent })
  const delegate = (args) => tools.get('delegate_task').execute({ ...args, cwd: root }, { agent, signal: new AbortController().signal })
  return { calls, delegate, tools }
}

function reviewHarness(rows) {
  const calls = []
  const byId = new Map(rows.map((row) => [row.id, row]))
  const taskboard = {
    get: (_cwd, id) => byId.get(id),
    list: () => [],
    update: (_cwd, input) => ({ ok: true, task: { id: input.id } }),
  }
  const roleModel = { primaryRouteFor: (role) => (role === 'architect' ? { provider: 'codex', model: 'architect-route' } : undefined) }
  const ctx = { get: (name) => (name === 'taskboard' ? taskboard : name === 'roleModel' ? roleModel : undefined) }
  const definition = { execute: async (input) => { calls.push(input); return { ok: true, task: { id: 'review-h14' } } } }
  const { reviewTool } = createReviewTool({ ctx, definition, blockOf: (row) => row.id })
  const exec = { agent: { session: { header: { cwd: root } } } }
  return { reviewTool, calls, exec }
}

const base = { acceptance: ['the change is judged'], title: 'review the change', objective: 'judge the change against its contract' }
const orc = orchestratorHarness()

// AC-1: REVIEWER is refused before a task row exists, with a clear reason pointing at ARCHITECT.
let refusal = ''
let refusalError = null
try {
  const reply = await orc.delegate({ ...base, role: 'REVIEWER' })
  refusal = String(reply?.message ?? reply?.error ?? reply?.code ?? '')
} catch (error) {
  refusalError = error
  refusal = String(error instanceof Error ? error.message : error)
}
assert.ok(refusalError !== null || /review is the architect's job/i.test(refusal), 'delegating REVIEWER is refused with a reason: ' + JSON.stringify({ refusal, reply: refusalError === null ? 'accepted' : 'rejected' }))
assert.match(refusal, /architect/i, 'the REVIEWER refusal names the architect')
assert.equal(orc.calls.create.length, 0, 'a refused REVIEWER creates no task row')

// AC-2: a single review through delegate_task is addressed to ARCHITECT with preset architect.
const single = await orc.delegate({ ...base, role: 'ARCHITECT' })
assert.notEqual(single?.ok, false, 'delegate_task ARCHITECT succeeds: ' + JSON.stringify(single))
assert.equal(orc.calls.create.length, 1, 'the ARCHITECT review created one task row')
assert.equal(orc.calls.create[0].role, 'ARCHITECT', 'the single review task is addressed to ARCHITECT')
assert.equal(orc.calls.create[0].preset, 'architect', 'the single review uses preset architect')

// AC-2: normal batch review and economy review both use ARCHITECT/architect.
{
  const { reviewTool, calls, exec } = reviewHarness([
    { id: 'task-1', status: 'review' },
    { id: 'task-2', status: 'review' },
    { id: 'task-3', status: 'done', result: { scopeUsage: { excess: true } } },
  ])
  const normal = await reviewTool.execute({ taskIds: ['task-1', 'task-2'] }, exec)
  assert.equal(normal?.ok, true, 'normal batch review succeeds: ' + JSON.stringify(normal))
  assert.equal(calls.length, 1, 'normal batch review starts one review')
  assert.equal(calls[0].role, 'ARCHITECT', 'normal batch review role is ARCHITECT')
  assert.equal(calls[0].preset, 'architect', 'normal batch review preset is architect')
  const economy = await reviewTool.execute({ taskIds: ['task-3'], economy: true }, exec)
  assert.equal(economy?.ok, true, 'economy review succeeds: ' + JSON.stringify(economy))
  assert.equal(calls.length, 2, 'economy review starts one review')
  assert.equal(calls[1].role, 'ARCHITECT', 'economy review role is ARCHITECT')
  assert.equal(calls[1].preset, 'architect', 'economy review preset is architect')
  assert.equal(calls[1].provider, 'codex', 'economy review uses the architect route provider')
  assert.equal(calls[1].model, 'architect-route', 'economy review uses the architect route model')
}

// AC-1: the profile and the imported preset list carry no reviewer; REVIEWER has no preset.
const profile = readFileSync(join(root, 'profile', 'cordis.patch.yml'), 'utf8')
assert.equal(/\breviewer\b/i.test(profile), false, 'profile/cordis.patch.yml has no preset-reviewer, families.reviewer or route reviewer')
assert.ok(Array.isArray(PRESET_IDS), 'the orchestrator exports PRESET_IDS')
assert.equal(PRESET_IDS.includes('reviewer'), false, 'PRESET_IDS does not contain reviewer')
assert.equal(PRESET_IDS.includes('architect'), true, 'PRESET_IDS contains architect')
assert.equal(presetForRole('REVIEWER'), undefined, 'presetForRole(REVIEWER) is undefined')
assert.equal(presetForRole('ARCHITECT'), 'architect', 'presetForRole(ARCHITECT) is architect')

// AC-3: plan, architecture, terminology and documentation name the architect for review.
const architecture = readFileSync(join(root, 'docs', 'ARCHITECTURE.md'), 'utf8')
assert.match(architecture, /Ревью изменения и пакетное ревью делает архитектор/, 'ARCHITECTURE names the architect for review')
assert.match(architecture, /отдельного пресета `reviewer` нет/, 'ARCHITECTURE says there is no reviewer preset')
const plan = readFileSync(join(root, 'HARNESS-PLAN.md'), 'utf8')
assert.match(plan, /пресет reviewer удалён; одиночное и пакетное ревью делает только архитектор/, 'HARNESS-PLAN says review is the architect only')
const terminology = readFileSync(join(root, 'docs', 'TERMINOLOGY.md'), 'utf8')
assert.match(terminology, /\| Пакетное ревью \| batch review \|[^\n]*архитектор/, 'TERMINOLOGY says batch review has one architect')
const guide = readFileSync(join(root, 'docs', 'GUIDE.md'), 'utf8')
assert.match(guide, /REVIEWER` is refused because review is the architect's job/, 'GUIDE says REVIEWER is refused and review belongs to the architect')
const readme = readFileSync(join(root, 'plugins', 'orchestrator', 'README.md'), 'utf8')
assert.match(readme, /ARCHITECT \(judge a change\)/, 'orchestrator README points a review at ARCHITECT')
assert.equal(/\breviewer\b/i.test(readme), false, 'orchestrator README no longer offers the reviewer preset')

// AC-3: the orchestrator tests are updated and pass.
const delegationTest = readFileSync(join(root, 'plugins', 'orchestrator', 'test', 'delegation-basis.test.mjs'), 'utf8')
assert.match(delegationTest, /the REVIEWER role is refused and points at ARCHITECT/, 'delegation test covers the REVIEWER refusal')
assert.match(delegationTest, /ARCHITECT resolves to preset architect/, 'delegation test covers ARCHITECT -> architect')
const scopeTest = readFileSync(join(root, 'plugins', 'orchestrator', 'test', 'scope-budget.test.mjs'), 'utf8')
assert.match(scopeTest, /a normal batch review also asks for the architect/, 'batch review test covers the architect')
const requiredTest = readFileSync(join(root, 'plugins', 'orchestrator', 'test', 'required-output.test.mjs'), 'utf8')
assert.match(requiredTest, /REVIEWER stays in the shared map as history, but it is no longer an orchestrator preset/, 'required-output test records REVIEWER as history only')
execFileSync(process.execPath, ['--test', 'plugins/orchestrator/test/delegation-basis.test.mjs', 'plugins/orchestrator/test/scope-budget.test.mjs', 'plugins/orchestrator/test/required-output.test.mjs'], { cwd: root, encoding: 'utf8', stdio: 'pipe' })

if (control !== '') throw new Error('unexpected negative control for the H14 live case: ' + control)

console.log(JSON.stringify({ ok: true, check: 'h14-reviewer-removed', presets: PRESET_IDS, reviewerRefusal: 'review is the architect\'s job - use ARCHITECT', singleReview: { role: orc.calls.create[0].role, preset: orc.calls.create[0].preset }, batchReview: 'ARCHITECT/architect', economyReview: 'ARCHITECT/architect', profileReviewer: false, docs: true }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
