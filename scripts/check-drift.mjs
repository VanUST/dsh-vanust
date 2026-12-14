#!/usr/bin/env node
/**
 * PURPOSE
 *   Fail the gate when the build that is RUNNING is behind the build that was INSTALLED, and let
 *   the two honest non-differences through: an in-sync run, and a run where nothing was measured
 *   yet. The drift is computed once, by the state core (ARCH-DRIFT-1); this check only reads the
 *   `drift` block the core already wrote into `state/views/index.json` and turns
 *   `status: behind` into exit 1. Recomputing it here would create a second comparison that the
 *   state record and this check could disagree on.
 *
 *   It must FAIL, not warn: a server started before the last `node scripts/kit-update.mjs --apply`
 *   answers every measurement with the old plugin set, and a warning in a projection is read by
 *   nobody at the moment the stale build is used. Two states stay green because they are not
 *   drift: `in-sync` (the two sides agree) and `unknown` (nothing was compared yet - a pass with
 *   its reason, never a claim that the build agrees).
 *
 * INPUTS
 *   --index <path>  the state projection to read; default `state/views/index.json` under the kit
 *                   root. A copy in a temporary directory measures a run without touching the
 *                   live projection.
 *
 * OUTPUTS
 *   One `[PASS]` or `[FAIL]` line for `drift:running-build-current`. A FAIL names every plugin
 *   that was added, removed or version-changed and the profile files the changed fingerprint
 *   covers, then the one command that converges. Exit 0 for in-sync and unknown, 1 for behind,
 *   a status this check does not know, or an index that cannot be read. Writes nothing.
 *
 * KEYWORDS
 *   drift, running build, installation, behind, in-sync, unknown, kit-update, ratchet
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CHECK_ID = 'drift:running-build-current'
const CONVERGE = 'node scripts/kit-update.mjs --apply'
/**
 * The files the profile fingerprint covers, per scripts/kit-update.mjs profileFileList: the
 * launcher's patch and the MCP server spec. The drift record carries one hash for the pair and
 * does not say which file changed, so the message names both rather than guessing one.
 */
const profileFiles = (profile) => [`profiles/${profile}/cordis.patch.yml`, 'mcp-servers.json']

/** The projection to read: --index <path>, or the kit's own state view. */
function targetIndex(argv) {
  const at = argv.indexOf('--index')
  if (at < 0) return join(KIT, 'state', 'views', 'index.json')
  const value = argv[at + 1]
  if (typeof value !== 'string' || value.trim() === '') {
    process.stderr.write('refused: --index needs a path\n')
    process.exit(1)
  }
  return resolve(value)
}

/** A sha256 shortened for the message; the full value is in the projection. */
const shortHash = (value) => (typeof value === 'string' && value.length > 16 ? `${value.slice(0, 12)}...` : String(value))

/** One `changes` entry of kind plugin as a sentence a reader can act on. */
function pluginLine(change) {
  const name = `plugin ${change.name ?? '(unnamed)'}`
  if (change.change === 'changed') return `${name}: running ${change.running ?? '(none)'}, installed ${change.installed ?? '(none)'}`
  if (change.change === 'added') return `${name}: installed ${change.installed ?? '(none)'}, not loaded by the running build`
  if (change.change === 'removed') return `${name}: loaded by the running build as ${change.running ?? '(none)'}, absent from the installation`
  return `${name}: ${change.change ?? 'unknown change'} (running ${change.running ?? '(none)'}, installed ${change.installed ?? '(none)'})`
}

/** One `changes` entry of kind profile: the two covered files and the two fingerprints. */
function profileLine(change, profile) {
  return `profile: one of ${profileFiles(profile).join(', ')} changed (fingerprint installed ${shortHash(change.installed)}, running ${shortHash(change.running)})`
}

/** Print the single result and leave with its exit code. */
function report(pass, lines) {
  process.stdout.write(`  [${pass ? 'PASS' : 'FAIL'}] ${CHECK_ID}\n`)
  for (const line of lines) process.stdout.write(`         ${line}\n`)
  process.exit(pass ? 0 : 1)
}

const path = targetIndex(process.argv.slice(2))
let index
try {
  index = JSON.parse(readFileSync(path, 'utf8'))
} catch (error) {
  report(false, [`cannot read the state projection at ${path}: ${error instanceof Error ? error.message : String(error)}`])
}

const drift = index?.drift
const unmeasured = Array.isArray(drift?.unmeasured) ? drift.unmeasured : []
// NOTHING MEASURED IS A PASS WITH ITS REASON (ARCH-DRIFT-2): an older projection or a run the
// launcher did not start carries no comparison, and a check that failed there would report a
// missing measurement as a wrong build.
if (drift === null || drift === undefined || typeof drift !== 'object') {
  report(true, [`nothing measured yet: ${path} carries no drift block`])
}
if (drift.status === 'in-sync') {
  const plugins = drift.running?.plugins
  const count = plugins !== null && typeof plugins === 'object' && !Array.isArray(plugins) ? Object.keys(plugins).length : null
  report(true, [count === null
    ? 'the running build matches the installation'
    : `the running build matches the installation (${count} plugins and the profile fingerprint agree)`])
}
if (drift.status === 'unknown') {
  report(true, [unmeasured.length > 0
    ? `nothing measured yet: unmeasured: ${unmeasured.join(', ')} (count is null, never 0)`
    : 'nothing measured yet: the projection carries no comparable measurement'])
}
if (drift.status !== 'behind') {
  report(false, [`the projection reports status ${JSON.stringify(drift.status)}, which this check does not know; a state it cannot read is not a passing check`])
}

const changes = Array.isArray(drift.changes) ? drift.changes : []
const lines = [changes.length === 0
  ? 'the running build is behind the installation, but the projection names no change'
  : `the running build is behind the installation: ${changes.length} change(s)`]
for (const change of changes) {
  if (change?.kind === 'plugin') lines.push(pluginLine(change))
  else if (change?.kind === 'profile') lines.push(profileLine(change, process.env.DSH_PROFILE || 'web'))
  else lines.push(`${change?.kind ?? 'change'}: ${JSON.stringify(change)}`)
}
if (unmeasured.length > 0) lines.push(`not compared: ${unmeasured.join(', ')} (no measurement on that side)`)
lines.push(`converge with: ${CONVERGE}, then restart the harness`)
report(false, lines)
