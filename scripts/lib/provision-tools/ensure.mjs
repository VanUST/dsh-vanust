/**
 * PURPOSE
 *   Platform setup and ensured assets for the tools that need uv, PATH, Chrome
 *   or the Puppeteer shell.
 * INPUTS
 *   Tool specs, the kit directory and the DSH home.
 * OUTPUTS
 *   uv tools on PATH, the impeccable install and the Puppeteer browser config.
 * KEYWORDS
 *   uv, PATH, chrome, impeccable, puppeteer, ensure
 */
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { DSH_HOME, IMPECCABLE_ENGINE_BIN, IMPECCABLE_ENGINE_DIR, IMPECCABLE_ENGINE_SHA, IMPECCABLE_SKILL_COMMIT, PINS, candidateDirs, download, fetchJson, globalModulesRoot, run, sha256, which } from './core.mjs'
import { npmArgv } from './npm-kit.mjs'

/**
 * Install a pinned Python tool through `uv tool install`.
 *
 * PURPOSE
 *   semgrep and trafilatura are Python CLIs. `pip install` into the conda base is
 *   forbidden on this deployment (it would change every other Python consumer),
 *   so the one supported unattended path is an isolated uv tool environment with
 *   a pinned version. uv also verifies the wheel hashes it downloads from PyPI.
 * INPUTS
 *   spec - pinned requirement, e.g. 'semgrep==1.185.0' (string).
 * OUTPUTS
 *   true when the install exited zero and the shim resolves afterwards.
 * KEYWORDS
 *   uv, python tool, semgrep, trafilatura, isolated install
 */
export function installUvTool(spec) {
  const uv = ensureUv()
  if (uv === null) return false
  const installed = run([uv, 'tool', 'install', '--python', '3.13', spec])
  ensureOnPath(join(homedir(), '.local', 'bin'))
  return installed
}


/**
 * Make a directory visible to this process and to future ones.
 *
 * PURPOSE
 *   A tool whose bin directory is not on PATH is installed and unreachable at the
 *   same time. `uv` and its tool shims land in `~/.local/bin`, which on Windows is
 *   not on PATH by default, so wiring the binary also means wiring the PATH.
 * INPUTS
 *   dir - absolute directory that must be searchable (string).
 * OUTPUTS
 *   true when the directory is now on this process's PATH (always, for the caller's
 *   lifetime), and on the persisted user PATH on Windows. false only when the
 *   persisted write failed.
 * KEYWORDS
 *   PATH, setx, user environment, uv, shim, persistence
 */
function ensureOnPath(dir) {
  if (!existsSync(dir)) return false
  const current = String(process.env.PATH ?? '')
  if (!current.split(delimiter).includes(dir)) process.env.PATH = `${dir}${delimiter}${current}`
  if (process.platform !== 'win32') return true
  const escaped = dir.replaceAll("'", "''")
  const added = run([
    'powershell.exe',
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    `$p=[Environment]::GetEnvironmentVariable('Path','User'); if (-not (($p -split ';') -contains '${escaped}')) { [Environment]::SetEnvironmentVariable('Path', ($p.TrimEnd(';') + ';${escaped}'), 'User') }`,
  ])
  return added
}

/**
 * Return a usable `uv`, installing the official one when it is absent.
 *
 * PURPOSE
 *   Some external tools are published only as Python packages, so `uv tool install`
 *   is their one supported unattended path (see {@link installUvTool}). Without
 *   this, "install semgrep" always degraded to a manual instruction.
 * INPUTS
 *   none.
 * OUTPUTS
 *   Absolute path of `uv` (string), or null when its installer failed or the
 *   binary cannot be found afterwards.
 * KEYWORDS
 *   uv, python toolchain, astral, unattended install
 */
function ensureUv() {
  const existing = which('uv')
  if (existing !== null) return existing
  const installed = process.platform === 'win32'
    ? run(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', 'irm https://astral.sh/uv/install.ps1 | iex'])
    : run(['sh', '-c', 'curl -fsSL https://astral.sh/uv/install.sh | sh'])
  if (!installed) return null
  const candidateDirs = [join(homedir(), '.local', 'bin'), join(homedir(), '.cargo', 'bin')]
  for (const dir of candidateDirs) ensureOnPath(dir)
  return which('uv')
}

/** Chrome/Chromium/Edge install locations, per platform. Shared by detection and by
 * the mermaid puppeteer config, so the two cannot disagree about what is installed. */
export const CHROME_KNOWN = {
  win32: [
    join(process.env['ProgramFiles'] ?? 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(homedir(), 'AppData', 'Local', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    join(process.env['ProgramFiles'] ?? 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ],
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium'],
}

/** The tool set, in a stable order, with the probe and the installer for each. */

/**
 * Install the impeccable ENGINE binary beside `~/.impeccable/bin/impeccable`.
 *
 * WHY NOT `impeccable install`: the launcher downloads its bundle from
 * https://impeccable.style, a host this network cannot reach. The platform package on npm
 * carries the same binary, so the kit installs that package into a temp prefix, checks the
 * sha256 the skill publishes in `scripts/engine-checksums.txt`, and copies the file where the
 * launcher looks first. The digest is the integrity check: a package that changed under the
 * pin is refused instead of installed.
 *
 * @returns true when the engine is in place with the pinned digest.
 */
export function ensureImpeccableEngine() {
  if (existsSync(IMPECCABLE_ENGINE_BIN) && sha256(IMPECCABLE_ENGINE_BIN) === IMPECCABLE_ENGINE_SHA) return true
  const dir = join(tmpdir(), `impeccable-engine-${process.pid}`)
  mkdirSync(dir, { recursive: true })
  const argv = npmArgv(['install', '--prefix', dir, '--no-audit', '--no-fund', `@impeccable/cli-linux-x64@${PINS.impeccableEngine}`])
  if (argv === null || !run(argv)) return false
  const source = join(dir, 'node_modules', '@impeccable', 'cli-linux-x64', 'bin', 'impeccable')
  if (!existsSync(source)) return false
  if (sha256(source) !== IMPECCABLE_ENGINE_SHA) {
    console.error(`impeccable: engine digest mismatch in @impeccable/cli-linux-x64@${PINS.impeccableEngine}: ${sha256(source)}`)
    return false
  }
  mkdirSync(IMPECCABLE_ENGINE_DIR, { recursive: true })
  copyFileSync(source, IMPECCABLE_ENGINE_BIN)
  chmodSync(IMPECCABLE_ENGINE_BIN, 0o755)
  return true
}

/**
 * Install the DSH skill from the pinned commit of pbakaus/impeccable.
 *
 * WHY GITHUB AND NOT `impeccable install --providers=dsh`: that command downloads the bundle
 * from the blocked domain. The repository carries the same skill files under
 * `.dsh/skills/impeccable/`; the commit is pinned, and the marker file records it so a rerun is
 * a no-op and a pin bump reinstalls.
 */
export async function ensureImpeccableSkill() {
  const target = join(DSH_HOME, 'skills', 'impeccable')
  const marker = join(target, '.provision.json')
  if (existsSync(join(target, 'SKILL.md')) && existsSync(marker)) {
    try {
      if (JSON.parse(readFileSync(marker, 'utf8')).commit === IMPECCABLE_SKILL_COMMIT) {
        // Raw GitHub downloads carry no mode; the launcher the skill ships must be executable
        // or the documented command fails with "Permission denied".
        const launcher = join(target, 'scripts', 'impeccable')
        if (existsSync(launcher)) chmodSync(launcher, 0o755)
        return true
      }
    } catch {
      // A broken marker reinstalls; it is a cache, not the source of truth.
    }
  }
  const tree = await fetchJson(`https://api.github.com/repos/pbakaus/impeccable/git/trees/${IMPECCABLE_SKILL_COMMIT}?recursive=1`)
  const prefix = '.dsh/skills/impeccable/'
  const files = (Array.isArray(tree?.tree) ? tree.tree : []).filter((entry) => entry.type === 'blob' && String(entry.path).startsWith(prefix))
  if (files.length === 0) return false
  for (const entry of files) {
    const rel = String(entry.path).slice(prefix.length)
    const dest = join(target, rel)
    mkdirSync(dirname(dest), { recursive: true })
    await download(`https://raw.githubusercontent.com/pbakaus/impeccable/${IMPECCABLE_SKILL_COMMIT}/${entry.path}`, dest)
  }
  const launcher = join(target, 'scripts', 'impeccable')
  if (existsSync(launcher)) chmodSync(launcher, 0o755)
  writeFileSync(marker, `${JSON.stringify({ commit: IMPECCABLE_SKILL_COMMIT, files: files.length }, null, 2)}\n`, 'utf8')
  return existsSync(join(target, 'SKILL.md'))
}


/**
 * Install the browser revision mermaid-cli's puppeteer pins.
 *
 * PURPOSE
 *   `mmdc` defaults to `headless: "shell"`, which needs its own `chrome-headless-shell`
 *   binary. Without that exact revision every render fails with "Could not find
 *   chrome-headless-shell (ver. …)". The tempting workaround - pointing puppeteer at the
 *   installed desktop Chrome with PUPPETEER_EXECUTABLE_PATH - makes a user's browser the
 *   machine-wide target of every puppeteer consumer and can put real windows on screen,
 *   which is exactly what a tool call must never do. Installing the pinned shell keeps
 *   rendering headless and leaves the user's browser alone.
 * INPUTS
 *   none.
 * OUTPUTS
 *   true when the pinned shell is installed or already present, false when the mermaid-cli
 *   puppeteer CLI is missing or the download failed.
 * KEYWORDS
 *   puppeteer, chrome-headless-shell, mermaid-cli, headless, revision pin
 */
export function ensurePuppeteerShell() {
  const root = globalModulesRoot()
  if (root === null) return false
  const cli = join(root, '@mermaid-js', 'mermaid-cli', 'node_modules', 'puppeteer', 'lib', 'puppeteer', 'node', 'cli.js')
  if (!existsSync(cli)) return false
  return run([process.execPath, cli, 'browsers', 'install', 'chrome-headless-shell'])
}

/**
 * Write the puppeteer config mmdc should use, with headlessness stated rather than assumed.
 *
 * PURPOSE
 *   `@mermaid-js/mermaid-cli` is installed with PUPPETEER_SKIP_DOWNLOAD=1, so its browser is
 *   provisioned deliberately rather than by a postinstall; this config then pins `headless`
 *   and the flags that keep a render off the desktop - no extensions, no sync, no first-run
 *   window.
 * INPUTS
 *   none.
 * OUTPUTS
 *   true when the config was written; false when the file could not be written.
 * KEYWORDS
 *   mermaid, mmdc, puppeteer, headless shell, JSON, BOM
 *
 * Two measured details. The file is UTF-8 with NO byte-order mark: PowerShell's
 * `Set-Content -Encoding utf8` adds one and mermaid-cli's `JSON.parse` then rejects the file
 * with "Unexpected token", so `mmdc -p <config>` failed while the same flags inline worked.
 * And `headless` is spelled "shell" to match the pinned chrome-headless-shell - never the
 * desktop Chrome, which would render in a real window.
 */
export function writePuppeteerConfig() {
  const target = join(DSH_HOME, 'mermaid-puppeteer.json')
  const config = {
    headless: 'shell',
    args: [
      '--no-sandbox',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-sync',
      '--hide-scrollbars',
    ],
  }
  try {
    mkdirSync(DSH_HOME, { recursive: true })
    writeFileSync(target, `${JSON.stringify(config, null, 2)}\n`, 'utf8')
    return true
  } catch {
    // A missing config is reported by the mmdc hint, not a failed install.
    return false
  }
}

