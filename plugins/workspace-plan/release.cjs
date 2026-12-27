'use strict'

const { createHash } = require('node:crypto')

const version = value => typeof value === 'string' && value.length <= 64 &&
  /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(value)

// The wrapper supplies installed versions, not the kit's desired versions.
function pluginHash(raw, plan) {
  if (!raw || raw.length > 65536) return
  let versions
  try { versions = JSON.parse(raw) } catch { return }
  if (!versions || typeof versions !== 'object' || Array.isArray(versions)) return
  if (Object.hasOwn(versions, plan.name) && versions[plan.name] !== plan.version) return
  const names = Object.keys(versions).filter(name => name !== plan.name).sort()
  if (!names.length || names.some(name => !name || name.length > 214 || !version(versions[name]))) return
  const rows = names.map(name => [name, versions[name]])
  return createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 16)
}

// Read once at plugin load: an update on disk need not be running yet.
function snapshot() {
  let plan
  try { plan = require('./package.json') } catch { return }
  if (!version(plan?.version)) return
  const release = { plan: plan.version }
  const harness = process.env.DSH_LOADED_HARNESS_VERSION
  const profile = process.env.DSH_LOADED_PROFILE_HASH
  const plugins = pluginHash(process.env.DSH_LOADED_PLUGINS, plan)
  if (version(harness)) release.harness = harness
  if (profile && /^[a-f0-9]{64}$/.test(profile)) release.profile = profile.slice(0, 16)
  if (plugins) release.plugins = plugins
  return Object.freeze(release)
}

exports.release = snapshot()
