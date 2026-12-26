/**
 * PURPOSE
 *   Resolve one current package per inventory entry without breaking old file: links.
 * INPUTS
 *   Kit root, archive directories, inventory prefixes and optional legacy localPin paths.
 * OUTPUTS
 *   Archive maps shared by packer and installers; missing or ambiguous updates fail.
 * KEYWORDS
 *   tarballs, localPin, pnpm, kit update
 */
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

export function outputDir(kit) {
  const dist = join(kit, 'dist')
  const st = lstatSync(dist, { throwIfNoEntry: false })
  if (st && !st.isDirectory()) throw Error('invalid build directory: ' + dist)
  return join(dist, 'plugins')
}
export const isVersionOf = (name, prefix) =>
  name.endsWith('.tgz') && name.startsWith(prefix + '-') && /^\d/.test(name.slice(prefix.length + 1))

// An existing profile can still point at an earlier file: archive. Retain
// only an explicitly named legacy path; never install it, even by fallback.
function inventoryOf(kit) {
  const inventory = JSON.parse(readFileSync(join(kit, 'plugins', 'inventory.json'), 'utf8'))
  if (!Array.isArray(inventory.plugins) || !inventory.plugins.length) throw Error('missing plugin inventory')
  return inventory
}

function localPins(rows) {
  const pins = new Map()
  for (const { tarballPrefix, localPin } of rows) {
    if (!localPin) continue
    // Different profiles may still use distinct earlier versions of the same package.
    for (const pin of Array.isArray(localPin) ? localPin : [localPin]) {
      const dist = typeof pin === 'string' && pin.startsWith('dist/plugins/')
      const name = dist ? pin.slice('dist/plugins/'.length) : pin
      if (typeof name !== 'string' || /[\\/]/.test(name) || !isVersionOf(name, tarballPrefix)) throw Error('invalid local pin: ' + pin)
      pins.set(name, dist ? 'dist/plugins' : 'plugins')
    }
  }
  return pins
}

export function pluginArchives(kit, inventory = inventoryOf(kit)) {
  const files = new Map()
  // Migration records no longer reserve archive paths in the source tree.
  const pins = localPins(inventory.plugins)
  for (const dir of [join(kit, 'plugins'), outputDir(kit)]) {
    if (!existsSync(dir)) continue
    if (!lstatSync(dir).isDirectory()) throw Error('invalid archive directory: ' + dir)
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const name = entry.name
      if (!name.endsWith('.tgz')) continue
      if (!entry.isFile() || /[\r\n]/.test(name)) throw Error('invalid archive: ' + name)
      if (pins.has(name)) {
        if (dir !== join(kit, pins.get(name))) throw Error('reserved local pin: ' + name)
        continue
      }
      if (files.has(name)) throw Error('duplicate plugin archive: ' + name)
      files.set(name, join(dir, name))
    }
  }
  return new Map([...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0))
}

// Refuse ambiguous installs before handing paths to pnpm.
export function installationArchives(kit) {
  const inventory = inventoryOf(kit)
  const files = pluginArchives(kit, inventory)
  const packages = new Set()
  for (const name of files.keys()) {
    const prefix = name.replace(/-\d+\.\d+\.\d+[^/]*\.tgz$/, '')
    if (packages.has(prefix)) throw Error('multiple versions of ' + prefix)
    packages.add(prefix)
  }
  for (const { tarballPrefix } of inventory.plugins) {
    if (!packages.delete(tarballPrefix)) throw Error('missing current archive for ' + tarballPrefix)
  }
  if (packages.size) throw Error('unregistered plugin archive: ' + [...packages].join(', '))
  return files
}

if (import.meta.main) {
  const kit = resolve(import.meta.dirname, '../..')
  const files = installationArchives(kit)
  if (!files.size) throw Error('no plugin archives')
  for (const file of files.values()) console.log(relative(kit, file))
}
