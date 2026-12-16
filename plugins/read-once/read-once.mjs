/**
 * PURPOSE
 *   A file that was read once does not need to be sent again. The second read of the same
 *   path with the same content in the same session returns ONE line naming the text the
 *   session already received, and the full text stays readable at the path in that line,
 *   instead of the body being re-sent on every later request.
 *
 *   Measured over the week 23-30.11.2026 on this deployment: 1 441 read calls, 951 of them
 *   of a path a read in the same session had already returned, 7.3 MB of read output. A
 *   file's body is the most repeated tool result in the context, and every repeat is
 *   re-sent until compaction rewrites it.
 *
 *   The seam is `tools/post-execute`, the waterfall that may replace a successful tool
 *   result's model-facing `content`. The official event guide (dsh 0.2.2-rc.5,
 *   deepseek-harness.github.io, "waterfall - pipeline") states the contract this listener
 *   follows: a listener must call `next()` to delegate downstream, and the outermost
 *   listener's return value is the one that reaches the model.
 *
 * INPUTS
 *   Config (all optional):
 *     enabled       false registers no listener. Default true.
 *     maxEntries    how many paths one session remembers, newest kept. Default 64: a session
 *                   that reads more files than this must not grow without bound.
 *     maxTextBytes  a read result above this is not remembered. Default 4 MiB.
 *     spillDir      directory under the session workspace for the full text of a reference.
 *                   Default `.dsh/spill`, the same directory run-code-projection uses.
 *
 * OUTPUTS
 *   One `tools/post-execute` listener. On a repeat it returns the accepted decision with
 *   `content` replaced by one text block; otherwise it returns the decision it received,
 *   unchanged. `parseReference` and `resolveConfig` are exported so the behaviour can be
 *   exercised without a running harness.
 * KEYWORDS
 *   read, read-once, repeat read, reference line, spill file, tools/post-execute, context
 *   budget, session
 * BEHAVIOUR ON EDGE CASES
 *   - Only `read` is touched. Any other tool, a failed result (`isError`), a blocked
 *     decision, a decision that replaced `value` or `content`, an aborted call and a
 *     session without a workspace `cwd` pass through untouched.
 *   - The first read of a path is returned unchanged and only remembered; no file is
 *     written. A read whose content differs from the remembered text (the file changed, or
 *     another window was requested) is a first read of that content and is returned
 *     unchanged; it becomes the new reference.
 *   - A read whose file lies inside `spillDir` is never remembered and never replaced: that
 *     is the recovery path this plugin names, and reading it back must return the whole text.
 *   - The spill file is written BEFORE the reference line is returned. A write or mkdir
 *     failure leaves the body in place and logs once: a line naming a file that does not
 *     exist would be worse than the repeat.
 *   - The reference line is exactly one line and starts with `[read-once]`;
 *     `parseReference` reads the full-text path out of it.
 *   - The listener never throws into the turn: its own work is wrapped, logged once per
 *     failure kind, and the decision from `next()` is returned.
 * ACCEPTS: R-CHATLOAD
 * PROOF: node plugins/read-once/proof/proof.mjs
 */

import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'read-once'

/** No service is injected: the plugin only observes a waterfall. */
export const inject = []

/** First text of every reference line; it also marks content this plugin already replaced. */
export const REFERENCE_PREFIX = '[read-once]'

/** The marker naming the full-text file inside the reference line; `parseReference` reads it. */
export const SPILL_LINE = 'Full text: '

const DEFAULTS = Object.freeze({
  maxEntries: 64,
  maxTextBytes: 4 * 1024 * 1024,
  spillDir: '.dsh/spill',
})

/**
 * The text this session already received, one entry per canonical path. A WeakMap keyed by
 * the session object: two sessions never share a reference, and a session that goes away
 * takes its entries with it.
 */
const issued = new WeakMap()

/** A non-negative safe integer, or null. */
function nonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null
}

/** A positive safe integer, or null. */
function positiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

/**
 * Resolve config into a total policy. Unusable values fall back to the default: a typo must
 * not silently disable a context-budget measure.
 *
 * @param config - raw plugin config.
 * @returns the resolved policy.
 */
export function resolveConfig(config = {}) {
  return {
    enabled: config.enabled !== false,
    maxEntries: positiveInteger(config.maxEntries) ?? DEFAULTS.maxEntries,
    maxTextBytes: nonNegativeInteger(config.maxTextBytes) ?? DEFAULTS.maxTextBytes,
    spillDir: typeof config.spillDir === 'string' && config.spillDir !== '' ? config.spillDir : DEFAULTS.spillDir,
  }
}

/** The one text block of a content array, or null. */
function singleText(content) {
  if (!Array.isArray(content) || content.length !== 1) return null
  const block = content[0]
  if (block === null || typeof block !== 'object' || block.type !== 'text' || typeof block.text !== 'string') return null
  return block.text
}

/** The session workspace a reference's spill file belongs in, or null when the session names none. */
function sessionCwd(exec) {
  const cwd = exec?.agent?.session?.header?.cwd
  return typeof cwd === 'string' && cwd !== '' ? cwd : null
}

/**
 * The read window a result carries: canonical path, first and last line, total lines.
 *
 * @param value - a successful `read` result's execution-local value.
 * @returns the window, or null when the value is not a read result.
 */
function readWindow(value) {
  if (value === null || typeof value !== 'object') return null
  const { path, offset, lines, totalLines } = value
  if (typeof path !== 'string' || path === '') return null
  if (!Array.isArray(lines) || !Number.isSafeInteger(offset) || !Number.isSafeInteger(totalLines)) return null
  const last = lines.at(-1)
  const endLine = last !== null && typeof last === 'object' && Number.isSafeInteger(last.number) ? last.number : Math.max(0, offset - 1)
  return { path, offset, endLine, totalLines }
}

/**
 * Whether the call reads a file inside the session's spill directory: the recovery path a
 * reference line names. Such a read is never replaced.
 *
 * @param exec - the tool call; `read` names its file in `arguments.file_path`.
 * @param value - the read window, whose `path` is the backend-resolved path.
 * @param spillDir - the configured spill directory, relative to the workspace.
 * @param cwd - the session workspace.
 * @returns true when either named path lies inside the spill directory.
 */
export function isSpillRead(exec, value, spillDir, cwd) {
  const root = resolve(cwd, spillDir)
  const named = []
  const argument = exec?.arguments
  if (argument !== null && typeof argument === 'object' && typeof argument.file_path === 'string' && argument.file_path !== '') named.push(argument.file_path)
  if (typeof value?.path === 'string' && value.path !== '') named.push(value.path)
  return named.some((target) => {
    const full = resolve(cwd, target)
    return full === root || full.startsWith(root + sep)
  })
}

/** The text the model already received, identified by its bytes. */
function digestOf(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

/** Remember one read, newest last, evicting the oldest beyond `maxEntries`. */
function remember(state, entry, maxEntries) {
  state.delete(entry.path)
  state.set(entry.path, entry)
  while (state.size > maxEntries) {
    const oldest = state.keys().next().value
    if (oldest === undefined) break
    state.delete(oldest)
  }
}

/** One line naming the text this session already received and the file holding it. */
function referenceLine(entry, spillPath) {
  const window = entry.endLine >= entry.offset ? `lines ${entry.offset}-${entry.endLine} of ${entry.totalLines}` : `${entry.totalLines} line(s)`
  return `${REFERENCE_PREFIX} ${entry.path} (${window}) was already read in this session; the body is not repeated. ${SPILL_LINE}${spillPath}`
}

/**
 * Read the full-text path out of a reference line, or null.
 *
 * @param text - the model-facing content.
 * @returns the absolute path as written in the line, or null.
 */
export function parseReference(text) {
  if (typeof text !== 'string' || !text.startsWith(REFERENCE_PREFIX)) return null
  const line = text.split('\n', 1)[0]
  const at = line.lastIndexOf(SPILL_LINE)
  if (at < 0) return null
  const path = line.slice(at + SPILL_LINE.length).trim()
  return path === '' ? null : path
}

/** Write the full text, throwing so the caller can leave the body in place. */
function writeSpill(spillPath, text) {
  mkdirSync(dirname(spillPath), { recursive: true })
  writeFileSync(spillPath, text, 'utf8')
}

/**
 * Apply the policy to one post-execute decision. Pure except for the spill write; throws only
 * from filesystem operations, which the listener catches.
 */
function decide(exec, result, decision, config, warnOnce) {
  if (exec?.name !== 'read') return decision
  if (exec.signal?.aborted === true) return decision
  if (result?.isError === true) return decision
  if (decision?.kind !== 'accept' || Object.hasOwn(decision, 'value')) return decision
  // Another policy already owns the model-facing text; this one stays out of its way.
  if (Object.hasOwn(decision, 'content')) return decision
  const session = exec?.agent?.session
  if (session === undefined || session === null) return decision
  const cwd = sessionCwd(exec)
  if (cwd === null) return decision
  const value = readWindow(result?.value)
  if (value === null) return decision
  if (isSpillRead(exec, value, config.spillDir, cwd)) return decision
  const text = singleText(result?.content)
  if (text === null || text.length === 0 || text.startsWith(REFERENCE_PREFIX)) return decision
  const bytes = Buffer.byteLength(text, 'utf8')
  if (bytes > config.maxTextBytes) return decision
  const digest = digestOf(text)
  let state = issued.get(session)
  if (state === undefined) {
    state = new Map()
    issued.set(session, state)
  }
  const previous = state.get(value.path)
  if (previous === undefined || previous.digest !== digest || previous.text !== text) {
    remember(state, { path: value.path, digest, text, offset: value.offset, endLine: value.endLine, totalLines: value.totalLines, bytes }, config.maxEntries)
    return decision
  }
  const spillPath = resolve(cwd, config.spillDir, `read-once-${digest.slice(0, 16)}.txt`)
  const reference = referenceLine(previous, spillPath)
  try {
    writeSpill(spillPath, previous.text)
  } catch (error) {
    warnOnce('spill', `could not write ${spillPath}: ${error instanceof Error ? error.message : String(error)}`)
    return decision
  }
  return { ...decision, content: [{ type: 'text', text: reference }] }
}

/**
 * Install the post-execute listener.
 *
 * @param ctx - Cordis context.
 * @param config - raw plugin config; see the module header.
 * @returns Nothing.
 */
export function apply(ctx, config = {}) {
  const resolved = resolveConfig(config)
  if (!resolved.enabled) return
  const warned = new Set()
  const warnOnce = (key, message) => {
    if (warned.has(key)) return
    warned.add(key)
    try {
      ctx.logger?.warn?.(`read-once: ${message}`)
    } catch {
      // A logger that throws must not turn a warning into a turn failure.
    }
  }
  ctx.on('tools/post-execute', async (exec, result, next) => {
    const decision = await next()
    try {
      return decide(exec, result, decision, resolved, warnOnce)
    } catch (error) {
      warnOnce(`decide:${error instanceof Error ? error.name : 'unknown'}`, `reference failed: ${error instanceof Error ? error.message : String(error)}`)
      return decision
    }
  })
}
