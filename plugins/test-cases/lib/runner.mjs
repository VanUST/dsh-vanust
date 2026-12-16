/**
 * PURPOSE
 *   Execute a case's stored command and turn the run into evidence. A case whose test path and
 *   command are recorded can be RUN here instead of asking a model to paste what it remembers:
 *   the plugin invokes the command, captures stdout/stderr, reads the driver's summary, evaluates
 *   the declared checks, hashes the artifacts and writes the run under `docs/cases/runs/`.
 *
 *   The command comes from the CASE, never from the caller, so a run cannot be aimed at a
 *   different command. Manual evidence still exists (`case_verify`) but is stamped `manual`; only
 *   a run recorded here is a measurement.
 *
 * INPUTS / OUTPUTS
 *   spawnExec() -> the default executor (sh -c, timeout, bounded tail of both streams).
 *   shellExec(shell) -> an executor over the harness `ctx.shell` (sandbox, caps, timeout).
 *   runAttempts({workspace, dir, record, runId, runs, timeoutMs, mode, control, runBy, exec})
 *     -> { runId, attempts, metrics, passed, flaky, failed }.
 *   recordRun(record, {workspace, attempt, mode, at, setBaseline, commit, runBy})
 *     -> { record, verdict }; the caller writes the returned record (compare-and-set).
 *
 *   `runBy` is `{ preset, sessionId }` of the session that ran the command. It is written into
 *   run.json and into `lastVerified`: the acceptance rule compares it with the preset of the
 *   session that did the work, so a run has to say who ran it. A red taken by the runner also
 *   carries `redSource: 'runner'` (reserved for the later "who produced the red" rule; nothing in
 *   P0 reads it).
 *   commandHash / gitState / collectArtifacts are exported for the tools and the tests.
 *
 *   A run directory holds `stdout.log`, `stderr.log`, `summary.json` (driver), `run.json` and the
 *   driver's artifacts. The last 20 runs per case are kept.
 *
 * KEYWORDS
 *   case runner, case_run, artifacts, CASE_SUMMARY, baseline, flaky, negative control,
 *   measured evidence, docs/cases/runs
 */

import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { aggregateMetrics, evaluateChecks, parseSummary } from './checks.mjs'
import { fileHash } from './schema.mjs'
import { Refusal } from './store.mjs'
import { runFingerprintHash } from './run-fingerprint.mjs'
import { appendProof } from './proof-journal.mjs'

const MAX_STREAM_BYTES = 512 * 1024
const DEFAULT_TIMEOUT_MS = 120_000
const MAX_TIMEOUT_MS = 600_000
const KEEP_RUNS = 20
const COLLECTED_FILES = new Set(['stdout.log', 'stderr.log', 'summary.json', 'run.json'])

/** sha256 of the stored command: binds a run record to the bytes that were executed. */
export function commandHash(command) {
  return createHash('sha256').update(String(command ?? '')).digest('hex')
}

/**
 * Who ran it, and for which task.
 *
 * The task travels with the run because the acceptance rule compares the run with the row the
 * run answers to; a run recorded with no task cannot be checked against any implementer later.
 */
export function runByOf(value, record) {
  if (value === null || typeof value !== 'object') return null
  const taskId = record !== null && typeof record === 'object' && typeof record.linkedTaskId === 'string' && record.linkedTaskId !== ''
    ? record.linkedTaskId
    : null
  return { preset: value.preset ?? null, sessionId: value.sessionId ?? null, taskId }
}

/** Leading POSIX NAME=VALUE assignments become child env; the rest is the command. */
export function parseEnvPrefix(command) {
  const env = {}
  let rest = String(command)
  while (true) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*)=([^\s]*)\s+/.exec(rest)
    if (match === null) break
    env[match[1]] = match[2]
    rest = rest.slice(match[0].length)
  }
  return { env, command: rest }
}

/** The executor used outside a host: sh -c or cmd.exe, a bounded tail of each stream, a kill on timeout. */
export function spawnExec() {
  return (command, { cwd, env, timeoutMs }) => new Promise((resolve) => {
    const started = Date.now()
    const parsed = parseEnvPrefix(command)
    const commandText = parsed.command
    const childEnv = { ...env, ...parsed.env }
    const windows = process.platform === 'win32'
    const shell = windows ? (process.env.ComSpec ?? 'cmd.exe') : '/bin/sh'
    const args = windows ? ['/d', '/s', '/c', commandText] : ['-c', commandText]
    let child
    try {
      // Windows: pass the command line VERBATIM. Node's default argv quoting wraps the whole
      // /c command, and cmd.exe then mishandles embedded quotes (measured: 'node -e "console.log(process.cwd())"'
      // exited 0 and printed nothing). Verbatim is also how cmd expects its own syntax.
      child = spawn(shell, args, { cwd, env: childEnv, detached: !windows, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, windowsVerbatimArguments: windows })
    } catch (error) {
      resolve({ exitCode: null, signal: null, timedOut: false, stdout: '', stderr: String(error?.message ?? error), truncated: false, durationMs: Date.now() - started })
      return
    }
    let stdout = ''
    let stderr = ''
    let truncated = false
    let timedOut = false
    const collect = (current, chunk) => {
      const next = current + String(chunk)
      if (next.length > MAX_STREAM_BYTES) {
        truncated = true
        return next.slice(-MAX_STREAM_BYTES)
      }
      return next
    }
    child.stdout?.on('data', (chunk) => { stdout = collect(stdout, chunk) })
    child.stderr?.on('data', (chunk) => { stderr = collect(stderr, chunk) })
    const killTree = () => {
      try {
        if (!windows && Number.isInteger(child.pid)) {
          process.kill(-child.pid, 'SIGKILL')
        } else if (windows && Number.isInteger(child.pid)) {
          // Killing cmd.exe alone leaves the node child holding the pipes, so close waits for
          // the full command to finish (measured: a 200 ms timeout returned after 5 s). /T kills
          // the whole tree /F has to stop.
          spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
        } else {
          child.kill('SIGKILL')
        }
      } catch {
        // Already gone; close settles the promise.
      }
    }
    const timer = setTimeout(() => { timedOut = true; killTree() }, Math.max(1, timeoutMs))
    child.on('error', (error) => {
      clearTimeout(timer)
      resolve({ exitCode: null, signal: null, timedOut, stdout, stderr: `${stderr}\nspawn failed: ${error?.message ?? error}`.trim(), truncated, durationMs: Date.now() - started })
    })
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      // A killed run has no meaningful exit status: Windows reports the signal as exit 1,
      // POSIX as a signal. Report the same "no exit code" on both, and let timedOut/checks
      // decide the verdict.
      resolve({ exitCode: timedOut ? null : (Number.isInteger(code) ? code : null), signal: signal ?? null, timedOut, stdout, stderr, truncated, durationMs: Date.now() - started })
    })
  })
}

/**
 * An executor over the harness shell service.
 *
 * The same runs then inherit the deployment's sandbox mode, output caps and timeout semantics
 * instead of a private interpretation of them.
 */
export function shellExec(shell) {
  return async (command, { cwd, env, timeoutMs }) => {
    const started = Date.now()
    const spec = shell.resolve({ command, workdir: cwd, timeoutMs, env })
    const execution = await shell.execute(spec)
    const result = await execution.result()
    return {
      exitCode: Number.isInteger(result.exitCode) ? result.exitCode : null,
      signal: result.signal ?? null,
      timedOut: result.timedOut === true,
      stdout: result.stdout?.text ?? '',
      stderr: result.stderr?.text ?? '',
      truncated: Boolean(result.stdout?.truncated || result.stderr?.truncated),
      durationMs: Date.now() - started,
    }
  }
}

/** `head`/`dirty` at run time, so a result cannot be attached to the wrong tree. */
export function gitState(workspace) {
  try {
    const read = (args) => execFileSync('git', args, { cwd: workspace, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    const head = read(['rev-parse', 'HEAD'])
    const dirty = read(['status', '--porcelain']) !== ''
    return { head: head === '' ? null : head, dirty }
  } catch {
    return { head: null, dirty: null }
  }
}

/** Files the driver wrote under the run directory (bounded, recursive, hashed). */
export function collectArtifacts(workspace, runDir, depth = 0) {
  if (depth > 3 || !existsSync(runDir)) return []
  const artifacts = []
  for (const entry of readdirSync(runDir, { withFileTypes: true })) {
    if (artifacts.length >= 60) break
    const path = join(runDir, entry.name)
    if (entry.isDirectory()) {
      artifacts.push(...collectArtifacts(workspace, path, depth + 1))
      continue
    }
    if (!entry.isFile() || COLLECTED_FILES.has(entry.name)) continue
    let bytes = 0
    try { bytes = statSync(path).size } catch { continue }
    artifacts.push({ path: relative(workspace, path).split('\\').join('/'), sha256: fileHash(path) ?? '', bytes })
  }
  return artifacts.slice(0, 60)
}

/** Keep the newest `keep` run directories under one case's runs root. */
function pruneRuns(runRoot, keep) {
  if (!existsSync(runRoot)) return
  const dirs = readdirSync(runRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()
  for (const name of dirs.slice(0, Math.max(0, dirs.length - keep))) {
    try { rmSync(join(runRoot, name), { recursive: true, force: true }) } catch { /* derived data */ }
  }
}

/** One execution: logs, summary, checks, artifacts, run.json. */
/**
 * One execution.
 *
 * A RED WITH `redSource: 'wrong-product'` runs the case's command with NO negative-control hooks:
 * the tree under `cwd` is expected to be the previous version (or a named wrong implementation),
 * and the test must fail against it. That is the red the acceptance rule asks for, because a
 * driver that breaks its own assertion proves the CHECK can fail, not that the CLAIM is right.
 */
export async function runAttempt({ workspace, cwd, dir, record, runId, timeoutMs, mode = 'green', control = '', redSource = 'negative-control', runBy = null, exec }) {
  const runRoot = join(dir, 'runs', record.id)
  const runDir = join(runRoot, runId)
  mkdirSync(runDir, { recursive: true })
  const summaryPath = join(runDir, 'summary.json')
  const env = {
    ...process.env,
    CASE_ID: record.id,
    CASE_RUN_ID: runId,
    CASE_SUMMARY: summaryPath,
    CASE_ARTIFACTS: runDir,
    // A wrong-product red is a NORMAL run of the test against other bytes; only the driver
    // self-check receives the control name.
    ...(mode === 'red' && redSource !== 'wrong-product' && control !== '' ? { CASE_NEGATIVE_CONTROL: control } : {}),
  }
  // The command runs in `cwd` (the session workspace unless the caller named a tree), and the run
  // says WHERE: a red observed in a copy of the tree is only evidence if the record can tell that
  // copy from the checkout the green ran in.
  const runCwd = typeof cwd === 'string' && cwd !== '' ? cwd : workspace
  const git = gitState(runCwd)
  const outcome = await exec(record.runCommand, { cwd: runCwd, env, timeoutMs })
  const at = new Date().toISOString()
  const summary = parseSummary(summaryPath)
  const checks = evaluateChecks(record.checks ?? [], summary, { exitCode: outcome.exitCode, baseline: record.baseline })
  const artifacts = collectArtifacts(workspace, runDir)
  const run = {
    runId,
    at,
    mode,
    // WHO ran it: the gate refuses a run by the task's own implementer, so the run must say.
    runBy: runByOf(runBy, record),
    ...(mode === 'red' ? { control, redSource } : {}),
    exitCode: outcome.exitCode,
    signal: outcome.signal ?? null,
    timedOut: outcome.timedOut === true,
    durationMs: Number.isFinite(outcome.durationMs) ? outcome.durationMs : null,
    commandSha256: commandHash(record.runCommand),
    // THE BYTES THE RUN MEASURED (B10): the test file and every surface file, hashed at run
    // time in the tree the command ran in. A later change to any of them invalidates the run.
    testHash: typeof record.testPath === 'string' && record.testPath !== '' ? fileHash(join(runCwd, record.testPath)) : null,
    surfaceFiles: (Array.isArray(record.surfaceFiles) ? record.surfaceFiles : [])
      .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.path === 'string' && entry.path !== '')
      .map((entry) => ({ path: entry.path, sha256: fileHash(join(runCwd, entry.path)) })),
    cwd: runCwd,
    cwdRelative: relative(workspace, runCwd).split('\\').join('/') || '.',
    head: git.head,
    dirty: git.dirty,
    stdout: relative(workspace, join(runDir, 'stdout.log')).split('\\').join('/'),
    stderr: relative(workspace, join(runDir, 'stderr.log')).split('\\').join('/'),
    summary: relative(workspace, summaryPath).split('\\').join('/'),
    summaryError: summary.error,
    metrics: summary.metrics,
    ...(Array.isArray(summary.coveredCriterionIds) && summary.coveredCriterionIds.length > 0 ? { coveredCriterionIds: summary.coveredCriterionIds } : {}),
    checks: checks.results,
    passed: checks.passed,
    artifacts,
  }
  const note = (stream) => (outcome.truncated ? `[... truncated to the tail at ${MAX_STREAM_BYTES} bytes ...]\n${stream}` : stream)
  writeFileSync(join(runDir, 'stdout.log'), note(outcome.stdout ?? ''), 'utf8')
  writeFileSync(join(runDir, 'stderr.log'), note(outcome.stderr ?? ''), 'utf8')
  writeFileSync(join(runDir, 'run.json'), `${JSON.stringify(run, null, 2)}\n`, 'utf8')
  return { run, passed: checks.passed, summary }
}

/**
 * Run a case `runs` times (1..5) and aggregate the measurements.
 *
 * A red run is the negative control: it must FAIL on EVERY attempt, otherwise the control is not
 * demonstrating anything and the caller refuses to record it.
 */
export async function runAttempts({ workspace, cwd = workspace, dir, record, runId, runs = 1, timeoutMs = DEFAULT_TIMEOUT_MS, mode = 'green', control = '', redSource = 'negative-control', runBy = null, exec = spawnExec() }) {
  const count = Number.isInteger(runs) && runs > 0 ? Math.min(runs, 5) : 1
  const timeout = Number.isInteger(timeoutMs) && timeoutMs > 0 ? Math.min(Math.max(timeoutMs, 1000), MAX_TIMEOUT_MS) : DEFAULT_TIMEOUT_MS
  const runRoot = join(dir, 'runs', record.id)
  mkdirSync(runRoot, { recursive: true })
  const attempts = []
  for (let index = 1; index <= count; index += 1) {
    attempts.push(await runAttempt({ workspace, cwd, dir, record, runId: `${runId}-${index}`, timeoutMs: timeout, mode, control, redSource, runBy, exec }))
  }
  pruneRuns(runRoot, KEEP_RUNS * 5)
  const metrics = aggregateMetrics(attempts.map((attempt) => attempt.run.metrics))
  if (mode === 'red') {
    // The red held when the command FAILED every time it ran against the other tree. Nothing about
    // the driver's own controls is involved for a wrong-product red: the test simply fails there.
    const controlHeld = attempts.every((attempt) => attempt.run.exitCode !== 0 && attempt.run.timedOut !== true)
    return { runId, attempts, metrics, mode, redSource, passed: false, flaky: false, failed: false, controlHeld }
  }
  const passedCount = attempts.filter((attempt) => attempt.passed).length
  return {
    runId,
    attempts,
    metrics,
    mode,
    passed: passedCount === attempts.length,
    flaky: passedCount > 0 && passedCount < attempts.length,
    failed: passedCount === 0,
  }
}

/** Was a red run ever recorded for this case (runner negative control or the manual red)? */
export function hasRedEvidence(record) {
  if (record.redFirst !== null && typeof record.redFirst === 'object') return true
  if (record.evidence?.redFirst !== null && typeof record.evidence?.redFirst === 'object') return true
  return false
}

/**
 * Fold a measured run into the case: append the run, decide the status, record the baseline.
 *
 * The status is decided HERE, from the measurement, so the tool, the CLI and a future panel
 * cannot disagree. A green run on a case with no recorded red is a measurement but NOT a
 * verification: the verdict says `needsRed` and the status is left where it was.
 */
export function recordRun(record, { workspace, attempt, mode = 'green', at = new Date().toISOString(), setBaseline = false, commit = null, runBy = null }) {
  const next = { ...record }
  const runs = attempt.attempts.map((entry) => entry.run)
  next.runs = [...(Array.isArray(record.runs) ? record.runs : []), ...runs].slice(-KEEP_RUNS)
  next.updatedAt = at
  next.revision = (Number.isInteger(record.revision) ? record.revision : 0) + 1
  const history = Array.isArray(record.history) ? [...record.history] : []
  const last = runs[runs.length - 1]
  if (mode === 'green' && Array.isArray(last.coveredCriterionIds) && last.coveredCriterionIds.length > 0) {
    next.coveredCriterionIds = [...last.coveredCriterionIds]
    if (typeof next.criterionId !== 'string' || next.criterionId === '') next.criterionId = last.coveredCriterionIds[0]
  }
  if (mode === 'red') {
    next.redFirst = {
      at,
      runId: last.runId,
      exitCode: last.exitCode,
      control: last.control ?? '',
      command: record.runCommand,
      // WHICH RED IT WAS. `negative-control` is the driver breaking its own assertion;
      // `wrong-product` is the test failing against the previous version or a named wrong
      // implementation. The acceptance rule asks for the second one.
      source: last.redSource === 'wrong-product' ? 'wrong-product' : 'negative-control',
      redSource: 'runner',
      cwd: last.cwd,
      head: last.head,
      dirty: last.dirty,
      // E2: the tree the red MEASURED, so acceptance compares two trees and not two commits.
      fingerprint: runFingerprintHash(last),
      runBy: last.runBy ?? null,
    }
    history.push({ revision: next.revision - 1, at, editedBy: 'agent', action: 'red', reason: `negative control "${last.control ?? ''}" failed as expected (exit ${last.exitCode})` })
    next.history = history
    return { record: next, verdict: { ok: true, mode: 'red', red: true, runId: last.runId, status: next.status, checks: last.checks, artifacts: last.artifacts } }
  }
  const hasRed = hasRedEvidence(record)
  let status = record.status
  let lastVerified = record.lastVerified ?? null
  if (attempt.passed && hasRed) {
    status = 'verified'
    lastVerified = {
      at,
      command: record.runCommand,
      exitCode: 0,
      runId: last.runId,
      source: 'runner',
      commit: commit ?? null,
      // WHO verified it. Absent on every case written before this field existed: the gate reads
      // that absence as legacy and refuses it rather than assuming an independent run.
      runBy: last.runBy ?? runByOf(runBy, record),
    }
    delete next.needsReverification
  } else if (attempt.flaky) {
    status = 'flaky'
    lastVerified = null
  } else if (attempt.failed) {
    status = 'failing'
    lastVerified = null
  }
  next.status = status
  next.lastVerified = lastVerified
  if (status === 'verified') {
    next.surfaceFiles = (record.surfaceFiles ?? []).map((entry) => ({ path: entry.path, sha256: fileHash(join(workspace, entry.path)) ?? entry.sha256 }))
  }
  let baseline = record.baseline ?? null
  if (setBaseline === true) {
    if (attempt.passed !== true) throw new Refusal('BASELINE_REQUIRES_PASS', 'only a passing run can seed a baseline')
    const metrics = {}
    for (const [name, aggregate] of Object.entries(attempt.metrics ?? {})) {
      if (Number.isFinite(aggregate.median)) metrics[name] = aggregate.median
    }
    if (Object.keys(metrics).length === 0) throw new Refusal('BASELINE_UNSUPPORTED', 'the run recorded no numeric metric; a baseline needs at least one')
    baseline = { metrics, at, runId: attempt.runId, commit: commit ?? null }
    next.baseline = baseline
  }
  const needsRed = attempt.passed === true && !hasRed
  history.push({
    revision: next.revision - 1,
    at,
    editedBy: 'agent',
    action: attempt.passed ? (hasRed ? 'ran-verified' : 'ran-needs-red') : attempt.flaky ? 'ran-flaky' : 'ran-failed',
    reason: `${attempt.attempts.length} run(s), ${attempt.attempts.filter((entry) => entry.passed).length} passed${needsRed ? '; no red run recorded, so the case is not verified' : ''}`,
  })
  next.history = history
  // THE PROOF JOURNAL IS THE CASE LIBRARY'S OWN WRITE: only a passing measured run on a known
  // build appends one line, and a repeat of the same case, command and build is not duplicated.
  if (mode === 'green' && attempt.passed === true) appendProof(workspace, next, last)
  return {
    record: next,
    verdict: {
      ok: true,
      mode: 'green',
      runId: attempt.runId,
      status,
      passed: attempt.passed,
      flaky: attempt.flaky,
      needsRed,
      checks: last.checks,
      metrics: attempt.metrics,
      baseline,
      artifacts: last.artifacts,
    },
  }
}
