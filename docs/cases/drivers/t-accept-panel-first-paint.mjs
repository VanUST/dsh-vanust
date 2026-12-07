// Acceptance driver for panel-performance R-1 in ONE run: the first paint of the panel client does
// not grow with the task history — it is faster than the previous client, reads no entity file and
// waits for a bounded number of sequential read rounds, and the requirement/board/test/drift modes,
// counters and chore hiding still work.
//
// Oracle: docs/analysis/panel-performance.json R-1 / P-AC-1..3: first paint measured before/after
// and noticeably faster; reads and bytes on first paint do not grow linearly with the task count;
// requirements, board, tests, drift, counters and chore hiding work as before.
// LIMIT NAMED IN THE CASE: this is the panel bench with a workspaceFiles STUB counting reads over
// the real projection files, not a live browser — it measures the client module's first-paint work,
// not pixels, network or layout in Chromium.
// Public surface: plugins/project-state-panel/bench/first-paint.mjs (the real client loaded through
// the plugin's apply), PANEL_PATH for another revision, and the panel's own test suite.
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const PREVIOUS = 'dab9b364b4a9d8bbe06dccc07bfffc4bad69bc6d'
const RUNS = 7
const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

const bench = (panelPath) => {
  const child = spawnSync(process.execPath, [join(ROOT, 'plugins/project-state-panel/bench/first-paint.mjs')], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 180000,
    env: { ...process.env, PANEL_PATH: panelPath, WORKSPACE_ROOT: ROOT, RUNS: String(RUNS) },
  })
  const output = `${child.stdout ?? ''}\n${child.stderr ?? ''}`
  try {
    return { ...JSON.parse(child.stdout), status: child.status, output }
  } catch {
    return { status: child.status, output, parseError: true }
  }
}

// The previous client is the one file the change replaced; both measurements use the same tree and
// the same projection snapshot, so the only difference between them is the client.
let previousClient = null
try {
  const dir = mkdtempSync(join(tmpdir(), 'panel-previous-'))
  previousClient = join(dir, 'client.js')
  const git = spawnSync('git', ['show', `${PREVIOUS}:plugins/project-state-panel/client.js`], { cwd: ROOT, encoding: 'utf8', timeout: 60000 })
  if (git.status === 0 && typeof git.stdout === 'string' && git.stdout.length > 1000) writeFileSync(previousClient, git.stdout)
  else previousClient = null
} catch {
  previousClient = null
}

const currentClient = join(ROOT, 'plugins/project-state-panel/client.js')
const hashOf = (text) => createHash('sha256').update(text).digest('hex')
let sameClient = null
try {
  sameClient = previousClient !== null && hashOf(readFileSync(currentClient, 'utf8')) === hashOf(readFileSync(previousClient, 'utf8'))
} catch {
  sameClient = null
}
const current = bench(currentClient)
const previous = previousClient === null ? { status: 1, output: 'the previous client could not be read from git' } : bench(previousClient)
const num = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null)
const curFirst = num(current.firstContentMs)
const prevFirst = num(previous.firstContentMs)
const curAt = current.atFirstContent ?? {}
const prevAt = previous.atFirstContent ?? {}

// P-AC-1: the first paint is measured on both clients and is noticeably faster on this tree.
check('P-AC-1 current and previous first paint measured', curFirst !== null && prevFirst !== null && current.tasks === previous.tasks, JSON.stringify({ current: curFirst, previous: prevFirst, tasks: current.tasks, previousTasks: previous.tasks }))
check('P-AC-1 first paint is noticeably faster than the previous client', sameClient === false && curFirst !== null && prevFirst !== null && curFirst <= prevFirst * 0.8, JSON.stringify({ currentMs: curFirst, previousMs: prevFirst, sameClient, ratio: curFirst === null || prevFirst === null ? null : +(curFirst / prevFirst).toFixed(2) }))

// P-AC-2: first paint reads no entity file, reads are bounded far below one-per-task, and the
// sequential read rounds do not grow with the analysis records (the previous client waited 15).
check('P-AC-2 first paint reads no entity file', curAt.entityReads === 0, JSON.stringify({ entityReads: curAt.entityReads }))
check('P-AC-2 sequential read rounds are bounded and fewer than before', num(curAt.sequentialRounds) !== null && curAt.sequentialRounds <= 4 && curAt.sequentialRounds < prevAt.sequentialRounds, JSON.stringify({ currentRounds: curAt.sequentialRounds, previousRounds: prevAt.sequentialRounds }))
check('P-AC-2 reads do not scale with the task count', num(curAt.reads) !== null && curAt.reads <= 20 && current.tasks >= 500 && curAt.reads < current.tasks / 10, JSON.stringify({ reads: curAt.reads, tasks: current.tasks, bytes: curAt.bytes }))

// P-AC-3: requirements/plan, board, tests, build drift, counters and chore hiding still work. The
// panel's own suite is the product check for those modes; it runs in this same driver run.
const suite = spawnSync(process.execPath, ['--test', 'plugins/project-state-panel/test/*.test.mjs'], { cwd: ROOT, encoding: 'utf8', timeout: 180000 })
const suiteOutput = `${suite.stdout ?? ''}\n${suite.stderr ?? ''}`
const tests = Number(/tests (\d+)/.exec(suiteOutput)?.[1] ?? NaN)
const failed = Number(/fail (\d+)/.exec(suiteOutput)?.[1] ?? NaN)
check('P-AC-3 panel modes, counters and chore hiding suite passes', suite.status === 0 && tests >= 40 && failed === 0, suiteOutput.trim().split('\n').filter((line) => /tests |pass |fail /.test(line)).slice(-3).join(' | '))

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: {
    checks: results.length, pass, fail: results.length - pass,
    firstContentMs: curFirst, previousFirstContentMs: prevFirst,
    sequentialRounds: num(curAt.sequentialRounds), previousSequentialRounds: num(prevAt.sequentialRounds),
    reads: num(curAt.reads), bytes: num(curAt.bytes), entityReads: num(curAt.entityReads),
    tasks: num(current.tasks), panelTests: Number.isFinite(tests) ? tests : null,
  },
  coveredCriterionIds: ['P-AC-1', 'P-AC-2', 'P-AC-3'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, current: { firstContentMs: curFirst, atFirstContent: curAt, tasks: current.tasks }, previous: { firstContentMs: prevFirst, atFirstContent: prevAt, tasks: previous.tasks }, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
