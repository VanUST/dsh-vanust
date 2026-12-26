/*
PROOF: the kit tree offers exactly one acceptance seat after the 2026-12-14 prompt-layer change
(R-SEAT AC-1): the profile carries no preset named critic, the role spelling CRITIC resolves to the
tester preset, the tester preset keeps the acceptance case tools, the backend seat is not granted
case_record or case_update, and the kit's own playbooks gate accepts the tree (exit 0) and prints
one persona line per preset plus the preset-with-case-tools line.
Behavior: run against the repository root (cwd). Reads profile/cordis.patch.yml preset rows and
  the tool-families allow lists, resolves presetForRole('CRITIC') from the tree's orchestrator
  module, and spawns node scripts/check-prompt-playbooks.mjs exactly as make verify does.
Fails when: a preset-critic row survives, CRITIC resolves to anything but tester, the backend seat
  keeps case_record or case_update, the tester seat loses them, or the playbooks gate rejects the
  tree / drops a persona or the preset-with-case-tools line.
Production path: profile/cordis.patch.yml, plugins/orchestrator/orchestrator.mjs,
  scripts/check-prompt-playbooks.mjs. Oracle: R-SEAT AC-1 (REQ-016) and the task statement that the
  backend seat is not granted case_record/case_update.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { profileCaseVerbs } from '../scripts/check-role-table.mjs'

const root = process.cwd()
const profilePath = join(root, 'profile', 'cordis.patch.yml')
const profileText = readFileSync(profilePath, 'utf8')
const verbs = profileCaseVerbs(profileText)

// Preset rows in the profile are `    - id: preset-<name>`; the persona block lives under it.
const presetRows = profileText
  .split('\n')
  .map((line) => /^    - id: preset-([a-z][a-z0-9-]*)\s*$/.exec(line))
  .filter((match) => match !== null)
  .map((match) => match[1])

const gate = spawnSync(process.execPath, ['scripts/check-prompt-playbooks.mjs'], { cwd: root, encoding: 'utf8' })
const gateOut = `${gate.stdout ?? ''}${gate.stderr ?? ''}`
const personaLines = gateOut
  .split('\n')
  .map((line) => /^\s+\[PASS\] preset ([a-z][a-z0-9-]*) — \d+ anchors present\s*$/.exec(line))
  .filter((match) => match !== null)
  .map((match) => match[1])

const orchestrator = await import(pathToFileURL(join(root, 'plugins', 'orchestrator', 'orchestrator.mjs')).href)
const criticPreset = typeof orchestrator.presetForRole === 'function'
  ? orchestrator.presetForRole('CRITIC')
  : undefined

const backend = verbs.get('backend') ?? []
const tester = verbs.get('tester') ?? []
const flag = (value) => (value ? 1 : 0)

const metrics = {
  playbooks_exit: gate.status ?? -1,
  preset_rows: presetRows.length,
  critic_preset_rows: presetRows.filter((preset) => preset === 'critic').length,
  persona_lines_for_presets: personaLines.length,
  critic_resolves_to_tester: flag(criticPreset === 'tester'),
  backend_block_found: flag(verbs.has('backend')),
  backend_case_record: flag(backend.includes('case_record')),
  backend_case_update: flag(backend.includes('case_update')),
  tester_block_found: flag(verbs.has('tester')),
  tester_case_record: flag(tester.includes('case_record')),
  tester_case_update: flag(tester.includes('case_update')),
  tester_case_run: flag(tester.includes('case_run')),
  tester_case_gate: flag(tester.includes('case_gate')),
  tester_case_verify: flag(tester.includes('case_verify')),
}

const sha = (path) => `sha256:${createHash('sha256').update(readFileSync(join(root, path))).digest('hex')}`
const summary = {
  metrics,
  hashes: {
    profile: sha('profile/cordis.patch.yml'),
    orchestrator: sha('plugins/orchestrator/orchestrator.mjs'),
    playbooks_gate: sha('scripts/check-prompt-playbooks.mjs'),
    role_table: sha('scripts/check-role-table.mjs'),
  },
  artifacts: [],
  coveredCriterionIds: ['AC-1'],
  notes: `presets=${presetRows.join(',')}; CRITIC->${String(criticPreset)}; playbooks exit ${gate.status}`,
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)

test('the catalog offers no critic preset and the tester seat exists', () => {
  assert.equal(metrics.critic_preset_rows, 0, `profile still carries preset-critic: ${presetRows.join(', ')}`)
  assert.ok(presetRows.includes('tester'), `the profile has no preset-tester row: ${presetRows.join(', ')}`)
  assert.equal(new Set(presetRows).size, presetRows.length, 'a preset row is repeated in the profile')
})

test('the role spelling CRITIC resolves to the tester preset', () => {
  assert.equal(criticPreset, 'tester', `presetForRole('CRITIC') returned ${String(criticPreset)}, not the tester preset`)
})

test('the backend seat is not granted case_record or case_update; the tester seat keeps them', () => {
  assert.equal(metrics.backend_block_found, 1, 'the profile has no backend tool-families row, so nothing was measured')
  assert.equal(metrics.tester_block_found, 1, 'the profile has no tester tool-families row, so nothing was measured')
  assert.equal(metrics.backend_case_record, 0, 'the backend seat is granted case_record')
  assert.equal(metrics.backend_case_update, 0, 'the backend seat is granted case_update')
  for (const verb of ['case_record', 'case_update', 'case_run', 'case_gate', 'case_verify']) {
    assert.equal(metrics[`tester_${verb}`], 1, `the tester seat is not granted ${verb}: ${tester.join(', ')}`)
  }
})

test('check-prompt-playbooks accepts the tree and prints one persona line per preset plus the case-tools line', () => {
  assert.equal(gate.status, 0, `check-prompt-playbooks exited ${gate.status}: ${gateOut.trim()}`)
  assert.match(gateOut, /prompt playbooks ok/)
  assert.doesNotMatch(gateOut, /\[FAIL\]/)
  assert.equal(personaLines.length, presetRows.length, `persona lines (${personaLines.length}) != preset rows (${presetRows.length})`)
  for (const preset of presetRows) {
    assert.ok(personaLines.includes(preset), `no [PASS] preset ${preset} persona line in the gate output`)
  }
  assert.match(gateOut, /\[PASS\] a persona for every .+ with case tools — /)
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
