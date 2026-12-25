/*
PURPOSE   H04 AC-2 / ARCH-H-22: the architect rule keeps its configured fallback and runs the
          primary at xhigh; a fallback switch names its cause and the route it came from, so the
          model is never changed silently; a child on another route is refused
          architect_route_mismatch; a busy architect is not reused or replaced; the chat header
          has two switchable panels that open the native orchestrator and architect feeds.
INPUTS    The role-model plugin with the architect rule, a disposable taskboard ledger with a
          registered architect, the orchestrator busy helpers and the panel sources.
OUTPUTS   exit 0 with an ok line when the route, busy and panel rules hold, exit 1 at the first failure.
KEYWORDS  H04, architect route, xhigh, fallback, ARCH-H-22, visible reason, architect_busy, panels
*/
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { apply as applyRoleModel, normalizeConfig } from '../../../plugins/role-model/role-model.mjs'
import { ROOT_POLICY } from '../../../plugins/orchestrator/lib/orch-policy.mjs'
import { busyTaskOf, canReuseAgent } from '../../../plugins/orchestrator/lib/orch-route.mjs'
import { makeHarness, ARCHITECT_ROUTE, FLASH_ROUTE, BRIEF, SNAPSHOT } from './harness.mjs'

const rawPolicy = { roles: { architect: { ...ARCHITECT_ROUTE, fallback: FLASH_ROUTE } } }
const policy = normalizeConfig(rawPolicy)
assert.deepEqual(policy.roles.architect.fallback, FLASH_ROUTE, 'the architect rule keeps the configured fallback (ARCH-H-22)')
let roleService
const warnings = []
const roleCtx = {
  logger: { warn: (line) => warnings.push(String(line)) },
  provide(name, value) { if (name === 'roleModel') roleService = value; return value },
  effect(fn) { fn(); return () => {} },
  on() { return () => {} },
  get(name) {
    if (name === 'credentials') return { describeRecord: async () => ({ configured: false }) }
    return undefined
  },
}
applyRoleModel(roleCtx, rawPolicy)
assert.ok(roleService, 'the role-model plugin publishes its role services')
assert.deepEqual(roleService.primaryRouteFor('architect'), ARCHITECT_ROUTE, 'the primary architect route is openai-codex/gpt-6.3-astra at xhigh')
assert.deepEqual(roleService.fallbackRouteFor('architect'), FLASH_ROUTE, 'the configured fallback route is published for the architect')
const started = await roleService.startRouteFor('architect')
// The credential record is reported unconfigured in this harness, so the primary is unavailable.
// ARCH-H-22 allows the fallback; R-H26 AC-2 forbids a silent model change. The switch must name
// the chosen route, its source, the route it came from and the cause, and announce it.
assert.equal(started.provider, FLASH_ROUTE.provider, 'the unavailable primary falls back to the configured provider')
assert.equal(started.model, FLASH_ROUTE.model, 'the unavailable primary falls back to the configured model')
assert.equal(started.reasoningEffort, FLASH_ROUTE.reasoningEffort, 'the fallback keeps its configured effort')
assert.equal(started.source, 'role-fallback', 'the fallback switch is marked as a fallback, not the declared rule')
assert.equal(started.cause, 'provider-unavailable', 'the fallback names its cause')
assert.deepEqual(started.from, { provider: ARCHITECT_ROUTE.provider, model: ARCHITECT_ROUTE.model }, 'the fallback names the route it came from')
assert.ok(warnings.some((line) => line.includes(FLASH_ROUTE.provider) && line.includes(FLASH_ROUTE.model) && line.includes('provider-unavailable')), 'the fallback switch is announced with the chosen model and its cause, never silently')

const mismatch = makeHarness({ actualRoute: FLASH_ROUTE })
const refused = await mismatch.callTool('ask', { messageId: 'q-route', text: 'Вопрос не по маршруту', brief: BRIEF, snapshot: SNAPSHOT })
assert.equal(refused?.ok, false, 'a child on another route is refused')
assert.equal(refused.code, 'architect_route_mismatch', 'the route mismatch refusal is named')
assert.equal(mismatch.sent.length, 0, 'the mismatched route sends nothing and starts no substitute')
const allowed = makeHarness({ actualRoute: ARCHITECT_ROUTE })
const asked = await allowed.callTool('ask', { messageId: 'q-route-ok', text: 'Вопрос по маршруту', brief: BRIEF, snapshot: SNAPSHOT })
assert.equal(asked?.ok, true, 'the architect on the owner route receives the question: ' + JSON.stringify(asked))

const working = { sessionId: 'arch-1', preset: 'architect', status: 'active', currentTaskId: 'task-1' }
assert.equal(busyTaskOf(working, 'task-2'), 'task-1', 'a working architect names the task it is busy with')
assert.equal(canReuseAgent(working, 'architect', 'task-2'), false, 'a busy architect is not reused for another task')
assert.equal(canReuseAgent(working, 'architect', 'task-1'), true, 'the same task may attach to its busy architect')
assert.equal(canReuseAgent({ ...working, status: 'idle' }, 'architect', 'task-2'), true, 'an idle architect may take a new task')
const phaseA = readFileSync(new URL('../../../plugins/orchestrator/lib/orch-delegate-phase-a.mjs', import.meta.url), 'utf8')
assert.match(phaseA, /architect_busy - the architect for this chat is already working/, 'the delegate refusal names architect_busy for the busy architect')
assert.match(phaseA, /args\.forceRole !== true/, 'a second architect requires the explicit forceRole owner decision')
assert.match(ROOT_POLICY, /One open question covers the owner and the orchestrator; an expired waitUntil only marks the question, never closes it or starts a replacement/, 'the orchestrator policy keeps one open question and never replaces the architect on an expired wait')

const page = readFileSync(new URL('../../../plugins/project-state-panel/src/page.mjs', import.meta.url), 'utf8')
const entry = readFileSync(new URL('../../../plugins/project-state-panel/src/entry.mjs', import.meta.url), 'utf8')
const start = page.indexOf('export function ArchitectSwitch')
const helperStart = page.indexOf('export function architectSwitchPair')
assert.ok(start >= 0, 'the chat header switch component exists')
assert.ok(helperStart >= 0 && helperStart < start, 'the addressee pair helper exists')
const helper = page.slice(helperStart, start)
const component = page.slice(start, page.indexOf('\n}', start) + 2)
assert.match(component, /runTaskboard\(remote, sessionId, \{ op: 'agents' \}\)/, 'the switch reads the chat agents from the taskboard')
assert.match(helper, /agent\.chatSessionId === sessionId/, 'the switch takes only agents of this chat')
assert.match(helper, /preset \?\? ''\) === 'architect'/, 'the switch takes the architect preset')
assert.match(helper, /return null/, 'the switch renders nothing without an assigned architect')
assert.match(component, /uiWorkspace\.openSession\(pair\.target\)/, 'the switch opens a native session feed')
assert.match(helper, /'Оркестратор'/, 'the Orchestrator panel is named Оркестратор')
assert.match(helper, /'Архитектор'/, 'the Architect panel is named Архитектор')
assert.match(component, /'aria-label': pair\.label/, 'the switch carries the addressee label')
assert.doesNotMatch(helper + component, /subagents|sendMessage|delegate_task|task_create|shell|execute/, 'the switch only opens feeds and gives no execution control')
assert.match(entry, /name: 'conversation\.session\.header\.actions'[\s\S]*id: 'architect-switch'/, 'the switch is registered in the conversation session header')
assert.match(entry, /ArchitectSwitch/, 'the header slot renders the switch')

console.log(JSON.stringify({ ok: true, check: 'h04-route-panels', architect: ARCHITECT_ROUTE, started: { provider: started.provider, model: started.model, reasoningEffort: started.reasoningEffort, source: started.source }, mismatchRefused: refused.code, askedRoute: asked.ok, busyTask: busyTaskOf(working, 'task-2'), panels: ['Оркестратор', 'Архитектор'] }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
