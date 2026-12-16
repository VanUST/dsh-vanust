/*
PROOF: the file-size gate in make verify covers plugins, scripts and tests, not only product sources
(R-NAV3 AC-1/AC-2).
Behavior: run against the repository root (cwd): runs node scripts/check-file-size.mjs, reads the
  measured file count from its "file ceiling ok" line, independently counts the tracked authored
  sources under plugins/, scripts/ and tests/ with the same generated-bundle exclusions, and asserts
  the two counts agree while the gate exits 0.
Fails when: the gate is missing, fails, or measures fewer files than the tracked sources of the
  three roots (a group it silently skips).
Production path: scripts/check-file-size.mjs and the tracked sources under plugins/, scripts/, tests/.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const root = process.cwd()
const EXT = new Set(['.mjs', '.js', '.cjs', '.jsx'])
const GENERATED = new Set([
  'plugins/project-state-panel/client.js',
  'plugins/taskboard/client.js',
  'plugins/test-cases/client.js',
  'plugins/designmap/dist/index.mjs',
  'plugins/designmap/client.js',
])
const gate = spawnSync(process.execPath, ['scripts/check-file-size.mjs'], { cwd: root, encoding: 'utf8' })
const out = `${gate.stdout ?? ''}${gate.stderr ?? ''}`
const match = /file ceiling ok: measured (\d+) source files/.exec(out)
const measured = match === null ? -1 : Number(match[1])
const listed = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', 'plugins', 'scripts', 'tests'], { cwd: root, encoding: 'utf8' })
const roots = ['plugins/', 'scripts/', 'tests/']
const expectedFiles = (listed.stdout ?? '').split('\0').filter(Boolean)
  .filter((file) => EXT.has(extname(file)) && !GENERATED.has(file) && existsSync(join(root, file)))
const perRoot = roots.map((prefix) => expectedFiles.filter((file) => file.startsWith(prefix)).length)
const metrics = {
  gate_exit: gate.status ?? -1,
  gate_measured_files: measured,
  expected_files: expectedFiles.length,
  roots_with_sources: perRoot.filter((value) => value > 0).length,
}
const summary = {
  metrics,
  hashes: {},
  artifacts: [],
  coveredCriterionIds: ['AC-1', 'AC-2'],
  notes: `perRoot=${perRoot.join(',')}; out=${out.trim().split('\n').slice(-1)[0]}`,
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)

test('the file-size gate measures every authored source under plugins, scripts and tests and exits 0', () => {
  assert.equal(metrics.gate_exit, 0, `check-file-size exited ${metrics.gate_exit}: ${out.trim()}`)
  assert.equal(metrics.roots_with_sources, 3, `a source root has no measured files: ${perRoot.join(', ')}`)
  assert.equal(metrics.gate_measured_files, metrics.expected_files,
    `gate measured ${metrics.gate_measured_files} files, the three roots hold ${metrics.expected_files}`)
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
