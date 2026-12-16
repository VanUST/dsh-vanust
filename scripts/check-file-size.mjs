#!/usr/bin/env node
/**
 * PURPOSE
 *   Hold the owner's 500-line ceiling across the tracked source code the kit ships:
 *   plugin sources, scripts and tests. Existing files are frozen at their measured size in
 *   scripts/file-size-baseline.json and may not grow; a file absent from that baseline is
 *   capped at the absolute 500-line ceiling. A baseline entry whose file is gone is stale
 *   and reported without failing.
 * INPUTS
 *   Tracked and untracked sources under plugins/, scripts/ and tests/ from git; --write-baseline writes the baseline.
 * OUTPUTS
 *   Stale entries, grown-file failures and the summary line; exit 1 when a file grows past its baseline or a new file exceeds 500 lines.
 * KEYWORDS
 *   file size, line ceiling, source files, generated bundles, verify gate
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const MAX_LINES = 500
const SOURCE_ROOTS = ['plugins', 'scripts', 'tests']
const SOURCE_EXTENSIONS = new Set(['.mjs', '.js', '.cjs', '.jsx'])

/** Generated build outputs: built from the sources this check measures. */
const GENERATED = new Set([
  'plugins/project-state-panel/client.js',
  'plugins/taskboard/client.js',
  'plugins/test-cases/client.js',
  'plugins/designmap/dist/index.mjs',
  'plugins/designmap/client.js',
])

/** Counts logical lines: a trailing newline ends the last line, it does not add one.
 * Kept beside economy-report.mjs's copy: the gate must run without importing the report. */
export function lineCount(text) {
  if (text.length === 0) return 0
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}

const listed = spawnSync('git', ['-C', KIT, 'ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', ...SOURCE_ROOTS], { encoding: 'utf8' })
if (listed.status !== 0) {
  process.stderr.write(`file ceiling: could not list sources: ${listed.error?.message ?? listed.stderr.trim()}\n`)
  process.exit(1)
}

const files = listed.stdout
  .split('\0')
  .filter(Boolean)
  .filter((file) => SOURCE_EXTENSIONS.has(extname(file)) && !GENERATED.has(file))
  .sort()

const measured = new Map()
let longest = { file: '', lines: 0 }
for (const file of files) {
  const path = resolve(KIT, file)
  // A tracked path deleted in the working tree is not a file this gate can measure.
  if (!existsSync(path)) continue
  const lines = lineCount(readFileSync(path, 'utf8'))
  measured.set(file, lines)
  if (lines > longest.lines) longest = { file, lines }
}

const BASELINE = join(KIT, 'scripts', 'file-size-baseline.json')

if (process.argv.includes('--write-baseline')) {
  const frozen = {}
  for (const file of [...measured.keys()].sort()) frozen[file] = measured.get(file)
  writeFileSync(BASELINE, JSON.stringify(frozen, null, 2) + '\n')
  process.stdout.write(`file-size baseline written: ${measured.size} source files (scripts/file-size-baseline.json)\n`)
  process.exit(0)
}

let baseline
try {
  baseline = JSON.parse(readFileSync(BASELINE, 'utf8'))
  if (baseline === null || typeof baseline !== 'object' || Array.isArray(baseline)) throw new Error('baseline is not an object')
  for (const [file, lines] of Object.entries(baseline)) {
    if (!Number.isInteger(lines) || lines < 0) throw new Error(`invalid line count for ${file}`)
  }
} catch (error) {
  process.stderr.write(`file ceiling: could not read scripts/file-size-baseline.json: ${error.message}\n`)
  process.exit(1)
}

const grown = []
const uncapped = []
for (const [file, lines] of measured) {
  const frozen = baseline[file]
  if (typeof frozen === 'number') {
    if (lines > frozen) grown.push({ file, lines, frozen })
  } else if (lines > MAX_LINES) {
    uncapped.push({ file, lines })
  }
}

const stale = Object.keys(baseline).filter((file) => !measured.has(file)).sort()
if (stale.length > 0) {
  for (const file of stale) process.stdout.write(`stale baseline entry: ${file} is not in the tree\n`)
}

if (grown.length > 0 || uncapped.length > 0) {
  for (const { file, lines, frozen } of grown) {
    process.stderr.write(`${file}: ${lines} lines exceeds frozen baseline ${frozen} lines\n`)
  }
  for (const { file, lines } of uncapped) {
    process.stderr.write(`${file}: ${lines} lines exceeds the ${MAX_LINES}-line ceiling\n`)
  }
  process.stderr.write(`file ceiling: ${grown.length} grown past baseline, ${uncapped.length} new over ${MAX_LINES} lines, ${stale.length} stale\n`)
  process.exit(1)
}

process.stdout.write(`file ceiling ok: measured ${measured.size} source files, longest ${longest.file} at ${longest.lines} lines (ceiling ${MAX_LINES}, baseline ${Object.keys(baseline).length}, stale ${stale.length})\n`)
