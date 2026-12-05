/**
 * PURPOSE
 *   The one canonical calculation of the fingerprint a case run measured: the saved build
 *   when the run recorded one, otherwise the complete set of surface files that run measured.
 *   The case library owns this source; the analysis and project-state packages carry byte-equal
 *   copies (scripts/run-fingerprint-copies.mjs), because a package must not import its neighbour
 *   at run time and two hand-written copies drift.
 *
 * INPUTS / OUTPUTS
 *   runFingerprint(run) -> { kind: 'build', hash } | { kind: 'tree', hash, testHash, surfaceFiles }
 *     | null. null means the run recorded no usable measurement: an incomplete surface list is
 *     UNKNOWN, never a partial tree hash and never the case-level fallback.
 *   runFingerprintHash(run) -> the 64-hex hash or null.
 *
 * THE RULE
 *   A saved build wins. Otherwise the run must carry a testHash and a non-empty surfaceFiles
 *   list in which every entry has a path and a 64-hex sha256; the hash is
 *   sha256(JSON.stringify({ testHash, surfaceFiles: sorted by path })). Sorting is by path with
 *   localeCompare, the same canonical order the analysis record already uses.
 *
 * KEYWORDS
 *   run fingerprint, measured build, tree hash, surface files, complete set
 */

import { createHash } from 'node:crypto'

const HEX64 = /^[0-9a-f]{64}$/i

const text = (value) => typeof value === 'string' && value !== ''

/** The run's complete surface list, sorted; null when any entry is missing a real hash. */
function measuredSurfaces(run) {
  const surfaces = Array.isArray(run?.surfaceFiles) ? run.surfaceFiles : []
  if (surfaces.length === 0) return null
  const measured = []
  for (const entry of surfaces) {
    if (entry === null || typeof entry !== 'object') return null
    if (!text(entry.path) || !text(entry.sha256) || !HEX64.test(entry.sha256)) return null
    measured.push({ path: entry.path, sha256: entry.sha256 })
  }
  measured.sort((left, right) => left.path.localeCompare(right.path))
  return measured
}

/**
 * The fingerprint of the run's own measurement, or null when it is unknown.
 *
 * @param {object} run - one entry of a case record's `runs[]`.
 * @returns {{kind: string, hash: string, testHash?: string, surfaceFiles?: object[]}|null}
 */
export function runFingerprint(run) {
  if (run === null || typeof run !== 'object') return null
  const build = run.build
  if (build !== null && typeof build === 'object' && text(build.hash) && HEX64.test(build.hash)) {
    return { kind: build.kind === 'tree' ? 'tree' : 'build', hash: build.hash }
  }
  if (!text(run.testHash) || !HEX64.test(run.testHash)) return null
  const surfaceFiles = measuredSurfaces(run)
  if (surfaceFiles === null) return null
  const hash = createHash('sha256')
    .update(JSON.stringify({ testHash: run.testHash, surfaceFiles }))
    .digest('hex')
  return { kind: 'tree', hash, testHash: run.testHash, surfaceFiles }
}

/** The 64-hex fingerprint hash, or null when the run measurement is unknown. */
export function runFingerprintHash(run) {
  const fingerprint = runFingerprint(run)
  return fingerprint === null ? null : fingerprint.hash
}
