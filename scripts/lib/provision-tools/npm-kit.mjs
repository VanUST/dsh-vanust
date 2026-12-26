/**
 * PURPOSE
 *   npm and kit-local installers for the tools, harness peers and hooks bridge.
 * INPUTS
 *   Pinned package versions, the kit directory and the DSH home.
 * OUTPUTS
 *   Installed npm packages, linked peers and d2 release asset names.
 * KEYWORDS
 *   npm, kit tools, harness peers, hooks bridge, d2 asset, global install
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DSH_HOME, PINS, globalModulesRoot, run, which } from './core.mjs'

/**
 * The argv that runs the npm CLI, including the Windows shim workaround.
 *
 * PURPOSE
 *   Both the global install and the kit-local `.tools` install need the same
 *   resolution: `npm.cmd` cannot be spawned directly on Windows (EINVAL since
 *   CVE-2024-27980), so the CLI script is run with this node binary instead.
 * INPUTS
 *   args - npm arguments (string[]).
 * OUTPUTS
 *   argv for run(), or null when npm is absent.
 * KEYWORDS
 *   npm, windows shim, npm-cli.js, install
 */
export function npmArgv(args) {
  const npm = which('npm')
  if (npm === null) return null
  if (process.platform === 'win32' && /\.cmd$/iu.test(npm)) {
    const cli = join(dirname(npm), 'node_modules', 'npm', 'bin', 'npm-cli.js')
    return existsSync(cli) ? [process.execPath, cli, ...args] : null
  }
  return [npm, ...args]
}

/**
 * Install pinned packages into the kit's own `.tools` directory.
 *
 * PURPOSE
 *   @axe-core/playwright and pixelmatch are libraries a role script imports, not
 *   CLIs, so there is no global binary to install and no PATH entry to wire. They
 *   live beside the kit they serve, so a fresh checkout converges with the same
 *   two versions the report names.
 * INPUTS
 *   directory - the kit's `.tools` path (string).
 * OUTPUTS
 *   true when npm exited zero.
 * KEYWORDS
 *   kit tools directory, npm prefix, axe-core, pixelmatch
 */
/**
 * Whether `.tools/package.json` names the versions this kit pins.
 *
 * WHY THIS EXISTS. The manifest used to be written only when absent, so a PINS bump left it
 * naming the previous versions: npm kept them, `detect()` saw the packages and `--check`
 * reported a healthy install of a set nobody pins. Comparing the manifest with PINS makes
 * that state visible, and `--apply` now rewrites the manifest before installing.
 *
 * @param directory - The kit's `.tools` directory.
 * @returns A sentence naming the drift, or null when it matches (or is unreadable).
 */
/**
 * The dependency set the kit installs into its own `.tools` directory.
 *
 * ONE SOURCE OF TRUTH. The manifest used to be written by the browser-audit installer alone,
 * so a second `.tools` consumer could not be added without one installer silently dropping the
 * other's dependencies. Both the manifest writer and the drift check read this list, so
 * `npm install --prefix <kit>/.tools` always converges the whole set.
 *
 * @returns Package name to exact version.
 */
function kitToolDependencies() {
  return {
    '@axe-core/playwright': PINS.axePlaywright,
    pixelmatch: PINS.pixelmatch,
    'playwright-core': PINS.playwrightCore,
    '@deepseek-ai/dsh-hooks-claude-code': PINS.hooksClaudeCode,
    '@deepseek-ai/dsh-hook-protocol': PINS.hookProtocol,
  }
}

export function npmManifestDrift(directory) {
  const manifest = join(directory, 'package.json')
  let dependencies
  try {
    dependencies = JSON.parse(readFileSync(manifest, 'utf8')).dependencies ?? {}
  } catch {
    return null
  }
  const expected = kitToolDependencies()
  const stale = Object.entries(expected)
    .filter(([name, version]) => dependencies[name] !== version)
    .map(([name, version]) => `${name}@${dependencies[name] ?? '(absent)'} (this kit pins ${version})`)
  if (stale.length === 0) return null
  return `${manifest} names ${stale.join(', ')}; run --apply to rewrite it from PINS`
}

export function installNpmPrefix(directory) {
  mkdirSync(directory, { recursive: true })
  const manifest = join(directory, 'package.json')
  // A lockfile that names the PREVIOUS pins cannot be reconciled with the new manifest: the old
  // hooks-claude-code pins hook-protocol exactly, so npm aborts with ERESOLVE before installing
  // (measured on the 0.2.1 -> 0.2.2 bump). Drop it and let npm resolve the pinned set fresh.
  const drifted = npmManifestDrift(directory) !== null
  // ALWAYS rewritten from PINS. Writing it only when absent is why a PINS bump installed the
  // old set: the manifest still named the previous versions, npm kept them, and --check then
  // reported a healthy install of a version nobody pinned.
  writeFileSync(manifest, `${JSON.stringify({
    name: 'dsh-kit-tools',
    private: true,
    type: 'module',
    dependencies: kitToolDependencies(),
  }, null, 2)}\n`, 'utf8')
  if (drifted) {
    try { rmSync(join(directory, 'package-lock.json'), { force: true }) } catch { /* npm regenerates it */ }
  }
  const argv = npmArgv(['install', '--prefix', directory, '--no-audit', '--no-fund'])
  return argv !== null && run(argv)
}

/**
 * Locate a harness package that a kit-installed plugin imports at runtime.
 *
 * WHY THIS EXISTS. `@deepseek-ai/dsh-hooks-claude-code` declares the harness packages it
 * imports as PEER dependencies, and npm does not install peers. On the installed harness
 * 0.2.2-rc.3 the profile's `@deepseek-ai/*` entries are dangling symlinks into a node_modules
 * tree that does not contain them, so a bare `npm install` of the bridge leaves
 * `Cannot find package '@deepseek-ai/dsh-hook-protocol'`. The kit therefore links the real
 * packages, resolved from the harness that is actually installed, next to the bridge.
 *
 * @param name - Full package name, e.g. `@deepseek-ai/dsh-tools`.
 * @returns Absolute path to the package directory, or null when the harness does not ship it.
 */
function harnessPackagePath(name) {
  const candidates = []
  const global = globalModulesRoot()
  if (global !== null) {
    candidates.push(join(global, '@deepseek-ai', 'dsh', 'node_modules', name))
    candidates.push(join(global, name))
  }
  // The profile symlinks are checked LAST and by real path: they are the normal location on a
  // healthy machine, and they are exactly what dangles on the measured one.
  candidates.push(join(DSH_HOME, 'profiles', 'node_modules', name))
  for (const candidate of candidates) {
    try {
      if (existsSync(candidate)) return realpathSync(candidate)
    } catch {
      // A dangling symlink throws on realpath; try the next candidate.
    }
  }
  return null
}

/**
 * Link the peer dependencies of kit-installed packages so their imports resolve.
 *
 * @param directory - The kit's `.tools` directory (its `node_modules` is the parent scope).
 * @param packages - Package names to read `peerDependencies` from.
 * @returns `{ linked, unresolved }`, where each entry names the peer and its source.
 */
function linkHarnessPeers(directory, packages) {
  const scope = join(directory, 'node_modules', '@deepseek-ai')
  mkdirSync(scope, { recursive: true })
  const linked = []
  const unresolved = []
  const seen = new Set()
  for (const packageName of packages) {
    let peers = {}
    try {
      peers = JSON.parse(readFileSync(join(directory, 'node_modules', packageName, 'package.json'), 'utf8')).peerDependencies ?? {}
    } catch {
      continue
    }
    for (const peer of Object.keys(peers)) {
      if (seen.has(peer)) continue
      seen.add(peer)
      const target = join(directory, 'node_modules', peer)
      if (existsSync(target)) continue
      const source = harnessPackagePath(peer)
      if (source === null) {
        unresolved.push(peer)
        continue
      }
      mkdirSync(dirname(target), { recursive: true })
      symlinkSync(source, target)
      linked.push({ peer, source })
    }
  }
  return { linked, unresolved }
}

/**
 * Import the hooks bridge out of process and report what it exports.
 *
 * The import is the only honest check that the peer links work: a package that exists but
 * cannot import looks installed to `--check` and fails at boot in the loader.
 *
 * @param directory - The kit's `.tools` directory.
 * @returns `{ ok, detail }`; `detail` is `name`/`inject` or the first error line.
 */
export function probeHooksBridge(directory) {
  const entry = join(directory, 'node_modules', '@deepseek-ai', 'dsh-hooks-claude-code', 'lib', 'index.js')
  if (!existsSync(entry)) return { ok: false, detail: 'bridge not installed' }
  try {
    const out = execFileSync(process.execPath, [
      '-e',
      `import(${JSON.stringify(pathToFileURL(entry).href)}).then(m => console.log(JSON.stringify({ name: m.name, inject: m.inject }))).catch(e => { console.error(e.message); process.exit(1) })`,
    ], { encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] })
    const parsed = JSON.parse(String(out).trim())
    if (parsed?.name !== 'hooks-claude-code') return { ok: false, detail: `unexpected export ${JSON.stringify(parsed)}` }
    return { ok: true, detail: `${parsed.name} inject=${JSON.stringify(parsed.inject)}` }
  } catch (error) {
    const message = String(error?.stderr ?? error?.message ?? error).trim().split('\n').slice(-1)[0]
    return { ok: false, detail: message.slice(0, 200) }
  }
}

/**
 * Install the hooks bridge and the wire-protocol package it imports, then link harness peers.
 *
 * The order matters: npm installs the two packages (and the bridge's only non-peer dependency,
 * schemastery), and only then can `linkHarnessPeers` read their `peerDependencies`. A failed
 * link is reported by the probe, so `--apply` tells the operator a missing harness package
 * instead of leaving a bridge that cannot import.
 *
 * @param directory - The kit's `.tools` directory.
 * @returns true when npm succeeded and the bridge imports.
 */
export function installHooksBridge(directory) {
  const installed = installNpmPrefix(directory)
  linkHarnessPeers(directory, ['dsh-hooks-claude-code', 'dsh-hook-protocol'])
  const probe = probeHooksBridge(directory)
  if (!probe.ok) process.stderr.write(`hooks bridge: ${probe.detail}\n`)
  return installed && probe.ok
}


/**
 * Run a global npm install for a package that has no prebuilt release archive.
 *
 * PURPOSE
 *   One call site for "install this npm package globally", so the Windows shim
 *   problem and the PATH check live in exactly one place.
 * INPUTS
 *   pkg  - package spec, e.g. '@marp-team/marp-cli' (string).
 *   env  - extra environment entries for the install (object, optional).
 * OUTPUTS
 *   npm's own exit status as a boolean (false when npm is absent or the install
 *   failed). The caller re-probes the tool, because a package name and its binary
 *   name differ: `@marp-team/marp-cli` installs `marp`, `@mermaid-js/mermaid-cli`
 *   installs `mmdc`.
 * KEYWORDS
 *   npm, global install, npm-cli.js, windows shim, PATH, provision
 *
 * On Windows `npm` resolves to `npm.cmd`, which spawnSync cannot execute (EINVAL
 * since CVE-2024-27980) and which `cmd.exe` mangles once the path is quoted -
 * measured: `'\"C:\Program Files\nodejs\npm.cmd\"' is not recognized`. Running
 * npm's own CLI script with this node binary needs neither a shell nor a quote.
 */
export function installWithNpm(pkg, env = {}) {
  const argv = npmArgv(['install', '-g', '--no-audit', '--no-fund', pkg])
  return argv !== null && run(argv, env)
}

/**
 * Resolve the release asset name for a platform and architecture.
 *
 * PURPOSE
 *   Turn `process.platform`/`process.arch` into the tokens a release actually
 *   publishes. Guessing these is how a macOS machine ends up downloading a Linux
 *   binary: d2 publishes `macos`, not `darwin`, and Windows archives are `.tar.gz`
 *   in the same series as the Unix ones.
 * INPUTS
 *   os   - 'windows' | 'macos' | 'linux' for this run (string).
 *   arch - 'amd64' | 'arm64' (string).
 * OUTPUTS
 *   File name of the archive (string), e.g. 'd2-v0.9.0-macos-arm64.tar.gz'.
 * KEYWORDS
 *   release asset naming, macos, windows, amd64, arm64
 */
export function d2AssetName(tag, os, arch) {
  return `d2-${tag}-${os}-${arch}.tar.gz`
}

/** Release-asset tokens for this run: d2 says `macos`, not `darwin`. */
export function d2PlatformTokens() {
  const os = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux'
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64'
  return { os, arch }
}

