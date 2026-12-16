#!/usr/bin/env node
/**
 * PURPOSE
 *   Print the kit's source tree economy as stable JSON: per-file lines, longest files and
 *   functions, depcruise orphans and cycles, difft structural churn against a base ref, net LOC,
 *   variant counts for the known host seams, and the count of shortcut markers. Paired figures
 *   are printed together; no single number is a verdict.
 * INPUTS
 *   Tracked sources under plugins/, scripts/ and tests/ from git and the working tree; --base <ref> (default HEAD).
 * OUTPUTS
 *   Sorted-key JSON with no timestamps and exit 0; exits 2 on a bad argument. Missing tools report null fields with a reason.
 * KEYWORDS
 *   economy, baseline, tree measurement, depcruise, difft, variants, shortcut markers
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE_ROOTS = ['plugins', 'scripts', 'tests']
const SOURCE_EXTENSIONS = new Set(['.mjs', '.js', '.cjs', '.jsx'])
const GENERATED = new Set([
  'plugins/project-state-panel/client.js',
  'plugins/taskboard/client.js',
  'plugins/test-cases/client.js',
  'plugins/designmap/dist/index.mjs',
  'plugins/designmap/client.js',
])
const SEAMS = ['presetOf', 'surfaceAllows', 'workingDir']
const SHORTCUT_MARKER = ['short', 'cut:'].join('')
const DEP_ROOTS = ['plugins', 'scripts', 'profile']
const MAX_BUFFER = 128 * 1024 * 1024
const LONGEST_LIMIT = 10
const DEP_CONFIG = `module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'warn', from: {}, to: { circular: true } },
    { name: 'no-orphans', severity: 'warn', from: { orphan: true }, to: {} },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: {
      path: 'node_modules|/dist/|/test/|/tests/|/proof/|(^|/)[^/]*-proof[.]mjs$|(^|/)[^/]*[.]test[.]mjs$|client[.]js$',
    },
    includeOnly: '^(plugins|scripts|profile)/',
    tsPreCompilationDeps: true,
  },
}
`
function firstLine(text) {
  return String(text ?? '').split(/\r?\n/).find((line) => line.trim() !== '')?.trim() ?? ''
}
function run(command, args, options = {}) {
  return spawnSync(command, args, { cwd: KIT, encoding: 'utf8', maxBuffer: MAX_BUFFER, ...options })
}
function git(args, options = {}) {
  return run('git', ['-C', KIT, ...args], options)
}
function parseBase(argv) {
  let base = 'HEAD'
  for (let at = 0; at < argv.length; at += 1) {
    const arg = argv[at]
    if (arg === '--base') {
      if (at + 1 >= argv.length) return null
      base = argv[at + 1]
      at += 1
    } else if (arg.startsWith('--base=')) {
      base = arg.slice('--base='.length)
    } else {
      return null
    }
  }
  return base === '' ? null : base
}
function revParse(ref) {
  const result = git(['rev-parse', '--verify', '--quiet', ref + '^{commit}'])
  if (result.status !== 0) {
    return { commit: null, reason: firstLine(result.stderr) || 'git rev-parse ' + ref + ' failed' }
  }
  return { commit: result.stdout.trim(), reason: null }
}
function toolVersion(command) {
  const result = run(command, ['--version'])
  if (result.error?.code === 'ENOENT' || result.status === null) {
    return { ok: false, version: null, reason: command + ' not found on PATH' }
  }
  if (result.status !== 0) {
    return { ok: false, version: null, reason: command + ' --version exited ' + result.status + ': ' + firstLine(result.stderr) }
  }
  return { ok: true, version: firstLine(result.stdout), reason: null }
}
/** Same logical-line count as scripts/check-file-size.mjs; duplicated so either script runs alone. */
function lineCount(text) {
  if (text.length === 0) return 0
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
}
function trackedSourceFiles() {
  const listed = git(['ls-files', '--cached', '--others', '--exclude-standard', '-z', '--', ...SOURCE_ROOTS])
  if (listed.status !== 0) throw new Error('could not list sources: ' + (firstLine(listed.stderr) || listed.error?.message))
  return listed.stdout
    .split('\0')
    .filter(Boolean)
    .filter((file) => SOURCE_EXTENSIONS.has(extname(file)) && !GENERATED.has(file))
    .sort()
}
/** Blank comments and strings in the masked copy, keeping newlines; return comments separately. */
function scanSource(source) {
  const chars = source.split('')
  const comments = []
  const blank = (from, to) => {
    for (let at = from; at < to && at < chars.length; at += 1) {
      if (chars[at] !== '\n') chars[at] = ' '
    }
  }
  let at = 0
  while (at < source.length) {
    const char = source[at]
    const next = source[at + 1]
    if (char === '/' && next === '/') {
      const start = at
      at += 2
      while (at < source.length && source[at] !== '\n') at += 1
      comments.push(source.slice(start, at))
      blank(start, at)
    } else if (char === '/' && next === '*') {
      const start = at
      at += 2
      while (at < source.length && !(source[at] === '*' && source[at + 1] === '/')) at += 1
      if (at < source.length) at += 2
      comments.push(source.slice(start, at))
      blank(start, at)
    } else if (char === "'" || char === '"' || char === '`') {
      const quote = char
      const start = at
      at += 1
      while (at < source.length) {
        if (source[at] === '\\') {
          at += 2
          continue
        }
        if (source[at] === quote) {
          at += 1
          break
        }
        at += 1
      }
      blank(start, at)
    } else {
      at += 1
    }
  }
  return { masked: chars.join(''), comments: comments.join('\n') }
}
function lineLookup(text) {
  const starts = [0]
  for (let at = 0; at < text.length; at += 1) {
    if (text[at] === '\n') starts.push(at + 1)
  }
  return (offset) => {
    let low = 0
    let high = starts.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (starts[mid] <= offset) low = mid
      else high = mid - 1
    }
    return low + 1
  }
}
function functionDeclarations(file, masked) {
  const lineAt = lineLookup(masked)
  const found = []
  const patterns = [
    /(?:^|[^\w$.])(?:export\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/g,
    /(?:^|[^\w$.])(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>\s*\{/g,
  ]
  for (const pattern of patterns) {
    let match
    while ((match = pattern.exec(masked)) !== null) {
      const name = match[1]
      const nameAt = match.index + match[0].indexOf(name)
      let open = -1
      if (match[0].trimEnd().endsWith('{')) {
        open = match.index + match[0].length - 1
      } else {
        let cursor = match.index + match[0].length
        let depth = 1
        while (cursor < masked.length && depth > 0) {
          if (masked[cursor] === '(') depth += 1
          else if (masked[cursor] === ')') depth -= 1
          cursor += 1
        }
        open = masked.indexOf('{', cursor)
      }
      if (open < 0) continue
      let depth = 0
      let close = -1
      for (let scan = open; scan < masked.length; scan += 1) {
        if (masked[scan] === '{') depth += 1
        else if (masked[scan] === '}') {
          depth -= 1
          if (depth === 0) {
            close = scan
            break
          }
        }
      }
      if (close < 0) continue
      found.push({ file, name, lines: lineAt(close) - lineAt(nameAt) + 1 })
    }
  }
  return found
}
function countDefinitions(masked, name) {
  const pattern = new RegExp(
    '(?:^|[^\\w$.])(?:export\\s+)?(?:(?:async\\s+)?function\\s*\\*?\\s*' +
      name +
      '\\s*\\(|(?:const|let|var)\\s+' +
      name +
      '\\s*=)',
    'g',
  )
  let count = 0
  while (pattern.exec(masked) !== null) count += 1
  return count
}
function countText(text, needle) {
  let count = 0
  for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + 1)) count += 1
  return count
}
function canonicalCycle(cycle) {
  const names = (cycle ?? []).map((node) => (typeof node === 'string' ? node : node?.name)).filter(Boolean)
  if (names.length === 0) return null
  if (names.length > 1 && names[0] === names[names.length - 1]) names.pop()
  let smallest = 0
  for (let at = 1; at < names.length; at += 1) {
    if (names[at] < names[smallest]) smallest = at
  }
  return [...names.slice(smallest), ...names.slice(0, smallest)]
}
function measureTree(files) {
  const byFile = {}
  const functions = []
  const variants = Object.fromEntries(SEAMS.map((name) => [name, 0]))
  const shortcutFiles = []
  const missing = []
  let totalLines = 0
  let shortcutCount = 0
  for (const file of files) {
    const path = resolve(KIT, file)
    if (!existsSync(path)) {
      missing.push(file)
      continue
    }
    const source = readFileSync(path, 'utf8')
    const lines = lineCount(source)
    byFile[file] = lines
    totalLines += lines
    const scanned = scanSource(source)
    functions.push(...functionDeclarations(file, scanned.masked))
    for (const seam of SEAMS) variants[seam] += countDefinitions(scanned.masked, seam)
    const markers = countText(scanned.comments, SHORTCUT_MARKER)
    if (markers > 0) {
      shortcutCount += markers
      shortcutFiles.push({ file, count: markers })
    }
  }
  const longest = Object.entries(byFile)
    .map(([file, lines]) => ({ file, lines }))
    .sort((a, b) => b.lines - a.lines || a.file.localeCompare(b.file))
    .slice(0, LONGEST_LIMIT)
  const longestFunctions = functions
    .sort((a, b) => b.lines - a.lines || a.file.localeCompare(b.file) || a.name.localeCompare(b.name))
    .slice(0, LONGEST_LIMIT)
  return {
    lines: { files: files.length, present: files.length - missing.length, missing, total: totalLines, longest, byFile },
    functions: { count: functions.length, longest: longestFunctions },
    variants,
    shortcut: { count: shortcutCount, files: shortcutFiles.sort((a, b) => a.file.localeCompare(b.file)) },
  }
}
function measureDependencies() {
  const unavailable = (reason, version = null) => ({
    tool: version === null ? null : 'depcruise', version, roots: DEP_ROOTS,
    modules: null, orphans: null, cycles: null, reason,
  })
  const probe = toolVersion('depcruise')
  if (!probe.ok) return unavailable(probe.reason)
  let dir = null
  try {
    dir = mkdtempSync(join(tmpdir(), 'economy-depcruise-'))
    const config = join(dir, 'config.cjs')
    writeFileSync(config, DEP_CONFIG)
    const cruised = run('depcruise', ['-c', config, '-T', 'json', ...DEP_ROOTS])
    if (cruised.status !== 0) {
      return unavailable('depcruise exited ' + cruised.status + ': ' + firstLine(cruised.stderr || cruised.stdout), probe.version)
    }
    const parsed = JSON.parse(cruised.stdout)
    const violations = parsed.summary?.violations ?? []
    const orphans = [...new Set(violations.filter((entry) => entry.rule?.name === 'no-orphans').map((entry) => entry.from))].sort()
    const cycles = new Map()
    for (const entry of violations.filter((item) => item.rule?.name === 'no-circular')) {
      const cycle = canonicalCycle(entry.cycle)
      if (cycle) cycles.set(cycle.join('\u0000'), cycle)
    }
    return {
      tool: 'depcruise',
      version: probe.version,
      roots: DEP_ROOTS,
      modules: parsed.summary?.totalCruised ?? parsed.modules?.length ?? null,
      orphans,
      cycles: [...cycles.values()].sort((a, b) => a.join('\u0000').localeCompare(b.join('\u0000'))),
      reason: null,
    }
  } catch (error) {
    return unavailable('depcruise failed: ' + error.message, probe.version)
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
}
function changedSources(base) {
  const status = git(['diff', '--name-status', '--no-renames', base.commit, '--', ...SOURCE_ROOTS])
  if (status.status !== 0) return { failure: 'git diff failed: ' + firstLine(status.stderr), added: [], deleted: [], modified: [] }
  const added = []
  const deleted = []
  const modified = []
  for (const line of status.stdout.split('\n')) {
    if (line === '') continue
    const parts = line.split('\t')
    if (parts.length < 2) continue
    const file = parts[1]
    if (!SOURCE_EXTENSIONS.has(extname(file)) || GENERATED.has(file)) continue
    if (parts[0][0] === 'A') added.push(file)
    else if (parts[0][0] === 'D') deleted.push(file)
    else modified.push(file)
  }
  return { failure: null, added: added.sort(), deleted: deleted.sort(), modified: modified.sort() }
}
function measureLoc(base) {
  if (!base.commit) return { baseRef: base.ref, baseCommit: null, files: null, added: null, deleted: null, net: null, reason: base.reason }
  const diff = git(['diff', '--numstat', '--no-renames', base.commit, '--', ...SOURCE_ROOTS])
  if (diff.status !== 0) {
    return {
      baseRef: base.ref,
      baseCommit: base.commit,
      files: null,
      added: null,
      deleted: null,
      net: null,
      reason: 'git diff failed: ' + firstLine(diff.stderr),
    }
  }
  let files = 0
  let added = 0
  let deleted = 0
  for (const line of diff.stdout.split('\n')) {
    if (line === '') continue
    const parts = line.split('\t')
    if (parts.length < 3) continue
    const file = parts.slice(2).join('\t')
    if (!SOURCE_EXTENSIONS.has(extname(file)) || GENERATED.has(file)) continue
    if (parts[0] === '-' || parts[1] === '-') continue
    files += 1
    added += Number(parts[0])
    deleted += Number(parts[1])
  }
  return { baseRef: base.ref, baseCommit: base.commit, files, added, deleted, net: added - deleted, reason: null }
}
function countChunks(chunks) {
  let lines = 0
  for (const chunk of Array.isArray(chunks) ? chunks : []) {
    if (Array.isArray(chunk)) lines += chunk.length
  }
  return lines
}
function measureChurn(base) {
  const unavailable = (reason, probeVersion = null) => ({
    tool: probeVersion === null ? null : 'difft', version: probeVersion, baseRef: base.ref,
    baseCommit: base.commit, added: null, deleted: null, modified: null, hunks: null,
    lines: null, reason,
  })
  const probe = toolVersion('difft')
  if (!probe.ok) return unavailable(probe.reason)
  if (!base.commit) return unavailable('base ref ' + base.ref + ' did not resolve: ' + base.reason, probe.version)
  const changes = changedSources(base)
  if (changes.failure) return unavailable(changes.failure, probe.version)
  let dir = null
  try {
    const byPath = new Map()
    if (changes.modified.length > 0) {
      dir = mkdtempSync(join(tmpdir(), 'economy-difft-'))
      const oldRoot = join(dir, 'old')
      const newRoot = join(dir, 'new')
      for (const file of changes.modified) {
        const old = git(['show', base.commit + ':' + file])
        if (old.status !== 0) {
          return unavailable('git show failed for ' + file + ': ' + firstLine(old.stderr), probe.version)
        }
        const oldPath = join(oldRoot, file)
        const newPath = join(newRoot, file)
        mkdirSync(dirname(oldPath), { recursive: true })
        mkdirSync(dirname(newPath), { recursive: true })
        writeFileSync(oldPath, old.stdout)
        copyFileSync(resolve(KIT, file), newPath)
      }
      const compared = run('difft', ['--display', 'json', '--color', 'never', oldRoot, newRoot], {
        env: { ...process.env, DFT_UNSTABLE: 'yes' },
      })
      if (compared.status !== 0) {
        return unavailable('difft failed: ' + firstLine(compared.stderr || compared.stdout), probe.version)
      }
      const parsed = String(compared.stdout ?? '').trim() === '' ? [] : JSON.parse(compared.stdout)
      for (const item of Array.isArray(parsed) ? parsed : [parsed]) {
        const path = String(item?.path ?? '').replace(/^[.]\//, '').replaceAll('\\', '/')
        const file = changes.modified.find((candidate) => path === candidate || path.endsWith('/' + candidate))
        if (file) byPath.set(file, item)
      }
    }
    let totalHunks = 0
    let totalLines = 0
    const modified = changes.modified.map((file) => {
      const chunks = byPath.get(file)?.chunks
      const hunks = Array.isArray(chunks) ? chunks.length : 0
      const lines = countChunks(chunks)
      totalHunks += hunks
      totalLines += lines
      return { file, hunks, lines }
    })
    return {
      tool: 'difft',
      version: probe.version,
      baseRef: base.ref,
      baseCommit: base.commit,
      added: changes.added,
      deleted: changes.deleted,
      modified,
      hunks: totalHunks,
      lines: totalLines,
      reason: null,
    }
  } catch (error) {
    return unavailable('structural churn failed: ' + error.message, probe.version)
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
}
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value !== null && typeof value === 'object') {
    const sorted = {}
    for (const key of Object.keys(value).sort()) sorted[key] = canonical(value[key])
    return sorted
  }
  return value
}
const baseRef = parseBase(process.argv.slice(2))
if (baseRef === null) {
  process.stderr.write('usage: node scripts/economy-report.mjs [--base <ref>]\n')
  process.exit(2)
}
let files
try {
  files = trackedSourceFiles()
} catch (error) {
  process.stderr.write('economy report: ' + error.message + '\n')
  process.exit(1)
}
const head = revParse('HEAD')
const baseRevision = revParse(baseRef)
const base = { ref: baseRef, commit: baseRevision.commit, reason: baseRevision.reason }
const tree = measureTree(files)
const report = {
  schema: 1,
  measured: {
    tree: 'working-tree',
    headCommit: head.commit,
    headReason: head.reason,
    baseRef,
    baseCommit: base.commit,
    baseReason: base.reason,
    roots: SOURCE_ROOTS,
    sourceExtensions: [...SOURCE_EXTENSIONS].sort(),
    generatedExcluded: [...GENERATED].sort(),
    untrackedSources: 'excluded from lines, loc and churn',
  },
  lines: tree.lines,
  functions: tree.functions,
  variants: tree.variants,
  shortcut: tree.shortcut,
  dependencies: measureDependencies(),
  structuralChurn: measureChurn(base),
  loc: measureLoc(base),
}
process.stdout.write(JSON.stringify(canonical(report), null, 2) + '\n')
