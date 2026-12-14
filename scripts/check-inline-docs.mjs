#!/usr/bin/env node
/**
 * PURPOSE
 *   Report the exported classes and functions that do not meet the purpose standard, so the
 *   standard is a number and a short list instead of a habit. The standard is the project's own
 *   module convention: every kit module opens with a PURPOSE/INPUTS/OUTPUTS/KEYWORDS block, and
 *   every exported class or function carries a docstring - the first line the outline shows.
 *
 * INPUTS
 *   --root <path>  kit root to scan (default: this script's parent directory).
 *   --sample <n>   named findings per area (default 8; the counts are always complete).
 *   --only <list>  comma-separated files to scan instead of the whole tree; the standard is
 *                  applied where the programme worked, and the full run stays the report.
 *
 * OUTPUTS
 *   Per area (plugins/<name>, scripts, scripts/lib): how many modules lack the four-field block,
 *   how many exported symbols lack a docstring, and a bounded sample of named findings. Exit 1
 *   when any finding exists, 0 when the scanned tree passes. Reads the tree; writes nothing.
 *
 * KEYWORDS
 *   purpose block, inline documentation, exported symbols, docstring, aggregate report, kit code
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SECTIONS = ['PURPOSE', 'INPUTS', 'OUTPUTS', 'KEYWORDS']

/** Parse the argv: root and sample size, with the defaults the header states. */
function options(argv) {
  let root = KIT
  let sample = 8
  let only = null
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
  }
  return { root, sample, only }
}

/** Every kit source file in the scanned roots: plugin modules, scripts and scripts/lib. */
function kitSources(root) {
  const files = []
  const plugins = join(root, 'plugins')
  let names = []
  try { names = readdirSync(plugins).sort() } catch { names = [] }
  for (const name of names) {
    const dir = join(plugins, name)
    try { if (!statSync(dir).isDirectory()) continue } catch { continue }
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.mjs')) continue
      files.push(join('plugins', name, file))
    }
  }
  for (const dir of ['scripts', join('scripts', 'lib')]) {
    let entries = []
    try { entries = readdirSync(join(root, dir)).sort() } catch { entries = [] }
    for (const file of entries) if (file.endsWith('.mjs')) files.push(join(dir, file))
  }
  return files
}

/** The four-field headings present in a comment block, and its first prose line. */
function blockOf(lines, start, end) {
  const present = new Set()
  let firstLine = ''
  for (let at = start; at <= end; at += 1) {
    const raw = (lines[at] ?? '').trim().replace(/^\/\*\*?/, '').replace(/\*\/$/, '')
    const line = raw.replace(/^\*+\s?/, '').trim()
    if (line === '') continue
    const heading = line.match(/^(PURPOSE|INPUTS|OUTPUTS|KEYWORDS)\s*:?$/)
    if (heading !== null) { present.add(heading[1]); continue }
    if (firstLine === '') firstLine = line
  }
  return { present, firstLine }
}

/** The contiguous comment block above a 0-based declaration line, or null. */
function contiguousBlock(lines, declaration) {
  const end = declaration - 1
  if (!(lines[end] ?? '').trim().endsWith('*/')) return null
  let start = end
  while (start >= 0 && !(lines[start] ?? '').trim().startsWith('/**')) start -= 1
  if (start < 0) return null
  return { start, end, ...blockOf(lines, start, end) }
}

/** The first /** block of a module, which is the module header. */
function moduleHeader(lines) {
  const start = lines.findIndex((line) => line.trim().startsWith('/**'))
  if (start < 0) return null
  let end = start
  while (end < lines.length && !(lines[end] ?? '').includes('*/')) end += 1
  if (end >= lines.length) return null
  return blockOf(lines, start, end)
}

const EXPORT_DECLARATION = /^export\s+(?:async\s+)?(?:function|class)\s+([A-Za-z_$][\w$]*)/

/** One scan: modules missing the block and exported symbols missing a docstring. */
export function scanInlineDocs(root, only = null) {
  const areas = new Map()
  const areaOf = (file) => {
    const parts = file.split('/')
    return parts[0] === 'plugins' ? 'plugins/' + parts[1] : (parts[0] === 'scripts' && parts[1] === 'lib' ? 'scripts/lib' : 'scripts')
  }
  const area = (name) => {
    if (!areas.has(name)) areas.set(name, { modules: 0, blockMissing: [], symbols: 0, docstringMissing: [] })
    return areas.get(name)
  }
  for (const file of kitSources(root)) {
    if (only !== null && !only.has(file)) continue
    let text
    try { text = readFileSync(join(root, file), 'utf8') } catch { continue }
    const lines = text.split(/\r?\n/)
    const entry = area(areaOf(file))
    entry.modules += 1
    const header = moduleHeader(lines)
    const blockOk = header !== null && SECTIONS.every((section) => header.present.has(section))
    if (!blockOk) entry.blockMissing.push(file)
    for (let at = 0; at < lines.length; at += 1) {
      const match = lines[at].match(EXPORT_DECLARATION)
      if (match === null) continue
      entry.symbols += 1
      const above = contiguousBlock(lines, at)
      if (above === null || above.firstLine === '') entry.docstringMissing.push(file + ':' + (at + 1) + ' ' + match[1])
    }
  }
  return areas
}

const { root, sample, only } = options(process.argv.slice(2))
const areas = scanInlineDocs(root, only)
let findings = 0
for (const [name, entry] of [...areas.entries()].sort(([left], [right]) => left.localeCompare(right))) {
  const blockCount = entry.blockMissing.length
  const docCount = entry.docstringMissing.length
  findings += blockCount + docCount
  console.log('[' + name + '] modules ' + entry.modules + ', exported symbols ' + entry.symbols + ', missing the four-field block ' + blockCount + ', missing a docstring ' + docCount)
  for (const file of entry.blockMissing.slice(0, sample)) console.log('  block: ' + file)
  for (const symbol of entry.docstringMissing.slice(0, sample)) console.log('  docstring: ' + symbol)
  if (blockCount > sample) console.log('  block: ... and ' + (blockCount - sample) + ' more')
  if (docCount > sample) console.log('  docstring: ... and ' + (docCount - sample) + ' more')
}
console.log(findings === 0 ? 'inline docs: every scanned module carries the block and every exported symbol a docstring' : 'inline docs: ' + findings + ' finding(s); fix the modules this programme touched, not the whole tree')
process.exit(findings === 0 ? 0 : 1)
