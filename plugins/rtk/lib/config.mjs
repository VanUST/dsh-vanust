import { execFileSync } from 'node:child_process'
import { accessSync, constants } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, isAbsolute, join, resolve } from 'node:path'

/**
 * No machine path is baked in: this kit ships to other machines. The empty default
 * means "resolve", and `resolveRtk` searches PATH, then the per-user locations the
 * standalone `rtk` installer writes to. An earlier draft carried this machine's
 * absolute path as the default — the one value that works here and nowhere else.
 */
export const DEFAULT_RTK_BIN = ''

/** Per-user locations a standalone `rtk` install lands in, in search order. */
const RTK_HOME_CANDIDATES = [join('.local', 'bin', 'rtk'), join('.cargo', 'bin', 'rtk')]

/** Section order used when the prompt registry allocates no central position. */
const FALLBACK_ORDER = 10160

export const DEFAULT_MIN_CHARS = 1500
export const DEFAULT_TIMEOUT_MS = 15000
const DEFAULT_SHELL_TOOLS = ['bash', 'pwsh']

/** Refuse to buffer more than this much filtered output; pass the original through. */
export const MAX_FILTER_BYTES = 8 * 1024 * 1024

/** Keep at most this much filter stderr for the (unused) failure report. */
export const MAX_STDERR_BYTES = 64 * 1024

/**
 * Every `rtk pipe -f` name this plugin will pass. An unknown name exits 1 with
 * "Unknown filter", so the allow-list is a correctness boundary, not documentation.
 */
export const FILTER_NAMES = new Set([
  'cargo-test', 'pytest', 'go-test', 'go-build', 'ctest', 'tsc', 'vitest',
  'grep', 'rg', 'find', 'fd', 'git-log', 'git-diff', 'git-status', 'log',
  'mypy', 'ruff-check', 'ruff-format', 'sqlfluff-lint', 'prettier', 'phpunit',
  'pest', 'paratest', 'php-test', 'ecs', 'phpstan', 'pint',
])

/**
 * Command prefixes this plugin knows how to filter. A rule requires a whitespace
 * (or end) after the subcommand so `git statusfoo` cannot borrow `git status`.
 */
export const FILTER_RULES = [
  { filter: 'git-status', pattern: /^git\s+status(?:\s|$)/ },
  { filter: 'git-diff', pattern: /^git\s+diff(?:\s|$)/ },
  { filter: 'git-log', pattern: /^git\s+log(?:\s|$)/ },
  { filter: 'pytest', pattern: /^pytest(?:\s|$)/ },
  { filter: 'cargo-test', pattern: /^cargo\s+test(?:\s|$)/ },
  { filter: 'go-test', pattern: /^go\s+test(?:\s|$)/ },
  { filter: 'go-build', pattern: /^go\s+build(?:\s|$)/ },
  { filter: 'ctest', pattern: /^ctest(?:\s|$)/ },
  { filter: 'tsc', pattern: /^(?:npx\s+(?:--yes\s+)?)?tsc(?:\s|$)/ },
  { filter: 'vitest', pattern: /^(?:npx\s+(?:--yes\s+)?)?vitest(?:\s|$)/ },
  { filter: 'grep', pattern: /^grep(?:\s|$)/ },
  { filter: 'rg', pattern: /^rg(?:\s|$)/ },
  { filter: 'find', pattern: /^find(?:\s|$)/ },
  { filter: 'fd', pattern: /^fd(?:\s|$)/ },
  { filter: 'mypy', pattern: /^mypy(?:\s|$)/ },
  { filter: 'ruff-check', pattern: /^ruff\s+check(?:\s|$)/ },
  { filter: 'ruff-format', pattern: /^ruff\s+format(?:\s|$)/ },
  { filter: 'prettier', pattern: /^prettier(?:\s|$)/ },
  { filter: 'phpunit', pattern: /^phpunit(?:\s|$)/ },
  { filter: 'pest', pattern: /^pest(?:\s|$)/ },
  { filter: 'phpstan', pattern: /^phpstan(?:\s|$)/ },
  { filter: 'pint', pattern: /^pint(?:\s|$)/ },
  { filter: 'sqlfluff-lint', pattern: /^sqlfluff\s+lint(?:\s|$)/ },
]

/**
 * Trailing lines the bash/pwsh renderers append after the command's own output.
 * The harness uses these to report a non-zero exit without turning the call into
 * an infrastructure error, so a filter must not be allowed to swallow them.
 */
export const STATUS_MARKER = /^\[(?:exit code: \d+|timed out after \d+ms|stopped: .*|killed by signal: .*|sandbox: .*)\]$/

/**
 * Shell syntax that makes a command more than a single simple invocation.
 * Deliberately blunt: no quote-aware parsing, because a wrong `true` here means
 * the plugin filters a command whose output came from something else.
 */
export const COMPOUND_SHELL = /[|&;<>`()\n\r]/

/** Parse config into a total policy. */
export function normalizeConfig(config = {}) {
  const bin = typeof config.bin === 'string' && config.bin.trim() !== '' ? config.bin.trim() : DEFAULT_RTK_BIN
  const tools = Array.isArray(config.shellTools)
    ? config.shellTools.filter((tool) => typeof tool === 'string' && tool.trim() !== '')
    : DEFAULT_SHELL_TOOLS
  return {
    enabled: config.enabled !== false,
    bin,
    shellTools: new Set(tools.length > 0 ? tools : DEFAULT_SHELL_TOOLS),
    minChars: positiveInteger(config.minChars) ?? DEFAULT_MIN_CHARS,
    timeoutMs: positiveInteger(config.timeoutMs) ?? DEFAULT_TIMEOUT_MS,
    debug: config.debug === true,
    debugPath: typeof config.debugPath === 'string' && config.debugPath !== '' ? config.debugPath : '',
  }
}

/** A positive integer, or null so the caller can apply its default. */
export function positiveInteger(value) {
  return Number.isInteger(value) && value > 0 ? value : null
}

/** Whether `path` is an executable file. */
function isExecutable(path) {
  try {
    accessSync(path, constants.X_OK)
    return true
  } catch {
    return false
  }
}

/** Resolve a bare command name against PATH; null when no entry is executable. */
function executableOnPath(command) {
  if (typeof command !== 'string' || command === '') return null
  const suffix = process.platform === 'win32' && !command.toLowerCase().endsWith('.exe') ? '.exe' : ''
  for (const directory of (process.env.PATH ?? '').split(delimiter)) {
    if (directory === '') continue
    const candidate = join(directory, `${command}${suffix}`)
    if (isExecutable(candidate)) return candidate
  }
  return null
}

/**
 * Locate rtk: the configured path when one is given, otherwise PATH and then the
 * per-user install locations.
 *
 * The fallback order is the point: a GUI-launched harness does not necessarily
 * inherit a shell PATH that contains `~/.local/bin`, and `rtk`'s own installer
 * writes exactly there. A configured `bin` wins over all of it, so a machine that
 * keeps rtk somewhere unusual is one profile config away from working.
 *
 * @param config - Raw plugin config (only `bin` is read).
 * @returns `{ bin, version }`, or null when no executable was found. `version` is
 *   the trimmed `rtk --version` output, or null when the binary answered nothing.
 */
export function resolveRtk(config = {}) {
  const configured = typeof config.bin === 'string' ? config.bin.trim() : DEFAULT_RTK_BIN
  let bin = null
  if (configured !== '') {
    if (isAbsolute(configured)) {
      if (isExecutable(configured)) bin = configured
    } else {
      bin = executableOnPath(configured)
      if (bin === null && isExecutable(configured)) bin = resolve(configured)
    }
  }
  if (bin === null) bin = executableOnPath('rtk')
  if (bin === null) {
    for (const relative of RTK_HOME_CANDIDATES) {
      const candidate = join(homedir(), relative)
      if (isExecutable(candidate)) {
        bin = candidate
        break
      }
    }
  }
  if (bin === null) return null
  let version = null
  try {
    version = execFileSync(bin, ['--version'], {
      encoding: 'utf8',
      timeout: 3000,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    version = null
  }
  return { bin, version }
}
