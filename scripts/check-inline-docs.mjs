#!/usr/bin/env node
/**
 * PURPOSE
 *   Report modules without the amended purpose standard: one module-level
 *   PURPOSE/INPUTS/OUTPUTS/KEYWORDS block above the module entry, headings owned by
 *   plugins/outline/outline.mjs. Missing modules are frozen in scripts/inline-docs-baseline.json;
 *   any other missing block, and any extra four-field block, fails.
 * INPUTS
 *   --root <path>, --sample <n>, --only <list>; --write-baseline writes the sorted missing list.
 * OUTPUTS
 *   Per area (plugins/<name>, scripts, scripts/lib): modules, missing block, frozen missing,
 *   extra blocks, sample. Exit 1 on a new missing or extra block, 0 when all are compliant or
 *   frozen; stale baseline entries are printed without failing.
 * KEYWORDS
 *   module-level block, inline documentation, why comments, ratchet, kit code
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PURPOSE_SECTIONS } from '../plugins/outline/outline.mjs'
const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const BASELINE = join(KIT, 'scripts', 'inline-docs-baseline.json')
const HEADING = new RegExp('^(' + PURPOSE_SECTIONS.join('|') + ')\\s*:?$')
function options(argv) {
  let root = KIT
  let sample = 8
  let only = null
  let write = false
  for (let at = 0; at < argv.length; at += 1) {
    if (argv[at] === '--root' && typeof argv[at + 1] === 'string') { root = resolve(argv[at + 1]); at += 1; continue }
    if (argv[at] === '--sample' && typeof argv[at + 1] === 'string') {
      const parsed = Number(argv[at + 1])
      if (Number.isInteger(parsed) && parsed > 0) sample = parsed
      at += 1
    }
    if (argv[at] === '--only' && typeof argv[at + 1] === 'string') {
      only = new Set(argv[at + 1].split(',').map((file) => file.trim().replaceAll('\\', '/')).filter((file) => file !== ''))
      at += 1
    }
    if (argv[at] === '--write-baseline') write = true
  }
  return { root, sample, only, write }
}
function kitSources(root) {
  const files = []
  let names = []
  try { names = readdirSync(join(root, 'plugins')).sort() } catch { names = [] }
  for (const name of names) {
    const dir = join(root, 'plugins', name)
    try { if (!statSync(dir).isDirectory()) continue } catch { continue }
    for (const file of readdirSync(dir)) if (file.endsWith('.mjs')) files.push(join('plugins', name, file))
  }
  for (const dir of ['scripts', join('scripts', 'lib')]) {
    let entries = []
    try { entries = readdirSync(join(root, dir)).sort() } catch { entries = [] }
    for (const file of entries) if (file.endsWith('.mjs')) files.push(join(dir, file))
  }
  return files
}
/** The header is the first block at the top; every complete block below it is a second copy. */
function scanModule(lines) {
  const blocks = []
  for (let at = 0; at < lines.length; at += 1) {
    if (!lines[at].trim().startsWith('/**')) continue
    const present = new Set()
    let end = at
    while (end < lines.length) {
      const line = lines[end].trim().replace(/^\/\*\*?/, '').replace(/\*\/$/, '').replace(/^\*+\s?/, '').trim()
      const heading = line.match(HEADING)
      if (heading !== null) present.add(heading[1])
      if (lines[end].includes('*/')) break
      end += 1
    }
    blocks.push({ at, complete: PURPOSE_SECTIONS.every((section) => present.has(section)) })
    at = Math.max(end, at)
  }
  let top = 0
  while (top < lines.length && (lines[top].trim() === '' || lines[top].trim().startsWith('#!'))) top += 1
  const header = blocks.find((block) => block.at === top)
  return { missing: header === undefined || !header.complete, extra: blocks.filter((block) => block.complete && block !== header).length }
}
export function scanInlineDocs(root, only = null) {
  const areas = new Map()
  const areaOf = (file) => {
    const parts = file.split('/')
    return parts[0] === 'plugins' ? 'plugins/' + parts[1] : (parts[0] === 'scripts' && parts[1] === 'lib' ? 'scripts/lib' : 'scripts')
  }
  const area = (name) => {
    if (!areas.has(name)) areas.set(name, { modules: 0, blockMissing: [], extraBlock: [] })
    return areas.get(name)
  }
  for (const file of kitSources(root)) {
    if (only !== null && !only.has(file)) continue
    let text
    try { text = readFileSync(join(root, file), 'utf8') } catch { continue }
    const entry = area(areaOf(file))
    entry.modules += 1
    const scan = scanModule(text.split(/\r?\n/))
    if (scan.missing) entry.blockMissing.push(file)
    if (scan.extra > 0) entry.extraBlock.push(file + ' (+' + scan.extra + ')')
  }
  return areas
}
const { root, sample, only, write } = options(process.argv.slice(2))
const areas = scanInlineDocs(root, only)
if (write) {
  const missing = [...areas.values()].flatMap((entry) => entry.blockMissing).sort()
  writeFileSync(BASELINE, JSON.stringify(missing, null, 2) + '\n')
  console.log('inline-docs baseline written: ' + missing.length + ' missing module(s) (scripts/inline-docs-baseline.json)')
  process.exit(0)
}
let baseline
try {
  baseline = JSON.parse(readFileSync(BASELINE, 'utf8'))
  if (!Array.isArray(baseline) || baseline.some((file) => typeof file !== 'string')) throw new Error('baseline is not a list of paths')
} catch (error) {
  console.error('inline docs: could not read scripts/inline-docs-baseline.json: ' + error.message)
  process.exit(1)
}
const frozen = new Set(baseline)
const seen = new Set()
let findings = 0
for (const [name, entry] of [...areas.entries()].sort(([left], [right]) => left.localeCompare(right))) {
  const blockCount = entry.blockMissing.length
  const isNew = entry.blockMissing.filter((file) => !frozen.has(file))
  const extraCount = entry.extraBlock.length
  for (const file of entry.blockMissing) if (frozen.has(file)) seen.add(file)
  findings += isNew.length + extraCount
  console.log('[' + name + '] modules ' + entry.modules + ', missing the module-level four-field block ' + blockCount + ' (frozen ' + (blockCount - isNew.length) + '), extra four-field blocks ' + extraCount)
  for (const file of isNew.slice(0, sample)) console.log('  block: ' + file)
  for (const file of entry.extraBlock.slice(0, sample)) console.log('  extra: ' + file)
  if (isNew.length > sample) console.log('  block: ... and ' + (isNew.length - sample) + ' more')
  if (extraCount > sample) console.log('  extra: ... and ' + (extraCount - sample) + ' more')
}
const stale = baseline.filter((file) => !seen.has(file)).sort()
for (const file of stale) console.log('stale baseline entry: ' + file + ' no longer misses the block')
console.log(findings === 0 ? 'inline docs ok: every module carries the block or is frozen (baseline ' + baseline.length + ', stale ' + stale.length + ')' : 'inline docs: ' + findings + ' finding(s); add the block to a new or changed module')
process.exit(findings === 0 ? 0 : 1)
