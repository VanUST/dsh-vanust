// Read-only update planning. Preview and apply share the same selection and
// archive checks. Only plugins.mjs writes the profile or invokes pnpm.
import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { prepareLocalPins, retiredLocalPins, retiredPlugins } from './local-pins.mjs'
import { createHash } from 'node:crypto'
import { readJson } from './inventory.mjs'

/** Compare hashes as well as versions: a repacked archive can keep the same version. */
function computeDrift({ items, state, profile, home, kit }) {
  const profileDir = join(home, 'profiles', profile)
  const profileJson = readJson(join(profileDir, 'package.json'))
  const retired = retiredLocalPins(kit, profileDir, profileJson?.dependencies)
  const recordedRule = (id) => state?.rules?.[id] ?? null
  if (!state) {
    return {
      reason: 'no-state-record', retired,
      profileFiles: items.profile.filter((i) => i.hash).map((i) => i.id),
      rules: items.rules.every((i) => i.hash),
      plugins: items.plugins.map((p) => p.id),
    }
  }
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
  const bundlesDiffer = JSON.stringify(bundlesNow) !== JSON.stringify(expectedBundles(kit, profileDir, retired))
  const onlyComposition = profileFiles.length === 0 && plugins.length === 0 && !rules
  const retiring = Object.keys(retired).length > 0
  if (onlyComposition && !externalMissing.length && !bundlesDiffer && !retiring) return null
  const reason = onlyComposition ? (retiring ? 'retired-local-pins' : 'external-plugins') : 'kit-changed'
  return { reason, profileFiles, plugins, retired, rules, installedPlugins, externalMissing, bundles: bundlesDiffer }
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
function expectedBundles(kit, profileDir, retiring = {}) {
  const base = readJson(join(kit, 'profile', 'package.json'))?.dsh?.profile?.bundles ?? []
  const external = externalPluginSpecs(kit)
    .map(externalName)
    .filter((name) => Boolean(readJson(join(profileDir, 'node_modules', name, 'package.json'))?.dsh?.bundle?.patch))
  // A package selected by the owner is not ours to disable when a kit bundle changes.
  const pkg = readJson(join(profileDir, 'package.json'))
  const current = pkg?.dsh?.profile?.bundles ?? []
  const removed = new Set(retiredPlugins(kit).map(row => row.name))
  const keep = current.filter(name => name !== 'dsh-mobile-plugin' && (!removed.has(name) ||
    (Object.hasOwn(pkg.dependencies ?? {}, name) && !Object.hasOwn(retiring, name))))
  return [...new Set([...base, ...external, ...keep])]
}

// Keep external versions intact on additions, local replacements and retries.
// A retry after pnpm wrote the manifest still has to verify the cached archive.
export function pluginInstallPlan(plugins, changedIds, manifest, kit, retired = {}) {
  const installed = new Set(installedPluginNames(manifest))
  // A package provided by the owner is neither missing kit state nor a request
  // to reinstall the whole profile. Only kit packages participate in this diff.
  const existing = plugins.some(p => installed.has(p.package))
  const extra = externalPluginSpecs(kit).filter(spec => !installed.has(externalName(spec)))
  const retiring = Object.keys(retired).length > 0
  const changed = new Set(changedIds)
  const missing = plugins.filter(p => p.package && !installed.has(p.package))
  const drifted = plugins.filter(p => p.package && changed.has(p.id))
  const targeted = !extra.length && existing && drifted.length && drifted.length === changed.size && missing.every(p => changed.has(p.id))
  if (retiring || targeted) {
    if (drifted.length !== changed.size) throw new Error('cannot identify every changed plugin archive')
    const pins = Object.fromEntries(drifted.filter(p => installed.has(p.package))
      .map(p => [p.package, manifest.dependencies[p.package]]))
    // Retirements never need a full reinstall, even if an external plugin is missing.
    if (retiring) return { items: drifted, addOnly: !Object.keys(pins).length, pins, extra, retired }
    if (!Object.keys(pins).length) return { items: drifted, addOnly: true }
    if (Object.values(pins).every(pin => typeof pin === 'string' && pin.startsWith('file:'))) {
      return { items: drifted, addOnly: false, pins }
    }
  }
  return { items: extra.length || missing.length ? plugins : drifted, addOnly: false }
}

// An interrupted add may already have written the archive into pnpm's lock.
// A matching sha512 permits the retry. Unknown records are not a cache hit.
export function checkPluginAddition(profileDir, items, pins = {}, retired = {}, kit) {
  const changes = prepareLocalPins(profileDir, items, pins, retired, kit)
  const { deps } = changes
  const lockfile = join(profileDir, 'pnpm-lock.yaml')
  const lock = existsSync(lockfile) ? readFileSync(lockfile, 'utf8') : ''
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
  return changes
}

export { computeDrift, installedPluginNames, externalPluginSpecs, externalName, expectedBundles }
