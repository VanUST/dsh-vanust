#!/usr/bin/env node
/**
 * PURPOSE
 *   The four agent presets of the harness (standard, ptc, minimal, cordis) mount
 *   @deepseek-ai/dsh-compaction-basic without a config, so the plugin's default threshold
 *   applies: 0.8 of the context window, capped by the pressure budget. For deepseek-flash
 *   that is 0.8 x 1 048 576 capped at 1 048 576 - 256 000 - 65 536 = 727 040 tokens.
 *   The kit's own twelve presets compact flash at 0.5 (524 288 tokens); the harness presets
 *   should agree. A plugin cannot reach its own mount config from outside, so this script edits
 *   the preset patch files: INSTALLING ANOTHER HARNESS VERSION REPLACES THE PATCH.
 *
 * WHAT IT CHANGES
 *   presets/<name>.patch.yml, name in standard, ptc, minimal, cordis. After the two lines
 *       - id: compaction-basic
 *         name: '@deepseek-ai/dsh-compaction-basic'
 *   it inserts
 *       config:
 *         # dsh-kit compaction flash: deepseek-flash compacts at 0.5 of the window.
 *         modelPolicies:
 *           - provider: deepseek-official
 *             model: deepseek-flash
 *             thresholdRatio: 0.5
 *   Every other byte stays as it was: the script inserts, it never rewrites a line. The anchor
 *   must occur exactly once in a file; zero or two occurrences refuse the whole run (exit 2)
 *   and nothing is written.
 *
 * INPUTS
 *   --check          (default) report the state of the installed package and its versions;
 *                    exit 0 patched, 1 unpatched, 2 refused.
 *   --apply          patch the target (idempotent; a second run changes no byte).
 *   --revert         restore the <file>.pre-compaction-flash backups of the target.
 *   --package <dir>  the dsh-web-app package directory to inspect or patch; default: the
 *                    installed one (npm prefix, then $DSH_HOME profiles).
 *   --in-place       patch the installed package itself. WITHOUT it --apply stages a copy at
 *                    .tmp/compaction-flash/patched and never touches the running install.
 *   --json           one JSON document on stdout instead of the human lines.
 *
 * OUTPUTS
 *   Human lines, or { state, path, targetKind, packageVersion, harnessVersion, patches }.
 *   state is 'patched' | 'unpatched' | 'refused' | 'absent'; patches carry { file, applied, sha256 }.
 *   Exit 0 when the requested state holds, 1 when it does not, 2 on a named refusal.
 *
 * INVARIANTS
 *   - The anchor is counted before any write; a missing or duplicated anchor refuses the run.
 *   - Insertion only: the bytes before and after the inserted block are unchanged.
 *   - --apply writes only the files that lack the marker; a second --apply changes no byte.
 *   - The live install is written only with --in-place, with a backup beside each file.
 *
 * KEYWORDS
 *   harness, preset, compaction, deepseek-flash, thresholdRatio, patch, idempotent
 */
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PACKAGE_SEGMENTS = ['node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-web-app']
const STAGED = join(KIT, '.tmp', 'compaction-flash', 'patched', 'dsh-web-app')
const BACKUP_SUFFIX = '.pre-compaction-flash'
const MARK = 'dsh-kit compaction flash'
const PRESETS = ['standard', 'ptc', 'minimal', 'cordis']
const FILES = PRESETS.map((name) => 'presets/' + name + '.patch.yml')
const ANCHOR = /^(?<indent>[ \t]*)- id: compaction-basic\r?\n(?<nameIndent>[ \t]*)name: '@deepseek-ai\/dsh-compaction-basic'\r?\n/gm

function anchorMatches(text) {
  return [...text.matchAll(ANCHOR)]
}

/** The inserted block for one anchor match: same indentation, same line ending. */
function blockFor(match) {
  const eol = match[0].includes('\r\n') ? '\r\n' : '\n'
  const at = match.groups.indent + '  '
  return [
    at + 'config:',
    at + '  # ' + MARK + ': deepseek-flash compacts at 0.5 of the window.',
    at + '  modelPolicies:',
    at + '    - provider: deepseek-official',
    at + '      model: deepseek-flash',
    at + '      thresholdRatio: 0.5',
    '',
  ].join(eol)
}

/**
 * The npm global roots a harness install can sit in, as absolute paths.
 *
 * The kit's node is not always the `npm` first on PATH, so this asks the layout of BOTH:
 * `npm root -g` (the npm the caller resolves) and the prefix of the interpreter running this
 * script (`<prefix>/lib/node_modules` on POSIX, `<prefix>/node_modules` on Windows). Asking
 * instead of guessing is the whole point: the previous candidate list hardcoded
 * `~/.npm/node_modules`, which on this machine is one segment short of the real
 * `~/.npm/node/lib/node_modules`, so every convergence reported "no dsh-web-app package
 * found" and silently left the presets at thresholdRatio 0.8.
 *
 * The answer is an INPUT half of this script's output path, so it is bounded and validated: a
 * 10 s timeout (this runs on every boot), npm's own JavaScript entry beside the interpreter
 * instead of a `.cmd` shim when it exists, and an absolute path only — a relative or empty
 * answer is dropped rather than joined onto the cwd.
 */
function globalRoots() {
  const roots = []
  // npm ships beside the interpreter: `<install>/node_modules/npm` when node sits at the root
  // of its directory (Windows, and the kit's own npm prefix), otherwise `<prefix>/lib/node_modules/npm`.
  const nodeDir = dirname(process.execPath)
  const npmCli = [
    join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    join(dirname(nodeDir), 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ].find((path) => existsSync(path))
  const shim = process.platform === 'win32'
  const command = npmCli === undefined ? (shim ? 'npm.cmd' : 'npm') : process.execPath
  const prefix = npmCli === undefined ? [] : [npmCli]
  const asked = spawnSync(command, [...prefix, 'root', '-g'], { encoding: 'utf8', timeout: 10_000, shell: shim && npmCli === undefined })
  const fromNpm = (asked.stdout ?? '').trim()
  if (fromNpm !== '' && isAbsolute(fromNpm)) roots.push(fromNpm)
  const nodePrefix = dirname(nodeDir)
  roots.push(shim ? join(nodeDir, 'node_modules') : join(nodePrefix, 'lib', 'node_modules'))
  return roots
}

/** The places the harness package is installed, first that exists wins. */
function installedPackage(roots = globalRoots()) {
  const inGlobalRoot = roots.flatMap((root) => [
    join(root, '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-web-app'),
    join(root, '@deepseek-ai', 'dsh-web-app'),
  ])
  const candidates = [
    process.env.DSH_INSTALL_DIR && join(process.env.DSH_INSTALL_DIR, ...PACKAGE_SEGMENTS),
    ...inGlobalRoot,
    process.env.APPDATA && join(process.env.APPDATA, 'npm', ...PACKAGE_SEGMENTS),
    join(homedir(), '.npm', 'node', 'lib', ...PACKAGE_SEGMENTS),
    join(homedir(), '.npm', ...PACKAGE_SEGMENTS),
    process.env.DSH_HOME && join(process.env.DSH_HOME, 'profiles', 'web', ...PACKAGE_SEGMENTS),
    join(homedir(), '.dsh', 'profiles', 'web', ...PACKAGE_SEGMENTS),
  ].filter((path) => typeof path === 'string' && existsSync(join(path, 'package.json')))
  return candidates[0]
}

/** Version of the package under inspection, and of the harness install above it when there is one. */
function versions(dir) {
  const read = (path) => {
    try {
      return JSON.parse(readFileSync(path, 'utf8'))
    } catch {
      return undefined
    }
  }
  const own = read(join(dir, 'package.json'))
  const harness = read(join(dir, '..', '..', '..', 'package.json'))
  return {
    packageVersion: own?.version ?? null,
    harnessVersion: harness?.name === '@deepseek-ai/dsh' ? harness.version : null,
  }
}

function inspect(dir, targetKind) {
  const patches = FILES.map((file, index) => {
    const text = readFileSync(join(dir, file), 'utf8')
    return {
      file,
      preset: PRESETS[index],
      applied: text.includes(MARK),
      sha256: createHash('sha256').update(text).digest('hex'),
    }
  })
  const state = patches.every((entry) => entry.applied) ? 'patched' : 'unpatched'
  return { state, path: dir, targetKind, ...versions(dir), patches }
}

/** Insert the config block into every file that lacks it; refuse all writes on a bad anchor. */
function apply(dir, targetKind) {
  const planned = []
  const applied = []
  for (const file of FILES) {
    const path = join(dir, file)
    const text = readFileSync(path, 'utf8')
    if (text.includes(MARK)) continue
    const matches = anchorMatches(text)
    if (matches.length !== 1) {
      throw new Error('anchor in ' + file + ' occurs ' + matches.length + ' time(s), expected exactly 1; the harness version changed, nothing was written')
    }
    const match = matches[0]
    const at = text.indexOf(match[0]) + match[0].length
    const block = blockFor(match)
    const next = text.slice(0, at) + block + text.slice(at)
    if (next.slice(0, at) !== text.slice(0, at) || next.slice(at + block.length) !== text.slice(at)) {
      throw new Error('insertion check failed for ' + file + '; nothing was written')
    }
    planned.push({ path, text: next })
    applied.push(file)
  }
  for (const { path, text } of planned) {
    const backup = path + BACKUP_SUFFIX
    if (!existsSync(backup)) writeFileSync(backup, readFileSync(path))
    writeFileSync(path, text)
  }
  return { ...inspect(dir, targetKind), applied }
}

/** Restore the backups this script wrote, if any. */
function revert(dir, targetKind) {
  const restored = []
  for (const file of FILES) {
    const backup = join(dir, file) + BACKUP_SUFFIX
    if (!existsSync(backup)) continue
    cpSync(backup, join(dir, file))
    rmSync(backup)
    restored.push(file)
  }
  if (restored.length === 0) return { state: 'absent', detail: 'no backup; nothing to revert', ...inspect(dir, targetKind) }
  return { ...inspect(dir, targetKind), restored }
}

/** Copy the installed package into the staging directory, so the running server keeps its module. */
function stage(from, to) {
  if (existsSync(to)) return
  mkdirSync(dirname(to), { recursive: true })
  cpSync(from, to, { recursive: true })
}

async function main(argv) {
  const json = argv.includes('--json')
  const command = argv.includes('--apply') ? 'apply' : argv.includes('--revert') ? 'revert' : 'check'
  const inPlace = argv.includes('--in-place')
  const at = argv.indexOf('--package')
  const explicit = at >= 0 && at + 1 < argv.length ? argv[at + 1] : undefined
  const live = explicit === undefined ? installedPackage() : undefined
  let target = explicit === undefined ? undefined : resolve(explicit)
  let targetKind = explicit === undefined ? 'installed' : 'explicit'
  let stagedFrom

  if (target === undefined) {
    if (live === undefined) {
      process.stderr.write('compaction-flash: no dsh-web-app package found; pass --package <dir>\n')
      return 2
    }
    if (command === 'check' || inPlace) {
      // --check answers for the harness that runs: the installed package, unless --in-place writes it.
      target = live
    } else if (command === 'apply') {
      stage(live, STAGED)
      target = STAGED
      targetKind = 'copy'
      stagedFrom = live
    } else {
      // --revert restores where an apply could have written: the staged copy, else nothing.
      target = STAGED
      targetKind = 'copy'
    }
  }
  if (!existsSync(join(target, 'package.json'))) {
    if (command === 'revert') {
      const absent = { state: 'absent', path: target, targetKind, detail: 'no staged copy and no backup; nothing to revert' }
      if (json) process.stdout.write(JSON.stringify(absent) + '\n')
      else process.stdout.write('compaction-flash: absent - ' + absent.detail + '\n')
      return 0
    }
    process.stderr.write('compaction-flash: no package at ' + target + '\n')
    return 2
  }

  let report
  let code
  try {
    if (command === 'apply') {
      report = apply(target, targetKind)
      code = report.state === 'patched' ? 0 : 1
    } else if (command === 'revert') {
      report = revert(target, targetKind)
      code = report.state === 'patched' ? 1 : 0
    } else {
      report = inspect(target, targetKind)
      code = report.state === 'patched' ? 0 : 1
    }
  } catch (error) {
    report = { state: 'refused', target, targetKind, detail: String(error.message ?? error), ...versions(target) }
    code = 2
  }
  if (stagedFrom !== undefined) report.source = stagedFrom

  if (json) {
    process.stdout.write(JSON.stringify(report) + '\n')
    return code
  }
  if (code === 2) {
    process.stderr.write('compaction-flash: ' + report.state + ' - ' + String(report.detail ?? 'refused') + '\n')
    return code
  }
  if (report.state === 'patched') {
    process.stdout.write('compaction-flash: patched in ' + report.path + ' (v' + report.packageVersion + ', deepseek-flash thresholdRatio 0.5)\n')
  } else {
    process.stdout.write('compaction-flash: unpatched in ' + report.path + ' (v' + report.packageVersion + ')\n')
  }
  if (report.targetKind === 'installed' && existsSync(join(STAGED, 'package.json'))) {
    process.stdout.write('  a patched copy is staged at ' + STAGED + '; install it or use --in-place\n')
  }
  if (report.applied !== undefined && report.applied.length === 0) process.stdout.write('  nothing to change; the patch was already there\n')
  if (report.applied !== undefined && report.applied.length > 0) process.stdout.write('  wrote: ' + report.applied.join(', ') + ' (backups: *' + BACKUP_SUFFIX + ')\n')
  if (report.restored !== undefined) process.stdout.write('  restored: ' + report.restored.join(', ') + '\n')
  if (stagedFrom !== undefined) process.stdout.write('  staged a copy of ' + stagedFrom + '; the installed package was not touched\n')
  if (command !== 'check') {
    if (command === 'apply') process.stdout.write('  INSTALLING ANOTHER HARNESS VERSION REPLACES THIS PATCH: re-run --apply after every harness upgrade\n')
    process.stdout.write('  takes effect when dsh web next starts; a running server keeps the module it loaded\n')
  }
  return code
}

/**
 * The pieces a test reads directly: the roots npm/this interpreter answer with, and the
 * package lookup over them. Every CLI path still starts at main() below.
 */
export { globalRoots, installedPackage }

/** True when this file is the entry point, false when a test imported it. */
function invokedDirectly() {
  if (process.argv[1] === undefined) return false
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

if (invokedDirectly()) process.exitCode = await main(process.argv.slice(2))
