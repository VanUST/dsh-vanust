import { execFileSync, spawnSync } from 'node:child_process'
import { strings } from './rules.mjs'
import { pathInScope, taskScopePaths } from './workspace.mjs'

/** The declared line budget: {min, max} of non-negative integers, or null when invalid. */
export function netLinesOf(value) {
  const pair = typeof value === 'number'
    ? { min: 0, max: value }
    : value !== null && typeof value === 'object' && !Array.isArray(value)
      ? { min: value.min === undefined ? 0 : value.min, max: value.max }
      : null
  if (pair === null || !Number.isSafeInteger(pair.min) || !Number.isSafeInteger(pair.max)) return null
  if (pair.min < 0 || pair.max < 0 || pair.min > pair.max) return null
  return { min: pair.min, max: pair.max }
}

/** The task-tool parameters for the optional scope budget (ARCH-SCOPE-1). */
export const BUDGET_PARAMETERS = {
  expectedFiles: { type: 'array', items: { type: 'string' }, description: 'Expected files to change; each must be inside scope. Closing reports a changed file outside them as unexpected (economy review, not a block).' },
  expectedNetLines: { type: 'object', additionalProperties: false, properties: { min: { type: 'integer' }, max: { type: 'integer' } }, description: 'Expected net lines {min,max} (added minus deleted) from baseCommit; closing flags net > max as excess (economy review, not a block).' },
}

/** git's empty-file name: /dev/null on POSIX, NUL on Windows. */
export function gitNullPath(platform = process.platform) {
  return platform === 'win32' ? 'NUL' : '/dev/null'
}

/** \`git diff --numstat <base> -- <paths>\` plus untracked files under those paths, one entry per file. */
export function diffNumstat(cwd, base, paths) {
  try {
    const listed = execFileSync('git', ['-C', cwd, 'diff', '--numstat', base, '--', ...paths], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const entries = []
    for (const line of listed.split('\n')) {
      if (line.trim() === '') continue
      const parts = line.split('\t')
      if (parts.length < 3) continue
      const added = parts[0] === '-' ? 0 : Number(parts[0])
      const deleted = parts[1] === '-' ? 0 : Number(parts[1])
      entries.push({ path: parts.slice(2).join('\t'), added: Number.isFinite(added) ? added : 0, deleted: Number.isFinite(deleted) ? deleted : 0 })
    }
    // An untracked new file is still a change from the base; numstat over tracked paths cannot see it.
    const untracked = execFileSync('git', ['-C', cwd, 'ls-files', '--others', '--exclude-standard', '--', ...paths], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    for (const path of untracked.split('\n').map((line) => line.trim()).filter((line) => line !== '')) {
      if (entries.some((entry) => entry.path === path)) continue
      const diff = spawnSync('git', ['-C', cwd, 'diff', '--no-index', '--numstat', '--', gitNullPath(), path], { encoding: 'utf8' })
      const parts = (typeof diff.stdout === 'string' ? diff.stdout.trim().split('\n')[0] : '').split('\t')
      const added = parts[0] !== undefined && parts[0] !== '-' ? Number(parts[0]) : 0
      const deleted = parts[1] !== undefined && parts[1] !== '-' ? Number(parts[1]) : 0
      entries.push({ path, added: Number.isFinite(added) ? added : 0, deleted: Number.isFinite(deleted) ? deleted : 0 })
    }
    return entries
  } catch {
    return null
  }
}

function outsideScope(files, scope) {
  const own = taskScopePaths(scope)
  return files.filter((file) => !own.some((entry) => pathInScope(file, entry)))
}

/** Validate and normalise the budget fields a create carries; returns fields to copy onto the row. */
export function createBudget(input, scope) {
  const expectedFiles = strings(input?.expectedFiles)
  const expectedNetLines = input?.expectedNetLines === undefined || input?.expectedNetLines === null ? undefined : netLinesOf(input.expectedNetLines)
  if (input?.expectedNetLines !== undefined && input?.expectedNetLines !== null && expectedNetLines === null) {
    return { ok: false, code: 'expected_net_lines_invalid', message: 'expectedNetLines must be {min, max} of non-negative integers with min <= max' }
  }
  const outside = outsideScope(expectedFiles, scope)
  if (outside.length > 0) {
    return { ok: false, code: 'expected_files_outside_scope', files: outside, message: 'every expected file must be inside the task scope: ' + outside.join(', ') }
  }
  return { ok: true, fields: { scope, ...(expectedFiles.length === 0 ? {} : { expectedFiles }), ...(expectedNetLines === undefined ? {} : { expectedNetLines }) } }
}

/** Validate and apply a budget update to the row; returns a refusal or null. */
export function updateBudget(task, patch) {
  if (patch.expectedNetLines !== undefined && patch.expectedNetLines !== null && netLinesOf(patch.expectedNetLines) === null) {
    return { ok: false, code: 'expected_net_lines_invalid', message: 'expectedNetLines must be {min, max} of non-negative integers with min <= max' }
  }
  if (Array.isArray(patch.scope) || patch.expectedFiles !== undefined) {
    const nextScope = Array.isArray(patch.scope) ? strings(patch.scope) : task.scope
    const nextExpected = patch.expectedFiles !== undefined ? strings(patch.expectedFiles) : (Array.isArray(task.expectedFiles) ? task.expectedFiles : [])
    const outside = outsideScope(nextExpected, nextScope)
    if (outside.length > 0) {
      return { ok: false, code: 'expected_files_outside_scope', files: outside, message: 'every expected file must be inside the task scope: ' + outside.join(', ') }
    }
  }
  if (patch.expectedFiles !== undefined) {
    const expectedFiles = strings(patch.expectedFiles)
    if (expectedFiles.length === 0) delete task.expectedFiles
    else task.expectedFiles = expectedFiles
  }
  if (patch.expectedNetLines !== undefined) {
    if (patch.expectedNetLines === null) delete task.expectedNetLines
    else task.expectedNetLines = netLinesOf(patch.expectedNetLines)
  }
  return null
}

/**
 * ARCH-SCOPE-1: the declared budget against the actual diff from \`baseCommit\` over the
 * task's own scope. A missing base or an empty scope is \`measured:false\`; excess is the
 * overrun of \`expectedNetLines.max\` or a changed file outside \`expectedFiles\`.
 */
export function measureBudget(task, cwd) {
  const empty = { measured: false, added: 0, deleted: 0, net: 0, churn: 0, files: [], unexpected: [], missing: [], excess: false }
  try {
    const expectedFiles = Array.isArray(task?.expectedFiles) ? task.expectedFiles.filter((entry) => typeof entry === 'string') : null
    const range = task?.expectedNetLines === undefined || task?.expectedNetLines === null ? null : netLinesOf(task.expectedNetLines)
    if (expectedFiles === null && range === null) return empty
    const base = typeof task?.baseCommit === 'string' ? task.baseCommit : ''
    if (base === '') return empty
    const own = taskScopePaths(task?.scope)
    if (own.length === 0) return empty
    const entries = diffNumstat(cwd, base, own)
    if (entries === null) return empty
    let added = 0
    let deleted = 0
    for (const entry of entries) { added += entry.added; deleted += entry.deleted }
    const changed = entries.map((entry) => entry.path)
    const unexpected = expectedFiles === null ? [] : changed.filter((path) => !expectedFiles.some((entry) => pathInScope(path, entry)))
    const missing = expectedFiles === null ? [] : expectedFiles.filter((entry) => !changed.some((path) => pathInScope(path, entry)))
    return {
      measured: true,
      added,
      deleted,
      net: added - deleted,
      churn: added + deleted,
      files: changed,
      unexpected,
      missing,
      excess: (range !== null && added - deleted > range.max) || unexpected.length > 0,
    }
  } catch {
    return empty
  }
}

/** Record scopeUsage on a closing result when the task declared a budget; returns the usage. */
export function recordScopeUsage(task, hooks, cwd, result) {
  if ((task.expectedFiles === undefined && task.expectedNetLines === undefined) || typeof hooks.measureBudget !== 'function') return undefined
  const usage = hooks.measureBudget(task, cwd)
  if (usage !== undefined) result.scopeUsage = usage
  return usage
}
