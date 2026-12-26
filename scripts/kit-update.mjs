#!/usr/bin/env node
/**
 * PURPOSE
 *   Make a machine's live dsh deployment match this kit, repeatedly and safely.
 *   The kit is the canonical source (profile files + plugin tarballs + the
 *   deployment procedure + harness pin); every machine is a projection of it. This script is
 *   what turns "the kit changed" into "the machine converged", on any OS, from
 *   either PowerShell or bash, so the update loop does not depend on the shell
 *   that started it.
 *
 * INPUTS
 *   --kit <dir>       kit root (default: the parent of this script's directory)
 *   --home <dir>      DSH_HOME (default: env DSH_HOME, else ~/.dsh, legacy ~/.npm/dsh only when ~/.dsh has no profiles)
 *   --profile <name>  profile to converge (default: "web")
 *   --profile-hash    print the profile fingerprint the launcher exports as
 *                     DSH_LOADED_PROFILE_HASH and exit; --json adds the installed
 *                     plugin versions (the comparable side of ARCH-DRIFT-1)
 *   --tailnet-row     write the machine's tailnet name (tailscale status --json,
 *                     Self.DNSName without its trailing dot) into the installed
 *                     profile's connection row and exit; install.ps1/install.sh call it
 *   --port <n>        the profile's TCP port for the live-server watchdog
 *                     (default: env PORT, else 3080)
 *   --check           report drift only; write nothing (default when no flag)
 *   --apply           back up the profile patch and MCP server list, converge the
 *                     machine, then write the state record
 *   --restore <stamp> put those two files back from <home>/.dsh-kit-backups/<stamp>
 *                     and stop; this is rollback of the installation, not of data
 *   --fetch           git fetch the kit before deciding what drifted
 *   --json            emit one JSON object on stdout (logs still go to stderr)
 *   --no-harness      never touch the globally installed harness
 *   --no-tools        never provision the optional external binaries
 *   --help            usage
 *
 * OUTPUTS
 *   Human mode: key-value progress lines on stdout, diagnostics on stderr.
 *   JSON mode:  exactly one JSON object on stdout:
 *               { ok, kit, home, profile, drift, plan, applied, harness, error,
 *                 server, backup }
 *               `drift` is null when nothing changed; `plan` lists the concrete
 *               actions; `applied` lists what actually ran. Exits 0 when the
 *               run reached a decision (drift or not), 1 only on hard failure,
 *               so a caller can separate "needs update" from "could not tell".
 *               `applied` may contain `provision-tools`: `--apply` also installs the
 *               optional external binaries, so one call converges the whole machine.
 *               `server.running` is the live-server watchdog answer for the
 *               `--port` that was asked about, on every platform, so a launcher can
 *               refuse to apply under a server of this port; `server.pids` names
 *               only that port's processes. A server of another port or another
 *               home is not reported here, and it still blocks a harness
 *               replacement (see `convergeHarness`).
 *               `backup` is the stamped directory `--apply` kept, or null.
 *               The state record also carries `profileHash` and `pluginVersions`: the
 *               installed side the running server's drift is compared with.
 *
 * KEYWORDS
 *   dsh-kit, drift, convergence, idempotent, profile, plugin tarball, pnpm
 *   store, hash-based comparison, DSH_HOME, pinned harness
 *
 * BEHAVIOUR ON EDGE CASES
 *   - No state file (first run): every kit artifact counts as pending, because
 *     nothing on this machine has been checked against the kit yet.
 *   - Kit directory missing a file: that item is skipped and reported, never
 *     fatal; a machine can still be converged for the artifacts that exist.
 *   - No tarballs in kit/plugins: plugin convergence is a no-op (not an error).
 *   - Node older than 24: refused before any read or write with one message and
 *     exit 1. The pinned harness and pnpm 11's Corepack abort on older runtimes,
 *     and `start.sh` runs this script each boot with stderr swallowed, so without
 *     the guard the failure was silent and the machine still looked converged.
 *   - JSON mode never mixes logs into stdout, so a caller can always parse it.
 *   - A server on the profile port is detected by its HTTP answer on every platform;
 *     on Linux the /proc scan adds the pid of every `dsh web --port <n>` process, and
 *     only the ones that declared the port asked about are reported as that port's
 *     server, because `server.pids` is what a restart stops. A `dsh web` started
 *     without `--port` (the composed port) declares no port, so it is machine-wide
 *     evidence only: the HTTP answer still says the port is busy, and no pid is
 *     offered for TERM on a guess.
 *   - The harness-replacement gate errs towards "a server is there": any HTTP answer
 *     on the profile port, and any `dsh web` on the machine whatever its port or home,
 *     blocks the replacement, because a false block costs a restart while a false pass
 *     costs a browser that cannot load its plugins.
 *   - The first `--apply` on a machine with no profile patch yet backs up nothing and
 *     says so; it does not invent an empty backup that looks like protection.
 *   - `--restore` refuses a stamp that is not one path segment, a manifest that names a
 *     file outside the harness home, and a path this kit does not restore.
 */

import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { request as httpRequest } from 'node:http'
import { basename, dirname, join, resolve } from 'node:path'
import { resolveHome } from './session/session-log.mjs'
import { fileURLToPath } from 'node:url'
import { JSON_MODE } from './lib/kit-update/core.mjs'
import { main } from './lib/kit-update/main.mjs'

// ── argument parsing ───────────────────────────────────────────────────────

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const KIT_DEFAULT = resolve(SCRIPT_DIR, '..')

/** Human-facing usage text for `--help`. */
const USAGE = `kit-update — converge an installed machine onto this kit

  node scripts/kit-update.mjs [--check | --apply | --restore <stamp>] [--fetch]
                              [--json] [--kit <dir>] [--home <dir>]
                              [--profile <name>] [--port <n>] [--no-harness] [--help]

  --check       report what differs from the kit; write nothing (default)
  --apply       keep the profile patch and the MCP server list in
                <home>/.dsh-kit-backups/<stamp>/, then write the profile files
                and rules, install drifted plugin tarballs and the pinned
                harness, then record the machine state
  --restore <stamp>
                put back the profile patch and MCP server list from that backup
                (see <home>/.dsh-kit-backups/ for the stamps), then stop: a
                rollback does not converge. Restart dsh web afterwards.
  --fetch       ask git for new commits before deciding what drifted
  --json        emit one JSON object on stdout (logs still go to stderr)
  --kit <dir>   kit checkout (default: the parent of this script's directory)
  --home <dir>  harness home (default: $DSH_HOME, else ~/.dsh, legacy ~/.npm/dsh only when ~/.dsh has no profiles)
  --profile     profile to converge (default: web)
  --profile-hash
                print the profile fingerprint the launcher exports as
                DSH_LOADED_PROFILE_HASH, then exit; reads nothing else
  --install-launcher
                write <home>/bin/dsh from the kit wrapper (the same copy --apply
                installs) with @KIT_DIR@ baked in, then exit; install.sh calls it
  --tailnet-row write the machine's tailnet name (tailscale status --json,
                Self.DNSName without its trailing dot) into the connection row
                of the installed profile, keeping the row's other settings and
                every other row, then exit; a machine without a verified name
                is left valid and the reason is printed. install.ps1/install.sh
                call it after the first profile copy; --apply does the same
  --port <n>    the profile's port for the live-server watchdog (default: $PORT,
                else 3080). A server that answers HTTP there, or a "dsh web --port <n>"
                process, is reported as server.running in --json and blocks a
                harness replacement; a "dsh web" on any other port still blocks the
                replacement but is not this port's server.
  --no-harness  never touch the globally installed harness
  --no-tools    never provision the optional external binaries (rtk, marp,
                mermaid, d2); SKIP_TOOLS=1 does the same
  --keep-model-config
                keep the installed agent-default-model row (provider/model/
                reasoningEffort) when the profile patch is written; every other
                row still comes from the kit. A dsh boot hook passes this so an
                automatic update cannot silently change the model cost.
  --help        this text

Drift is decided by content hashes, so a repacked tarball that kept its
filename and version is detected and reported rather than passing silently.
The state record lives in <home>/.dsh-kit-state.json. The harness composes a
profile at boot, so a change applied here needs a restart to take effect:
use start.sh / start.ps1, which converge and boot in one step.
`

/** Parse argv into a flat options object; unknown flags are a hard error. */
function parseArgs(argv) {
  const opts = {
    kit: KIT_DEFAULT,
    home: resolveHome(),
    profile: 'web',
    mode: 'check',
    fetch: false,
    json: false,
    harness: true,
    tools: true,
    keepModelConfig: false,
    port: Number(process.env.PORT) || 3080,
    restore: null,
    profileHash: false,
    installLauncher: false,
    tailnetRow: false,
    help: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    const next = () => {
      i += 1
      if (i >= argv.length) throw new Error(`missing value for ${arg}`)
      return argv[i]
    }
    switch (arg) {
      case '--kit': opts.kit = resolve(next()); break
      case '--home': opts.home = resolve(next()); break
      case '--profile': opts.profile = next(); break
      case '--check': opts.mode = 'check'; break
      case '--apply': opts.mode = 'apply'; break
      case '--fetch': opts.fetch = true; break
      case '--json': opts.json = true; break
      case '--no-harness': opts.harness = false; break
      case '--no-tools': opts.tools = false; break
      case '--keep-model-config': opts.keepModelConfig = true; break
      case '--port': {
        const value = Number(next())
        if (!Number.isInteger(value) || value < 1 || value > 65535) throw new Error(`--port needs a TCP port (1-65535), got "${argv[i]}"`)
        opts.port = value
        break
      }
      case '--restore': opts.restore = next(); opts.mode = 'restore'; break
      case '--profile-hash': opts.profileHash = true; break
      case '--install-launcher': opts.installLauncher = true; break
      case '--tailnet-row': opts.tailnetRow = true; break
      case '--help': case '-h': opts.help = true; break
      default: throw new Error(`unknown argument: ${arg}`)
    }
  }
  return opts
}

/** Read the harness pin the kit's installers carry (single source of truth). */
function pinnedHarness(kit) {
  for (const script of ['install.ps1', 'install.sh']) {
    const path = join(kit, script)
    if (!existsSync(path)) continue
    const match = readFileSync(path, 'utf8').match(/DSH_VERSION\s*[=:]\s*'?([0-9][^'\s"]*)'?/)
    if (match) return match[1]
  }
  return null
}
export { installLauncher } from './lib/kit-update/inventory.mjs'
export { tailnetAddress, tailnetRowText, writeTailnetRow, convergeTailnetRow } from './lib/kit-update/tailnet.mjs'
export { installPlugins } from './lib/kit-update/plugins.mjs'
export { buildState } from './lib/kit-update/state.mjs'
export { convergeHarness, linuxWebServers, profileServer, serverView } from './lib/kit-update/harness.mjs'

/**
 * True when this file is the entry point, false when a test imported it.
 * Both sides are resolved to real paths, so a symlinked launcher still runs main().
 */
function invokedDirectly() {
  if (process.argv[1] === undefined) return false
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

if (invokedDirectly()) {
  try {
    // Top-level await: the live-server watchdog asks the profile port over an HTTP socket,
    // and a synchronous question is not available for a socket in Node.
    process.exitCode = await main(process.argv.slice(2), { parseArgs, USAGE, KIT_DEFAULT, pinnedHarness })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (JSON_MODE) process.stdout.write(`${JSON.stringify({ ok: false, error: message }, null, 2)}\n`)
    else process.stderr.write(`error: ${message}\n`)
    process.exitCode = 1
  }
}
