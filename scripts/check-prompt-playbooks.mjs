#!/usr/bin/env node
/**
 * PURPOSE
 *   Check that every current preset carries both sides of its playbook.
 * INPUTS
 *   Persona prefixes and preset identifiers from the web profile.
 * OUTPUTS
 *   A named failure for a missing preset, persona, or opening phrase.
 * KEYWORDS
 *   persona, preset coverage, false positive, false negative
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { personaPrefixes } from './lib/audit-preset-composition/profile.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []

function claim(name, ok, detail) {
  process.stdout.write(`  [${ok ? 'PASS' : 'FAIL'}] ${name}${detail === undefined ? '' : ` — ${detail}`}
`)
  if (!ok) failures.push(`${name}: ${detail ?? 'no detail'}`)
}

// Keep the expected roster independent of the profile: dropping a preset must fail.
// A second opinion is an assignment, not a separate reviewer preset.
const known = [
  'orchestrator', 'architect', 'ux', 'presenter', 'backend', 'devops',
  'research', 'gatherer', 'tester', 'docs',
].sort()
const anchors = ['False positive:', 'False negative:']
const profileText = readFileSync(join(KIT, 'profile', 'cordis.patch.yml'), 'utf8')
const lines = profileText.split(/\r?\n/)
const prefixes = personaPrefixes(lines)
const rows = new Map()
for (const line of lines) {
  const row = /^    - id: preset-([a-z][a-z0-9-]*)$/.exec(line)
  if (row) rows.set(row[1], prefixes[row[1]]?.text)
}

for (const preset of known) {
  const persona = rows.get(preset)
  if (persona === undefined || persona === null) {
    claim(`preset ${preset}`, false, 'the profile has no preset row with a persona prefix')
    continue
  }
  const missing = anchors.filter((anchor) => !persona.includes(anchor))
  claim(
    `preset ${preset}`,
    missing.length === 0,
    missing.length === 0 ? `${anchors.length} anchors present` : `missing ${missing.map((anchor) => `"${anchor}"`).join(' and ')}`,
  )
}

// FAIL CLOSED IN BOTH DIRECTIONS. A dropped row must not read as "nothing to check", and a
// renamed row must not shrink coverage while this file still lists the full roster.
const present = [...rows.keys()].sort()
const absent = known.filter((preset) => !rows.has(preset))
const unknown = present.filter((preset) => !known.includes(preset))
claim(
  'preset coverage',
  present.length > 0 && absent.length === 0 && unknown.length === 0,
  absent.length === 0 && unknown.length === 0
    ? `${present.length} preset rows, exactly the presets this check knows`
    : [...absent.map((preset) => `no persona row for ${preset}`), ...unknown.map((preset) => `row ${preset} is not a preset this check knows`)].join('; '),
)

if (failures.length > 0) {
  process.stderr.write(`prompt playbooks FAILED
${failures.map((entry) => `  - ${entry}`).join('\n')}
`)
  process.exit(1)
}
process.stdout.write('prompt playbooks ok\n')
