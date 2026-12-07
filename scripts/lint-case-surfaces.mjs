#!/usr/bin/env node
/**
 * LINT THE CASE LIBRARY'S SURFACE (ARCH-CASE-1 / W-3). Every case names the product files it
 * exercises; a name under a plugin's lib/test/bin is implementation, not a public surface. The
 * write path refuses a new one (surface_internal); this lint names the legacy offenders so the
 * library can be repaired without turning existing history into a red gate.
 *
 * The resolver is the same lib/surface.mjs the write path uses: one rule, two readers.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { lintCaseSurfaces } from '../plugins/test-cases/lib/surface.mjs'

const dir = join(process.cwd(), 'docs', 'cases')
const cases = []
for (const name of readdirSync(dir).filter((entry) => entry.endsWith('.json')).sort()) {
  try {
    const record = JSON.parse(readFileSync(join(dir, name), 'utf8'))
    if (record !== null && typeof record === 'object' && typeof record.id === 'string') cases.push(record)
  } catch {
    // A malformed case is another check's finding; the lint reads only surfaces.
  }
}
const findings = lintCaseSurfaces(cases, process.cwd())
for (const finding of findings) console.log('surface_internal ' + finding.caseId + ' ' + finding.path + ' — ' + finding.message)
console.log('case surfaces: ' + cases.length + ' case(s), ' + findings.length + ' internal surface name(s)' + (findings.length === 0 ? '' : '; new writes are refused by surface_internal'))
process.exit(0)
