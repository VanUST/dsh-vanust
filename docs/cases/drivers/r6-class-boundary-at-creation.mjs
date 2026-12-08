// R-6 acceptance driver: the task class is measured over the task's own work. A foreign file that
// was already dirty when the row was created does not raise it; an edit outside the declared scope
// still does; an empty scope names the refusal instead of silently raising. The measurement runs
// the real taskboard tools (task_create/task_close) with the real changeClass provider on
// disposable git repos under /tmp.
//
// Oracle: docs/analysis/panel-owner-view.json R-6 (rev 63), criteria CLS-AC-1..3; the rule is the
// moment of creation, not the current worktree. The wrong product is a copy with the former rule:
// every dirty file counts, no baseline. Public surface: task_create/task_close (the class gate),
// source git-baseline.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync, appendFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const board = await import(pathToFileURL(join(ROOT, 'plugins/taskboard/taskboard.mjs')).href)
const { computeChangeClass } = await import(pathToFileURL(join(ROOT, 'plugins/orchestrator/orchestrator.mjs')).href)
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: pass === true, detail: String(detail).slice(0, 1500) })
  console.log((pass === true ? 'PASS ' : 'FAIL ') + name + ' :: ' + String(detail).slice(0, 700))
}
const summarize = (observations) => {
  const failed = results.filter((entry) => entry.pass !== true)
  const summary = {
    metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length },
    coveredCriterionIds: ['CLS-AC-1', 'CLS-AC-2', 'CLS-AC-3'],
    observations,
    results: results.map(({ name, pass, detail }) => ({ name, pass, detail })),
  }
  console.log(JSON.stringify({ failed: failed.map((entry) => entry.name), observations, results }, null, 2))
  if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') {
    mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
    writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
  }
  return failed.length === 0 ? 0 : 1
}
if (control !== '') { check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion'); process.exit(summarize({})) }

const tools = new Map()
const ctx = {
  logger: { warn() {}, info() {} },
  effect(fn) { fn(); return () => {} },
  provide() { return () => {} },
  get(name) {
    if (name === 'agents') return { get: () => undefined }
    if (name === 'changeClass') return { classify: (input) => computeChangeClass(input) }
    return undefined
  },
  on() {},
  commands: { register() {} },
  tools: { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) } },
}
ctx.root = ctx
const boardRoot = mkdtempSync(join(tmpdir(), 'r6-board-'))
board.apply(ctx, { file: join(boardRoot, '.dsh/taskboard.json'), linksFile: join(boardRoot, '.dsh/links.json'), lockWaitMs: 1000 })
const create = tools.get('task_create')
const close = tools.get('task_close')
if (create === undefined || close === undefined) { check('taskboard tools are registered', false, [...tools.keys()].join(', ')); process.exit(summarize({})) }

const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
const repo = () => {
  const cwd = mkdtempSync(join(tmpdir(), 'r6-repo-'))
  git(cwd, 'init', '-q'); git(cwd, 'config', 'user.email', 'r6@test'); git(cwd, 'config', 'user.name', 'r6')
  mkdirSync(join(cwd, 'src'), { recursive: true }); mkdirSync(join(cwd, 'docs'), { recursive: true })
  writeFileSync(join(cwd, 'src/own.mjs'), 'export const own = 1\n')
  writeFileSync(join(cwd, 'docs/ARCHITECTURE.md'), '# arch\n')
  git(cwd, 'add', '-A'); git(cwd, 'commit', '-q', '-m', 'base')
  return cwd
}
const agent = (cwd) => ({ agent: { id: 'session-r6', session: { header: { cwd, delegationDepth: 0 } } } })
let serial = 0
const make = async (cwd, scope) => {
  const out = await create.execute({
    title: 'R-6 measurement ' + (++serial), human: { what: 'Замер класса', why: 'R-6', status: 'измерение', fromYou: 'проверить класс' },
    objective: 'Измерить класс задачи', scope, acceptance: ['класс назван'], inline: true, verification: 'proof', changeClass: 'L0',
  }, agent(cwd))
  if (out?.ok === false) throw new Error('create refused: ' + JSON.stringify(out).slice(0, 400))
  return out
}
const runClose = async (cwd, id) => close.execute({ id, resultSummary: 'measured', resultEvidence: ['node docs/cases/drivers/r6-class-boundary-at-creation.mjs'] }, agent(cwd))
const brief = (r) => ({ code: r?.code ?? null, declared: r?.declared, actual: r?.actual, source: r?.source, files: r?.files, ignored: r?.ignored, message: r?.message })
const observations = {}

// A. A foreign file is dirty BEFORE the row; only src/own.mjs changes after. The class must stay L0.
{
  const cwd = repo()
  appendFileSync(join(cwd, 'docs/ARCHITECTURE.md'), 'foreign edit before the row\n')
  const task = await make(cwd, ['src/own.mjs'])
  appendFileSync(join(cwd, 'src/own.mjs'), '// own edit after the row\n')
  const result = await runClose(cwd, task.id)
  observations.A = { baselineKeys: Object.keys(task.baseline ?? {}), ...brief(result) }
  check('CLS-AC-1 foreign file dirty at creation does not raise the class', result?.code === 'needs_review' && Object.keys(task.baseline ?? {}).includes('docs/ARCHITECTURE.md'),
    'close=' + JSON.stringify(brief(result)) + '; baseline=' + JSON.stringify(observations.A.baselineKeys))
}
// B. An edit OUTSIDE the declared scope raises the class.
{
  const cwd = repo()
  const task = await make(cwd, ['src/own.mjs'])
  appendFileSync(join(cwd, 'src/own.mjs'), '// own edit\n')
  appendFileSync(join(cwd, 'docs/ARCHITECTURE.md'), 'out-of-scope edit\n')
  const result = await runClose(cwd, task.id)
  observations.B = brief(result)
  check('CLS-AC-2 an out-of-scope edit raises the class', result?.code === 'class_mismatch' && result?.actual === 'L2' && Array.isArray(result?.files) && result.files.includes('docs/ARCHITECTURE.md'),
    JSON.stringify(observations.B))
}
// C. An EMPTY scope in a dirty tree with no baseline names scope_required.
{
  const cwd = repo()
  mkdirSync(join(cwd, 'noise'), { recursive: true })
  for (let i = 0; i < 201; i += 1) writeFileSync(join(cwd, 'noise', `f${String(i).padStart(3, '0')}.txt`), `noise ${i}\n`)
  const task = await make(cwd, [])
  const result = await runClose(cwd, task.id)
  observations.C = { baselinePresent: task.baseline !== undefined, ...brief(result) }
  check('CLS-AC-3 an empty scope names scope_required', result?.code === 'scope_required' && result?.source === 'scope-empty', JSON.stringify(observations.C))
}
// D. Control: the same foreign file changed AFTER the row is part of this task's diff and raises.
{
  const cwd = repo()
  const task = await make(cwd, ['src/own.mjs'])
  appendFileSync(join(cwd, 'docs/ARCHITECTURE.md'), 'foreign edit after the row\n')
  const result = await runClose(cwd, task.id)
  observations.D = brief(result)
  check('control: a foreign edit after creation raises the class', result?.code === 'class_mismatch' && result?.actual === 'L2' && Array.isArray(result?.files) && result.files.includes('docs/ARCHITECTURE.md'),
    JSON.stringify(observations.D))
}
process.exit(summarize(observations))
