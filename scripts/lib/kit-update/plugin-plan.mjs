// Read-only update planning. Preview and apply share the same selection and
// archive checks. Only plugins.mjs writes the profile or invokes pnpm.
import { existsSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { readJson } from './inventory.mjs'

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
  const profileDir = join(home, 'profiles', profile)
  const profileJson = readJson(join(profileDir, 'package.json'))
  // A matching state hash is not proof the plugin is installed: the manifest dependency or
  // the installed package may be gone. That archive is still missing from the profile.
  const pluginMissing = (item) => {
    if (!item.package) return false
    if (!Object.hasOwn(profileJson?.dependencies ?? {}, item.package)) return true
    return !existsSync(join(profileDir, 'node_modules', item.package, 'package.json'))
  }
  const profileFiles = items.profile
    .filter((item) => item.hash && item.hash !== state.profile?.[item.id])
    .map((item) => item.id)
  const plugins = items.plugins
    .filter((item) => item.hash !== state.plugins?.[item.id] || pluginMissing(item))
    .map((item) => item.id)
  const rules = items.rules.some((item) => Boolean(item.hash) && item.hash !== recordedRule(item.id))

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

// Keep external versions intact on additions, local replacements and retries.
// A retry after pnpm wrote the manifest still has to verify the cached archive.
export function pluginInstallPlan(plugins, changedIds, manifest, kit) {
  const external = new Set(externalPluginSpecs(kit).map(externalName))
  const installed = new Set(installedPluginNames(manifest))
  // A package provided by the owner is neither missing kit state nor a request
  // to reinstall the whole profile. Only kit packages participate in this diff.
  const existing = plugins.some(p => installed.has(p.package))
  const full = [...external].some(name => !installed.has(name))
  const changed = new Set(changedIds)
  const missing = plugins.filter(p => p.package && !installed.has(p.package))
  const drifted = plugins.filter(p => p.package && changed.has(p.id))
  if (!full && existing && drifted.length && drifted.length === changed.size && missing.every(p => changed.has(p.id))) {
    const pins = Object.fromEntries(drifted.filter(p => installed.has(p.package))
      .map(p => [p.package, manifest.dependencies[p.package]]))
    if (!Object.keys(pins).length) return { items: drifted, addOnly: true }
    if (Object.values(pins).every(pin => typeof pin === 'string' && pin.startsWith('file:'))) {
      return { items: drifted, addOnly: false, pins }
    }
  }
  return { items: full || missing.length ? plugins : drifted, addOnly: false }
}

// An interrupted add may already have written the archive into pnpm's lock.
// A matching sha512 permits the retry. Unknown records are not a cache hit.
export function checkPluginAddition(profileDir, items, pins = {}) {
  const deps = readJson(join(profileDir, 'package.json'))?.dependencies ?? {}
  const lockfile = join(profileDir, 'pnpm-lock.yaml')
  const lock = existsSync(lockfile) ? readFileSync(lockfile, 'utf8') : ''
  const replacements = new Map(items.map(item => [item.package, item.src]))
  for (const [name, spec] of Object.entries(deps)) {
    if (typeof spec === 'string' && spec.startsWith('file:') && !existsSync(resolve(profileDir, spec.slice(5)))) {
      if (Object.hasOwn(pins, name) && pins[name] === spec && existsSync(replacements.get(name))) continue
      throw new Error('plugin addition blocked: restore the missing local dependency for ' + name)
    }
  }
  for (const item of items) {
    if (Object.hasOwn(pins, item.package)) {
      if (deps[item.package] !== pins[item.package]) throw new Error('plugin pin changed during update: ' + item.package)
    } else if (Object.hasOwn(deps, item.package)) throw new Error('plugin already installed: ' + item.package)
    const name = basename(item.src)
    if (!lock.includes(name)) continue
    const integrity = 'sha512-' + createHash('sha512').update(readFileSync(item.src)).digest('base64')
    const records = lock.split(/\r?\n/).filter(line => line.includes('tarball:') && line.includes(name))
    if (!records.length || records.some(line => !line.includes(integrity))) {
      throw new Error('cached archive differs or is unverifiable; bump the version and repack ' + item.package)
    }
  }

}

export { computeDrift, installedPluginNames, externalPluginSpecs, externalName, expectedBundles }
