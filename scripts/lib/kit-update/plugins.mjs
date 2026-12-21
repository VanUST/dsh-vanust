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

// ── drift detection ────────────────────────────────────────────────────────

/**
 * Compare the kit inventory with the machine's recorded state and return the
 * concrete work needed, or null when the machine already matches the kit.
 *
 * The comparison is content-hash based on purpose: a plugin can be repacked
 * without a version bump, and a hash catches that where a version number does
 * not. `unrecorded` covers the first run, where nothing is known to be applied.
 */
function computeDrift({ items, state, profile, home, kit }) {
  // The recorded rules hash was a single string in the version that shipped one rules
  // file; a state written by that version cannot vouch for `DEPLOYMENT.md` (indexing a
  // string yields nothing), so it counts as drift and the next apply rewrites it.
  const recordedRule = (id) => state?.rules?.[id] ?? null
  if (!state) {
    return {
      reason: 'no-state-record',
      profileFiles: items.profile.filter((i) => i.hash).map((i) => i.id),
      rules: items.rules.every((i) => i.hash),
      plugins: items.plugins.map((p) => p.id),
    }
  }
  const profileFiles = items.profile
    .filter((item) => item.hash && item.hash !== state.profile?.[item.id])
    .map((item) => item.id)
  const plugins = items.plugins
    .filter((item) => item.hash !== state.plugins?.[item.id])
    .map((item) => item.id)
  const rules = items.rules.some((item) => Boolean(item.hash) && item.hash !== recordedRule(item.id))

  const profileJson = readJson(join(home, 'profiles', profile, 'package.json'))
  const installedPlugins = Object.keys(profileJson?.dependencies ?? {})
  // External npm plugins are part of the composition too: a missing one is drift, or an
  // apply with nothing else to do would leave the machine quietly short of a plugin.
  const externalMissing = externalPluginSpecs(kit)
    .map(externalName)
    .filter((name) => name && !installedPlugins.includes(name))

  const bundlesNow = profileJson?.dsh?.profile?.bundles ?? []
  const bundlesDiffer = JSON.stringify(bundlesNow) !== JSON.stringify(expectedBundles(kit, join(home, 'profiles', profile)))
  if (profileFiles.length === 0 && plugins.length === 0 && !rules && externalMissing.length === 0 && !bundlesDiffer) return null
  const onlyComposition = profileFiles.length === 0 && plugins.length === 0 && !rules
  return { reason: onlyComposition ? 'external-plugins' : 'kit-changed', profileFiles, plugins, rules, installedPlugins, externalMissing, bundles: bundlesDiffer }
}

/** Plugin package names currently recorded as dependencies of the profile. */
function installedPluginNames(profileJson) {
  return Object.keys(profileJson?.dependencies ?? {})
}

/** External npm plugins kept beside the kit tarballs; see profile/external-plugins.json. */
function externalPluginSpecs(kit) {
  if (!kit) return []
  const file = join(kit, 'profile', 'external-plugins.json')
  if (!existsSync(file)) return []
  const specs = readJson(file)
  if (!Array.isArray(specs)) throw new Error(file + ' must be a JSON array of package specs')
  return specs.filter((s) => typeof s === 'string' && s.trim() !== '')
}

/** Package name of an npm spec: pkg@1.2.3 or @scope/pkg@1.2.3. */
function externalName(spec) {
  const at = spec.lastIndexOf('@')
  return at > 0 ? spec.slice(0, at) : spec
}

/** Bundle entries the profile must carry: the kit's own list plus external plugins that declare one. */
function expectedBundles(kit, profileDir) {
  const base = readJson(join(kit, 'profile', 'package.json'))?.dsh?.profile?.bundles ?? []
  const external = externalPluginSpecs(kit)
    .map(externalName)
    .filter((name) => Boolean(readJson(join(profileDir, 'node_modules', name, 'package.json'))?.dsh?.bundle?.patch))
  return [...new Set([...base, ...external])]
}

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
function repairTarballPins(profileDir, items) {
  const file = join(profileDir, 'package.json')
  const pkg = readJson(file)
  if (!pkg?.dependencies) return false
  const srcOf = new Map(items.filter((p) => p.package && p.src).map((p) => [p.package, p.src]))
  let changed = false
  for (const [name, spec] of Object.entries(pkg.dependencies)) {
    if (typeof spec !== 'string' || !spec.startsWith('file:')) continue
    if (existsSync(spec.slice('file:'.length))) continue
    const next = srcOf.get(name)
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
export function installPlugins({ items, home, profile, kit, runner = runToolVisible }) {
  if (items.length === 0) return { installed: [], skipped: true }
  const profileDir = join(home, 'profiles', profile)
  mkdirSync(profileDir, { recursive: true })
  // pnpm resolves EVERY pinned dependency before it runs remove or add: a pin whose
  // tarball file was replaced by a repack (or dropped from the kit) fails the whole
  // install with ENOENT and leaves the profile with no plugins at all (measured
  // 2026-12-14). Repair the pins first: point the changed ones at the new tarball,
  // drop the ones the kit no longer ships.
  const repaired = repairTarballPins(profileDir, items)
  if (repaired) log('plugins.manifest-repaired', { path: join(profileDir, 'package.json'), reason: 'a pinned tarball file no longer exists' })
  const pnpm = ['pnpm@11.7.0']
  const lockfile = join(profileDir, 'pnpm-lock.yaml')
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

/**
 * Directory holding globally installed packages, asked of npm itself so a
 * custom prefix stays supported. Falls back to the conventional Windows global
 * directory when npm cannot answer. Returns null when neither is available.
 */

export { computeDrift, installedPluginNames, externalPluginSpecs, externalName, expectedBundles, reconcileBundles }
