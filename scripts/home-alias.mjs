#!/usr/bin/env node
/**
 * PURPOSE
 *   Keep an old installation's home visible at the harness default ~/.dsh.
 * INPUTS
 *   --check (default) or --apply; DSH_HOME and the user home from the environment.
 * OUTPUTS
 *   The alias plan or the created link; an existing ~/.dsh is never replaced.
 * KEYWORDS
 *   home alias, legacy home, junction, symlink, DSH_HOME
 *
 * The harness resolves its home as $DSH_HOME else ~/.dsh. An old machine has its
 * profiles, sessions and storages/workspace.json in the legacy ~/.npm/dsh. When
 * DSH_HOME is unset, ~/.dsh does not exist and the legacy home has profiles, link
 * ~/.dsh to the legacy directory (symlink on POSIX, junction on Windows) so a bare
 * `dsh web` shows the old projects. An existing ~/.dsh is never replaced.
 *
 * CLI: node scripts/home-alias.mjs [--check | --apply]   (default --check)
 */
import { lstatSync, symlinkSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** What the alias step would do; never writes. */
export function homeAliasState(options = {}) {
  const env = options.env ?? process.env
  const home = options.home ?? homedir()
  const exists = options.exists ?? existsSync
  const lstat = options.lstat ?? lstatSync
  const canonical = join(home, '.dsh')
  const legacy = join(home, '.npm', 'dsh')
  if (typeof env.DSH_HOME === 'string' && env.DSH_HOME !== '') return { state: 'skipped', reason: 'DSH_HOME is set', canonical, legacy }
  let canonicalExists = false
  try { lstat(canonical); canonicalExists = true } catch { canonicalExists = false }
  if (canonicalExists) {
    if (exists(join(canonical, 'profiles'))) return { state: 'present', canonical, legacy }
    return { state: 'blocked', canonical, legacy, reason: canonical + ' exists without profiles; leaving it untouched. Set DSH_HOME to ' + legacy + ' or merge the old home into ' + canonical }
  }
  if (!exists(join(legacy, 'profiles'))) return { state: 'none', canonical, legacy, reason: 'legacy home has no profiles' }
  return { state: 'would-create', canonical, legacy }
}

/** Create the alias only when it is safe; an existing ~/.dsh is never touched. */
export function ensureHomeAlias(options = {}) {
  const plan = homeAliasState(options)
  if (plan.state !== 'would-create') return plan
  const symlink = options.symlink ?? symlinkSync
  const platform = options.platform ?? process.platform
  try {
    symlink(plan.legacy, plan.canonical, platform === 'win32' ? 'junction' : 'dir')
    return { ...plan, state: 'created' }
  } catch (error) {
    return { ...plan, state: 'failed', reason: error instanceof Error ? error.message : String(error) }
  }
}

function report(plan) {
  if (plan.state === 'blocked' || plan.state === 'failed') {
    process.stderr.write('home-alias: ' + plan.reason + '\n')
    return 1
  }
  if (plan.state === 'skipped' || plan.state === 'none') {
    process.stdout.write('home.alias ' + plan.state + (plan.reason ? ': ' + plan.reason : '') + '\n')
    return 0
  }
  process.stdout.write('home.alias ' + plan.state + ' ' + plan.canonical + ' -> ' + plan.legacy + '\n')
  return 0
}

if (process.argv[1] !== undefined && process.argv[1] === fileURLToPath(import.meta.url)) {
  const apply = process.argv.includes('--apply')
  process.exitCode = report(apply ? ensureHomeAlias() : homeAliasState())
}
