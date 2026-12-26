/**
 * PURPOSE
 *   Drift detection, external plugin specs and tarball installation for kit-update.
 * INPUTS
 *   Kit inventory, machine state, profile name, kit root and pnpm runner.
 * OUTPUTS
 *   Drift report, expected bundles and the plugin install result.
 * KEYWORDS
 *   kit-update, drift, plugins, pnpm, bundles
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { log, runToolVisible, warn } from './core.mjs'
import { readJson } from './inventory.mjs'

import { checkPluginAddition, expectedBundles, externalPluginSpecs, installedPluginNames } from './plugin-plan.mjs'

export * from './plugin-plan.mjs'
export { reconcileBundles }

/** Write the expected bundle list into the profile manifest; true when it changed. */
function reconcileBundles(kit, profileDir) {
  const file = join(profileDir, 'package.json')
  const pkg = readJson(file)
  if (!pkg) return false
  const next = expectedBundles(kit, profileDir)
  const current = pkg.dsh?.profile?.bundles ?? []
  if (JSON.stringify(current) === JSON.stringify(next)) return false
  pkg.dsh = { ...pkg.dsh, profile: { ...pkg.dsh?.profile, bundles: next } }
  writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n')
  return true
}

/**
 * Install the kit's plugin tarballs into the profile with the pinned pnpm.
 *
 * The work is PROPORTIONAL TO THE DRIFT: only the packages named in `items` are removed and
 * re-added. Removing every installed plugin and re-adding the whole kit made a one-plugin
 * change pay for all of them, which is what dominated a repack at 10-40 minutes of pnpm.
 *
 * Why the lockfile drop and `store prune` are kept as a CONDITION: pnpm keys a `file:`
 * dependency by its path string and remembers the resolved snapshot in the profile lockfile, so
 * a tarball that kept its filename but changed its bytes is served from that snapshot - the new
 * code silently never lands. A repack normally bumps the version and the filename, so the new
 * path is absent from the lockfile and pnpm resolves fresh; the drop and the prune happen only
 * when the lockfile already names a tarball filename being added, and again on the fallback
 * retry. The caller then verifies the installed bytes against the tarball, because this is
 * exactly the kind of failure that passes quietly.
 */
/**
 * A CONVERGENCE MUST NOT WAIT ON A NETWORK IT DOES NOT NEED. Measured 2026-12-11: `pnpm add`
 * with a dropped lockfile hung twice (8 and 11 minutes) trying to resolve over the network,
 * while the same install with `npm_config_offline=true` finished in 4.7 s. Every kit tarball
 * is on disk, so the fetch phases prefer the local store, retry twice with a short timeout,
 * and every child is bounded: a stall surfaces as a named failure (ETIMEDOUT, printed by
 * `runVisible`) instead of an idle spinner. An external package that genuinely needs the
 * network still resolves once the local store cannot answer.
 */
const PNPM_EXEC = {
  env: {
    ...process.env,
    npm_config_prefer_offline: 'true',
    npm_config_fetch_retries: '2',
    npm_config_fetch_timeout: '20000',
  },
  timeout: 300_000,
  killSignal: 'SIGTERM',
}

/**
 * Replace or drop profile `file:` pins that point at tarball files that no longer exist.
 * Returns true when the profile manifest was rewritten.
 */
function repairTarballPins(profileDir, items, pins) {
  const file = join(profileDir, 'package.json')
  const pkg = readJson(file)
  if (!pkg?.dependencies) return false
  const srcOf = new Map(items.filter((p) => p.package && p.src).map((p) => [p.package, p.src]))
  let changed = false
  for (const [name, spec] of Object.entries(pkg.dependencies)) {
    if (typeof spec !== 'string' || !spec.startsWith('file:')) continue
    if (existsSync(resolve(profileDir, spec.slice('file:'.length)))) continue
    const next = srcOf.get(name)
    if (pins && (pins[name] !== spec || !next || !existsSync(next))) {
      throw new Error('plugin update blocked: local dependency changed for ' + name)
    }
    if (next && existsSync(next)) pkg.dependencies[name] = `file:${next}`
    else delete pkg.dependencies[name]
    changed = true
  }
  if (changed) writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n')
  return changed
}



/**
 * PURPOSE
 *   Install the named plugin tarballs into the profile with the pinned pnpm, proportional to the drift.
 * INPUTS
 *   items - {id, package, src}; home - harness home; profile - profile name; kit - kit root; runner - pnpm executor.
 * OUTPUTS
 *   {installed, ok}; the caller verifies the installed bytes against the tarball.
 * KEYWORDS
 *   plugin install, pnpm, tarball, lockfile, fallback
 */
export function installPlugins({ items, home, profile, kit, addOnly = false, pins, runner = runToolVisible }) {
  if (items.length === 0) return { installed: [], skipped: true }
  const profileDir = join(home, 'profiles', profile)
  mkdirSync(profileDir, { recursive: true })
  const pnpm = ['pnpm@11.7.0']
  const lockfile = join(profileDir, 'pnpm-lock.yaml')
  if (addOnly || pins) {
    // pnpm resolves even stale local pins before it examines the new archives.
    // Change only known replacements; never remove a dependency or prune on failure.
    checkPluginAddition(profileDir, items, pins)
    const file = join(profileDir, 'package.json')
    const prior = pins && readFileSync(file, 'utf8')
    const updated = pins && repairTarballPins(profileDir, items, pins) && readFileSync(file, 'utf8')
    let ok = false
    try {
      ok = runner('corepack', [...pnpm, 'add', ...items.map(p => p.src)], { cwd: profileDir, exec: PNPM_EXEC })
      return { installed: ok ? items.map(p => p.id) : [], ok }
    } finally {
      if (!ok && updated && readFileSync(file, 'utf8') === updated) writeFileSync(file, prior)
    }
  }
  // pnpm resolves EVERY pinned dependency before it runs remove or add: a pin whose
  // tarball file was replaced by a repack (or dropped from the kit) fails the whole
  // install with ENOENT and leaves the profile with no plugins at all (measured
  // 2026-12-14). Repair the pins first: point the changed ones at the new tarball,
  // drop the ones the kit no longer ships.
  const repaired = repairTarballPins(profileDir, items)
  if (repaired) log('plugins.manifest-repaired', { path: join(profileDir, 'package.json'), reason: 'a pinned tarball file no longer exists' })
  // THE INSTALL IS PROPORTIONAL TO THE DRIFT. Removing every installed plugin and re-adding the
  // whole kit made a one-plugin change pay for all of them (10-40 minutes of pnpm per repack).
  // Only the packages being installed are removed first; the others stay untouched.
  const target = new Set(items.map((p) => p.package).filter(Boolean))
  const stale = installedPluginNames(readJson(join(profileDir, 'package.json')))
  const removing = stale.filter((name) => target.has(name))
  if (removing.length > 0) runner('corepack', [...pnpm, 'remove', ...removing], { cwd: profileDir, exec: PNPM_EXEC })

  // THE SAME-FILENAME HAZARD. pnpm keys a `file:` dependency by its path string and remembers
  // the resolved snapshot in the profile lockfile, so a tarball that kept its filename but
  // changed its bytes is served from that snapshot and the new code silently never lands.
  // A repack normally bumps the version AND the filename, so the new path is absent from the
  // lockfile and pnpm resolves fresh; the hazard exists only when the lockfile already names
  // one of the tarball filenames being added. That case keeps the treatment: drop the lockfile
  // and prune the store before adding.
  const lockText = existsSync(lockfile) ? readFileSync(lockfile, 'utf8') : ''
  const reusedName = items.some((item) => {
    const name = basename(String(item.src ?? ''))
    return name !== '' && lockText.includes(name)
  })
  if (reusedName) {
    try {
      rmSync(lockfile, { force: true })
      log('plugins.lockfile-dropped', { path: lockfile, reason: 'a tarball filename is unchanged and may resolve from the stored snapshot' })
    } catch (error) {
      warn(`could not drop ${lockfile}: ${error.message.split('\n')[0]}`)
    }
    runner('corepack', [...pnpm, 'store', 'prune'], { cwd: profileDir, exec: PNPM_EXEC })
  }

  const external = externalPluginSpecs(kit)
  const add = () => runner('corepack', [...pnpm, 'add', ...items.map((p) => p.src), ...external], { cwd: profileDir, exec: PNPM_EXEC })
  let ok = add()
  if (!ok) {
    // pnpm 11's supply-chain window refuses a transitive package published inside
    // minimumReleaseAge, and the entries it names live in the nested lockfile the lockfile
    // drop above does not reach (`node_modules/.pnpm/lock.yaml`). Measured 2026-12-10: the
    // first add leaves the profile with no dependencies at all, and the treatment that works
    // is the full clear of node_modules, not the lockfile alone. One retry, bounded, so a
    // genuine failure still surfaces on the second attempt. The lockfile drop is part of this
    // fallback too, so a same-filename tarball still lands when the first add was served from
    // a stale snapshot.
    //
    // THE STORE IS NOT PRUNED HERE. It used to be, right after node_modules was removed - and
    // `pnpm store prune` deletes every package nothing links to any more, which at that moment
    // is the whole offline cache the retry needs. Measured 2026-12-19: the prune removed 3229
    // files / 439 MB / 271 packages, and the retry had to fetch 19 tarballs again over a network
    // that answers with ECONNRESET and 10 s / 60 s retries - minutes of a launcher that prints
    // nothing. A `file:` tarball's integrity is computed from its bytes, so with node_modules and
    // the lockfile both gone there is no stale snapshot left for the store to serve: the drop
    // above is the whole treatment, and the retry installs from the local store in seconds.
    warn('plugin install failed; clearing node_modules and retrying once (pnpm supply-chain window)')
    rmSync(join(profileDir, 'node_modules'), { recursive: true, force: true })
    if (existsSync(lockfile)) {
      try {
        rmSync(lockfile, { force: true })
        log('plugins.lockfile-dropped', { path: lockfile, reason: 'install fallback' })
      } catch (error) {
        warn(`could not drop ${lockfile}: ${error.message.split('\n')[0]}`)
      }
    }
    ok = add()
  }
  return { installed: items.map((p) => p.id), ok }
}
