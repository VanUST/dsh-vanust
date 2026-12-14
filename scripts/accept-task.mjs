#!/usr/bin/env node
/**
 * ACCEPT A TASK WITH THE INSTALLED PLUGINS (P1). The acceptance gate has been run by the plugin
 * of the running session, so a fix in the working tree does not exist for that process until a
 * restart. This entry loads the INSTALLED taskboard and analysis from ~/.dsh/profiles/<profile>,
 * takes the same board lock as the plugin, and closes a review row against the real .dsh journal.
 *
 *   node scripts/accept-task.mjs --help
 *   node scripts/accept-task.mjs --id <task> --run <caseId>:<runId> [--run ...]
 *        [--summary text] [--evidence text] [--cwd dir] [--profile web] [--home ~/.dsh]
 *
 * It refuses with the task_close codes (analysis_incomplete, case_criterion_required, class_mismatch,
 * needs_review, ...) and writes nothing on a preflight refusal.
 */
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { register } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'

const HELP = `Usage: node scripts/accept-task.mjs --id <task> --run <caseId>:<runId> [options]

Close one or more REVIEW tasks with the INSTALLED plugins (no server restart):
  --id <task>             task id (repeatable)
  --run <case>:<run>      measured run reference (repeatable); optional :AC-1,AC-2 coverage
  --require <req>=<case>:<run>[:AC-1,AC-2]
                          prove one requirement with a run, adding the task to its trace if the
                          requirement has no task row yet (repeatable); --task names the task
  --task <id>             task the --require runs belong to (default: first --id)
  --summary <text>        result summary when the row has none
  --evidence <text>       result evidence line (repeatable)
  --resolve-shell <reason>
                          resolve the row's product_shell_violation as the area owner; the owner
                          is derived from the changed paths the same way the board does it
  --cwd <dir>             workspace (default: current directory)
  --home <dir>            installed harness home (default: $DSH_HOME or ~/.dsh)
  --profile <name>        installed profile under <home>/profiles (default: web)
  --dry-run               preflight only; write nothing
  --help                  this text

Exit 0 only when every row closed and the Analysis Record accepted the runs.`

const argv = process.argv.slice(2)
if (argv.includes('--help') || argv.includes('-h') || argv.length === 0) {
  console.log(HELP)
  process.exit(0)
}

const value = (name, fallback = '') => {
  const index = argv.indexOf(name)
  return index >= 0 && index + 1 < argv.length ? argv[index + 1] : fallback
}
const values = (name) => argv.flatMap((arg, index) => arg === name && index + 1 < argv.length ? [argv[index + 1]] : [])
const ids = values('--id').flatMap((entry) => entry.split(',').map((id) => id.trim()).filter(Boolean))
const parseRun = (entry) => {
  const [caseId, runId, coverage] = entry.split(':')
  return { caseId, runId, ...(coverage === undefined || coverage === '' ? {} : { coveredCriterionIds: coverage.split(',').map((id) => id.trim()).filter(Boolean) }) }
}
const runs = values('--run').map(parseRun)
const requireRuns = values('--require').map((entry) => {
  const at = entry.indexOf('=')
  if (at <= 0) return null
  return { requirement: entry.slice(0, at).trim(), ...parseRun(entry.slice(at + 1)) }
}).filter((entry) => entry !== null && entry.requirement !== '' && entry.caseId !== '' && entry.runId !== '')
const proofTask = value('--task', ids[0] ?? '')
if (ids.length === 0 && requireRuns.length === 0) {
  console.error('accept-task: at least one --id or --require is required (node scripts/accept-task.mjs --help)')
  process.exit(2)
}
if (requireRuns.length > 0 && proofTask === '') {
  console.error('accept-task: --require needs --task (or a first --id) to name the task the runs belong to')
  process.exit(2)
}
const cwd = value('--cwd', process.cwd())
const home = value('--home', process.env.DSH_HOME || join(homedir(), '.dsh'))
const profile = value('--profile', 'web')
const dryRun = argv.includes('--dry-run')
const summary = value('--summary', '')
const evidence = values('--evidence')
const resolveShell = value('--resolve-shell', '')

// The installed plugin imports the harness by bare name; the harness lives beside the node
// executable, not in the profile's node_modules. Redirect only @deepseek-ai/* through the loader.
const harnessRoot = process.env.DSH_HARNESS_ROOT || join(dirname(dirname(process.execPath)), 'lib', 'node_modules', '@deepseek-ai', 'dsh')
process.env.DSH_HARNESS_ROOT = harnessRoot
register(new URL('./harness-resolve.mjs', import.meta.url))
const modules = join(home, 'profiles', profile, 'node_modules', '@cc')
const taskboardPath = join(modules, 'dsh-taskboard', 'taskboard.mjs')
const analysisPath = join(modules, 'dsh-analysis', 'store.mjs')
const orchestratorPath = join(modules, 'dsh-orchestrator', 'orchestrator.mjs')
for (const path of [taskboardPath, analysisPath]) {
  if (!existsSync(path)) {
    console.error('accept-task: installed plugin not found: ' + path + '; pass --home/--profile or install the kit into the profile')
    process.exit(2)
  }
}

const load = async (path) => import(pathToFileURL(path).href)
const taskboard = await load(taskboardPath)
const { apply } = taskboard
const { createService } = await load(analysisPath)
const { computeChangeClass } = existsSync(orchestratorPath) ? await load(orchestratorPath) : { computeChangeClass: null }
// CT-INDEPENDENCE: THE RECORD ASKS THE CASE LIBRARY, NOT THIS SCRIPT. The mounted plugin wires
// this adapter in analysis.mjs; a headless close built the service without it, so the record saw
// "unknown provenance" for every run, admitted none, and recordEvidence returned written:0 while
// the row closed - a close that looked accepted and proved nothing. The rule is imported, never
// re-implemented: the same runVerdictOf the cases service calls.
const { runVerdictOf } = await load(fileURLToPath(new URL('../plugins/test-cases/lib/acceptance.mjs', import.meta.url)))
const serviceFor = (registry) => (cwdForVerdict, query = {}) => {
  let implementerPreset = typeof query.implementerPreset === 'string' ? query.implementerPreset : ''
  if (implementerPreset === '' && typeof query.taskId === 'string' && query.taskId !== '') {
    // The mounted plugin derives the implementer from the taskboard's row for that task; so does
    // this door, so a run made by another preset is admitted and a self-run is still refused.
    try { implementerPreset = String(registry.get('taskboard')?.get?.(cwdForVerdict, query.taskId)?.preset ?? '') } catch { implementerPreset = '' }
  }
  return runVerdictOf(cwdForVerdict, { ...query, ...(implementerPreset === '' ? {} : { implementerPreset }) })
}
const registry = new Map()
if (typeof computeChangeClass === 'function') registry.set('changeClass', { classify: (input) => computeChangeClass(input) })
const analysis = createService({ independence: serviceFor(registry) }, { warn() {}, info() {}, error() {} })
registry.set('analysis', analysis)
const ctx = {
  logger: { warn() {}, info() {}, error() {} },
  provide(name, service) { registry.set(name, service); return service },
  effect(fn) { fn(); return () => {} },
  on() {},
  get(name) { return registry.get(name) },
  tools: { register() { return () => {} } },
  commands: { register() { return () => {} } },
}
const stop = apply(ctx, {
  file: join(cwd, '.dsh', 'taskboard.json'),
  linksFile: join(cwd, '.dsh', 'taskboard-child-links.json'),
  lockWaitMs: 10000,
})
const board = registry.get('taskboard')
if (board === undefined) {
  console.error('accept-task: the installed taskboard did not provide its service')
  process.exit(2)
}

const fail = (code, message, extra = {}) => {
  console.error(JSON.stringify({ ok: false, code, message, ...extra }))
  process.exit(1)
}

const closingIds = ids
const isOpenTask = (taskId) => {
  try {
    const status = board.get(cwd, taskId)?.status
    return status !== 'done' && status !== 'cancelled'
  } catch {
    return true
  }
}
if (dryRun) {
  for (const id of ids) {
    const refusal = analysis.taskCloseRefusal(cwd, id, { isOpenTask, closingIds, ...(runs.length === 0 ? {} : { runs }) })
    if (refusal.ok !== true) fail(refusal.code, refusal.message)
  }
  console.log(JSON.stringify({ ok: true, dryRun: true, ids, runs }))
  process.exit(0)
}

// A RUN FOR A REQUIREMENT WITH NO TRACE ROW. The Analysis Record writes evidence only through
// trace[].tasks[]; if the task is not linked to the requirement, the run has nowhere to go. This
// creates that link (nothing else), then lets recordEvidence decide coverage and proof.
for (const item of requireRuns) {
  const found = (() => {
    const listed = analysis.list(cwd)
    for (const entry of Array.isArray(listed?.records) ? listed.records : []) {
      if (entry.ok !== true) continue
      const loaded = analysis.read(cwd, { initiative: entry.id })
      if (loaded.ok !== true || loaded.exists !== true) continue
      if (loaded.record.requirements.some((requirement) => requirement.id === item.requirement)) return { initiative: entry.id, record: loaded.record }
    }
    return null
  })()
  if (found === null) fail('analysis_required', 'no Analysis Record holds requirement "' + item.requirement + '"')
  const trace = JSON.parse(JSON.stringify(found.record.trace ?? []))
  let row = trace.find((entry) => entry.requirementId === item.requirement)
  let changed = false
  if (row === undefined) {
    row = {
      requirementId: item.requirement,
      processId: found.record.process?.current?.[0]?.id ?? '',
      componentId: found.record.architecture?.components?.[0]?.id ?? '',
      status: 'planned',
      tasks: [{ taskId: proofTask, evidence: [] }],
    }
    trace.push(row)
    changed = true
  } else if (!Array.isArray(row.tasks)) {
    row.tasks = []
    changed = true
  }
  if (!row.tasks.some((task) => task.taskId === proofTask)) {
    row.tasks.push({ taskId: proofTask, evidence: [] })
    changed = true
  }
  if (changed) {
    const linked = analysis.upsert(cwd, { initiative: found.initiative, expectedRev: found.record.rev, patch: { trace }, by: 'agent' })
    if (linked.ok !== true) fail(linked.code ?? 'analysis_required', linked.message ?? 'the trace link was refused', { initiative: found.initiative, requirement: item.requirement })
  }
  const one = [{ caseId: item.caseId, runId: item.runId, ...(item.coveredCriterionIds === undefined ? {} : { coveredCriterionIds: item.coveredCriterionIds }) }]
  const dry = analysis.recordEvidence(cwd, { taskId: proofTask, runs: one, dryRun: true })
  if (dry?.ok === false) fail(dry.code, dry.message, { requirement: item.requirement })
  const proven = Array.isArray(dry?.proven) && dry.proven.includes(found.initiative + '/' + item.requirement)
  if (!proven) {
    const current = analysis.read(cwd, { initiative: found.initiative }).record.requirements.find((requirement) => requirement.id === item.requirement)
    if (current?.status !== 'proven') fail('requirement_unproven', 'the run did not cover every criterion of ' + item.requirement + '; nothing was written', { requirement: item.requirement })
  }
  const written = analysis.recordEvidence(cwd, { taskId: proofTask, runs: one })
  if (written?.ok === false) fail(written.code, written.message, { requirement: item.requirement })
  console.log(JSON.stringify({ ok: true, requirement: item.requirement, initiative: found.initiative, proven: written?.proven ?? [], written: written?.written ?? 0, run: one[0] }))
}

for (const id of ids) {
  const task = board.get(cwd, id)
  if (task === undefined) fail('not_found', 'no task "' + id + '" in ' + cwd)
  const refusal = analysis.taskCloseRefusal(cwd, id, { isOpenTask, closingIds, ...(runs.length === 0 ? {} : { runs }) })
  if (refusal.ok !== true) fail(refusal.code, refusal.message, { task: id })
  // THE RUNS ARE ADMITTED BEFORE THE ROW MOVES. A dry-run writes neither the analysis nor the board;
  // a refusal here leaves the row in review exactly as task_close would.
  if (runs.length > 0) {
    const dry = analysis.recordEvidence(cwd, { taskId: id, runs, dryRun: true })
    if (dry?.ok === false) fail(dry.code, dry.message, { task: id })
  }
  const result = {
    ...(summary === '' ? {} : { summary }),
    ...(evidence.length === 0 ? {} : { evidence }),
    ...(runs.length === 0 ? {} : { runs }),
  }
  // THE AREA OWNER'S RESOLUTION travels through the same close as task_close. The paths come
  // from the board's own shell filter; the owner is derived from them, never guessed from a
  // flag. The actor is the human/acceptance path, the named exception to the preset match.
  let shellResolution = null
  if (resolveShell !== '') {
    if (typeof taskboard.shellFilesForTask !== 'function' || typeof taskboard.shellAreaOwner !== 'function') {
      fail('shell_resolution_unavailable', 'the installed taskboard does not expose the shell owner helpers; install the new taskboard archive', { task: id })
    }
    const files = taskboard.shellFilesForTask(cwd, task)
    if (files.length === 0) fail('no_product_shell_violation', 'no unresolved product shell record for ' + id, { task: id })
    const by = taskboard.shellAreaOwner(files)
    if (by === null) fail('shell_resolution_role_required', 'the product shell record spans more than one area; resolve each row by its owner', { task: id, files })
    shellResolution = { reason: resolveShell, by }
  }
  const closed = board.close(cwd, { id, chatId: task.chatId, actor: shellResolution === null ? 'orchestrator' : 'human', scope: 'workspace', ...(Object.keys(result).length === 0 ? {} : { result }), ...(shellResolution === null ? {} : { shellResolution }) })
  if (closed?.ok !== true) fail(closed?.code ?? 'close_failed', closed?.message ?? 'taskboard close refused', { task: id, ...closed })
  if (runs.length > 0) {
    const written = analysis.recordEvidence(cwd, { taskId: id, runs })
    if (written?.ok === false) fail(written.code, written.message, { task: id, row: 'done' })
    console.log(JSON.stringify({ ok: true, id, status: board.get(cwd, id)?.status, proven: written?.proven ?? [], written: written?.written ?? 0, runs }))
  } else {
    console.log(JSON.stringify({ ok: true, id, status: board.get(cwd, id)?.status, runs: [] }))
  }
}
if (typeof stop === 'function') stop()
process.exit(0)
