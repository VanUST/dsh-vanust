/*
PROOF: every source file of the orchestrator and of the state panel is at or under 500 lines and
the orchestrator keeps its public exports (R-NAV2 AC-1).
Behavior: run against the repository root (cwd): lists tracked authored files under
  plugins/orchestrator and plugins/project-state-panel (generated client bundles excluded), asserts
  the longest is at most 500 lines, and imports plugins/orchestrator/orchestrator.mjs to assert the
  public exports still resolve.
Fails when: a source file of either component exceeds 500 lines or a public export is dropped;
  measured on the previous tree (HEAD 0d7efad) where orchestrator.mjs was a 2486-line monolith.
Production path: plugins/orchestrator/ and plugins/project-state-panel/ source tree and module exports.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = process.cwd()
const EXT = new Set(['.mjs', '.js', '.cjs', '.jsx'])
const GENERATED = new Set(['plugins/project-state-panel/client.js', 'plugins/taskboard/client.js', 'plugins/test-cases/client.js'])
const listed = spawnSync('git', ['ls-files', '-z', '--', 'plugins/orchestrator', 'plugins/project-state-panel'], { cwd: root, encoding: 'utf8' })
const files = (listed.stdout ?? '').split('\0').filter(Boolean)
  .filter((file) => EXT.has(extname(file)) && !GENERATED.has(file) && existsSync(join(root, file)))
const count = (file) => {
  const text = readFileSync(join(root, file), 'utf8')
  if (text.length === 0) return 0
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}
const sizes = files.map((file) => ({ file, lines: count(file) })).sort((a, b) => b.lines - a.lines)
const required = ['apply', 'presetForRole', 'ROLE_PRESETS', 'renderBrief', 'computeChangeClass', 'ROOT_POLICY', 'CHILD_POLICY']
let exported = []
let importError = ''
try {
  const module = await import(pathToFileURL(join(root, 'plugins', 'orchestrator', 'orchestrator.mjs')).href)
  exported = required.filter((name) => name in module)
} catch (error) {
  importError = error instanceof Error ? error.message : String(error)
}
const missing = required.filter((name) => !exported.includes(name))
const metrics = {
  files_measured: files.length,
  max_lines: sizes[0]?.lines ?? -1,
  exports_present: exported.length,
  exports_required: required.length,
}
const summary = {
  metrics,
  hashes: {},
  artifacts: [],
  coveredCriterionIds: ['AC-1'],
  notes: `longest=${sizes[0]?.file ?? 'none'}:${sizes[0]?.lines ?? 0}; missingExports=${missing.join(',')}; importError=${importError}`,
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)

test('orchestrator and state-panel sources are at or under 500 lines and the public exports resolve', () => {
  assert.ok(metrics.files_measured > 0, 'git listed no orchestrator/panel source files')
  assert.ok(metrics.max_lines <= 500, `longest orchestrator/panel source is ${metrics.max_lines} lines: ${sizes[0]?.file}`)
  assert.equal(importError, '', `importing orchestrator.mjs failed: ${importError}`)
  assert.deepEqual(missing, [], `missing orchestrator exports: ${missing.join(', ')}`)
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
