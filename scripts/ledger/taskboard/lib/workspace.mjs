import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { now } from './model.mjs'

export function assignmentOf(task) {
  const role = typeof task?.role === 'string' && task.role.trim() !== '' ? task.role.trim() : ''
  if (role !== '') return { role, preset: typeof task?.preset === 'string' && task.preset !== '' ? task.preset : null, inline: false }
  return { role: null, preset: null, inline: task?.inline === true }
}

/**
 * The measured route of the child that works a task: `{ provider, model, reasoningEffort? }`,
 * or null when the value is not a route.
 *
 * THE ROUTE IS A MEASUREMENT, NOT AN EDITABLE FIELD. The orchestrator writes it from the child
 * session's `request/header`; `task_update` deliberately does not copy it, so no model can type
 * a route the machine never ran. The reasoning effort stays absent when the adapter defaulted
 * it: that is the adapter's default, not a budget the machine chose, and the panel says so.
 */
export function routeOf(value) {
  if (value === null || typeof value !== 'object') return null
  const provider = typeof value.provider === 'string' ? value.provider.trim().slice(0, 80) : ''
  const model = typeof value.model === 'string' ? value.model.trim().slice(0, 120) : ''
  if (provider === '' || model === '') return null
  const effort = typeof value.reasoningEffort === 'string' ? value.reasoningEffort.trim().slice(0, 40) : ''
  return { provider, model, ...(effort === '' ? {} : { reasoningEffort: effort }) }
}

/** A priority the schema accepts, or `normal`. */
/** Paths changed from a commit to the working tree, including untracked non-ignored files. */
export function worktreePaths(cwd, base) {
  try {
    const tracked = execFileSync('git', ['-C', cwd, 'diff', '--name-only', base], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const untracked = execFileSync('git', ['-C', cwd, 'ls-files', '--others', '--exclude-standard'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    return [...new Set([...tracked.split('\n'), ...untracked.split('\n')].map((line) => line.trim()).filter((line) => line !== ''))]
      // The ledger and its projections are not product diff: closing a row must not change its own class.
      .filter((path) => !path.startsWith('.dsh/') && !path.startsWith('state/'))
  } catch {
    return null
  }
}

export function hashOfFile(cwd, path) {
  try {
    return createHash('sha256').update(readFileSync(join(cwd, path))).digest('hex')
  } catch {
    return null
  }
}

/**
 * The concrete paths a task's scope names. Scope entries are human text too ("reports/x.md —
 * the answer, not the contract", "read-only: ..."), so only single-token paths and globs are
 * usable; prose is not a file. An empty result keeps the old whole-worktree measure.
 */
export function taskScopePaths(scope) {
  return (Array.isArray(scope) ? scope : [])
    .filter((entry) => typeof entry === 'string')
    .map((entry) => entry.trim().replace(/^read-only:\s*/i, '').replace(/^\.?\/+/, ''))
    .filter((entry) => entry !== '' && !entry.includes(' '))
}

/** Does one changed path belong to one scope entry (file, directory or a * glob)? */
export function pathInScope(path, entry) {
  const wanted = entry.replace(/\/+$/, '')
  if (wanted === '') return false
  if (wanted.includes('*')) {
    const pattern = '^' + wanted.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$'
    return new RegExp(pattern).test(path)
  }
  return path === wanted || path.startsWith(wanted + '/')
}

/** The content of files that were ALREADY dirty when the row started (ARCH-LANE-1 baseline). */
export function dirtyBaseline(cwd, base) {
  if (base === null) return null
  const paths = worktreePaths(cwd, base)
  if (paths === null) return null
  const baseline = {}
  for (const path of paths) {
    // A path deleted before the row is part of the baseline as null: unchanged null/null stays
    // ignored, while a file created after the row has no baseline entry and is owned.
    baseline[path] = hashOfFile(cwd, path)
  }
  return baseline
}

/** The git commit a row starts from, so a close can classify the REAL diff, not the claimed scope. */
export function gitHead(cwd) {
  try {
    const out = execFileSync('git', ['-C', cwd, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return /^[0-9a-f]{7,64}$/.test(out) ? out : null
  } catch {
    return null
  }
}

/**
 * THE BASELINE IS BOUNDED. It exists to tell a row's own change from dirt that was already there,
 * and the exact map costs one hash per dirty file. In a worktree with thousands of uncommitted
 * files that is ~1.8 MB per row: 826 rows made `.dsh/taskboard.json` larger than V8's maximum
 * string (~512 MB) and the board stopped loading (incident 2026-12-06). Above the cap the field is
 * omitted and the close falls back to the coarse `git-base` measure, still filtered by the row's
 * own scope - the same answer for every reasonable row, and a board that stays small.
 */
export const MAX_BASELINE_ENTRIES = 200
export const MAX_BASELINE_BYTES = 64 * 1024

/** Base commit and the content of already-dirty files, recorded at row creation. */
export function startBase(cwd) {
  const base = gitHead(cwd)
  if (base === null) return {}
  const baseline = dirtyBaseline(cwd, base)
  if (baseline === null) return { baseCommit: base }
  const entries = Object.keys(baseline).length
  if (entries > MAX_BASELINE_ENTRIES || Buffer.byteLength(JSON.stringify(baseline), 'utf8') > MAX_BASELINE_BYTES) {
    return { baseCommit: base }
  }
  return { baseCommit: base, baseline }
}

export function breakOf(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const question = typeof value.question === 'string' ? value.question.trim() : ''
  const options = (Array.isArray(value.options) ? value.options : [])
    .map((entry) => typeof entry === 'string' ? entry.trim() : (entry !== null && typeof entry === 'object' && typeof entry.label === 'string' ? entry.label.trim() : ''))
    .filter((entry) => entry !== '')
  const recommendation = typeof value.recommendation === 'string' ? value.recommendation.trim() : ''
  if (question === '' || options.length === 0 || recommendation === '') return null
  return { question, options, recommendation, ...(typeof value.rationale === 'string' && value.rationale.trim() !== '' ? { rationale: value.rationale.trim() } : {}) }
}

export function checkpointOf(task) {
  const steps = Array.isArray(task?.steps) ? task.steps : []
  const step = Number.isSafeInteger(task?.stepsDone) ? Math.max(0, Math.min(steps.length, task.stepsDone)) : 0
  const result = task?.result !== null && typeof task?.result === 'object' ? task.result : null
  return {
    step,
    total: steps.length,
    done: steps.slice(0, step),
    remaining: steps.slice(step),
    result,
    at: now(),
  }
}

export const ACTIVE_STATUSES = ['open', 'active', 'paused', 'review', 'blocked', 'needs-rebrief']

/**
 * The roots the runtime writes on its own (the project ledger and the session scratch directory).
 * A shell audit record that names only files under them is not an edit the role made, so it does
 * not refuse a close. Mirrors RUNTIME_ROOTS in plugins/proof-guard/proof-guard.mjs, which keeps
 * them out of the product manifest in the first place; `reports/` and `docs/` are deliverables a
 * role writes on purpose and stay in the product surface.
 */
export const RUNTIME_ROOTS = ['state/', '.dsh/']

/**
 * The row count past which the FILE, not the work, is the thing at risk. There is no default
 * limit: a board that grew past 1000 rows stopped accepting new work in a real workspace, and
 * "the file is full" was never the owner's decision. A workspace that wants a cap sets
 * `maxRows` explicitly.
 */
export const NO_ROW_LIMIT = Number.POSITIVE_INFINITY

/** The most ids one batch lifecycle call may carry. A cleanup batch is tens of rows, not thousands. */
export const MAX_BATCH = 100

/** Every command operation that edits or removes a row, and therefore needs its revision. */
