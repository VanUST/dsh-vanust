/*
PURPOSE   R-H31 AC-4: a reached plan limit is enforced in work automatically (no manual task_stop):
          the affected tasks and their dependents stop, an independent task stays active, and the
          owner sees the four choices in Owner status. Input: a temporary taskboard with core,
          dependent and independent active tasks; PLAN-011 with timeLimit.demoDate in the past and
          a link to REQ-1. Contract expected from BACKEND: orch-limit.mjs exports an automatic
          checker (enforcePlanLimits/enforceLimit/checkPlanLimits/sweepLimits) taking {cwd,
          projectState, taskboard, now}; owner-status.mjs ownerAnswers exposes the four options.
*/
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../../plugins/taskboard/taskboard.mjs'
import { readFileSync } from 'node:fs'

function loadPanel() {
  const source = readFileSync(new URL('../../../plugins/project-state-panel/client.js', import.meta.url), 'utf8')
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', source)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported
}

const now = '2026-01-05T00:00:00.000Z'
const row = (id, overrides = {}) => ({ id, revision: 1, title: id, status: 'active', priority: 'normal', chatId: 'chat-1', createdAt: now, updatedAt: now, caseIds: [], childSessionIds: [], acceptance: ['the result is measured'], ...overrides })
const optionsExpected = ['Продолжить с пересмотренной оценкой', 'Сократить до минимального полезного результата', 'Остановить с сохранением доступного результата', 'Вернуться к предыдущему состоянию, если возможно']
let failed = null
let step = 'start'
const dir = mkdtempSync(join(tmpdir(), 'h24-r31-'))
try {
  step = 'automatic-limit-stops-affected-and-keeps-independent'
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardPath = join(dir, 'taskboard.json')
  writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 5, tasks: [row('task-core', { reqIds: ['REQ-1'] }), row('task-dependent', { dependsOn: ['task-core'] }), row('task-independent')] }, null, 2) + '\n')
  const registry = new Map()
  const ctx = { logger: { warn() {}, info() {} }, provide(name, service) { registry.set(name, service); return service }, effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined }, tools: { register() { return () => {} } }, commands: { register() { return () => {} } } }
  apply(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  const plan = { frontmatter: { id: 'PLAN-011', kind: 'plan', links: [{ kind: 'req', id: 'REQ-1', hash: 'x' }], timeLimit: { limit: '4 h', demoDate: '2020-01-01T00:00:00.000Z' } } }
  const projectState = { get: async (_cwd, id) => id === 'PLAN-011' ? { ok: true, ...plan } : { ok: false, code: 'not_found' } }
  const mod = await import('../../../plugins/orchestrator/lib/orch-limit.mjs')
  const name = ['enforcePlanLimits', 'enforceLimit', 'checkPlanLimits', 'sweepLimits'].find((key) => typeof mod[key] === 'function')
  assert.ok(name !== undefined, 'the orchestrator exposes an automatic plan-limit checker, not only manual limitReached')
  const result = await mod[name]({ cwd: dir, projectState, taskboard: service, now: '2026-01-05T00:00:00.000Z' })
  assert.equal(result?.ok, true, 'the automatic limit check succeeds: ' + JSON.stringify(result))
  const core = service.get(dir, 'task-core').status
  const dependent = service.get(dir, 'task-dependent').status
  const independent = service.get(dir, 'task-independent').status
  assert.notEqual(core, 'active', 'the limited core task does not continue automatically')
  assert.notEqual(dependent, 'active', 'the dependent task does not continue automatically')
  assert.equal(independent, 'active', 'the independent allowed task stays active')
  assert.deepEqual(Array.isArray(result.options) ? result.options : [], optionsExpected, 'the owner gets the four choices')

  step = 'owner-status-shows-four-choices'
  const projection = { items: [{ id: 'PLAN-011', timeLimit: { limit: '4 h', minimumUsefulResult: 'минимальный результат', demoDate: '2020-01-01T00:00:00.000Z', returnConditions: 'вернуть при сбое' }, estimate: { unit: 'min', value: 120 }, estimateHistory: [], timeLimitHistory: [], fact: { measured: false } }], decisions: [], counts: { drafts: 0 } }
  const answers = loadPanel().__test.ownerAnswers({ index: { reqs: [], tasks: [] }, plan: projection }).answers
  const text = answers.map((entry) => `${entry.question} ${entry.answer} ${(entry.details ?? []).join(' ')}`).join('\n')
  for (const option of optionsExpected) assert.ok(text.includes(option), 'Owner status names the choice: ' + option)
  console.log(JSON.stringify({ ok: true, check: 'h24-r31', automatic: name, core, dependent, independent, options: optionsExpected.length }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, options: 4 }, coveredCriterionIds: ['AC-4'] }))
} catch (error) { failed = error; console.error(JSON.stringify({ ok: false, check: 'h24-r31', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) })) } finally { (await import('node:fs')).rmSync(dir, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
