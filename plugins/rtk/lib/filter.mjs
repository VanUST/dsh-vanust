import { spawn } from 'node:child_process'
import { COMPOUND_SHELL, DEFAULT_MIN_CHARS, DEFAULT_TIMEOUT_MS, FILTER_NAMES, FILTER_RULES, MAX_FILTER_BYTES, MAX_STDERR_BYTES, STATUS_MARKER, positiveInteger, resolveRtk } from './config.mjs'

/**
 * Map one shell command to the `rtk pipe` filter that understands its output.
 *
 * @param command - The `command` argument of a shell tool call.
 * @returns A filter name from {@link FILTER_NAMES}, or null to pass through.
 */
export function classifyCommand(command) {
  if (typeof command !== 'string') return null
  // THE HARNESS WRAPS EVERY SHELL COMMAND. A real agent call arrives as
  // `cd /workspace && git log ...`, so refusing every compound command refused
  // every real command: measured in the running GUI on 2026-10-26, where the trace
  // showed `why:"unclassified"` for `cd /home/... && git log --oneline -40` and the
  // feature had never filtered anything outside the pristine selftest commands.
  // A leading `cd <simple-path>` is unwrapped because it cannot change what the
  // remaining command prints; anything else compound is still refused.
  let text = command.trim()
  for (;;) {
    const cd = /^cd\s+(?:"[^"]+"|'[^']+'|[^\s;&|<>()`$\\]+)\s*(?:&&|;)\s+/.exec(text)
    if (cd === null) break
    text = text.slice(cd[0].length).trimStart()
  }
  if (text === '') return null
  if (COMPOUND_SHELL.test(text) || text.endsWith('\\')) return null
  const first = text.split(/\s+/, 1)[0]
  if (first.includes('=')) return null
  const basename = first.replaceAll('\\', '/').split('/').pop()
  if (basename === 'rtk') return null
  for (const rule of FILTER_RULES) {
    if (rule.pattern.test(text)) return rule.filter
  }
  return null
}

/**
 * Pipe `text` through `rtk pipe -f <filter>` and build the replacement projection.
 *
 * The returned `text` is the original unless `applied` is true. `afterBytes` is
 * always the byte size of the text a caller would show the model, so a caller can
 * print before/after without re-deriving the banner.
 *
 * @param command - The shell command that produced `text`.
 * @param text - The model-facing text of the tool result.
 * @param opts - `bin`, `filter` (skip classification), `minChars`, `timeoutMs`,
 *   `signal`. All optional; defaults mirror the plugin config.
 * @returns `{ applied, filter, text, beforeBytes, afterBytes, exitCode, reason }`
 *   where `reason` is a stable short tag (`filtered`, `not-smaller`,
 *   `rtk-exit`, `rtk-missing`, `aborted`, `empty`, `empty-filtered`,
 *   `below-min-chars`, `no-filter`, `unknown-filter`, `spawn-failed`,
 *   `timeout`).
 */
export async function filterOutput(command, text, opts = {}) {
  const source = typeof text === 'string' ? text : ''
  const beforeBytes = Buffer.byteLength(source, 'utf8')
  const outcome = {
    applied: false,
    filter: null,
    text: source,
    beforeBytes,
    afterBytes: beforeBytes,
    exitCode: null,
    reason: 'no-filter',
  }
  const filter = opts.filter ?? classifyCommand(command)
  outcome.filter = filter
  if (filter === null) return outcome
  if (!FILTER_NAMES.has(filter)) {
    outcome.reason = 'unknown-filter'
    return outcome
  }
  if (source === '') {
    outcome.reason = 'empty'
    return outcome
  }
  const minChars = positiveInteger(opts.minChars) ?? DEFAULT_MIN_CHARS
  if (source.length < minChars) {
    outcome.reason = 'below-min-chars'
    return outcome
  }
  if (opts.signal?.aborted) {
    outcome.reason = 'aborted'
    return outcome
  }
  const bin = typeof opts.bin === 'string' && opts.bin !== '' ? opts.bin : resolveRtk()?.bin
  if (typeof bin !== 'string' || bin === '') {
    outcome.reason = 'rtk-missing'
    return outcome
  }

  const piped = await runPipe(bin, filter, source, {
    timeoutMs: positiveInteger(opts.timeoutMs) ?? DEFAULT_TIMEOUT_MS,
    signal: opts.signal,
  })
  if (piped.error) {
    outcome.reason = piped.error.code === 'ENOENT'
      ? 'rtk-missing'
      : piped.error.name === 'AbortError' || opts.signal?.aborted
        ? 'aborted'
        : piped.error.code === 'ETIMEDOUT'
          ? 'timeout'
          : 'spawn-failed'
    return outcome
  }
  outcome.exitCode = piped.code
  if (piped.code !== 0) {
    outcome.reason = 'rtk-exit'
    return outcome
  }
  if (piped.stdout.trim() === '') {
    outcome.reason = 'empty-filtered'
    return outcome
  }
  if (opts.signal?.aborted) {
    outcome.reason = 'aborted'
    return outcome
  }

  const banner = replacementBanner(filter, beforeBytes)
  const filteredBody = piped.stdout.endsWith('\n') ? piped.stdout : `${piped.stdout}\n`
  // A filter can drop the harness's trailing status marker; re-append it so a
  // failing command cannot read as a passing one.
  const preserved = trailingStatusMarkers(source).filter((marker) => !filteredBody.includes(marker))
  const body = preserved.length === 0 ? filteredBody : `${filteredBody}${preserved.join('\n')}\n`
  const replacement = `${banner}\n${body}`
  const afterBytes = Buffer.byteLength(replacement, 'utf8')
  if (afterBytes >= beforeBytes) {
    // Filtering must buy bytes; a banner over a one-byte trim is a net loss.
    outcome.reason = 'not-smaller'
    return outcome
  }
  outcome.applied = true
  outcome.text = replacement
  outcome.afterBytes = afterBytes
  outcome.reason = 'filtered'
  return outcome
}

/** The banner that makes the replacement self-describing and the elision visible. */
function replacementBanner(filter, beforeBytes) {
  return `[rtk: the \`${filter}\` filter replaced ${beforeBytes} B of shell output with a compact projection; lines may have been elided. Re-run the command unfiltered for the full text, or use \`rtk recall <hash>\` when a recovery hash appears below.]`
}

/**
 * Run `rtk pipe -f <filter>` with `text` on stdin.
 *
 * On stdin EPIPE (rtk exits before consuming everything) the error is swallowed:
 * the exit code and stdout are the verdict, not the write failure. Output is
 * bounded; exceeding the cap kills the child and reports an error so the caller
 * passes the original through rather than buffering without limit.
 */
function runPipe(bin, filter, text, { timeoutMs, signal }) {
  return new Promise((done) => {
    let child
    try {
      child = spawn(bin, ['pipe', '-f', filter], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        ...(signal ? { signal } : {}),
      })
    } catch (error) {
      done({ error })
      return
    }
    const stdout = []
    const stderr = []
    let stdoutBytes = 0
    let stderrBytes = 0
    let settled = false
    let timer = null
    const finish = (value) => {
      if (settled) return
      settled = true
      if (timer !== null) clearTimeout(timer)
      done(value)
    }
    const fail = (error) => {
      try {
        child.kill('SIGKILL')
      } catch {
        // Already gone; the error is the report.
      }
      finish({ error })
    }
    child.stdout.on('data', (chunk) => {
      stdoutBytes += chunk.length
      if (stdoutBytes > MAX_FILTER_BYTES) {
        fail(Object.assign(new Error('filtered output exceeded the cap'), { code: 'EOVERFLOW' }))
        return
      }
      stdout.push(chunk)
    })
    child.stderr.on('data', (chunk) => {
      if (stderrBytes >= MAX_STDERR_BYTES) return
      stderrBytes += chunk.length
      stderr.push(chunk)
    })
    child.on('error', (error) => finish({ error }))
    child.on('close', (code) => finish({
      code: code ?? -1,
      stdout: Buffer.concat(stdout).toString('utf8'),
      stderr: Buffer.concat(stderr).toString('utf8'),
    }))
    child.stdin.on('error', () => {
      // EPIPE from an early exit is not a transform failure.
    })
    timer = setTimeout(() => {
      fail(Object.assign(new Error(`rtk pipe exceeded ${timeoutMs}ms`), { code: 'ETIMEDOUT' }))
    }, timeoutMs)
    child.stdin.end(text)
  })
}

/**
 * The harness status markers at the end of `text`, in order.
 *
 * @param text - The unfiltered model-facing text.
 * @returns The consecutive marker lines at the tail; empty when there are none.
 */
function trailingStatusMarkers(text) {
  const lines = text.split('\n')
  const markers = []
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index]
    // A single trailing newline is not a marker; skip blank lines only before
    // the marker run starts, so a blank line above a marker ends the run.
    if (line === '' && markers.length === 0) continue
    if (!STATUS_MARKER.test(line)) break
    markers.unshift(line)
  }
  return markers
}
