/*
PROOF: the kit carries no diagram generator and agents hold no map-editing tool (R-DRAW AC-1/AC-2).
Behavior: run against the repository root (cwd): asserts the diagrams plugin directory is gone, no
  tracked path names diagrams, no profile allow entry grants diagram/map_edit/map_render, and the
  real tool-surface lint accepts the tree (exit 0).
Fails when: the diagrams plugin or its tarball survives, a profile allow row grants a diagram or
  map tool to an agent seat, or the tool-surface lint refuses the tree.
Production path: profile/cordis.patch.yml, scripts/audit-preset-composition.mjs, plugins/ tree.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const profile = readFileSync(join(root, 'profile', 'cordis.patch.yml'), 'utf8')
const tracked = spawnSync('git', ['ls-files', 'plugins'], { cwd: root, encoding: 'utf8' })
const diagramPaths = (tracked.stdout ?? '').split('\n').filter((line) => /diagrams/i.test(line) && existsSync(join(root, line)))
const allowGrants = profile.split('\n').filter((line) => /^\s*-\s+(diagram|map_edit|map_render)\s*$/.test(line))
const lint = spawnSync(process.execPath, ['scripts/audit-preset-composition.mjs', '--surface-lint'], { cwd: root, encoding: 'utf8' })
const metrics = {
  diagrams_dir_absent: existsSync(join(root, 'plugins', 'diagrams')) ? 0 : 1,
  diagrams_tracked_files: diagramPaths.length,
  agent_map_or_diagram_grants: allowGrants.length,
  surface_lint_exit: lint.status ?? -1,
}
const summary = {
  metrics,
  hashes: {},
  artifacts: [],
  coveredCriterionIds: ['AC-1', 'AC-2'],
  notes: `diagram paths=${diagramPaths.slice(0, 3).join(',')}; grants=${allowGrants.length}; lint=${(lint.stdout ?? '').trim().split('\n').slice(-1)[0]}`,
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)

test('the diagrams plugin and every agent drawing grant are gone', () => {
  assert.equal(metrics.diagrams_dir_absent, 1, 'plugins/diagrams still exists')
  assert.equal(metrics.diagrams_tracked_files, 0, `tracked diagram paths remain: ${diagramPaths.slice(0, 3).join(', ')}`)
  assert.equal(metrics.agent_map_or_diagram_grants, 0, `profile allow rows still grant: ${allowGrants.slice(0, 3).join(', ')}`)
  assert.equal(metrics.surface_lint_exit, 0, `surface lint exited ${metrics.surface_lint_exit}: ${(lint.stderr ?? '').trim()}`)
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
