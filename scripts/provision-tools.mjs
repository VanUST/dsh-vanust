/**
 * PURPOSE
 *   Install — or report on — the external tools the kit's features need, so a fresh
 *   machine does not start with RTK silently inert or the deck exports
 *   unable to render. Missing tools are a supported state (each
 *   feature degrades and says so), which is exactly why nobody notices them for
 *   weeks; this command makes the state explicit and fixable in one step.
 *
 *   WHY NOT ONLY DOCUMENT THEM. A dependency that lives in a README is a dependency
 *   every new machine gets wrong. The kit already pins and installs the harness, the
 *   profile and the plugin tarballs; the binaries belong in the same convergence.
 *
 * INPUTS
 *   --check            report only (default). Writes nothing.
 *   --apply            install what is missing. Never uses sudo.
 *   --json             one JSON object instead of a table.
 *   --only <ids>       comma-separated subset, e.g. "rtk,d2".
 *   --skip <ids>       comma-separated exclusions, e.g. "mermaid".
 *   --kit <path>       kit checkout. Default: the parent of this script.
 *   Environment: RTK_EDITION (default "oss" — Apache-2.0 only), SKIP_TOOLS (set 1 to
 *   make the installer skip this whole step).
 *
 * OUTPUTS
 *   Exit 0 when every selected tool is present or was installed; 1 when any is still
 *   missing after the run; 2 on a usage error. Prints per-tool status, the version it
 *   found, and the exact next command for a manual install.
 *
 * KEYWORDS
 *   provisioning, rtk, code-skeleton-mcp, outline, marp, mermaid, d2, chrome, installer,
 *   role toolchain, depcruise, semgrep, oasdiff, difftastic, betterleaks, osv-scanner,
 *   lychee, trafilatura, axe-core, pixelmatch, checksum, pin, hooks bridge, dsh-hooks-claude-code
 *
 * BEHAVIOUR ON EDGE CASES
 *   - Already present (any version): never reinstalled, never fetched. The probe is
 *     the authority, so re-running is free and offline-safe. A present version that
 *     differs from the pin is REPORTED as a note, not replaced: a silent upgrade is
 *     how a documented role command stops matching the machine.
 *   - A downloaded release artifact is verified before it is unpacked. The digest is
 *     pinned in this file where the kit measured it, otherwise read from the release's
 *     published checksum file; with neither, the install refuses rather than running
 *     bytes nothing vouched for.
 *   - The kit's own `~/.local/bin/<name>` wins over an ambient binary of the same name
 *     (measured 2026-11-10: conda's trafilatura 2.0.0 sat earlier on PATH than the
 *     pinned 2.3.1), so `--check` reports the version the kit installed.
 *   - Python tools go through `uv tool install`; `pip install` into the conda base is
 *     deliberately not a path this script knows.
 *   - A missing tool is a supported state: the run reports it with the manual command
 *     and exits 1, and the boot proceeds.
 *   - No network: each install fails on its own and is reported with the manual
 *     command; the run continues, and the exit code says something is missing.
 *   - Windows: `--check` works everywhere, `--apply` refuses the POSIX-only installers
 *     with a message naming the equivalent (winget/choco), rather than half-installing.
 *   - A tool whose probe throws (corrupt binary) is reported missing, not present.
 *   - `--apply` installs on every platform: npm-based tools through the global npm
 *     (a `.cmd` shim on Windows, which is why the runner routes through the command
 *     interpreter), rtk, code-skeleton-mcp and d2 from their release archives onto a directory that is
 *     already on PATH, and the Python tools through `uv tool install`, with uv
 *     installed on demand. A tool whose release asset does not exist for this platform stays
 *     missing and reports the manual command. Two kit-local exceptions are installed
 *     into `<kit>/.tools`, not a global bin: the browser-audit libraries, and the
 *     `@deepseek-ai/dsh-hooks-claude-code` bridge the code-search pack mounts (with the
 *     wire-protocol package it imports and the harness peers npm may not supply).
 *   - Chrome and ffmpeg are DETECTED ONLY: they are OS packages, and installing them
 *     under a user account is how a machine ends up with two browsers.
 */


import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { probeVersion, resolveToolBin, run } from './lib/provision-tools/core.mjs'
import { TOOLS } from './lib/provision-tools/catalog.mjs'

export { which } from './lib/provision-tools/core.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))

/** Parse arguments; unknown flags are a usage error. */
function parseArgs(argv) {
  const options = { mode: 'check', json: false, only: null, skip: null, kit: resolve(join(HERE, '..')) }
  const known = new Set(['check', 'apply', 'json', 'only', 'skip', 'kit'])
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (!token.startsWith('--')) throw new Error(`unexpected argument ${token}`)
    const [key, inline] = token.slice(2).split('=')
    if (!known.has(key)) throw new Error(`unknown option --${key}`)
    if (key === 'check') { options.mode = 'check'; continue }
    if (key === 'apply') { options.mode = 'apply'; continue }
    if (key === 'json') { options.json = true; continue }
    const value = inline ?? argv[++index]
    if (value === undefined) throw new Error(`--${key} needs a value`)
    if (key === 'kit') options.kit = resolve(value)
    else options[key] = new Set(value.split(',').map((entry) => entry.trim()).filter(Boolean))
  }
  return options
}


async function main() {
  const options = parseArgs(process.argv.slice(2))
  const selected = TOOLS.filter((tool) => (options.only === null || options.only.has(tool.id))
    && (options.skip === null || !options.skip.has(tool.id)))
  if (selected.length === 0) throw new Error('no tool selected')

  const report = { mode: options.mode, platform: process.platform, tools: [] }
  let missing = 0
  /**
   * Probe one tool through its own detector when it has one, because a Node
   * library has no PATH binary to resolve. Everything else keeps the same
   * PATH-then-known-locations resolution the kit has always used.
   */
  const detect = (tool) => typeof tool.detect === 'function'
    ? tool.detect(options)
    : (() => {
      const bin = resolveToolBin(tool)
      return { bin, version: bin === null ? null : probeVersion(bin, tool.probeArgs) }
    })()
  for (const tool of selected) {
    const found = detect(tool)
    const bin = found.bin
    const version = found.version
    const entry = {
      id: tool.id,
      label: tool.label,
      ...(typeof tool.pin === 'string' ? { pin: tool.pin } : {}),
      status: bin === null ? 'missing' : 'present',
      bin: bin ?? null,
      version,
      action: bin === null ? 'install' : 'none',
    }
    // A present tool is reported with the version it actually runs. When that is not
    // the pin, say so: silently running an older release is the drift this list exists
    // to make visible, and replacing a working binary without being asked is worse.
    if (version !== null && typeof tool.versionPin === 'string' && !version.includes(tool.versionPin)) {
      entry.note = `running ${version}; this kit pins ${tool.versionPin}`
    }
    // A detector may know something the version string cannot say (the .tools manifest vs the
    // PINS). Its note is appended, never hidden behind the version note.
    if (typeof found.note === 'string' && found.note !== '') entry.note = entry.note === undefined ? found.note : `${entry.note}; ${found.note}`
    if ((bin === null || found.drifted === true) && options.mode === 'apply') {
      if (tool.detectOnly === true) {
        entry.action = 'manual'
      } else {
        const ok = await tool.install({ options }).catch(() => false)
        const after = detect(tool)
        entry.status = after.bin === null ? 'missing' : 'installed'
        entry.bin = after.bin ?? null
        entry.version = after.version
        entry.action = after.bin === null ? 'manual' : 'none'
        // The report describes the state AFTER --apply: a drift that the install fixed is not
        // reported as still there.
        const afterNote = typeof after.note === 'string' && after.note !== ''
          ? after.note
          : (after.version !== null && typeof tool.versionPin === 'string' && !after.version.includes(tool.versionPin) ? `running ${after.version}; this kit pins ${tool.versionPin}` : undefined)
        if (afterNote === undefined) delete entry.note
        else entry.note = afterNote
        if (after.bin === null) entry.note = `the installer ran without producing ${tool.id}; see its output above`
        else if (!ok) entry.note = 'installed, but the installer reported a non-zero exit'
      }
    }
    if (entry.status === 'missing') {
      missing += 1
      // The next command must be one this shell can run: a POSIX env-var prefix
      // and a Linux asset name are actively wrong advice on Windows.
      entry.manual = process.platform === 'win32' && tool.manualWindows ? tool.manualWindows : tool.manual
    }
    report.tools.push(entry)
    if (!options.json) {
      const version = entry.version === null ? '' : `  ${entry.version}`
      process.stdout.write(`${entry.status === 'missing' ? 'MISSING' : entry.status === 'installed' ? 'INSTALLED' : 'ok     '}  ${tool.id}${version}\n`)
      if (entry.note !== undefined) process.stdout.write(`         note: ${entry.note}\n`)
      if (entry.status === 'missing') process.stdout.write(`         manual: ${entry.manual}\n`)
    }
  }
  report.missing = missing
  if (options.json) process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
  else process.stdout.write(`\n${selected.length - missing}/${selected.length} tools available${missing > 0 ? ` — ${missing} missing (run with --apply to install)` : ''}\n`)
  process.exit(missing === 0 ? 0 : 1)
}

const direct = process.argv[1] === undefined ? true : resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
if (direct) {
  main().catch((error) => {
    process.stderr.write(`provision-tools: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exit(2)
  })
}
