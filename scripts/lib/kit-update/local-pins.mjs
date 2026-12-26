// An absent archive is not evidence that the kit owned a dependency.
import { existsSync, readFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { readJson } from './inventory.mjs'

export function retiredPlugins(kit) {
  const rows = kit && readJson(join(kit, 'plugins', 'inventory.json'))?.retiredLocalPins
  return (rows ?? []).map(({ tarballPrefix, localPin }) => ({
    name: tarballPrefix.replace(/^cc-dsh-/, '@cc/dsh-'), localPin,
  }))
}

// Same two archive roots as installationArchives, which validates the inventory.
export function retiredLocalPins(kit, profileDir, dependencies) {
  const pins = {}
  for (const { name, localPin } of retiredPlugins(kit)) {
    const spec = dependencies?.[name]
    if (typeof spec !== 'string' || !spec.startsWith('file:')) continue
    const path = relative(kit, resolve(profileDir, spec.slice(5))).split(sep).join('/')
    for (const pin of [localPin].flat()) {
      const expected = pin.startsWith('dist/plugins/') ? pin : 'plugins/' + pin
      if (path === expected) pins[name] = spec
    }
  }
  return pins
}

// Preview and apply both check the selected pins against one fresh snapshot.
// Never sweep missing file: dependencies belonging to another checkout or user.
export function prepareLocalPins(profileDir, items, pins, retired, kit) {
  const file = join(profileDir, 'package.json')
  const prior = existsSync(file) ? readFileSync(file, 'utf8') : null
  const pkg = prior === null ? {} : JSON.parse(prior)
  const deps = { ...pkg.dependencies }
  if (!isDeepStrictEqual(retiredLocalPins(kit, profileDir, deps), retired)) {
    throw new Error('retired plugin pins changed during update; run --check again')
  }
  let changed = false
  const replacements = new Map(items.map(item => [item.package, item.src]))
  for (const [name, spec] of Object.entries(deps)) {
    if (typeof spec !== 'string' || !spec.startsWith('file:')) continue
    if (Object.hasOwn(retired, name)) {
      delete pkg.dependencies[name]
    } else {
      if (existsSync(resolve(profileDir, spec.slice(5)))) continue
      const next = replacements.get(name)
      if (!next || !existsSync(next) || (pins && pins[name] !== spec)) {
        throw new Error('plugin addition blocked: restore the missing local dependency for ' + name)
      }
      pkg.dependencies[name] = 'file:' + next
    }
    changed = true
  }
  return { file, prior, deps, updated: changed ? JSON.stringify(pkg, null, 2) + '\n' : null }
}
