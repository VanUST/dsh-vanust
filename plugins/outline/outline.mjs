/**
 * PURPOSE
 *   A cheap table of contents for a source file: its symbols with their line ranges,
 *   signatures and first-line docstrings, WITHOUT the bodies. Reading a 2 000-line file
 *   to find one function pays the whole file on every later step; the outline pays a
 *   fraction once and names the exact range to `read`. The parsing itself is
 *   code-skeleton-mcp (tree-sitter WASM grammars, pinned by provisioning); this plugin
 *   owns the tool, the prompt section, and the degradation when that binary is absent.
 *
 * INPUTS
 *   Config (all optional):
 *     bin        code-skeleton-mcp executable, absolute or a name to look up on PATH.
 *                Default: the first `code-skeleton-mcp` on this process's PATH, which
 *                is where provisioning installs it (the npm global bin directory).
 *     timeoutMs  how long one outline call may run before it is killed. Default 10000.
 *     maxBytes   largest stdout accepted from one call, default 262144 (256 KiB). A
 *                bigger answer is the whole file read the outline was meant to avoid.
 *   Tool arguments:
 *     path       file to outline, relative to the session workspace or absolute
 *                (required).
 *     depth      nesting depth, integer 1-3, default 1.
 *     docstrings include first-line docstrings/JSDoc, default true.
 *
 * OUTPUTS
 *   One `systemPrompt` section named `outline:index`, and one tool named `outline`
 *   registered on every agent of this host - the root and all seven presets, because a
 *   file outline is not a role's speciality. The tool result is the JSON the binary
 *   printed: `{path, language, symbols:[{kind, name, line, endLine, signature,
 *   docstring}]}`. A failed call returns `{ok:false, code, message}` instead, so an
 *   empty answer can never read as a complete one. Exports `resolveOutlineBin`,
 *   `executableOnPath`, `spawnPlan`, `parseOutlineOutput`, `outlineArgv` and
 *   `buildOutlineResult` so the contract can be exercised without a running harness.
 * KEYWORDS
 *   outline, code skeleton, symbols, line ranges, read tool, code-skeleton-mcp,
 *   tools/register, system prompt, degradation, tree-sitter
 * BEHAVIOUR ON EDGE CASES
 *   - No usable binary: no tool is registered and the section says `outline unavailable`
 *     and where the plugin looked (PATH and a configured `bin`). A reload re-resolves.
 *   - A binary that is on PATH but cannot outline a JavaScript file is treated as absent:
 *     `resolveOutlineBin` probes it once with a real outline call. This CLI cannot be
 *     probed with `--version` (it implements none; an unknown first argument starts its
 *     stdio MCP server), so only a real call proves the parser works.
 *   - The CLI reports a failure on stderr and exits non-zero (`File not found`,
 *     `Unsupported file type`); the plugin reports that as `EXIT` with the reason quoted.
 *     A zero exit with empty or non-JSON stdout is still a named failure (`EMPTY_OUTPUT`,
 *     `NON_JSON`), because a broken shim's silent success must not read as an empty file.
 *   - A non-code file (markdown, YAML, JSON) has no symbols: the CLI answers
 *     "Unsupported file type" and the tool reports that, naming `read` as the alternative.
 *   - `depth` outside 1-3 is clamped, a non-numeric depth falls back to 1, and
 *     `docstrings:false` adds `--no-docstrings`.
 *   - stdout above `maxBytes` kills the child and fails the call; nothing is truncated
 *     silently, because a partial outline reads as a complete one.
 *   - A relative `path` resolves against the session workspace
 *     (`agent.session.header.cwd`), then the process directory - the same base the
 *     harness's own file tools use.
 * ACCEPTS: R-INLINE
 * PROOF: node scripts/check-inline-docs.mjs
 */


import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { isAbsolute, resolve } from 'node:path'

import { defineTool } from '@deepseek-ai/dsh-tools'

import {
  BINARY,
  DEFAULT_BIN,
  DEFAULT_MAX_BYTES,
  DEFAULT_TIMEOUT_MS,
  OutlineError,
  normalizeDepth,
  outlineArgv,
  parseOutlineOutput,
  resolveOutlineBin,
  runOutline,
} from './lib/binary.mjs'

export {
  OutlineError,
  isExecutable,
  executableOnPath,
  spawnPlan,
  resolveOutlineBin,
  outlineArgv,
  normalizeDepth,
  parseOutlineOutput,
} from './lib/binary.mjs'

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
const { presetOf, surfaceAllows, workingDir } = hostKit

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = '@cc/dsh-outline'

/** The prompt registry's section and the host's tool registry are both used. */
export const inject = ['tools', 'systemPrompt']

/** Section order used when the prompt registry allocates no central position. */
const FALLBACK_ORDER = 10155

// ── the PURPOSE block (W10-T1, amended by Y-C1) ─────────────────────────────
/**
 * The four headings of the one module-level doc block above the module entry. Symbols inside
 * carry one-line why comments instead, so the block describes the module, and an unrecognised
 * heading is ignored.
 */
export const PURPOSE_SECTIONS = ['PURPOSE', 'INPUTS', 'OUTPUTS', 'KEYWORDS']

/** How many characters of the PURPOSE line the outline carries. */
export const PURPOSE_MAX = 120

const HEADING = new RegExp('^(' + PURPOSE_SECTIONS.join('|') + ')\\s*:?\\s*(.*)$')

/**
 * The PURPOSE line and KEYWORDS of the module-level block above the module entry.
 *
 * The scan starts at the first non-blank, non-shebang line and requires a /** opening comment
 * there; a block below imports or declarations is not the module block. The block is read to
 * its closing *\/ and bodies are never touched. A file without the block returns null so its
 * outline entry is unchanged.
 *
 * @param lines - Source split into lines.
 * @returns {purpose, keywords}; purpose is null when there is no PURPOSE section, keywords is
 *   an empty array when there is no KEYWORDS section. Null when there is no module block.
 */
export function purposeFromSource(lines) {
  if (!Array.isArray(lines)) return null
  let start = 0
  while (start < lines.length && (lines[start].trim() === '' || lines[start].trim().startsWith('#!'))) start += 1
  if (!(lines[start] ?? '').trim().startsWith('/**')) return null
  let end = start
  while (end < lines.length && !(lines[end] ?? '').includes('*/')) end += 1
  if (end >= lines.length) return null
  const sections = {}
  let current = null
  for (let at = start; at <= end; at += 1) {
    const raw = (lines[at] ?? '').trim().replace(/^\/\*\*?/, '').replace(/\*\/$/, '')
    const line = raw.replace(/^\*+\s?/, '').trim()
    if (line === '') { current = null; continue }
    const heading = line.match(HEADING)
    if (heading !== null) {
      current = heading[1]
      const inline = heading[2].trim()
      if (inline !== '') sections[current] = [...(sections[current] ?? []), inline]
      continue
    }
    if (current !== null) sections[current] = [...(sections[current] ?? []), line]
  }
  const purposeText = (sections.PURPOSE ?? []).join(' ').replace(/\s+/g, ' ').trim()
  const purpose = purposeText === '' ? null : (purposeText.length > PURPOSE_MAX ? purposeText.slice(0, PURPOSE_MAX - 1).trimEnd() + '…' : purposeText)
  const keywordText = (sections.KEYWORDS ?? []).join(' ').trim()
  const keywords = keywordText === '' ? [] : keywordText.split(/\s*,\s*|\s+/).map((word) => word.trim()).filter((word) => word !== '')
  return { purpose, keywords }
}

/**
 * Attach the module-level block to the outline once: PURPOSE at every depth, KEYWORDS at
 * depth 2 and deeper only (the depth-1 outline stays the cheap table of contents). A source
 * that cannot be read, or a module without the block, leaves the outline byte-identical.
 */
function attachPurposes(outline, target, depth) {
  let text
  try { text = readFileSync(target, 'utf8') } catch { return outline }
  const block = purposeFromSource(text.split(/\r?\n/))
  if (block === null) return outline
  if (block.purpose !== null) outline.purpose = block.purpose
  if (depth >= 2 && block.keywords.length > 0) outline.keywords = block.keywords
  return outline
}

/**
 * Outline one file: resolve the path, run the binary, parse its answer.
 *
 * @param args - Tool arguments `{ path, depth, docstrings }`.
 * @param options - `{ bin, timeoutMs, maxBytes, cwd }`; `bin` is required here because
 *   registration already resolved it.
 * @returns The parsed outline.
 * @throws {OutlineError} `NO_PATH`, `NO_BIN`, or any failure from the run/parse.
 */
export async function buildOutlineResult(args, options = {}) {
  const raw = typeof args?.path === 'string' ? args.path.trim() : ''
  if (raw === '') throw new OutlineError('outline requires a non-empty `path`', 'NO_PATH')
  const bin = typeof options.bin === 'string' ? options.bin : ''
  if (bin === '') throw new OutlineError(`${BINARY} is not available`, 'NO_BIN')
  const cwd = typeof options.cwd === 'string' && options.cwd !== '' ? options.cwd : process.cwd()
  const target = isAbsolute(raw) ? raw : resolve(cwd, raw)
  const depth = normalizeDepth(args?.depth)
  const docstrings = args?.docstrings !== false
  const limits = {
    timeoutMs: positiveInteger(options.timeoutMs) ?? DEFAULT_TIMEOUT_MS,
    maxBytes: positiveInteger(options.maxBytes) ?? DEFAULT_MAX_BYTES,
  }
  const run = await runOutline(bin, outlineArgv(target, depth, docstrings), limits)
  const reason = run.stderr.trim()
  if (run.code !== 0) {
    throw new OutlineError(`${BINARY} exited ${run.code}${reason === '' ? '' : `: ${reason}`}`, 'EXIT')
  }
  try {
    return attachPurposes(parseOutlineOutput(run.stdout), target, depth)
  } catch (error) {
    if (error instanceof OutlineError && reason !== '') {
      throw new OutlineError(`${error.message}: ${reason}`, error.code)
    }
    throw error
  }
}

/** A positive integer from config, or null when the value is not one. */
function positiveInteger(value) {
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isInteger(number) && number > 0 ? number : null
}



/**
 * The prompt section: what the outline is for, how to pair it with `read`, and the
 * measured saving. When the binary is absent the section says so and where it looked.
 *
 * @param installed - `{ bin, version }` from {@link resolveOutlineBin}, or null.
 */
export function sectionText(installed) {
  if (installed === null) {
    return [
      'OUTLINE: unavailable.',
      `  The \`outline\` tool is not registered: no usable \`${BINARY}\` was found on this`,
      '  harness\'s PATH, and a configured `bin` did not answer. A binary that cannot',
      '  outline a JavaScript file counts as absent.',
      `  To enable it: \`npm install -g ${BINARY}@0.1.3\`; the tool and this notice`,
      '  change on the next reload.',
    ].join('\n')
  }
  const version = installed.version === null ? '' : ` ${installed.version}`
  return [
    'OUTLINE: a table of contents for a source file, without the body.',
    `  Parser: ${BINARY}${version} at ${installed.bin}.`,
    '  The `outline` tool returns the file\'s symbols - kind, name, line, endLine,',
    '  signature, first-line docstring - so a file you have not read can be',
    '  understood for a fraction of its size: plugins/orchestrator/orchestrator.mjs',
    '  is 83 148 B, its depth-1 outline 4 791 B (-94.2%, ~0.4 s), and the same',
    '  call twice returns the same bytes.',
    '  Languages: JavaScript, TypeScript, TSX, Python (Go gives types only, not',
    '  functions). Use it FIRST on an unfamiliar source file, then `read` only the',
    '  range of the symbol you picked (`offset`/`limit`). The bodies are never in the',
    '  outline: reading is still how you see code, and a non-code file (markdown, YAML,',
    '  JSON) - or any other language - has no symbols here, so use `read` for it.',
    '  `path` is required; `depth` is 1-3 (default 1; depth 2 on a 100 991 B file',
    '  returned 57 490 B, so go deeper only when depth 1 is too coarse);',
    '  `docstrings: false` drops the docstrings.',
  ].join('\n')
}

/**
 * Register the section and the tool.
 *
 * @param ctx - Cordis context; must expose `tools` and `systemPrompt`.
 * @param config - See the file contract.
 */
export function apply(ctx, config = {}) {
  const policy = {
    bin: typeof config.bin === 'string' ? config.bin.trim() : DEFAULT_BIN,
    timeoutMs: positiveInteger(config.timeoutMs) ?? DEFAULT_TIMEOUT_MS,
    maxBytes: positiveInteger(config.maxBytes) ?? DEFAULT_MAX_BYTES,
  }
  if (!policy.enabled) return
  const installed = resolveOutlineBin({ bin: policy.bin })

  // THE SECTION IS FOR A ROLE THAT HAS THE TOOL. It explains how to use `outline` before
  // reading a file, so a role whose allow row excludes the tool paid ~1 KB of prompt for
  // advice it could not follow. An agent-scoped section can be gated; a host one cannot.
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
    if (!surfaceAllows(agent, 'outline', ctx)) return
    try {
      const order = agent.ctx?.systemPrompt?.getSectionOrder?.('outline:index') ?? FALLBACK_ORDER
      const dispose = agent.ctx.systemPrompt.section({
        name: 'outline:index',
        order,
        // A provider, not a string: the prompt is re-assembled every request, so a reload
        // that finds the binary is visible without re-registering the plugin.
        text: () => {
          try {
            return sectionText(installed)
          } catch {
            return ''
          }
        },
      })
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

  if (installed === null) return

  const tool = defineTool({
    name: 'outline',
    description:
      `Cheap table of contents of a source file: symbols (kind, name, line range, signature, first-line docstring) without the bodies, parsed by ${BINARY} ${installed.version ?? ''}. JavaScript, TypeScript, TSX and Python; Go yields types only, without functions. Use it on a file you have not read, then read only the lines of the symbol you picked. A non-code file (or any other language) has no symbols - use read for it. Returns the JSON the parser printed.`,
    parameters: {
      path: {
        type: 'string',
        required: true,
        description: 'File to outline, relative to the workspace or absolute. A directory is not expanded by this tool.',
      },
      depth: {
        type: 'integer',
        description: 'Nesting depth 1-3 (default 1). Depth 2 on a 100 991 B file returned 57 490 B where depth 1 returned 8 924 B.',
      },
      docstrings: {
        type: 'boolean',
        description: 'Include first-line docstrings/JSDoc (default true). false omits them.',
      },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
    },
    async execute(args, exec) {
      try {
        return await buildOutlineResult(args, {
          bin: installed.bin,
          timeoutMs: policy.timeoutMs,
          maxBytes: policy.maxBytes,
          cwd: workingDir(exec?.agent),
        })
      } catch (error) {
        if (error instanceof OutlineError) return { ok: false, code: error.code, message: error.message }
        throw error
      }
    },
  })

  // Every agent whose allow row admits it gets the tool: a file outline is not a role's
  // speciality, and a child that cannot outline a file spends its context reading whole files
  // instead. The row is still the owner — a role that excludes `outline` gets neither the tool
  // nor the section above — and it is re-synced on the seat, because a preset picked after the
  // agent exists must still decide the surface.
  const toolSeats = new WeakMap()
  const syncTool = (agent, presetOverride) => {
    if (agent === null || agent === undefined) return
    const preset = (typeof presetOverride === 'string' && presetOverride !== '' ? presetOverride :  presetOf(agent, ctx) ) ?? '(none)'
    const current = toolSeats.get(agent)
    if (current !== undefined && current.preset === preset) return
    if (current !== undefined) {
      try {
        current.dispose?.()
      } catch {
        // A failing disposer must not take the session down.
      }
      toolSeats.delete(agent)
    }
    if (!surfaceAllows(agent, 'outline', ctx)) return
    try {
      const dispose = agent.ctx.tools.register(tool)
      toolSeats.set(agent, { preset, dispose })
    } catch {
      // A duplicate registration would throw; leaving the tool out is the safe failure.
    }
  }
  ctx.on('agent/created', ({ agent }) => syncTool(agent))
  ctx.on('agent/pre-step', (payload, next) => {
    syncTool(payload?.agent)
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
      syncTool(live, event?.data?.agentPreset)
    })
  } catch {
    // A root without the session feed still re-syncs at pre-step.
  }
}
