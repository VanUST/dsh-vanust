/**
 * PURPOSE
 *   Harness version, live-server watchdog, harness convergence and installed byte verification.
 * INPUTS
 *   Harness home, kit root, profile name and the profile port.
 * OUTPUTS
 *   Running server report, harness install action and installed byte findings.
 * KEYWORDS
 *   kit-update, harness, server, watchdog, profile port
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { request as httpRequest } from 'node:http'
import { join } from 'node:path'
import { GLOBAL_BIN, hashFile, log, run, runTool, runToolVisible, warn } from './core.mjs'
import { readJson } from './inventory.mjs'

function globalRoot() {
  const fromNpm = runTool('npm', ['root', '-g'])
  if (fromNpm) return fromNpm
  return process.platform === 'win32' && existsSync(GLOBAL_BIN) ? join(GLOBAL_BIN, 'node_modules') : null
}

/** Version of the globally installed harness, or null when it is absent. */
function installedHarnessVersion() {
  const root = globalRoot()
  if (!root) return null
  return readJson(join(root, '@deepseek-ai', 'dsh', 'package.json'))?.version ?? null
}

/**
 * Every `dsh web` process on this machine, from /proc (Linux only), with the port it
 * DECLARED: one pass, no external command, the base of both server signals.
 *
 * The one scan answers two different questions, and until now answered both with the same
 * list of pids:
 *   - "is THIS profile's port busy, and which pid may a restart stop?" A server on another
 *     port says nothing about this one, and the pid list is what `dsh web --restart` sends
 *     TERM to: naming every server on the machine handed it processes that were not this
 *     port's (a check run inside an agent session listed its own process tree).
 *   - "may the harness be replaced?" Any live server on the machine holds the composition
 *     it composed at boot, so this gate stays deliberately conservative: convergeHarness
 *     reads the whole scan, not the port-filtered part.
 *
 * A harness replaced under a running server is the one upgrade that cannot be finished by
 * the next boot: the live process keeps the composition it composed at boot (its Loader
 * rows are in memory) while every file it serves and every `dsh.client` manifest it reads
 * are the new ones. The browser then loads the new client packages, which inject services
 * only the new rows provide (`contextMenus`, `fileDrag` in 0.2.2-rc.3), and boot dies with
 * "Failed to load plugins / N required entries did not activate" until the server is
 * restarted. Measured 2026-11-13 on this machine: a 0.2.1-rc.2 process served a 0.2.2-rc.3
 * tree, sidebar and chat stayed pending and the whole client UI chain with them.
 *
 * `port` is the `--port` the process declared, or - when it declared none, which is how
 * the composed-port server starts - the port its own listening socket is bound to, read
 * from /proc/net/tcp{,6} and the process's descriptors. A process that holds no listening
 * socket answers null: it is machine-wide evidence only, and guessing a port for it would
 * hand a restart's TERM to the wrong process.
 */
function linuxWebServers() {
  if (process.platform !== 'linux') return []
  const ownTree = ownProcessChain()
  const servers = []
  const undeclared = []
  let entries = []
  try { entries = readdirSync('/proc') } catch { return [] }
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue
    const pid = Number(entry)
    // The check's own process and the tree that launched it are never "the server": those
    // pids are what a restart sends TERM to.
    if (ownTree.has(pid)) continue
    let cmdline
    try { cmdline = readFileSync(`/proc/${entry}/cmdline`, 'utf8') } catch { continue }
    const args = cmdline.split('\0').filter(Boolean)
    const entryPoint = args.find((arg) => /(^|\/)bin\.js$/.test(arg) || /(^|\/)dsh$/.test(arg))
    if (entryPoint === undefined || !args.includes('web')) continue
    const port = declaredPort(args)
    if (port === null) undeclared.push(pid)
    else servers.push({ pid, port })
  }
  // A server started on the composed port declares no port, so its command line cannot
  // answer "which port?" - and guessing one would send a restart's TERM to the wrong
  // process. The listening socket is the fact: the kernel's table says which inodes listen
  // and on which port, and the process's own descriptors say which of them it holds. Read
  // lazily, so a machine whose servers all declare --port pays nothing; still one pass over
  // /proc and one over the socket table.
  if (undeclared.length > 0) {
    const listening = listeningSockets()
    for (const pid of undeclared) servers.push({ pid, port: listenedPort(pid, listening) })
  }
  return servers
}

/**
 * The listening TCP sockets on this machine, as inode -> port, from /proc/net/tcp and
 * /proc/net/tcp6 (a server may bind either family). One read of each table, no command.
 */
function listeningSockets() {
  const byInode = new Map()
  for (const table of ['/proc/net/tcp', '/proc/net/tcp6']) {
    let text
    try { text = readFileSync(table, 'utf8') } catch { continue }
    for (const line of text.split('\n').slice(1)) {
      const fields = line.trim().split(/\s+/)
      // sl local_address rem_address st ... uid timeout inode
      if (fields.length < 10 || fields[3] !== '0A') continue
      const port = Number.parseInt(fields[1].split(':')[1], 16)
      const inode = Number(fields[9])
      if (Number.isInteger(port) && port > 0 && Number.isInteger(inode)) byInode.set(inode, port)
    }
  }
  return byInode
}

/**
 * The port this process listens on, or null when it holds no listening socket.
 *
 * Read from /proc/<pid>/fd, which only the process owner (or root) may read: an
 * unreadable process answers null and stays machine-wide evidence, never a guess.
 */
function listenedPort(pid, listening) {
  let fds
  try { fds = readdirSync(`/proc/${pid}/fd`) } catch { return null }
  let port = null
  for (const fd of fds) {
    let target
    try { target = readlinkSync(`/proc/${pid}/fd/${fd}`) } catch { continue }
    const held = /^socket:\[(\d+)\]$/.exec(target)
    if (held === null) continue
    const listeningPort = listening.get(Number(held[1]))
    if (listeningPort === undefined) continue
    // A server listens on one port; the lowest is reported if several are open.
    if (port === null || listeningPort < port) port = listeningPort
  }
  return port
}

/** The port a command line declared with `--port`, or null when it declared none. */
function declaredPort(args) {
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index] === '--port'
      ? Number(args[index + 1])
      : args[index].startsWith('--port=') ? Number(args[index].slice('--port='.length)) : Number.NaN
    if (Number.isInteger(value) && value > 0) return value
  }
  return null
}

/**
 * This process and its ancestors, as pids, read from /proc/<pid>/stat.
 *
 * A scan that names its own ancestry as "servers" is a scan a restart can act on against
 * the caller: the pid list travels to `kill -TERM`. The chain costs one small file per
 * ancestor and no external command.
 */
function ownProcessChain() {
  const chain = new Set([process.pid])
  let pid = process.pid
  for (let depth = 0; depth < 64; depth += 1) {
    let stat
    try { stat = readFileSync(`/proc/${pid}/stat`, 'utf8') } catch { break }
    // The command name can hold spaces and parentheses; the fields start after the last ')'.
    const parent = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1])
    if (!Number.isInteger(parent) || parent <= 1 || chain.has(parent)) break
    chain.add(parent)
    pid = parent
  }
  return chain
}

/**
 * Ask the profile port whether a server answers HTTP. Returns `{ running, detail }`.
 *
 * This is the cross-platform half of the watchdog, and it is the half that matters on
 * Windows: /proc does not exist there, so the old check answered "cannot tell" and every
 * harness replacement under a live server went ahead. Node owns the socket API on every
 * platform, so the probe costs no external tool. A refused connection answers in
 * milliseconds; the timeout only bounds a silent host.
 */
function probeProfilePort(port, timeoutMs = 1500) {
  return new Promise((done) => {
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      done(value)
    }
    const req = httpRequest(
      { host: '127.0.0.1', port, path: '/', method: 'GET', timeout: timeoutMs, headers: { connection: 'close' } },
      (res) => {
        res.resume()
        finish({ running: true, detail: `HTTP ${res.statusCode ?? 'response'}` })
      },
    )
    req.on('timeout', () => { req.destroy(); finish({ running: false, detail: `no HTTP answer within ${timeoutMs}ms` }) })
    req.on('error', (error) => finish({ running: false, detail: error.code ?? 'connection failed' }))
    req.end()
  })
}

/**
 * The live-server watchdog: the HTTP answer on the profile port on every platform, plus the
 * /proc scan as an EXTRA signal on Linux (it also names the pid, which the port cannot).
 *
 * It returns BOTH signals, deliberately separate, because the callers ask two questions:
 * `running` and `pids` are this profile's port only (a `dsh web --port <port>` process, or
 * any HTTP answer on the port), while `machine` is every `dsh web` on the machine and is
 * what the harness-replacement gate reads. `running` is the single test the JSON contract
 * and the launcher use for "this profile's port is taken".
 */
async function profileServer(port) {
  const http = await probeProfilePort(port)
  const machine = linuxWebServers()
  const pids = machine.filter((row) => row.port === port).map((row) => row.pid)
  return { port, http, pids, machine, running: http.running || pids.length > 0 }
}

/** The watchdog as the JSON contract reports it, present even when nothing answered. */
function serverView(server, port) {
  return {
    port: server?.port ?? port,
    running: server !== null,
    http: server?.http ?? { running: false, detail: 'no HTTP answer' },
    pids: server?.pids ?? [],
  }
}

/**
 * Install or repair the globally pinned harness when the machine's version
 * differs from the kit's `install.ps1`/`install.sh` pin. Both installers carry
 * the same literal, which is read here so a pin bump in the kit propagates
 * without editing this script.
 *
 * A pin bump is refused while a `dsh web` server runs: swapping the tree under
 * a live server cannot be completed by any later step of this convergence (the
 * composition it serves was fixed at boot), so doing it here would only replace
 * a machine that says "restart required" with a browser that cannot load its
 * plugins. The refusal leaves the state untouched and names the restart.
 *
 * The gate reads the MACHINE-WIDE scan (`machine`), not the port-filtered
 * `server`: a server in another home on another port keeps its old composition
 * just the same, and replacing the harness under it fails the next page load of
 * THAT server. This is the conservative half of the two signals on purpose.
 */
async function convergeHarness({ want, enabled, server, machine = [] }) {
  if (!enabled) return { action: 'skipped' }
  const have = installedHarnessVersion()
  if (have === want) return { action: 'already-current', have, want }
  if (!want) {
    warn('the kit declares no harness pin; leaving the installed harness alone')
    return { action: 'skipped', have, want }
  }
  if (server !== null || machine.length > 0) {
    const seen = machine.length > 0
      ? `dsh web is running on this machine (pid ${machine.map((row) => (row.port === null ? `${row.pid}` : `${row.pid} on port ${row.port}`)).join(', ')})`
      : `a server answers HTTP on the profile port ${server.port} (${server.http.detail})`
    warn(`harness ${have ?? 'absent'} -> ${want} not installed: ${seen}`)
    warn('  a harness replaced under a live server keeps that server\'s OLD composition while serving the NEW client bundles, so the next page load fails with "Failed to load plugins"')
    warn('  stop the web server, then re-run this convergence; the next launch installs the pin and composes the new rows')
    return { action: 'blocked', have, want, reason: 'web-server-running', port: server?.port ?? null, pids: machine.map((row) => row.pid) }
  }
  log('harness.installing', { want, have: have ?? 'absent' })
  const ok = runToolVisible('npm', ['install', '-g', '--no-audit', '--no-fund', `@deepseek-ai/dsh@${want}`])
  return { action: ok ? 'installed' : 'failed', have, want }
}


/**
 * Compare each entry of a tarball with the copy that actually landed in the
 * profile, so a stale cached install is reported instead of silently passing.
 *
 * pnpm resolves a `file:` specifier of an unchanged name and version from its
 * store, so a repacked tarball that kept its version can install old bytes; the
 * content hashes here are what turn that into a warning. Files present in the
 * tarball but absent from the install are reported too, because that is exactly
 * how the stale case shows up first.
 */
function verifyInstalledBytes({ items, home, profile }) {
  const findings = []
  const installedRoot = join(home, 'profiles', profile, 'node_modules')
  for (const item of items) {
    if (!item.package) continue
    // Extract the tarball ONCE per package. Reading each entry with its own
    // `tar -xzOf` spawned one decompression per file of every package; refreshing all
    // 29 plugins on 2026-12-14 froze `dsh web` for minutes after the install had
    // already finished, before the first plugin check came back.
    const dir = mkdtempSync(join(tmpdir(), 'dsh-kit-verify-'))
    try {
      if (run('tar', ['-xzf', item.src, '-C', dir]) === null) {
        findings.push(`${item.id}: unreadable tarball`)
        continue
      }
      const packedRoot = join(dir, 'package')
      const missing = []
      const differing = []
      for (const relativePath of listFiles(packedRoot)) {
        const installed = join(installedRoot, ...item.package.split('/'), relativePath)
        if (!existsSync(installed)) { missing.push(relativePath); continue }
        if (hashFile(join(packedRoot, relativePath)) !== hashFile(installed)) differing.push(relativePath)
      }
      if (missing.length || differing.length) {
        findings.push(`${item.id}: ${missing.length} file(s) absent, ${differing.length} differing (e.g. ${(missing[0] ?? differing[0] ?? '')})`)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
  return findings
}

/** Relative paths of every file under a directory, recursively. */
function listFiles(root, prefix = '') {
  if (!existsSync(root)) return []
  const out = []
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const relativePath = prefix === '' ? entry.name : `${prefix}/${entry.name}`
    if (entry.isDirectory()) out.push(...listFiles(join(root, entry.name), relativePath))
    else if (entry.isFile()) out.push(relativePath)
  }
  return out
}

export { convergeHarness, globalRoot, installedHarnessVersion, linuxWebServers, profileServer, serverView, verifyInstalledBytes }
