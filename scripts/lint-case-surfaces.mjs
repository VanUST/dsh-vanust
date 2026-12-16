#!/usr/bin/env node
/**
 * PURPOSE
 *   Lint the case library's surface: every case names product files, and internal plugin lib/test/bin paths are reported.
 * INPUTS
 *   Case JSON files under docs/cases/ and the shared lib/surface.mjs resolver.
 * OUTPUTS
 *   surface_internal findings and a case count summary; exit 0 with legacy findings.
 * KEYWORDS
 *   case surfaces, lint, internal paths, case library, resolver
 */
import { readdirSync, readFileSync } from 'node:fs'; import { join } from 'node:path'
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
