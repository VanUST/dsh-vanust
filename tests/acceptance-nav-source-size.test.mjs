/*
PROOF: enforce the repository size policy on tracked sources.
Behavior: count each authored file against its original maximum, or 500 lines for a new file.
Fails when: a source exceeds its limit or the scan measures no files.
Production path: the tracked source tree under plugins/, scripts/, tests/.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const root = process.cwd()
const EXT = new Set(['.mjs', '.js', '.cjs', '.jsx'])
const GENERATED = new Set([
  'plugins/workspace-plan/client.js', // rebuilt from six measured sources by build-client.mjs
])
const listed = spawnSync('git', ['ls-files', '-z', '--', 'plugins', 'scripts', 'tests'], { cwd: root, encoding: 'utf8' })
const files = (listed.stdout ?? '').split('\0').filter(Boolean)
  .filter((file) => EXT.has(extname(file)) && !GENERATED.has(file) && existsSync(join(root, file)))
const count = (file) => {
  const text = readFileSync(join(root, file), 'utf8')
  if (text.length === 0) return 0
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}
const sizes = files.map((file) => ({ file, lines: count(file) })).sort((a, b) => b.lines - a.lines)
const limits = JSON.parse(readFileSync(join(root, 'scripts/file-size-baseline.json'), 'utf8'))
const over = sizes.filter(entry => entry.lines > (limits[entry.file] ?? 500))
const metrics = {
  files_measured: files.length,
  max_lines: sizes[0]?.lines ?? -1,
  over_ceiling: over.length,
  longest_is_allowed: sizes[0] !== undefined && !over.includes(sizes[0]) ? 1 : 0,
}
const summary = {
  metrics,
  hashes: {},
  artifacts: [],
  coveredCriterionIds: ['AC-1'],
  notes: `longest=${sizes[0]?.file ?? 'none'}:${sizes[0]?.lines ?? 0}; over=${over.slice(0, 3).map((e) => e.file + ':' + e.lines).join(',')}`,
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)

test('no authored tracked source file exceeds its recorded limit', () => {
  assert.ok(metrics.files_measured > 0, 'git listed no tracked source files')
  assert.equal(metrics.over_ceiling, 0, `over limit: ${over.slice(0, 5).map((e) => e.file + '=' + e.lines).join(', ')}`)
  assert.ok(metrics.max_lines <= (limits[sizes[0].file] ?? 500), `longest tracked source file is ${metrics.max_lines} lines`)
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
