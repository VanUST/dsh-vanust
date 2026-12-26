import { spawn, spawnSync } from 'node:child_process'
import { accessSync, constants, existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { delimiter, dirname, extname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** This file, used as the fixture for the readiness probe. */
const SELF = fileURLToPath(import.meta.url)

/** Default binary: PATH resolution, because provisioning installs onto the harness PATH. */
export const DEFAULT_BIN = ''

export const DEFAULT_TIMEOUT_MS = 10000
export const DEFAULT_MAX_BYTES = 256 * 1024

/** A probe that cannot answer within this long is not a usable parser. */
const PROBE_TIMEOUT_MS = 5000
const PROBE_MAX_BYTES = 4 * 1024 * 1024

/** The binary's own name; also the one word the section tells a human to install. */
export const BINARY = 'code-skeleton-mcp'

/** A failure with a stable code, so a caller can report it without parsing prose. */
export class OutlineError extends Error {
  /**
   * @param message - One sentence a model or a human can act on.
   * @param code - Stable uppercase code, e.g. `NO_PATH`, `EOVERFLOW`, `NON_JSON`.
   */
  constructor(message, code) {
    super(message)
    this.name = 'OutlineError'
    this.code = code
  }
}

/** True when `file` is a regular executable file (not a directory, not a dangling link). */
export function isExecutable(file) {
  try {
    accessSync(file, constants.X_OK)
    return statSync(file).isFile()
  } catch {
    return false
  }
}

/** The extensions `cmd.exe` appends to a bare name; its own default when PATHEXT is unset. */
const DEFAULT_PATHEXT = '.COM;.EXE;.BAT;.CMD'

/** A batch shim: Windows cannot start it directly, so it runs through `cmd.exe`. */
const BATCH_SHIM = /\.(cmd|bat)$/i

/**
 * The file names Windows tries for one bare command name, in `cmd.exe`'s order.
 *
 * Windows completes a bare name with each PATHEXT extension before the bare name itself. An
 * npm global bin holds both `code-skeleton-mcp.cmd` and an extensionless sh script: the
 * script is a POSIX file Windows cannot start (`ENOENT`), so the extensions come first and
 * the bare name is only the fallback for a program shipped without one.
 *
 * @param command - Name as written, with or without an extension.
 * @returns Candidate file names, most preferred first.
 */
function windowsNames(command) {
  const name = String(command)
  if (extname(name) !== '') return [name]
  const pathext = String(process.env.PATHEXT || DEFAULT_PATHEXT)
    .split(';')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry !== '')
  return [...new Set([...pathext.map((extension) => `${name}${extension}`), name])]
}

/**
 * The first executable named `command` on `searchPath`, or null.
 *
 * On Windows the name is completed through PATHEXT (see {@link windowsNames}), so an npm
 * shim such as `code-skeleton-mcp.cmd` resolves exactly as an `.exe` does.
 *
 * @param command - Binary name without a platform suffix.
 * @param searchPath - `PATH`-shaped list; defaults to this process's PATH.
 * @returns Absolute path, or null when nothing executable matched.
 */
export function executableOnPath(command, searchPath = process.env.PATH ?? '') {
  const names = process.platform === 'win32' ? windowsNames(command) : [String(command)]
  for (const directory of String(searchPath).split(delimiter)) {
    if (directory === '') continue
    for (const name of names) {
      const candidate = join(directory, name)
      if (isExecutable(candidate)) return candidate
    }
  }
  return null
}

/**
 * One argument as it must appear on a `cmd.exe` command line.
 *
 * `cmd.exe` takes a command line, not an argument list, so a batch shim forces a single
 * string. These are the rules `CommandLineToArgvW` undoes again in the program the shim
 * starts with `%*`: a quote becomes `\"`, the backslashes before a quote are doubled, and
 * the backslashes before the closing quote are doubled. Quoting is not a substitute for the
 * list: `%NAME%` still expands inside quotes - a `cmd` limitation, not a choice - so the
 * path is still passed as one quoted element and never spliced into a format string.
 *
 * @param value - One element of the argument list.
 * @returns That element as it must appear on a `cmd.exe` command line.
 */
function escapeCmdArgument(value) {
  const text = String(value)
  if (text === '') return '""'
  let quoted = '"'
  let backslashes = 0
  for (const char of text) {
    if (char === '\\') {
      backslashes += 1
      continue
    }
    if (char === '"') {
      quoted += `${'\\'.repeat(backslashes * 2 + 1)}"`
      backslashes = 0
      continue
    }
    quoted += `${'\\'.repeat(backslashes)}${char}`
    backslashes = 0
  }
  return `${quoted}${'\\'.repeat(backslashes * 2)}"`
}

/**
 * How to start `bin` with `argv`, keeping the argument vector intact.
 *
 * An `.exe` - and any POSIX binary - is started directly with its own argument vector. A
 * `.cmd` or `.bat` shim is a batch script: Windows cannot start it directly and `spawn`
 * refuses it without a shell (`EINVAL`), so it runs as
 * `cmd.exe /d /s /c "<line>"`, every element quoted by {@link escapeCmdArgument}.
 *
 * @param bin - Absolute path from {@link resolveOutlineBin}.
 * @param argv - Argument vector from {@link outlineArgv}.
 * @returns `{ command, argv, options }` to spread into `spawn` or `spawnSync`.
 */
export function spawnPlan(bin, argv) {
  if (process.platform !== 'win32' || !BATCH_SHIM.test(bin)) return { command: bin, argv, options: {} }
  const line = [bin, ...argv].map((value) => escapeCmdArgument(value)).join(' ')
  return {
    command: process.env.ComSpec || 'cmd.exe',
    argv: ['/d', '/s', '/c', `"${line}"`],
    options: { windowsVerbatimArguments: true },
  }
}

/**
 * The installed version of the package that owns `bin`, or null.
 *
 * The CLI has no `--version`, so the truthful version comes from the package the shim
 * points at. Walking up from the resolved symlink also survives the npm global layout
 * (`bin/<name>` -> `lib/node_modules/<pkg>/dist/index.js`).
 *
 * @param bin - Absolute path of the executable or its shim.
 * @returns The `version` field of the owning `code-skeleton-mcp` package, or null.
 */
function packageVersion(bin) {
  try {
    let dir = dirname(realpathSync(bin))
    for (let depth = 0; depth < 8; depth += 1) {
      const manifest = join(dir, 'package.json')
      if (existsSync(manifest)) {
        const pkg = JSON.parse(readFileSync(manifest, 'utf8'))
        if (pkg?.name === BINARY && typeof pkg.version === 'string') return pkg.version
      }
      const parent = dirname(dir)
      if (parent === dir) break
      dir = parent
    }
  } catch {
    // An unreadable shim still runs; the version is a display detail, not a gate.
  }
  return null
}

/**
 * Prove the binary speaks this CLI, by outlining this plugin's own file once.
 *
 * WHY NOT `--version`: `code-skeleton-mcp` routes only its documented subcommands
 * (`outline`, `function`, `class`, `imports`, `setup`); any other first argument starts
 * the stdio MCP server, which blocks while stdin is open. And its exit status is not a
 * contract either: an outlined path that does not exist exits 0 after printing the reason
 * to stderr. A real outline call is the only probe that distinguishes a working parser
 * from a shim that runs and does nothing useful.
 *
 * @param bin - Candidate executable.
 * @returns True when it printed a parseable outline with a `symbols` array.
 */
function probeOutlineBin(bin) {
  const plan = spawnPlan(bin, ['outline', SELF, '--depth', '1'])
  const run = spawnSync(plan.command, plan.argv, {
    encoding: 'utf8',
    timeout: PROBE_TIMEOUT_MS,
    maxBuffer: PROBE_MAX_BYTES,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...plan.options,
  })
  if (run.error !== undefined || run.status !== 0) return false
  try {
    const parsed = JSON.parse(String(run.stdout ?? ''))
    return parsed !== null && typeof parsed === 'object' && Array.isArray(parsed.symbols)
  } catch {
    return false
  }
}

/**
 * Locate a usable `code-skeleton-mcp`.
 *
 * A configured `bin` wins (absolute path, name on PATH, or a path relative to the
 * process directory); otherwise the first one on PATH is used. The candidate is probed
 * once, and a candidate that cannot outline a JavaScript file yields null rather than a
 * tool that fails at call time.
 *
 * @param config - Raw plugin config; only `bin` and `path` are read.
 * @returns `{ bin, version }`, or null when nothing usable was found.
 */
export function resolveOutlineBin(config = {}) {
  const configured = typeof config.bin === 'string' ? config.bin.trim() : DEFAULT_BIN
  const searchPath = typeof config.path === 'string' ? config.path : (process.env.PATH ?? '')
  let bin = null
  if (configured !== '') {
    if (isAbsolute(configured)) {
      if (isExecutable(configured)) bin = configured
    } else {
      bin = executableOnPath(configured, searchPath)
      if (bin === null && isExecutable(configured)) bin = resolve(configured)
    }
  } else {
    bin = executableOnPath(BINARY, searchPath)
  }
  if (bin === null) return null
  if (!probeOutlineBin(bin)) return null
  return { bin, version: packageVersion(bin) }
}

/**
 * The argv for one outline call.
 *
 * @param target - Absolute file path.
 * @param depth - Clamped nesting depth.
 * @param docstrings - Whether to include docstrings.
 * @returns Argument vector for the binary.
 */
export function outlineArgv(target, depth, docstrings) {
  const argv = ['outline', target, '--depth', String(depth)]
  if (docstrings === false) argv.push('--no-docstrings')
  return argv
}

/** Clamp a requested depth into 1..3; anything unusable becomes the default 1. */
export function normalizeDepth(value) {
  const number = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(number)) return 1
  return Math.min(3, Math.max(1, Math.round(number)))
}

/**
 * Parse the JSON the binary prints. Exported so a selftest can prove the failure path.
 *
 * @param stdout - Raw stdout of one outline call.
 * @returns The parsed outline object.
 * @throws {OutlineError} `EMPTY_OUTPUT` when nothing was printed; `NON_JSON` when the text
 *   does not parse; `BAD_SHAPE` when it parses but is not an outline with `symbols`.
 */
export function parseOutlineOutput(stdout) {
  const text = typeof stdout === 'string' ? stdout.trim() : ''
  if (text === '') {
    throw new OutlineError(`${BINARY} printed no JSON (it prints its reason to stderr and still exits 0)`, 'EMPTY_OUTPUT')
  }
  let value
  try {
    value = JSON.parse(text)
  } catch {
    throw new OutlineError(`${BINARY} printed text that is not JSON: ${text.slice(0, 200)}`, 'NON_JSON')
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new OutlineError(`${BINARY} printed JSON that is not an object`, 'BAD_SHAPE')
  }
  if (!Array.isArray(value.symbols)) {
    throw new OutlineError(`${BINARY} printed JSON without a symbols array`, 'BAD_SHAPE')
  }
  return value
}

/**
 * Run one outline call with the plugin's two limits.
 *
 * @param bin - Executable to run.
 * @param argv - Argument vector from {@link outlineArgv}.
 * @param limits - `{ timeoutMs, maxBytes }`.
 * @returns `{ code, stdout, stderr }`.
 * @throws {OutlineError} `ETIMEDOUT`, `EOVERFLOW`, or `ESPAWN` when the child cannot run.
 */
export function runOutline(bin, argv, limits) {
  return new Promise((settle, reject) => {
    let child
    const plan = spawnPlan(bin, argv)
    try {
      child = spawn(plan.command, plan.argv, { stdio: ['ignore', 'pipe', 'pipe'], ...plan.options })
    } catch (error) {
      reject(new OutlineError(`${BINARY} could not start: ${String(error)}`, 'ESPAWN'))
      return
    }
    const stdout = []
    const stderr = []
    let stdoutBytes = 0
    let stderrBytes = 0
    let settled = false
    const fail = (error) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      child.kill('SIGKILL')
      reject(error)
    }
    const timer = setTimeout(() => {
      fail(new OutlineError(`${BINARY} exceeded ${limits.timeoutMs} ms`, 'ETIMEDOUT'))
    }, limits.timeoutMs)
    child.stdout.on('data', (chunk) => {
      stdoutBytes += chunk.length
      if (stdoutBytes > limits.maxBytes) {
        fail(new OutlineError(`outline output exceeded ${limits.maxBytes} B; outline a smaller file or lower the depth`, 'EOVERFLOW'))
        return
      }
      stdout.push(chunk)
    })
    child.stderr.on('data', (chunk) => {
      // The reason lives here when the CLI "fails" with exit 0; keep it bounded.
      if (stderrBytes >= 64 * 1024) return
      stderrBytes += chunk.length
      stderr.push(chunk)
    })
    child.on('error', (error) => {
      fail(new OutlineError(`${BINARY} could not start: ${String(error)}`, 'ESPAWN'))
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      settle({
        code: code ?? -1,
        stdout: Buffer.concat(stdout).toString('utf8'),
        stderr: Buffer.concat(stderr).toString('utf8'),
      })
    })
  })
}
