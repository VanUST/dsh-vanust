/**
 * PURPOSE
 *   Compress oversized shell output at the only seam DSH leaves open. Upstream's
 *   Claude Code hook rewrites the COMMAND (`git status` -> `rtk git status`), but
 *   this harness's `tools/pre-execute` explicitly cannot rewrite arguments. What a
 *   post-execute policy CAN do is replace the model-facing projection, and
 *   `rtk pipe -f <filter>` reads stdin and prints filtered text, so the honest
 *   place for rtk is the output side. This plugin owns the command-to-filter map,
 *   the binary's location, and the banner that keeps elision visible.
 *
 * INPUTS
 *   Config (all optional):
 *     enabled     false disables both the section and the listener. Default true.
 *     bin         rtk executable. Default: resolve — PATH first, then the
 *                 per-user locations `~/.local/bin/rtk` and `~/.cargo/bin/rtk`.
 *                 No machine path is baked into the source, because the kit ships
 *                 to machines whose layout nobody knows at package time.
 *     shellTools  tool names whose `arguments.command` may be filtered.
 *                 Default ['bash', 'pwsh'].
 *     minChars    shortest model-facing text worth filtering, in characters.
 *                 Default 1500.
 *     timeoutMs   how long one `rtk pipe` may run before it is killed and the
 *                 result passes through. Default 15000.
 *     debug       append one JSON line per post-execute decision to
 *                 `$DSH_HOME/rtk-debug.log` (or `debugPath`). Off by default; the
 *                 trace names the exact guard that skipped a result, which is the
 *                 only way to diagnose a seam without restarting to add logging.
 *
 * OUTPUTS
 *   One `systemPrompt` section named `rtk:output`, and one `tools/post-execute`
 *   listener. The listener awaits `next()` first (so every other policy still
 *   runs), then replaces the accepted text block in place with banner + filtered
 *   text and returns `{kind:'accept', content}`. Exports `classifyCommand` and
 *   `filterOutput` so the mapping and the byte behaviour can be exercised without
 *   a running harness.
 * KEYWORDS
 *   rtk, output compression, tools/post-execute, rtk pipe, system prompt, shell,
 *   token savings, no argument rewrite
 * BEHAVIOUR ON EDGE CASES
 *   - The harness prefixes every shell call with `cd <cwd> && `, so that exact
 *     prefix is unwrapped and the REST classified; every other compound command
 *     (`;`, `|`, redirects, subshells) is refused.
 *   - Only a single simple command is classified. Any `|`, `&`, `;`, `<`, `>`,
 *     backtick, `$(`, parenthesis, newline, or a leading `VAR=value` returns null,
 *     as does anything whose first word is `rtk` (or ends in `/rtk`). A quoted
 *     argument containing one of those characters is also refused: a false
 *     pass-through costs bytes, a false rewrite costs correctness.
 *   - A result passes through untouched when the tool is not configured as a
 *     shell tool, the command maps to no filter, the abort signal fired, the
 *     content is missing or has no single text block, the text is below
 *     `minChars`, `rtk` cannot be spawned, it exits non-zero, it prints nothing,
 *     or the replacement would not be SMALLER than the original. The last rule is
 *     why `git status` is usually not replaced: its filter trims one byte and the
 *     banner would cost more than it saves.
 *   - An abort that lands while `next()` is in flight returns the decision `next()`
 *     produced, because the waterfall has already run and replacing content after
 *     cancellation is exactly what must not happen.
 *   - Elision is never silent: `rtk pipe` filters elide in place (`[+N lines
 *     omitted]`, `[more changes truncated]`). The banner names the filter and the
 *     `rtk recall <hash>` route. rtk 1.1.0's pipe filters do not print a hash for
 *     these cases, so the banner also says to re-run the command unfiltered; it
 *     never claims the full output was stored when no hash was printed.
 *   - The bash/pwsh tools append `[exit code: N]`, timeout, signal and sandbox
 *     markers after the command's own output. A filter that drops them would hide
 *     a failing run, so the trailing status markers are re-appended when the
 *     filtered text lost them.
 *   - A missing binary is reported in the prompt section and the listener no-ops;
 *     a later reload picks up a newly installed binary.
 *   - A stderr write from rtk does not fail the transform (some filters warn while
 *     still exiting 0); only the exit code and stdout are consumed.
 * ACCEPTS: R-CHATLOAD
 * PROOF: none
 */

import { appendFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { normalizeConfig, resolveRtk } from './lib/config.mjs'
import { classifyCommand, filterOutput } from './lib/filter.mjs'
export { DEFAULT_RTK_BIN, FILTER_NAMES, resolveRtk } from './lib/config.mjs'
export { classifyCommand, filterOutput } from './lib/filter.mjs'

/** The harness home for the debug log: DSH_HOME, else ~/.dsh, legacy ~/.npm/dsh only when ~/.dsh has no profiles. */
export function resolveDebugHome(env = process.env, home = homedir(), exists = existsSync) {
  if (typeof env.DSH_HOME === 'string' && env.DSH_HOME !== '') return env.DSH_HOME
  const canonical = join(home, '.dsh')
  const legacy = join(home, '.npm', 'dsh')
  return !exists(join(canonical, 'profiles')) && exists(join(legacy, 'profiles')) ? legacy : canonical
}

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
export const name = 'rtk'

/** Both seams are required: the prompt section and the post-execute waterfall. */
export const inject = ['tools', 'systemPrompt']

/** The index of the content's only text block, or -1 when it is not a single one. */
function singleTextIndex(content) {
  let found = -1
  for (let index = 0; index < content.length; index += 1) {
    if (content[index]?.type !== 'text') continue
    if (found !== -1) return -1
    found = index
  }
  return found
}

/** The command argument of a shell tool call, or null. */
function shellCommand(exec) {
  const args = exec?.arguments
  if (args === null || typeof args !== 'object') return null
  const command = args.command
  return typeof command === 'string' ? command : null
}

/**
 * The prompt section text: rtk's measured niche, and the rule that follows from it.
 *
 * The earlier section listed all 23 mapped commands. The measurement of 2026-11-17
 * (129 sessions, 7 594 shell calls, 9 filtered results, 125 280 B -> 17 050 B) showed
 * every hit was a single `git log` or `git diff`, while 75% of the shell output came
 * from reads no filter covers. A catalog therefore taught an agent to hunt for a
 * seam that is not there; the niche plus "read with the tools" is the honest form.
 */
function sectionText(rtk, policy) {
  if (rtk === null) {
    return [
      'RTK OUTPUT COMPRESSION: unavailable.',
      `  rtk was not found on PATH, in ~/.local/bin or in ~/.cargo/bin, so oversized shell output is not filtered.`,
    ].join('\n')
  }
  const version = rtk.version === null ? '' : ` ${rtk.version.replace(/^rtk\s+/i, '')}`
  return [
    `RTK${version} OUTPUT COMPRESSION`,
    `  rtk is installed at ${rtk.bin} (not necessarily on PATH).`,
    '  Measured niche, 2026-11-17 over 129 sessions: 9 shell results were filtered,',
    '  125 280 B became 17 050 B, and every hit was a single `git log` or `git diff`',
    `  over ${policy.minChars} chars. \`grep\` and \`find\` are mapped too and fire rarely.`,
    '  That is the whole seam: one simple command from the mapped list, replaced by a',
    '  compact projection with a banner naming the filter. Everything else passes',
    '  through untouched: a pipe, a redirect, a second command after `;`, any other',
    '  command, a shell read.',
    '  So do not shape work to reach rtk. Read a file with the `read` tool (`offset`',
    '  and `limit`) and search with `grep` or `glob`.',
    '  A leading `cd <dir> &&` does not stop filtering, so `cd repo && git log --stat`',
    '  is still compressed. Commands are NOT rewritten automatically; prefixing one',
    `  with the binary asks for the filter explicitly: ${rtk.bin} git diff`,
    '  If the banner reports elision, re-run the command unfiltered; when it prints a',
    '  recovery hash, `rtk recall <hash>` returns the stored output.',
  ].join('\n')
}

/**
 * Whether this agent's preset admits one tool name.
 *
 * The policy owner (`toolFamilies`) answers; a composition without that row admits everything,
 * exactly like `tools.restrict` does.
 *
 * @param ctx - Cordis context.
 * @param agent - The agent the section is for.
 * @param name - Tool name.
 * @returns false only when the policy positively excludes the name.
 */


/**
 * Register the prompt section and the post-execute listener.
 *
 * @param ctx - Cordis context; must expose `tools` and `systemPrompt`.
 * @param config - See the file contract.
 */
export function apply(ctx, config = {}) {
  const policy = normalizeConfig(config)
  if (!policy.enabled) return
  const rtk = resolveRtk(policy)
  // THE SECTION IS FOR A ROLE THAT HAS A SHELL. It describes what the rtk filter does to `bash`
  // output, so a role whose allow row has no shell tool (the architect, research, docs) paid
  // 1 122 B of prompt for instructions it could never use. Registering it on the agent's own
  // context instead of the host's is what makes the gate possible at all: a host section lands
  // in every agent's system prompt.
  // A SEAT PICKED ON A BLANK SESSION ARRIVES AFTER THE AGENT EXISTS (the preset registry commits
  // it as `agent-preset/selected`), so the section is re-synced on the seat and again at pre-step,
  // the last point before the first request header is derived.
  const sections = new WeakMap()
  const sync = (agent, presetOverride) => {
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
    if (!surfaceAllows(agent, 'bash', ctx) && !surfaceAllows(agent, 'pwsh', ctx)) return
    try {
      const order = agent.ctx?.systemPrompt?.getSectionOrder?.('rtk:output') ?? FALLBACK_ORDER
      const dispose = agent.ctx.systemPrompt.section({
        name: 'rtk:output',
        order,
        // A provider, not a string: the harness re-assembles the prompt every
        // request, so a reload that finds the binary is visible without a restart.
        text: () => {
          try {
            return sectionText(rtk, policy)
          } catch {
            // Never throw from an assembly: a missing section is a smaller failure
            // than an unbuildable prompt.
            return ''
          }
        },
      })
      sections.set(agent, { preset, dispose })
    } catch {
      // A prompt registry that refuses the section must not break the session.
    }
  }
  ctx.on('agent/created', ({ agent }) => sync(agent))
  ctx.on('agent/pre-step', (payload, next) => {
    sync(payload?.agent)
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
      sync(live, event?.data?.agentPreset)
    })
  } catch {
    // A root without the session feed still re-syncs at pre-step.
  }

  const trace = (payload) => {
    if (!policy.debug) return
    try {
      // The documented default, and nothing clever: $DSH_HOME/rtk-debug.log.
      const path = policy.debugPath !== '' ? policy.debugPath : join(resolveDebugHome(), 'rtk-debug.log')
      appendFileSync(path, `${JSON.stringify({ at: new Date().toISOString(), pid: process.pid, ...payload })}\n`)
    } catch {
      // A diagnostic that breaks the seam would be worse than no diagnostic.
    }
  }

  ctx.on('tools/post-execute', async (exec, result, next) => {
    if (rtk === null || !policy.shellTools.has(exec?.name)) {
      trace({ stage: 'skip', why: rtk === null ? 'rtk-missing-at-load' : 'not-a-shell-tool', tool: exec?.name ?? null })
      return next()
    }
    if (exec.signal?.aborted) return next()
    const command = shellCommand(exec)
    const filter = classifyCommand(command)
    if (filter === null) {
      trace({ stage: 'skip', why: 'unclassified', tool: exec.name, command })
      return next()
    }

    // Run the rest of the waterfall first: a block/replace already owned by
    // another policy is authoritative, and the accept decision describes the
    // projection the model would otherwise see.
    const decision = await next()
    if (decision.kind !== 'accept' || Object.hasOwn(decision, 'value')) {
      trace({ stage: 'skip', why: `decision-${decision.kind}${Object.hasOwn(decision, 'value') ? '-with-value' : ''}`, tool: exec.name, command })
      return decision
    }
    if (exec.signal?.aborted) return decision
    const content = decision.content ?? result?.content
    if (!Array.isArray(content)) return decision
    const index = singleTextIndex(content)
    if (index === -1) {
      trace({ stage: 'skip', why: 'multi-block', tool: exec.name, command, blocks: content.map((b) => b?.type) })
      return decision
    }
    const original = content[index]?.text
    if (typeof original !== 'string' || original.length < policy.minChars) {
      trace({ stage: 'skip', why: 'below-min', tool: exec.name, command, chars: typeof original === 'string' ? original.length : -1 })
      return decision
    }

    const outcome = await filterOutput(command, original, {
      bin: rtk.bin,
      filter,
      minChars: policy.minChars,
      timeoutMs: policy.timeoutMs,
      signal: exec.signal,
    })
    if (!outcome.applied) {
      trace({ stage: 'skip', why: outcome.reason ?? 'not-applied', tool: exec.name, command, chars: original.length })
      return decision
    }
    trace({ stage: 'applied', tool: exec.name, command, filter, before: outcome.beforeBytes, after: outcome.afterBytes })

    const replacement = content.slice()
    replacement[index] = { ...content[index], text: outcome.text }
    return {
      kind: 'accept',
      content: replacement,
      ...(decision.additionalContexts === undefined ? {} : { additionalContexts: decision.additionalContexts }),
    }
  })
}
