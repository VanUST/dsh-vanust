import { familyOf } from './policy.mjs'

/**
 * The PTC executor's generated SDK section, shadowed per agent.
 *
 * The 2026-11-27 measurement: one backend session carried 156,600 B of system prompt in
 * `## Writing code for run_code` — the TypeScript declaration of every visible tool,
 * `mcp__godot__*` and `mcp__playwright__*` included. It is re-sent every step, and a role
 * uses a handful of those tools per task. The declarations are not the contract: the
 * registry is. So the agent keeps a short header (what `run_code` is, which modules exist,
 * how to ask) and fetches the exact declaration on demand with `sdk_api`.
 *
 * WHY HERE, AND NOT IN THE PTC PLUGIN: the section is owned by
 * `PtcExecutor.renderSdk()` in `@deepseek-ai/dsh-tool-executor-ptc`; that package is
 * installed, not vendored by this kit. A scoped prompt section shadows an ancestor section
 * with the same name (`SystemPrompt.section()`), and the preset's plugins are mounted as a
 * parent scope of the agent scope (`dsh-agent-preset-registry` `bindScopeParent`), so a
 * section registered on `agent.ctx` shadows the preset's `tools:sdk` without touching the
 * executor or its tool semantics.
 */
export const SDK_SECTION = 'tools:sdk'
export const SDK_TOOL = 'sdk_api'

/** Label one tool with the module name the prompt header lists (a trailing `_` reads badly). */
export function moduleOf(name) {
  return familyOf(name).replace(/_{1,2}$/, '')
}

/** Does a tool belong to the module the agent asked for? */
export function inModule(name, module) {
  return name === module
    || name.startsWith(module)
    || name.startsWith(`mcp__${module}__`)
    || familyOf(name).startsWith(module)
}

/** The MCP server a tool belongs to (`mcp__godot__scene_open` → `godot`), or null. */
export function mcpServerOf(name) {
  if (typeof name !== 'string' || !name.startsWith('mcp__')) return null
  const parts = name.split('__')
  return parts.length >= 3 && parts[1] !== '' ? parts[1] : null
}

/**
 * The hard ceiling on one `sdk_api` reply.
 *
 * MEASURED 2026-11-27: the generated declarations of one backend session were 37,820 B for 27
 * visible tools (~1.4 KB per tool), and a session that also carried `mcp__godot__*` and
 * `mcp__playwright__*` reached 156,600 B of system prompt. One module or one MCP server is the
 * unit of work; two of them are not. 64,000 B admits one server of 30 tools at ~2 KB each and
 * refuses every combination (two servers measured 92 KB on a synthetic set of the same shape),
 * so one reply fits one step's context and "give me everything" cannot exist even as a side
 * effect of a long name list.
 */
export const SDK_REPLY_LIMIT = 64_000

/**
 * The short section that replaces the generated SDK.
 *
 * It MUST stay sufficient: the agent has to learn that `run_code` exists, which modules it
 * can reach, and how to ask for their API — otherwise it writes programs against names it
 * has not seen and the saving becomes blindness.
 */
export function sdkHeader(definitions = []) {
  const modules = new Map()
  const servers = new Map()
  for (const definition of definitions) {
    const name = definition?.name
    if (typeof name !== 'string' || name === '') continue
    const server = mcpServerOf(name)
    if (server !== null) {
      servers.set(server, (servers.get(server) ?? 0) + 1)
      continue
    }
    const module = moduleOf(name)
    modules.set(module, (modules.get(module) ?? 0) + 1)
  }
  const list = (groups) => [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([label, count]) => `${label} (${count})`)
    .join(', ')
  const serverLine = servers.size > 0
    ? `\nMCP servers visible in this session (tool count in parentheses): ${list(servers)}`
    : ''
  return `## Programming: \`run_code\`

\`run_code\` is the only tool you can call directly; a top-level call naming any other tool fails. Inside a program every visible tool is bound as \`tools.<name>(args)\`. The SDK declarations are NOT printed here — ask for them.

Modules visible in this session (tool count in parentheses): ${list(modules) || '(none)'}${serverLine}

Before using tools ask once for the exact API of the group you need. Reuse it until visibility changes or declarations leave context. Request one module, one MCP server or a few names (reply limit: ${SDK_REPLY_LIMIT} B):
- \`await tools.sdk_api({ module: 'task' })\` — one module above;
- \`await tools.sdk_api({ server: 'godot' })\` — one MCP server above;
- \`await tools.sdk_api({ names: ['read', 'grep'] })\` — named tools.
The reply is the real \`ToolArgsMap\`/\`ToolOutputMap\` declaration. Call only declared names. Await each call with JSON arguments; a failure rejects with \`ToolCallError\` (\`toolName\`, message). Run independent reads together; sequence dependent calls. Only return or print relevant results.
`
}
