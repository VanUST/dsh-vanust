/**
 * PURPOSE
 *   Make a declarative MCP-server list a property of the DEPLOYMENT rather than of one *   machine, and be the one module that knows how a server entry becomes a loaded row.
 *
 *   The harness already ships an MCP client bridge *   (`@deepseek-ai/dsh-mcp-client`), so nothing here speaks the MCP protocol. What the *   bridge does not do is any of the three things this plugin exists for. It does not
 *   know where `uvx` is on this machine, and the Godot AI bridge cannot be launched
 *   without it. It does not know where the Godot project is, which the bridge needs as a
 *   working directory. And it does not offer a canonical, versioned server list, so a
 *   machine configured through a UI is configured for that machine only and a second
 *   machine starts from nothing.
 *
 *   The division of labour is therefore: this module owns the SPEC and the ROW, and the
 *   shipped bridge owns the connection. The row is materialized into the harness HOME
 *   patch layer by `scripts/dsh-mcp-sync.mjs`, which imports the functions below so that
 *   the spec format and the row shape cannot drift between the reader and the writer.
 *
 *   WHY THE ROW IS WRITTEN AND REPARSED RATHER THAN MOUNTED HERE. Mounting the bridge
 *   from this plugin's `apply()` would make the harness's own loader asynchronous and
 *   give this module ownership of the bridge's connection lifecycle, disposal and
 *   hot-swap semantics - all of which the loader already implements correctly from a
 *   declarative row. Writing a row and letting the loader read it at boot keeps one
 *   implementation of that lifecycle, at the cost of needing a restart for a new server
 *   to appear.
 *
 * INPUTS
 *   Config (optional, all fields optional):
 *     specPath      - absolute path to the canonical server list. Default
 *                     `$DSH_HOME/mcp-servers.json`, where the kit projects the spec.
 *     showStatus    - whether to contribute a system-prompt section reporting the
 *                     configured MCP servers. Default true.
 *     workspacePath - absolute path used to expand `<workspace>` in the spec, for callers
 *                     that materialize a row. When absent the process working directory
 *                     is used, which is the session workspace for a normal session.
 *   Environment: `DSH_HOME` locates the harness home when set; otherwise the conventional
 *   `~/.dsh` when it exists, then the legacy `~/.npm/dsh`.
 *
 *   Spec fields per server, beyond `id`/`serverName`/`transport`:
 *     runner         - `uvx` (default), `npx`, or `binary`. Which launcher the row needs,
 *                      declared rather than inferred, so an npm server is never refused for a
 *                      uvx it does not use, a provisioned release binary is not mistaken for a
 *                      package, and vice versa.
 *     package        - the distribution to run: a Python requirement (`godot-ai==4.2.3`)
 *                      for uvx, or a pinned npm package (`@playwright/mcp@0.0.79`) for npx.
 *                      Pinned in both cases, because an unpinned server can change under a
 *                      running deployment.
 *     binary         - the executable name for `runner: "binary"` (`serena`, `octocode`).
 *                      Resolved to an absolute path by `resolveBinary` at sync time, because
 *                      the bridge spawns `command` without a shell.
 *     args           - extra arguments for the server itself. For an npx server the runner
 *                      supplies `-y <package>` ahead of these. `<kit>` (the checkout that owns
 *                      the spec) and `<project>` (the row's cwd) are expanded when the row is
 *                      written, so a spec never carries a machine path.
 *     telemetryFlag / domainsFlag - the flags THIS provider understands. `telemetry: false`
 *                      appends `telemetryFlag` only when the field is present, because a
 *                      flag a server does not know makes it refuse to start.
 *
 * OUTPUTS
 *   `apply(ctx)` registers at most one system-prompt section and returns no value. It
 *   never throws: a missing, empty or malformed spec contributes a section that says so,
 *   because a boot failure over an optional MCP server is a worse outcome than a
 *   deployment without one.
 *
 *   Exports, used by `scripts/dsh-mcp-sync.mjs` and by the deploy checks:
 *     readSpec({specPath})            -> { ok, specPath, version, servers, errors }
 *     resolveUvx({server, workspace}) -> absolute uvx path, or null
 *     resolveNpx({env})               -> the npx beside the running interpreter, or `npx`
 *     resolveBinary({server})         -> absolute executable path for a `binary` server, or null
 *     expandPathTokens(value, {kitDir, projectDir}) -> `<kit>`/`<project>` expanded, or throw
 *     buildConfig({server, uvx, npx, binary, projectDir, kitDir}) -> the bridge's `config` object
 *     buildRow({...})                 -> { id, name, config }
 *     rowIdFor({id})                  -> `mcp-client-<id>`, the loader id a row carries
 *     legacyRowIdFor({id})            -> `<id>`, the spelling written before ROW_ID_PREFIX
 *     rowIdsFor({servers})            -> { current, accepted }, the ids a layer may carry
 *     renderPatch({row})              -> textual YAML (JSON, which YAML accepts)
 *     serverNames({spec})             -> the `mcp__<serverName>__` namespaces declared
 *
 * KEYWORDS
 *   mcp, model context protocol, dsh-mcp-client, godot, godot-ai, uvx, deployment kit,
 *   transferable configuration, server spec, patch layer
 *
 * BEHAVIOUR ON EDGE CASES
 *   - Spec absent or unreadable: `readSpec` returns ok:false with the path and reason;
 *     `apply` reports it in the prompt section and continues.
 *   - Spec valid JSON but not the expected shape (no `servers` array): ok:false, and the
 *     reason names the missing field rather than silently treating the list as empty.
 *   - A server with `enabled: false`: omitted from the row and from the status section,
 *     so disabling a server in the spec is a supported operation and not a deletion.
 *   - A server whose `serverName` does not match `[A-Za-z0-9_-]{1,32}`: rejected with the
 *     field named, because an invalid namespace would make the bridge fail at load with a
 *     less specific message.
 *   - Two servers sharing a `serverName`: rejected together, because the bridge would fail
 *     the second one at load and the spec should say why first.
 *   - `uvx` not found on this machine: `resolveUvx` returns null. This is a normal state
 *     and not an error - a machine without uv loses the Godot tools and keeps everything
 *     else, which is why `failOnStartupError` is false in the spec.
 *   - No Godot project directory: the row is still emitted with no `cwd`, because the
 *     project directory is a convenience for the bridge and not a launch prerequisite.
 *   - A generated row id that equals an AUTHORED entry id: reported by the gate that ships the
 *     kit, because one composition has one loader-id namespace and the harness fails the whole
 *     tree on a duplicate (`duplicate loader entry id`) - the boot failure that made every row
 *     id carry a prefix. `check-portability.mjs` fails when a patch spells one.
 * ACCEPTS: NONE
 * PROOF: none
 */


import { createRequire } from 'node:module'

// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
const { presetOf, surfaceAllows } = hostKit

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'godot-mcp'

/**
 * The prompt registry this plugin contributes status to. `systemPrompt` is the only
 * required service; anything else is reached opportunistically so that a composition
 * without it still gets the status section rather than failing to boot.
 */
export const inject = ['systemPrompt']

/** Section order used when the prompt registry allocates no central position. */
const FALLBACK_ORDER = 10150

import { readSpec, resolveUvx, statusText } from './lib/spec.mjs'

export {
  resolveHome,
  readSpec,
  resolveUvx,
  resolveNpx,
  resolveBinary,
  expandPathTokens,
  buildConfig,
  buildRow,
  renderPatch,
  serverNames,
} from './lib/spec.mjs'
export {
  ROW_ID_PREFIX,
  rowIdFor,
  legacyRowIdFor,
  rowIdsFor,
} from './lib/row.mjs'

/**
 * Install the status section and return.
 *
 * @param ctx - Cordis context; must expose `systemPrompt`.
 * @param config - see the file contract.
 * @returns Nothing; the registration is made through `ctx.effect`, which Cordis disposes
 *   on unload so a reload replaces the section instead of colliding with it.
 */
export function apply(ctx, config = {}) {
  const specPath = config.specPath
  const workspace = config.workspacePath ?? process.cwd()
  const showStatus = config.showStatus !== false
  if (!showStatus) return
  // THE SECTION IS FOR A ROLE THAT HAS AN MCP FAMILY. It is the status of the declared MCP
  // servers (and the fix when a launcher is missing), so a role whose allow row excludes both
  // families paid ~640 B of prompt for a toolchain it cannot call — the architect, docs and
  // research roles do exactly that. Gating needs an agent-scoped section: a host one lands in
  // every system prompt regardless of the preset.
  // A SEAT PICKED ON A BLANK SESSION ARRIVES AFTER THE AGENT EXISTS, so the section follows the
  // seat: re-synced on `agent-preset/selected` and again at pre-step, the last point before the
  // first request header is derived.
  const sections = new WeakMap()
  const syncSection = (agent, presetOverride) => {
    if (agent === null || agent === undefined) return
    const preset = (typeof presetOverride === 'string' && presetOverride !== '' ? presetOverride :  presetOf(agent, ctx) ) ?? '(none)'
    const current = sections.get(agent)
    if (current !== undefined && current.preset === preset) return
    if (current !== undefined) {
      try {
        current.dispose?.()
      } catch {
        // A failing disposer must not take the session down.
      }
      sections.delete(agent)
    }
    if (!surfaceAllows(agent, 'mcp__godot__*', ctx) && !surfaceAllows(agent, 'mcp__playwright__*', ctx)) return
    try {
      const dispose = installSection(ctx, { agent, specPath, workspace })
      sections.set(agent, { preset, dispose })
    } catch {
      // A prompt registry that refuses the section must not break the session.
    }
  }
  ctx.on('agent/created', ({ agent }) => syncSection(agent))
  ctx.on('agent/pre-step', (payload, next) => {
    syncSection(payload?.agent)
    return next()
  }, { prepend: true })
  try {
    ctx.root?.on?.('session/event', (session, event) => {
      if (event?.type !== 'agent-preset/selected') return
      let live
      try {
        live = ctx.get?.('agents')?.get?.(session?.id)
      } catch {
        live = undefined
      }
      syncSection(live, event?.data?.agentPreset)
    })
  } catch {
    // A root without the session feed still re-syncs at pre-step.
  }
}



/**
 * Register the status section on one agent's scoped prompt registry.
 *
 * @param ctx - Cordis context (unused fallback when the agent has no registry).
 * @param options.agent - Agent receiving the section.
 * @param options.specPath - Declarative server list.
 * @param options.workspace - Workspace root used to resolve the launcher.
 */
function installSection(ctx, { agent, specPath, workspace }) {
  const registry = agent?.ctx?.systemPrompt ?? ctx?.systemPrompt
  const order = registry?.getSectionOrder?.('godot:mcp') ?? FALLBACK_ORDER
  return registry.section({
      name: 'godot:mcp',
      order,
      // A provider, not a string: the spec is re-read on every assembly, so editing the
      // projected list is visible on the next request without a restart. The ROW is not
      // re-read that way - a new server still needs the restart the loader requires.
      text: () => {
        try {
          const spec = readSpec({ specPath })
          const uvxByServer = new Map()
          for (const server of spec.servers) {
            uvxByServer.set(server.id, resolveUvx({ server, workspace }))
          }
          const text = statusText(spec, uvxByServer)
          if (spec.errors.length > 0) {
            process.stderr.write(`godot-mcp: ${spec.errors.join('; ')}\n`)
          }
          return text
        } catch (error) {
          // Never throw from an assembly: a missing status section is a smaller failure
          // than an unbuildable prompt.
          process.stderr.write(`godot-mcp: status failed: ${error.message}\n`)
          return ''
        }
      },
  })
}
