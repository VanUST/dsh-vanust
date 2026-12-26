/**
 * PURPOSE
 *   Shared runtime of kit-update: logging, process runners and content hashing.
 * INPUTS
 *   Commands, paths and options passed by the kit-update modules.
 * OUTPUTS
 *   Structured log events, subprocess results, file hashes and the profile fingerprint.
 * KEYWORDS
 *   kit-update, logging, process, hash, profile fingerprint
 */
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

// ── logging ────────────────────────────────────────────────────────────────
// Human mode writes to stdout; JSON mode routes every log to stderr so stdout
// stays a single parseable object. This is the log-driven contract callers use.

let JSON_MODE = false
const LOG = []

/**
 * Record one structured event and echo it to the operator-visible stream.
 *
 * In JSON mode the event goes to STDERR, never to stdout: a caller parses stdout as a
 * single object, and the contract in this file's header says diagnostics land on stderr.
 */
function log(event, fields = {}) {
  const entry = { event, ...fields }
  LOG.push(entry)
  const detail = Object.entries(fields)
    .map(([k, v]) => `${k}=${Array.isArray(v) ? v.join(',') : v}`)
    .join(' ')
  const line = detail ? `${event} ${detail}` : event
  if (JSON_MODE) {
    process.stderr.write(`${line}\n`)
    return
  }
  console.log(line)
}

/** Write a warning to stderr; never throws, never pollutes JSON stdout. */
function warn(message) {
  process.stderr.write(`warn: ${message}\n`)
}

// ── process helpers ────────────────────────────────────────────────────────

// Windows: npm and corepack ship beside the interpreter, so their JavaScript
// entry points are known outright; the harness CLI lives under npm's global
// prefix. Resolving to entry points keeps every spawn a plain argv call with no
// command-line quoting, which a `.cmd` shim would otherwise require because the
// Node installation path contains a space.
const NODE_DIR = dirname(process.execPath)
const NPM_CLI = join(NODE_DIR, 'node_modules', 'npm', 'bin', 'npm-cli.js')
const COREPACK_CLI = join(NODE_DIR, 'node_modules', 'corepack', 'dist', 'corepack.js')
const GLOBAL_BIN = join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'npm')
const DSH_BIN = join(GLOBAL_BIN, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js')

/**
 * Run a command to completion and return its stdout, or null on failure.
 * Used for every git/npm/pnpm call, so one missing tool degrades a single
 * capability instead of aborting convergence.
 */
function run(cmd, args, options = {}) {
  try {
    return execFileSync(cmd, args, {
      cwd: options.cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options.exec,
    }).trim()
  } catch (error) {
    return null
  }
}

/**
 * Run a command with the operator watching its output; returns success.
 *
 * PURPOSE
 *   Run an installer whose output a human wants to see (pnpm, npm), without ever
 *   writing to the stream a machine-readable caller is reading.
 * INPUTS
 *   cmd/args - executable and arguments (string[]).
 *   options.cwd / options.exec - spawn options (optional).
 * OUTPUTS
 *   true on exit 0, false otherwise (and a warning naming the command).
 * KEYWORDS
 *   installer, stdio, json mode, stdout contract
 *
 * In JSON mode the child's output is captured and relayed to STDERR. Measured before
 * this fix: `--json --apply` printed pnpm's `Progress: resolved 0, reused 0 ...` on
 * stdout, so the "exactly one JSON object" promise broke for the one caller that
 * exists to parse it. Nothing the installer prints is lost - it moves streams.
 */
function runVisible(cmd, args, options = {}) {
  try {
    if (JSON_MODE) {
      const result = spawnSync(cmd, args, { cwd: options.cwd, encoding: 'utf8', ...options.exec })
      if (result.stdout) process.stderr.write(result.stdout)
      if (result.stderr) process.stderr.write(result.stderr)
      if (result.status !== 0) {
        warn(`${cmd} ${args.join(' ')} failed: exit ${result.status ?? 'no status'}`)
        return false
      }
      return true
    }
    execFileSync(cmd, args, {
      cwd: options.cwd,
      stdio: 'inherit',
      ...options.exec,
    })
    return true
  } catch (error) {
    warn(`${cmd} ${args.join(' ')} failed: ${error.message.split('\n')[0]}`)
    return false
  }
}

/**
 * Resolve a tool name to a spawnable command plus the arguments that must
 * precede the caller's own.
 *
 * Windows exposes npm, corepack and the harness as `.cmd` shims, and a plain
 * argv spawn of a `.cmd` is refused. Each name is therefore resolved to the
 * JavaScript entry point behind the shim and run with the current interpreter,
 * so arguments stay an argv array and no path needs command-line quoting. On
 * other platforms the tool is used by name. Returns null when the tool is not
 * installed, which a caller reads as "capability unavailable".
 */
function tool(name) {
  if (process.platform !== 'win32') return { cmd: name, prefix: [] }
  const entry = { npm: NPM_CLI, corepack: COREPACK_CLI, dsh: DSH_BIN }[name]
  if (!entry || !existsSync(entry)) return null
  return { cmd: process.execPath, prefix: [entry] }
}

/** Run a resolved tool to completion and return stdout, or null on failure. */
function runTool(name, args, options = {}) {
  const resolved = tool(name)
  if (!resolved) return null
  return run(resolved.cmd, [...resolved.prefix, ...args], options)
}

/** Run a resolved tool with the operator watching its output. */
function runToolVisible(name, args, options = {}) {
  const resolved = tool(name)
  if (!resolved) {
    warn(`${name} is not installed; cannot run: ${args.join(' ')}`)
    return false
  }
  return runVisible(resolved.cmd, [...resolved.prefix, ...args], options)
}

// ── artifact inventory ─────────────────────────────────────────────────────

/** sha256 of a file's bytes, or null when the file is absent. */
function hashFile(path) {
  if (!existsSync(path)) return null
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

/**
 * THE PROFILE FILES THE LAUNCH LOADS, and their fingerprint.
 *
 * The same list and the same canonical JSON are used by the launcher (dsh-wrapper.sh calls
 * this file with --profile-hash before exec) and by the state record written after --apply.
 * A missing file is hashed as null, never skipped: absent is part of the composition.
 *
 * WHAT IT COVERS: the composition the kit owns and a launch reads as written - the rows in
 * `cordis.patch.yml` and the MCP server spec. An apply writes both before `buildState`, so
 * the recorded hash is the hash of the bytes the next launch loads, and two measurements of
 * an unchanged machine are equal.
 *
 * WHAT IT MUST NOT COVER: `package.json` and `pnpm-workspace.yaml`, which pnpm rewrites
 * during an install (the manifest gains the installed plugin versions, the workspace file its
 * resolved `minimumReleaseAgeExclude` rows). A snapshot taken before that write then reads
 * `behind` forever although nothing the launch loads changed. The loaded plugin set is
 * compared as `pluginVersions`, not as manifest bytes, so a changed plugin still reads
 * behind; `cordis.yml` stays out too, because the harness composes it at start.
 */
const profileFileList = (profile) => [
  join('profiles', profile, 'cordis.patch.yml'),
  'mcp-servers.json',
]

function profileFingerprint(home, profile) {
  const rows = profileFileList(profile).map((relative) => ({
    path: relative.split('\\').join('/'),
    sha256: hashFile(join(home, relative)),
  }))
  rows.sort((left, right) => left.path.localeCompare(right.path))
  return createHash('sha256').update(JSON.stringify(rows)).digest('hex')
}


/** Set the output mode before a CLI run: JSON routes logs to stderr. */
function setJsonMode(value) {
  JSON_MODE = value
}

export { JSON_MODE, setJsonMode, log, warn, run, runVisible, tool, runTool, runToolVisible, hashFile, profileFingerprint, GLOBAL_BIN }
