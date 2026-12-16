import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, isAbsolute, join } from 'node:path'

import { rowIdFor } from './row.mjs'

/** Bridge package name; the row's `name` field must resolve to this. */
const BRIDGE_PACKAGE = '@deepseek-ai/dsh-mcp-client'

/** `serverName` grammar the bridge enforces; checked here so the spec fails first. */
const SERVER_NAME = /^[A-Za-z0-9_-]{1,32}$/

/**
 * Resolve the deployment's harness home directory.
 *
 * Deliberately self-contained rather than importing a harness path helper: a plugin
 * installed into a profile must resolve its dependencies through that profile, and a peer
 * package that pnpm does not hoist would fail at import time.
 *
 * @returns Absolute path to the harness home.
 */
export function resolveHome() {
  if (process.env.DSH_HOME) return process.env.DSH_HOME
  const conventional = join(homedir(), '.dsh')
  if (existsSync(conventional)) return conventional
  return join(homedir(), '.npm', 'dsh')
}

/**
 * Read and validate the canonical server list.
 *
 * @param options - { specPath?, home? }. `specPath` wins; otherwise `mcp-servers.json`
 *   inside the harness home.
 * @returns `{ ok, specPath, version, servers, errors }`. `servers` is always an array and
 *   is empty when `ok` is false. Never throws: an unreadable or malformed spec is a
 *   reported result, because the caller is a prompt assembly.
 */
export function readSpec(options = {}) {
  const home = options.home ?? resolveHome()
  const specPath = options.specPath ?? join(home, 'mcp-servers.json')
  const errors = []
  if (!existsSync(specPath)) {
    return { ok: false, specPath, version: null, servers: [], errors: [`spec not found: ${specPath}`] }
  }
  let raw
  try {
    raw = readFileSync(specPath, 'utf8').replace(/^\uFEFF/, '')
  } catch (error) {
    return { ok: false, specPath, version: null, servers: [], errors: [`spec unreadable: ${error.message}`] }
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    return { ok: false, specPath, version: null, servers: [], errors: [`spec is not valid JSON: ${error.message}`] }
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, specPath, version: null, servers: [], errors: ['spec must be a JSON object'] }
  }
  if (!Array.isArray(parsed.servers)) {
    return { ok: false, specPath, version: parsed.version ?? null, servers: [], errors: ['spec has no `servers` array'] }
  }
  const servers = []
  const seen = new Map()
  for (const [index, entry] of parsed.servers.entries()) {
    const at = `servers[${index}]`
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      errors.push(`${at}: expected an object`)
      continue
    }
    if (typeof entry.id !== 'string' || entry.id.trim() === '') {
      errors.push(`${at}: \`id\` must be a non-empty string`)
      continue
    }
    if (typeof entry.serverName !== 'string' || !SERVER_NAME.test(entry.serverName)) {
      errors.push(`${at} (${entry.id}): \`serverName\` must match ${SERVER_NAME}`)
      continue
    }
    const previous = seen.get(entry.serverName)
    if (previous) {
      errors.push(`${at} (${entry.id}): \`serverName\` "${entry.serverName}" is already used by "${previous}"`)
      continue
    }
    seen.set(entry.serverName, entry.id)
    if (entry.enabled === false) continue
    if (entry.transport !== 'stdio') {
      // Only stdio is implemented because only stdio is in use. Refusing an unhandled
      // transport is honest; silently emitting a streamable-http row with command fields
      // would be rejected by the bridge with a message about the wrong field.
      errors.push(`${at} (${entry.id}): transport "${entry.transport}" is not supported by this plugin (only "stdio")`)
      continue
    }
    // The launcher, stated rather than inferred. `uvx` is the default so a spec written
    // before this field existed keeps working; `npx` runs an npm package; `binary` runs an
    // executable the deployment provisioned (a release archive or `uv tool install`). A
    // runner this plugin does not implement is REFUSED rather than guessed at: a row whose
    // command is wrong fails at boot in the loader, a worse place to find out.
    const runner = entry.runner === undefined ? 'uvx' : entry.runner
    if (runner !== 'uvx' && runner !== 'npx' && runner !== 'binary') {
      errors.push(`${at} (${entry.id}): \`runner\` must be "uvx", "npx" or "binary" (got ${JSON.stringify(entry.runner)})`)
      continue
    }
    // A package-manager runner needs the distribution it runs; a binary runner needs the
    // executable name instead. Demanding `package` from a binary server would put a
    // meaningless field in the spec, and not demanding it from a uvx server would emit a row
    // whose command is uvx with nothing to run - a boot failure in the loader.
    if (runner === 'binary') {
      if (typeof entry.binary !== 'string' || entry.binary.trim() === '') {
        errors.push(`${at} (${entry.id}): \`binary\` must be a non-empty string for runner "binary"`)
        continue
      }
    } else if (typeof entry.package !== 'string' || entry.package.trim() === '') {
      errors.push(`${at} (${entry.id}): \`package\` must be a non-empty string`)
      continue
    }
    servers.push({ ...entry, runner, args: Array.isArray(entry.args) ? entry.args : [] })
  }
  return { ok: errors.length === 0, specPath, version: parsed.version ?? null, servers, errors }
}

/**
 * Locate `uvx` on this machine.
 *
 * Resolution order: the server's own environment override, the spec's candidate paths with
 * `<workspace>` expanded, the standard per-user install locations, then `PATH`. The order
 * matters in one specific way — an explicit override beats everything, so a machine that
 * keeps uv somewhere unusual can say so without editing the spec.
 *
 * The standard locations are searched because `<workspace>` is the PROJECT that happens to
 * be open, and a launcher provisioned once per user is not a property of any one project.
 * Measured: resolving only `<workspace>` made the launcher invisible whenever the sync ran
 * from anywhere but the project root, which is the normal case when the kit is what invokes
 * it.
 *
 * @param options - { server, workspace, env?, home? }. `workspace` expands `<workspace>`;
 *   absent, those candidates are skipped. `home` locates the per-user install directory and
 *   defaults to the real home.
 * @returns Absolute path to the uvx executable, or null when it is not installed. A null
 *   return is a normal state, not an error.
 */
export function resolveUvx(options = {}) {
  const server = options.server ?? {}
  const env = options.env ?? process.env
  const workspace = options.workspace ?? null
  const home = options.home ?? homedir()
  const override = typeof server.uvxEnv === 'string' ? env[server.uvxEnv] : null
  if (typeof override === 'string' && override.trim() !== '' && existsSync(override)) return override
  const exeNames = process.platform === 'win32' ? ['.exe', ''] : ['']
  const explicit = Array.isArray(server.uvxCandidates) ? server.uvxCandidates : []
  for (const candidate of explicit) {
    if (typeof candidate !== 'string' || candidate.trim() === '') continue
    const usesWorkspace = candidate.includes('<workspace>')
    if (usesWorkspace && !workspace) continue
    // `join`, not string concatenation: the spec writes candidates with forward slashes so
    // one spec serves every platform, and appending the executable suffix to a
    // slash-separated path would yield a MIXED-separator path (a drive-letter prefix
    // followed by forward slashes). Windows tolerates that form, and no other tool that
    // reads this path back can be relied on to — so it is not produced here.
    const expanded = usesWorkspace ? join(workspace, ...candidate.split('<workspace>').pop().split('/').filter(Boolean)) : candidate
    if (!isAbsolute(expanded)) continue
    for (const ext of exeNames) {
      const path = `${expanded}${ext}`
      if (existsSync(path)) return path
    }
  }
  // The per-user locations the standalone installer and `pip install uv` use, then PATH.
  const standardDirs = [join(home, '.local', 'bin'), join(home, '.cargo', 'bin')]
  const pathVar = env.PATH ?? env.Path ?? ''
  for (const dir of [...standardDirs, ...pathVar.split(delimiter)]) {
    if (typeof dir !== 'string' || dir.trim() === '') continue
    for (const ext of exeNames) {
      const path = join(dir, `uvx${ext}`)
      if (existsSync(path)) return path
    }
  }
  return null
}

/**
 * Locate `npx` for a server launched from an npm package.
 *
 * Different from {@link resolveUvx} on purpose: `npx` ships with the Node the harness itself
 * runs on, so the first candidate is the one beside `process.execPath` rather than a set of
 * per-user install locations. An explicit `NPX_BIN` still wins, and when nothing is found on
 * disk the bare name `npx` is returned, because the operating system resolves it from PATH at
 * spawn time - the sync cannot verify that path, and refusing the row over it would break the
 * ordinary case of a Node installed by a package manager.
 *
 * @param options - { env? }. `NPX_BIN` overrides everything.
 * @returns An absolute path when one was found on disk, else `"npx"`.
 */
export function resolveNpx(options = {}) {
  const env = options.env ?? process.env
  const override = env?.NPX_BIN
  if (typeof override === 'string' && override.trim() !== '') return override
  // Deliberately NOT wrapped in a catch. The first version was, and it swallowed a
  // ReferenceError from a missing `dirname` import: the function returned the plausible
  // fallback "npx" while the code was broken, so nothing failed and nothing was logged.
  // Neither expression here can throw in a Node process, so there is nothing to tolerate.
  const beside = join(dirname(process.execPath), process.platform === 'win32' ? 'npx.cmd' : 'npx')
  if (existsSync(beside)) return beside
  return 'npx'
}

/**
 * Locate a provisioned executable for a `binary` server.
 *
 * PURPOSE
 *   A release binary and a `uv tool install` console script are not package-manager
 *   launches: there is no uvx/npx in front of them, so the row needs the executable's own
 *   absolute path. Resolution mirrors {@link resolveUvx} (override, explicit candidates,
 *   per-user bin dirs, PATH) so a machine that installs into an unusual prefix says so once,
 *   in the spec, rather than in every row.
 *
 * INPUTS
 *   options.server  - a server from {@link readSpec}, with `binary` non-empty.
 *   options.workspace - expands `<workspace>` in `binaryCandidates`; absent means skip those.
 *   options.env, options.home - process environment and home directory (overridable for tests
 *     and for a second install tree).
 * OUTPUTS
 *   Absolute path to the executable, or null when it is not installed. Null is a reported
 *   state, not an error: the sync names the server and skips it.
 * KEYWORDS
 *   binary runner, release asset, uv tool, PATH, launcher resolution
 */
export function resolveBinary(options = {}) {
  const server = options.server ?? {}
  const env = options.env ?? process.env
  const workspace = options.workspace ?? null
  const home = options.home ?? homedir()
  // The sync and the harness run on the same interpreter, and `node` is not guaranteed to be
  // a PATH entry a provisioned profile inherits (nvm and Homebrew both rewrite PATH), so a
  // server declared as `binary: "node"` resolves to the interpreter running this code.
  if (server.binary === 'node') return process.execPath
  const overrideName = typeof server.binaryEnv === 'string' ? server.binaryEnv : null
  const override = overrideName === null ? null : env[overrideName]
  if (typeof override === 'string' && override.trim() !== '' && existsSync(override)) return override
  const exeNames = process.platform === 'win32' ? ['.exe', ''] : ['']
  const name = server.binary
  const explicit = Array.isArray(server.binaryCandidates) ? server.binaryCandidates : []
  for (const candidate of explicit) {
    if (typeof candidate !== 'string' || candidate.trim() === '') continue
    const usesWorkspace = candidate.includes('<workspace>')
    if (usesWorkspace && !workspace) continue
    const expanded = usesWorkspace ? join(workspace, ...candidate.split('<workspace>').pop().split('/').filter(Boolean)) : candidate
    if (!isAbsolute(expanded)) continue
    for (const ext of exeNames) {
      const path = `${expanded}${ext}`
      if (existsSync(path)) return path
    }
  }
  const standardDirs = [join(home, '.local', 'bin'), join(home, '.cargo', 'bin')]
  const pathVar = env.PATH ?? env.Path ?? ''
  for (const dir of [...standardDirs, ...pathVar.split(delimiter)]) {
    if (typeof dir !== 'string' || dir.trim() === '') continue
    for (const ext of exeNames) {
      const path = join(dir, `${name}${ext}`)
      if (existsSync(path)) return path
    }
  }
  return null
}

/**
 * Expand the two placeholders a portable server spec may use in `args` or `env`.
 *
 * `<kit>` is the checkout that owns the spec (its shipped helper files live there), and
 * `<project>` is the repository the server works on. They are expanded when the ROW is
 * written, not when the spec is authored, because both paths are properties of the machine
 * running the sync - the one thing a spec must not carry.
 *
 * @param value - a string from the spec.
 * @param paths - `{ kitDir, projectDir }`, either possibly null.
 * @returns The expanded string; a placeholder with no path is a refused row, not a literal.
 */
export function expandPathTokens(value, paths = {}) {
  let result = value
  if (result.includes('<kit>')) {
    if (typeof paths.kitDir !== 'string' || paths.kitDir.trim() === '') {
      throw new Error(`spec uses <kit> but no kit directory was supplied: ${value}`)
    }
    result = result.replaceAll('<kit>', paths.kitDir)
  }
  if (result.includes('<project>')) {
    if (typeof paths.projectDir !== 'string' || paths.projectDir.trim() === '') {
      throw new Error(`spec uses <project> but no project directory was supplied: ${value}`)
    }
    result = result.replaceAll('<project>', paths.projectDir)
  }
  return result
}

/**
 * Build the bridge's `config` object for one server.
 *
 * The shape is the one the shipped bridge's own type declares - `transport`, `serverName`,
 * `command`, `args`, `cwd`, `env`, `toolCallTimeoutMs`, `failOnStartupError` - and the
 * spec contributes every value that varies. `command` is an absolute path because the
 * bridge passes it to a spawn without shell interpolation, so a bare `uvx` would depend on
 * the child's PATH rather than on the path this function just proved exists.
 *
 * @param options - `{ server, uvx, npx, binary, projectDir?, kitDir? }`. The launcher for
 *   the server's own `runner` is required; the others are ignored.
 * @returns The config object. `cwd` is omitted when no project directory is known, rather
 *   than set to a guess, because a wrong working directory is worse than none.
 */
export function buildConfig(options = {}) {
  const { server, uvx, npx, binary, projectDir, kitDir } = options
  const runner = server?.runner ?? 'uvx'
  // Which launcher this row needs is the server's own declaration; requiring the other one
  // is how a correct npm server would be refused for a launcher it never uses.
  const launcher = runner === 'npx' ? npx : runner === 'binary' ? binary : uvx
  if (typeof launcher !== 'string' || launcher.trim() === '') {
    // Callers must resolve the launcher first: a row whose `command` is undefined renders as
    // an absent field and the bridge would fail at load with a message about a missing
    // command rather than about the missing launcher, which is where the real fault is.
    throw new Error(`buildConfig: a resolved ${runner === 'binary' ? 'binary' : runner === 'npx' ? 'npx' : 'uvx'} path is required for server "${server?.id ?? '?'}"`)
  }
  const paths = { kitDir, projectDir }
  const args = (server.args ?? []).map((arg) => (typeof arg === 'string' ? expandPathTokens(arg, paths) : arg))
  // The provider-specific flags are DECLARED in the spec, not inferred from a boolean:
  // `--disable-telemetry` is a Godot AI flag, and pushing it at an npm server that does not
  // know it makes that server refuse to start over an unknown option.
  if (server.telemetry === false && typeof server.telemetryFlag === 'string' && !args.includes(server.telemetryFlag)) {
    args.push(server.telemetryFlag)
  }
  const domains = Array.isArray(server.excludeDomains) ? server.excludeDomains.filter((d) => typeof d === 'string' && d !== '') : []
  if (domains.length > 0 && typeof server.domainsFlag === 'string' && !args.includes(server.domainsFlag)) {
    args.push(server.domainsFlag, domains.join(','))
  }
  const env = {}
  for (const [key, value] of Object.entries(server.env ?? {})) {
    if (typeof value === 'string') env[key] = expandPathTokens(value, paths)
  }
  if (typeof server.projectEnv === 'string' && server.projectEnv !== '' && projectDir) {
    env[server.projectEnv] = projectDir
  }
  // `npx -y <package>`: `-y` answers the install prompt that would otherwise wait for a
  // terminal this process does not have. The package is pinned in the spec, so the bytes
  // that run are the bytes that were reviewed.
  const config = {
    transport: 'stdio',
    serverName: server.serverName,
    command: launcher,
    args: runner === 'npx' ? ['-y', ...(typeof server.package === 'string' ? [server.package] : []), ...args] : args,
  }
  if (projectDir) config.cwd = projectDir
  if (Object.keys(env).length > 0) config.env = env
  if (Number.isFinite(server.toolCallTimeoutMs)) config.toolCallTimeoutMs = server.toolCallTimeoutMs
  if (typeof server.failOnStartupError === 'boolean') config.failOnStartupError = server.failOnStartupError
  return config
}

/**
 * Build the patch-layer row that mounts the bridge for one server.
 *
 * @param options - as `buildConfig`.
 * @returns `{ id, name, config }`, ready to be the single element of an `insert` list. The
 *   `id` is derived from the server's id under {@link ROW_ID_PREFIX}, so a re-sync replaces
 *   its own row and no other, and a server id can never spell an authored plugin's entry id.
 */
export function buildRow(options = {}) {
  return { id: rowIdFor(options.server), name: BRIDGE_PACKAGE, config: buildConfig(options) }
}

/**
 * Render a patch-layer document containing exactly the given rows.
 *
 * JSON is emitted rather than hand-written YAML because JSON is a subset of YAML 1.2 as
 * the loader's parser accepts it, and because a serializer cannot emit the indentation
 * mistakes a string-concatenating writer can. The result is a top-level array, which the
 * harness requires: its patch parser rejects a non-array file at boot.
 *
 * @param options - { rows }.
 * @returns The document text, newline-terminated.
 */
export function renderPatch(options = {}) {
  const rows = Array.isArray(options.rows) ? options.rows : []
  return `${JSON.stringify([{ insert: rows }], null, 2)}\n`
}

/**
 * The `mcp__<serverName>__` namespaces this spec declares.
 *
 * @param spec - a result from `readSpec`.
 * @returns Array of namespace strings, empty when the spec is unusable.
 */
export function serverNames(spec) {
  return (spec?.servers ?? []).map((server) => `mcp__${server.serverName}__`)
}

/**
 * Render the status section contributed to the system prompt.
 *
 * Kept to a few lines on purpose: the section is re-evaluated on every assembly, and a
 * long report about a toolchain would cost more context than the tools it describes.
 *
 * @param spec - a result from `readSpec`.
 * @param uvx - resolved uvx path or null.
 * @returns The section text; empty when the spec declares no enabled server and is valid.
 */
export function statusText(spec, uvxByServer) {
  if (!spec.ok && spec.servers.length === 0) {
    const reason = spec.errors.length > 0 ? spec.errors[0] : 'unusable'
    return [
      'MCP SERVERS: the deployment server list could not be read, so no MCP tools are loaded.',
      `  spec: ${spec.specPath}`,
      `  reason: ${reason}`,
      '  fix: run `node <kit>/scripts/kit-update.mjs --apply`, then restart dsh.',
    ].join('\n')
  }
  if (spec.servers.length === 0) return ''
  const lines = ['MCP SERVERS declared by this deployment:']
  let anyMissing = false
  for (const server of spec.servers) {
    const uvx = uvxByServer.get(server.id) ?? null
    if (!uvx) anyMissing = true
    const state = uvx ? 'launcher found' : 'LAUNCHER MISSING'
    lines.push(`  - ${server.serverName} (tools appear as mcp__${server.serverName}__*) — ${server.description ?? ''} [${state}]`.trim())
  }
  if (anyMissing) {
    lines.push('  A missing launcher means those servers cannot start and their tools are absent;')
    lines.push('  the rest of the harness is unaffected because failOnStartupError is false.')
    lines.push('  fix: node <kit>/scripts/provision-godot.mjs --mode apply   # engine, uvx and addon')
  }
  return lines.join('\n')
}

