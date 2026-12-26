/*
PROOF: the kit tree offers exactly one acceptance seat after the 2026-12-14 prompt-layer change
(R-SEAT AC-1): the profile carries no preset named critic, the tester preset exists, the role
surfaces the profile promises pass the kit's own lint, and the playbooks gate accepts the tree
(exit 0) with one persona line per role preset.
Behavior: run against the repository root (cwd). Reads profile/cordis.patch.yml preset rows, spawns
  node scripts/audit-preset-composition.mjs --surface-lint for the available role tools, and spawns
  node scripts/check-prompt-playbooks.mjs exactly as make verify does.
Fails when: a preset-critic row survives, the tester preset is missing or repeated, the role surface
  lint rejects the tree, or the playbooks gate rejects the tree / drops a persona line.
Production path: profile/cordis.patch.yml, scripts/audit-preset-composition.mjs,
  scripts/check-prompt-playbooks.mjs. Oracle: R-SEAT AC-1 (REQ-016) and the owner's one-seat decision.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const profilePath = join(root, 'profile', 'cordis.patch.yml')
const profileText = readFileSync(profilePath, 'utf8')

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

const lint = spawnSync(process.execPath, ['scripts/audit-preset-composition.mjs', '--surface-lint'], { cwd: root, encoding: 'utf8' })
const lintOut = `${lint.stdout ?? ''}${lint.stderr ?? ''}`
const flag = (value) => (value ? 1 : 0)

const metrics = {
  playbooks_exit: gate.status ?? -1,
  preset_rows: presetRows.length,
  critic_preset_rows: presetRows.filter((preset) => preset === 'critic').length,
  persona_lines_for_presets: personaLines.length,
  surface_lint_exit: lint.status ?? -1,
  surface_lint_ok: flag(/^surface lint: ok/m.test(lintOut)),
}

const sha = (path) => `sha256:${createHash('sha256').update(readFileSync(join(root, path))).digest('hex')}`
const summary = {
  metrics,
  hashes: {
    profile: sha('profile/cordis.patch.yml'),
    playbooks_gate: sha('scripts/check-prompt-playbooks.mjs'),
    surface_lint: sha('scripts/audit-preset-composition.mjs'),
  },
  artifacts: [],
  coveredCriterionIds: ['AC-1'],
  notes: `presets=${presetRows.join(',')}; playbooks exit ${gate.status}; surface-lint exit ${lint.status}`,
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)

test('the catalog offers no critic preset and the tester seat exists', () => {
  assert.equal(metrics.critic_preset_rows, 0, `profile still carries preset-critic: ${presetRows.join(', ')}`)
  assert.ok(presetRows.includes('tester'), `the profile has no preset-tester row: ${presetRows.join(', ')}`)
  assert.equal(new Set(presetRows).size, presetRows.length, 'a preset row is repeated in the profile')
})

test('the role surfaces pass audit-preset-composition --surface-lint', () => {
  assert.equal(lint.status, 0, `audit-preset-composition --surface-lint exited ${lint.status}: ${lintOut.trim()}`)
  assert.match(lintOut, /surface lint: ok/)
  assert.doesNotMatch(lintOut, /class [AB] /)
})

test('check-prompt-playbooks accepts the tree and prints one persona line per role preset', () => {
  assert.equal(gate.status, 0, `check-prompt-playbooks exited ${gate.status}: ${gateOut.trim()}`)
  assert.match(gateOut, /prompt playbooks ok/)
  assert.doesNotMatch(gateOut, /\[FAIL\]/)
  assert.equal(personaLines.length, presetRows.length, `persona lines (${personaLines.length}) != preset rows (${presetRows.length})`)
  for (const preset of presetRows) {
    assert.ok(personaLines.includes(preset), `no [PASS] preset ${preset} persona line in the gate output`)
  }
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
