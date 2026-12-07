#!/usr/bin/env node
/**
 * PURPOSE
 *   Keep the run fingerprint calculation byte-equal in the three packages that need it: the
 *   case library owns the canonical source, and the analysis and project-state packages carry
 *   copies because a package must not import its neighbour at run time. Two hand-written copies
 *   drift; a byte comparison is the only honest check.
 *
 * INPUTS / OUTPUTS
 *   No arguments: verify every copy against the canonical file, print each problem, exit 1 when
 *   one drifted or is unreadable. `--write` replaces the copies with the canonical bytes first.
 *
 * KEYWORDS
 *   run fingerprint, canonical copy, byte-equal, packaging
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const KIT = resolve(HERE, '..')

/** The case library's source; the other packages carry copies of these exact bytes. */
export const CANONICAL = 'plugins/test-cases/lib/run-fingerprint.mjs'

/** The local copies the analysis record and the state core import. */
export const COPIES = [
  'plugins/analysis/run-fingerprint.mjs',
  'plugins/project-state/lib/run-fingerprint.mjs',
]

/**
 * Compare each copy with the canonical bytes.
 *
 * @param {string} [kit] - kit root; defaults to this script's parent.
 * @returns {string[]} one problem per missing or drifted copy; empty means they agree.
 */
export function fingerprintCopyProblems(kit = KIT) {
  let canonical
  try {
    canonical = readFileSync(join(kit, CANONICAL))
  } catch (error) {
    return [`${CANONICAL}: unreadable (${error instanceof Error ? error.message : String(error)})`]
  }
  const problems = []
  for (const rel of COPIES) {
    try {
      const copy = readFileSync(join(kit, rel))
      if (!copy.equals(canonical)) problems.push(`${rel}: differs from ${CANONICAL}`)
    } catch (error) {
      problems.push(`${rel}: unreadable (${error instanceof Error ? error.message : String(error)})`)
    }
  }
  return problems
}

/** Replace every copy with the canonical bytes. */
export function writeFingerprintCopies(kit = KIT) {
  const canonical = readFileSync(join(kit, CANONICAL))
  for (const rel of COPIES) writeFileSync(join(kit, rel), canonical)
}

const invoked = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invoked) {
  const write = process.argv.includes('--write')
  if (write) writeFingerprintCopies()
  const problems = fingerprintCopyProblems()
  if (problems.length > 0) {
    for (const problem of problems) process.stderr.write(`run-fingerprint-copies: ${problem}\n`)
    process.exit(1)
  }
  process.stdout.write(`run-fingerprint-copies: ${COPIES.length} copies match ${CANONICAL}\n`)
}
