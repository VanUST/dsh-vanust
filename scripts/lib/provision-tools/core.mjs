/**
 * PURPOSE
 *   Shared configuration, probes and process helpers for provision-tools.
 * INPUTS
 *   Environment PATH, HOME and DSH_HOME; tool names and release commands.
 * OUTPUTS
 *   Pins, executable paths, versions, downloads and command results.
 * KEYWORDS
 *   provisioning, pins, probes, download, checksum, PATH, global modules
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, join, resolve } from 'node:path'
import { resolveHome } from '../../session/session-log.mjs'

export const LOCAL_BIN = join(homedir(), '.local', 'bin')
export const DSH_HOME = resolve(resolveHome())
/** The skill repo commit the DSH skill is installed from; a pin, so the files do not drift. */
export const IMPECCABLE_SKILL_COMMIT = 'd41d9860b0094dcb68030657da63461212835aaa'
/** sha256 of @impeccable/cli-linux-x64@0.1.25 `bin/impeccable` (engine-checksums.txt). */
export const IMPECCABLE_ENGINE_SHA = 'f48aca43294a9ba1ea3eb7b1d0a0b2d595c480e8c65003e410247b9884820ddd'
export const IMPECCABLE_ENGINE_DIR = join(homedir(), '.impeccable', 'bin')
export const IMPECCABLE_ENGINE_BIN = join(IMPECCABLE_ENGINE_DIR, 'impeccable')

/**
 * The role toolchain, pinned. Each value is the version this kit installs when
 * the tool is absent; a newer release is not adopted silently, because a role's
 * command has to behave the same on every machine. Measured 2026-11-10 against
 * the project's own latest release (see .dsh/research/role-toolchain-install.md).
 *
 * The first group is comment-only here: the entries below read these constants,
 * so the pin lives once instead of once per URL.
 */
export const PINS = {
  depcruise: '18.7.2',
  semgrep: '1.185.0',
  oasdiff: '1.37.0',
  difft: '0.72.0',
  betterleaks: '1.10.0',
  osvScanner: '2.7.1',
  lychee: '0.24.2',
  trafilatura: '2.3.1',
  // The parser behind the `outline` tool. Pinned because the outline shape every agent
  // receives is a contract: symbols with line ranges, not prose that drifts between releases.
  codeSkeleton: '0.1.3',
  axePlaywright: '4.14.0',
  // UI design checker (U1). The npm `impeccable` package is only the LAUNCHER; the detector is
  // the platform binary package. Both are pinned, and the engine binary is digest-checked
  // against the checksum the skill ships (`scripts/engine-checksums.txt`).
  impeccable: '4.9.2',
  impeccableEngine: '0.1.25',
  pixelmatch: '8.0.0',
  playwrightCore: '1.65.0',
  // Code-search pack (profile/code-search.mcp.json). Pinned because a symbol server and an
  // embedding index that change under a deployment change its answers, not just its speed.
  serena: '2.1.0',
  octocode: '0.29.2',
  // Code-search adoption hooks: the real Claude Code hooks bridge the pack mounts for
  // Serena activate/remind/cleanup, plus the wire-protocol package it imports. The bridge is
  // NOT part of the installed harness tree on 0.2.2-rc.3 (its profile symlinks dangle), so the
  // kit installs both into .tools and links the harness peers itself.
  hooksClaudeCode: '0.2.2-rc.3',
  hookProtocol: '0.2.2-rc.3',
}

/** The OS token these release projects publish (`windows`, `darwin`, `linux`). */
export function releaseOS({ platform = process.platform } = {}) {
  return { os: platform === 'win32' ? 'windows' : platform === 'darwin' ? 'darwin' : 'linux' }
}

/** sha256 of a file, lowercase hex. */
export function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

/**
 * Extract the asset's digest from a release checksum file.
 *
 * PURPOSE
 *   Projects publish their sums in three shapes (`<sum>  <name>`, `<sum> *<name>`,
 *   and the `.sha256` sibling which is one line of the first form). One parser
 *   keeps the installer honest instead of trusting an asset's bytes because the
 *   download succeeded.
 * INPUTS
 *   text  - the checksum file body (string).
 *   asset - basename of the downloaded asset (string).
 * OUTPUTS
 *   Lowercase hex digest, or null when the file does not name the asset.
 * KEYWORDS
 *   checksum, sha256, release asset, verification
 */
export function checksumFor(text, asset) {
  for (const line of String(text).split('\n')) {
    const match = /^([0-9a-f]{64})\s+\*?(.+)$/iu.exec(line.trim())
    if (match !== null && match[2].trim() === asset) return match[1].toLowerCase()
  }
  return null
}

/**
 * Read the version field of an installed package, or null.
 *
 * PURPOSE
 *   The two Node libraries are a kit-level pair, not a CLI, so the probe is their
 *   package metadata rather than `--version`. Reading it also proves the package
 *   directory is complete, not merely present.
 * INPUTS
 *   path - absolute path to the package's package.json (string).
 * OUTPUTS
 *   Version string, or null when the file is missing or unreadable.
 * KEYWORDS
 *   npm package, probe, kit tools directory, axe, pixelmatch
 */
export function packageVersion(path) {
  try {
    const value = JSON.parse(readFileSync(path, 'utf8'))
    return typeof value.version === 'string' ? value.version : null
  } catch {
    return null
  }
}


/** Where a command may live: PATH first, then the per-user bin directories. */
export function candidateDirs() {
  const dirs = (process.env.PATH ?? '').split(delimiter).filter(Boolean)
  for (const extra of [LOCAL_BIN, join(homedir(), '.cargo', 'bin'), join(homedir(), '.npm-global', 'bin')]) {
    if (!dirs.includes(extra)) dirs.push(extra)
  }
  return dirs
}

/**
 * Filename suffixes to try for one name on this platform.
 *
 * PURPOSE
 *   Reproduce the host's own executable resolution, which `statSync` does not do:
 *   Windows runs `node.exe` for the name `node` by appending PATHEXT, and asking
 *   for the bare name finds nothing.
 * INPUTS
 *   name - the requested tool name, e.g. 'node' or 'chrome.exe' (string).
 * OUTPUTS
 *   Array of suffixes to append, '' meaning the name as given. On POSIX, [''].
 *   On Windows, the PATHEXT list (lower-cased) for a name without a dot, because
 *   Windows never executes an extensionless file; [''] when the name already
 *   carries an extension, because that spelling is exact.
 * KEYWORDS
 *   PATHEXT, win32, executable resolution, which, provisioning
 *
 * The bare name is NOT tried first on Windows: `C:\Program Files\nodejs\npm` is a
 * POSIX shell script that exists next to `npm.cmd`, and spawning the former from
 * Node fails with EINVAL. Measured before this change: which('node'), which('git')
 * and which('powershell') all returned null while those programs run on the same
 * PATH, so every Windows probe reported a working tool as missing.
 */
function nameSuffixes(name) {
  if (process.platform !== 'win32') return ['']
  if (name.includes('.')) return ['']
  const configured = String(process.env.PATHEXT ?? '').split(';').map((entry) => entry.trim()).filter(Boolean)
  const suffixes = configured.length > 0 ? configured : ['.COM', '.EXE', '.BAT', '.CMD']
  return suffixes.map((suffix) => suffix.toLowerCase())
}

/** First path from a list that exists as a file, or null. */
function firstExisting(paths) {
  for (const candidate of paths) {
    if (typeof candidate !== 'string' || candidate === '') continue
    try {
      if (statSync(candidate).isFile()) return candidate
    } catch {
      // Keep looking.
    }
  }
  return null
}

/** Resolve an executable by name across PATH and the per-user locations. */
export function which(names) {
  const list = Array.isArray(names) ? names : [names]
  for (const dir of candidateDirs()) {
    for (const name of list) {
      for (const suffix of nameSuffixes(name)) {
        const candidate = join(dir, `${name}${suffix}`)
        try {
          if (statSync(candidate).isFile()) return candidate
        } catch {
          // Not here; keep looking.
        }
      }
    }
  }
  return null
}

/**
 * Resolve a tool the way the OS would: by name on PATH, then by the install
 * locations the platform actually uses.
 *
 * PURPOSE
 *   A browser or a vendor tool is frequently installed but not on PATH, which is
 *   the normal case on Windows and macOS. Name-only probing reports it missing and
 *   makes a working feature look unavailable.
 * INPUTS
 *   tool - a TOOLS entry: { names: string[], known?: { [platform]: string[] } }.
 * OUTPUTS
 *   Absolute path (string), or null when neither PATH nor a known location has it.
 * KEYWORDS
 *   chrome, chromium, edge, detection, known locations, per-platform
 */
export function resolveToolBin(tool) {
  // A kit-installed binary wins over an ambient one of the same name. Measured
  // 2026-11-10: the conda `trafilatura` 2.0.0 sits earlier on PATH than the pinned
  // uv tool 2.3.1, so a PATH-first probe reported the wrong version as present.
  if (tool.preferLocal === true) {
    for (const name of tool.names) {
      const candidate = join(LOCAL_BIN, process.platform === 'win32' ? `${name}.exe` : name)
      if (existsSync(candidate)) return candidate
    }
  }
  const fromPath = which(tool.names)
  if (fromPath !== null) return fromPath
  const known = tool.known?.[process.platform] ?? []
  return firstExisting(known)
}

/**
 * The version of the npm package that owns `bin`, or null.
 *
 * PURPOSE
 *   A CLI without a version flag (code-skeleton-mcp routes every unknown first argument to
 *   its stdio MCP server) still has to be reported against the kit's pin. The package the
 *   shim resolves to is the truthful source, and reading it also proves the install
 *   directory is complete rather than merely on PATH.
 * INPUTS
 *   bin  - absolute path of the executable or its npm shim (string).
 *   name - package name to match in the manifest (string).
 * OUTPUTS
 *   Version string, or null when no matching manifest was found.
 * KEYWORDS
 *   npm package, probe, version, code-skeleton-mcp, shim
 */
export function npmPackageVersion(bin, name) {
  try {
    let dir = dirname(realpathSync(bin))
    for (let depth = 0; depth < 8; depth += 1) {
      const manifest = join(dir, 'package.json')
      if (existsSync(manifest)) {
        const value = JSON.parse(readFileSync(manifest, 'utf8'))
        if (value?.name === name && typeof value.version === 'string') return value.version
      }
      const parent = dirname(dir)
      if (parent === dir) break
      dir = parent
    }
  } catch {
    // A layout that hides the manifest still runs; the version is a report detail.
  }
  return null
}

/** Run a probe command and return its first line, or null when it fails. */
export function probeVersion(bin, args = ['--version']) {
  try {
    const out = execFileSync(bin, args, { encoding: 'utf8', timeout: 20_000, stdio: ['ignore', 'pipe', 'pipe'] })
    return String(out).trim().split('\n')[0].slice(0, 120) || 'present'
  } catch {
    return null
  }
}

/**
 * Run a command with inherited stdio so a human sees what is happening.
 *
 * PURPOSE
 *   Run one installer and report whether it exited zero, on every platform.
 * INPUTS
 *   argv - executable followed by its arguments (string[]).
 *   env  - extra environment entries merged over process.env (object, optional).
 * OUTPUTS
 *   true when the command exited 0. false on any non-zero exit, a spawn failure,
 *   or the 15-minute timeout; never throws.
 * KEYWORDS
 *   spawn, install, cross-platform, exit code
 *
 * A `.cmd`/`.bat` shim is NOT spawned here: Node refuses that with EINVAL since
 * CVE-2024-27980, and routing it through `cmd.exe` from spawnSync mis-escapes the
 * quoted path. Callers that need npm resolve its CLI script instead - see
 * installWithNpm - which needs neither.
 */
export function run(argv, env = {}) {
  const result = spawnSync(argv[0], argv.slice(1), {
    stdio: 'inherit',
    env: { ...process.env, ...env },
    timeout: 15 * 60_000,
  })
  return result.status === 0
}

/**
 * Run an async step up to three times.
 *
 * Measured on this deployment (2026-10-26): a web call commonly fails once or twice
 * and then succeeds. Provisioning a fresh machine over a flaky link is exactly the
 * case where a single attempt turns a working install into a reported failure.
 */
export async function withRetry(step, attempts = 3) {
  let last
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await step()
    } catch (error) {
      last = error
      if (attempt < attempts - 1) await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt))
    }
  }
  throw last
}

/** Download a URL to a temp file with Node's fetch (no curl dependency), with retries. */
export async function download(url, target) {
  return withRetry(async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(180_000) })
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
    const buffer = Buffer.from(await response.arrayBuffer())
    writeFileSync(target, buffer)
    return target
  })
}

/** Fetch a JSON API with retries. */
export async function fetchJson(url) {
  return withRetry(async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
    return response.json()
  })
}

/**
 * Directory a downloaded single binary is installed into.
 *
 * PURPOSE
 *   Put a release binary somewhere the NEXT shell finds it. A tool copied to a
 *   directory that is not on PATH is installed and unreachable at the same time,
 *   which reads exactly like a failed install.
 * INPUTS
 *   none.
 * OUTPUTS
 *   Absolute directory path (string). Windows: the directory npm already puts
 *   global shims in, because it is on PATH and user-writable - measured on this
 *   machine: C:\Users\<user>\AppData\Roaming\npm. POSIX: ~/.local/bin, which the
 *   kit's own rtk installer targets too.
 * KEYWORDS
 *   PATH, bin directory, npm prefix, ~/.local/bin, portable install
 */
export function binDir() {
  if (process.platform === 'win32') {
    const npmPrefix = process.env.APPDATA ? join(process.env.APPDATA, 'npm') : null
    if (npmPrefix !== null && existsSync(npmPrefix)) return npmPrefix
  }
  mkdirSync(LOCAL_BIN, { recursive: true })
  return LOCAL_BIN
}


/**
 * Where globally installed npm packages live, so a package's own tooling can be run.
 *
 * PURPOSE
 *   mermaid-cli's puppeteer must install the browser revision IT was pinned to, and only
 *   the copy inside that package knows which revision that is.
 * INPUTS
 *   none.
 * OUTPUTS
 *   Absolute `node_modules` directory (string), or null when it cannot be determined.
 * KEYWORDS
 *   npm root -g, global modules, puppeteer, mermaid-cli
 */
export function globalModulesRoot() {
  if (process.platform === 'win32') {
    const root = join(binDir(), 'node_modules')
    return existsSync(root) ? root : null
  }
  const npm = which('npm')
  if (npm === null) return null
  try {
    const out = execFileSync(npm, ['root', '-g'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const value = String(out).trim()
    return value === '' ? null : value
  } catch {
    return null
  }
}

