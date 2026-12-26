/*
PROOF: every source file of the workspace plan plugin is at or under 500 lines (R-NAV2 AC-1).
Behavior: run against the repository root (cwd): lists tracked authored files under
  plugins/workspace-plan (the generated client bundle excluded) and asserts the longest is at most
  500 lines.
Fails when: an authored source file of the workspace plan plugin exceeds 500 lines.
Production path: plugins/workspace-plan/ source tree.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const root = process.cwd()
const EXT = new Set(['.mjs', '.js', '.cjs', '.jsx'])
const GENERATED = new Set(['plugins/workspace-plan/client.js'])
const listed = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', 'plugins/workspace-plan'], { cwd: root, encoding: 'utf8' })
const files = (listed.stdout ?? '').split('\0').filter(Boolean)
  .filter((file) => EXT.has(extname(file)) && !GENERATED.has(file) && existsSync(join(root, file)))
const count = (file) => {
  const text = readFileSync(join(root, file), 'utf8')
  if (text.length === 0) return 0
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}
const sizes = files.map((file) => ({ file, lines: count(file) })).sort((a, b) => b.lines - a.lines)
const metrics = {
  files_measured: files.length,
  max_lines: sizes[0]?.lines ?? -1,
}
const summary = {
  metrics,
  hashes: {},
  artifacts: [],
  coveredCriterionIds: ['AC-1'],
  notes: `longest=${sizes[0]?.file ?? 'none'}:${sizes[0]?.lines ?? 0}`,
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)

test('workspace-plan sources are at or under 500 lines', () => {
  assert.ok(metrics.files_measured > 0, 'git listed no workspace-plan source files')
  assert.ok(metrics.max_lines <= 500, `longest workspace-plan source is ${metrics.max_lines} lines: ${sizes[0]?.file}`)
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
