// The owner's waiver reaches the requirement-task gate through the public delegate_task path.
// Drives the real orchestrator and the real analysis gate; a shelf of eleven traced tasks is
// refused without a waiver and accepted with {reason, by:"human"}. No child is started: the
// subagent seam is a mock that records the call and returns a synthetic id.
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const results = []
const check = (name, ok, detail) => results.push({ name, passed: ok === true, detail: String(detail ?? '') })
const human = { what: 'Проверяю разрешение владельца', why: 'Нужна задача на полке', status: 'проверено', fromYou: 'Разрешаю' }
const cwd = mkdtempSync(join(tmpdir(), 'shelf-owner-waiver-'))
mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
const requirements = ['R-SHELF', 'R-TEN'].map((id) => ({ id, kind: 'FR', text: 'The owner can see ' + id + '.', acceptance: ['it works'], capability: 'The owner can see ' + id + '.', status: 'planned', criteria: [{ id: 'AC-' + id, text: 'it works' }] }))
const tasks = (n) => Array.from({ length: n }, (_, i) => ({ taskId: 'TASK-' + String(i + 1).padStart(2, '0'), evidence: [] }))
const { createService } = await import(join(ROOT, 'plugins', 'analysis', 'store.mjs'))
const made = await createService({}, { warn() {}, info() {} }).upsert(cwd, { human, initiative: 'shelf', patch: {
  title: 'Shelf', requestedSolution: 'gate', businessOutcome: { problem: 'p', outcome: 'o', successMetrics: [] },
  process: { current: [{ id: 'P-1', name: 'delegate', actors: ['root'], steps: ['delegate'] }], target: [] },
  architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'gate', responsibility: 'guard', owner: 'BACKEND', owns: [], dependsOn: [] }] },
  sizing: { class: 'L1', reasons: ['one gate'] }, requirements,
  trace: [
    { requirementId: 'R-SHELF', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: tasks(11) },
    { requirementId: 'R-TEN', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: tasks(10) },
  ], status: 'ready',
} })
check('fixture record is created', made.ok === true, JSON.stringify(made).slice(0, 300))
const recordPath = join(cwd, 'docs', 'analysis', 'shelf.json')
const before = createHash('sha256').update(readFileSync(recordPath)).digest('hex')
const analysis = createService({}, { warn() {}, info() {} })
const calls = { create: [], startActivation: [] }
const taskboard = {
  create: (c, input) => { calls.create.push(input); return { id: 'task-new-' + calls.create.length, revision: 1, title: input.title, role: input.role, status: 'open', scope: [], nonScope: [], acceptance: [] } },
  agents: () => [], findAgent: () => undefined, list: () => [], get: () => undefined, update: () => ({ ok: true }), note: () => ({ ok: true }), registerAgent: () => ({ ok: true }), linkChild: () => ({ ok: true }),
}
const services = new Map([['taskboard', taskboard], ['analysis', analysis]])
const created = []
const ctx = {
  logger: { warn() {}, info() {} }, provide() {}, effect(fn) { fn(); return () => {} },
  on(event, handler) { if (event === 'agent/created') created.push(handler) },
  get(name) { return services.get(name) },
  systemPrompt: { getSectionOrder: () => undefined, section() {} },
  tools: { register() {}, guard() {} },
  subagents: { getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }), async startActivation(spec) { calls.startActivation.push(spec); return { childId: 'child-' + calls.startActivation.length } }, async sendMessage() {}, interrupt() {} },
}
const { apply } = await import(join(ROOT, 'plugins', 'orchestrator', 'orchestrator.mjs'))
apply(ctx, {})
const tools = new Map()
const agent = { id: 'root-proof', session: { header: { id: 'root-proof', cwd, agentPreset: 'orchestrator', delegationDepth: 0 } }, ctx: { on() {}, systemPrompt: { getSectionOrder: () => 100, section() {} }, tools: { register: (d) => tools.set(d.name, d), guard() {} } } }
for (const handler of created) handler({ agent })
const delegate = tools.get('delegate_task')
const base = { title: 'bind to the shelf', role: 'BACKEND', objective: 'do the work', acceptance: ['the result is measured'], changeClass: 'L1', analysisId: 'shelf', reqIds: ['REQ-373'], scope: ['plugins/x.mjs', 'plugins/y.mjs'] }
const refused = await delegate.execute({ ...base, requirementIds: ['R-SHELF'] }, { agent, signal: new AbortController().signal }).catch((error) => ({ thrown: String(error.message) }))
const after = createHash('sha256').update(readFileSync(recordPath)).digest('hex')
check('without the waiver the gate refuses requirement_task_limit', refused.ok === false && refused.code === 'requirement_task_limit', JSON.stringify({ ok: refused.ok, code: refused.code, message: refused.message }))
check('without the waiver no task row and no child', calls.create.length === 0 && calls.startActivation.length === 0, JSON.stringify({ creates: calls.create.length, children: calls.startActivation.length }))
check('without the waiver the record is unchanged', before === after, before === after ? 'unchanged' : before + ' -> ' + after)
const waived = await delegate.execute({ ...base, requirementIds: ['R-SHELF'], debtWaiver: { reason: 'ship the release first', by: 'human' } }, { agent, signal: new AbortController().signal }).catch((error) => ({ thrown: String(error.message) }))
check('the owner waiver lets the task through', typeof waived.taskId === 'string' && waived.thrown === undefined, JSON.stringify({ taskId: waived.taskId, code: waived.code, thrown: waived.thrown }))
check('the waiver creates one task row', calls.create.length === 1, JSON.stringify({ creates: calls.create.length }))
const ten = await delegate.execute({ ...base, requirementIds: ['R-TEN'] }, { agent, signal: new AbortController().signal }).catch((error) => ({ thrown: String(error.message) }))
check('ten traced tasks pass without a waiver', typeof ten.taskId === 'string' && ten.thrown === undefined, JSON.stringify({ taskId: ten.taskId, code: ten.code, thrown: ten.thrown }))
const failed = results.filter((entry) => entry.passed !== true)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
console.log(JSON.stringify({ results, failed }, null, 2))
process.exit(failed.length === 0 ? 0 : 1)
