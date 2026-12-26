#!/usr/bin/env node
/**
 * PURPOSE
 *   Every kit preset carries a two-direction playbook in its persona, and the shared specialist
 *   policy carries the acceptance sentence and the case contract. A reader cannot recover those
 *   texts: an edit that shortens a persona, a renamed preset row or a repack from an older tree
 *   drops them without failing anything. This reader asserts their ANCHORS in the tree, so
 *   `make verify` refuses the loss.
 *
 *   IT ASSERTS ANCHORS, NOT WORDS. The block text has exactly one copy per role: the persona in
 *   `profile/cordis.patch.yml`, plus the shared paragraph in `CHILD_POLICY` of
 *   `plugins/host-kit/lib/legacy-policy.mjs`; this file must not become a second one, so it names
 *   the stable opening phrases and nothing that would have to be maintained twice.
 *
 * INPUTS
 *   None. Reads `profile/cordis.patch.yml` and `plugins/host-kit/lib/legacy-policy.mjs`, and
 *   imports `DEFAULT_ROLE_TOOLS` from `plugins/test-cases/test-cases.mjs`, all relative to this
 *   script's own location.
 *
 * OUTPUTS
 *   One PASS line per preset, one for preset coverage, one for the presets that carry case tools
 *   and one for the child policy, then `prompt playbooks ok` and exit 0; the failing claims on
 *   stderr and exit 1.
 *
 * WHAT IT CANNOT SEE
 *   Presence is not meaning: a block can keep both anchors and say something else. Whether the
 *   two directions are the RIGHT ones for the role is a review item, judged against the
 *   playbook block in the role's persona and the two failure directions in
 *   docs/ARCHITECTURE.md.
 *   It also cannot see the profile a server boots: it reads the kit's own
 *   `profile/cordis.patch.yml`, so a deployed copy that differs from it is outside this check.
 *
 * KEYWORDS
 *   preset playbook, persona, false positive, false negative, child policy, acceptance sentence,
 *   tree check
 */
import { readFileSync } from 'node:fs'
import { CHILD_POLICY } from '../plugins/host-kit/lib/legacy-policy.mjs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_ROLE_TOOLS } from '../plugins/test-cases/test-cases.mjs'
import { profileCaseVerbs } from './check-role-table.mjs'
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

// A preset that the profile GRANTS case tools to must have a persona to carry its playbook. The
// question is asked of the deployed surface - the tool-families allow list, parsed once by
// check-role-table.mjs - and not of the role map: `DEFAULT_ROLE_TOOLS` is keyed by role SPELLING,
// and `critic` is a spelling that resolves to the tester seat, not a preset with a persona.
try {
  const caseSeated = [...profileCaseVerbs(profileText).keys()]
    .filter((preset) => (DEFAULT_ROLE_TOOLS[preset] ?? []).length > 0)
  const roleMissing = caseSeated.filter((preset) => !rows.get(preset))
  claim(
    'a persona for every preset with case tools',
    caseSeated.length > 0 && roleMissing.length === 0,
    caseSeated.length === 0
      ? 'the tool-families row grants case tools to no preset, so this claim measured nothing'
      : roleMissing.length === 0
        ? `${caseSeated.length} presets with case tools have a persona row`
        : `no persona row for ${roleMissing.join(', ')}`,
  )
} catch (error) {
  claim('a persona for every preset with case tools', false, error instanceof Error ? error.message : String(error))
}

const policy = CHILD_POLICY
if (policy === null) {
  claim('CHILD_POLICY', false, 'plugins/host-kit/lib/legacy-policy.mjs exports no CHILD_POLICY')
} else {
  const required = ['**How your result is accepted.**', 'case_gate']
  const forbidden = ['documented-only with a reason']
  const missing = required.filter((anchor) => !policy.includes(anchor))
  const kept = forbidden.filter((anchor) => policy.includes(anchor))
  claim(
    'CHILD_POLICY',
    missing.length === 0 && kept.length === 0,
    missing.length === 0 && kept.length === 0
      ? 'acceptance sentence and case_gate present; the documented-only escape is gone'
      : [...missing.map((anchor) => `missing "${anchor}"`), ...kept.map((anchor) => `still offers "${anchor}"`)].join('; '),
  )
}

if (failures.length > 0) {
  process.stderr.write(`prompt playbooks FAILED
${failures.map((entry) => `  - ${entry}`).join('\n')}
`)
  process.exit(1)
}
process.stdout.write('prompt playbooks ok\n')
