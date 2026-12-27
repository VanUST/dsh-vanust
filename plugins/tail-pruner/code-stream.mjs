/**
 * PURPOSE
 *   Stop runaway padding in an Astra run_code request before tool execution.
 * INPUTS
 *   DSH llm/stream chunks and the request-error hook for the same turn.
 * OUTPUTS
 *   Normal chunks, or one retry decision before any tool is dispatched.
 * KEYWORDS
 *   Astra, run_code, interrupted stream, whitespace
 * ACCEPTS: NONE
 * PROOF: none
 */
/** Terminal failure code for an interrupted run_code generation that may be retried once. */
const CODE_STREAM_FAILURE = 'TAIL_PRUNER_RUN_CODE_SPACES'

// An SDK idle timeout never fires when whitespace keeps arriving. Track only
// JSON padding outside quoted strings, with independent state per call. Breaking
// the iterator closes pi-ai's stream; DSH records an attempt, not a tool call.
// An interrupted generation ends as a terminal error only when this response
// holds no other tool call and run_code has not been dispatched yet: the loop
// runs tools only after a successful finish. agent/request-error may then ask
// for one fresh generation of the same step; nothing is replayed.
async function* guardCodeStream(stream, signal, onInterrupt) {
  const calls = new Map()
  const toolBlocks = new Set()
  let toolEnded = false
  let otherTool = false
  for await (const chunk of stream) {
    if (chunk.type === 'block-start' && chunk.blockType === 'tool-call') toolBlocks.add(chunk.index)
    if (chunk.type === 'block-end' && chunk.block.type === 'tool-call') toolEnded = true
    if (chunk.type === 'tool-call-delta') {
      if (chunk.name !== undefined && chunk.name !== 'run_code') otherTool = true
      if (chunk.name === 'run_code' && !signal?.aborted) {
        let state = calls.get(chunk.index)
        if (!state || state.id !== chunk.id) {
          state = { id: chunk.id, quoted: false, escaped: false, spaces: 0 }
          calls.set(chunk.index, state)
        }
        for (const ch of chunk.argumentsDelta) {
          if (state.quoted) {
            if (state.escaped) state.escaped = false
            else if (ch === '\\') state.escaped = true
            else if (ch === '"') state.quoted = false
          } else if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
            if (++state.spaces >= 8192) {
              const message = 'Astra повторяет пробелы в аргументах Code. Генерация остановлена до запуска инструмента. Попросите продолжить с коротким вызовом.'
              const onlyCall = !toolEnded && !otherTool && toolBlocks.size === 1 && toolBlocks.has(chunk.index)
              if (onInterrupt && onlyCall) {
                yield { type: 'finish', reason: { kind: 'error', failure: onInterrupt(message) } }
                return
              }
              throw new Error(message)
            }
          } else {
            state.quoted = ch === '"'
            state.spaces = 0
          }
        }
      }
    }
    yield chunk
  }
}

// DSH 0.2.2-rc.5 treats a middleware throw as a failure of the turn and does
// not dispatch agent/request-error for it. Ending the interrupted stream with a
// terminal error finish enters request-error, where this plugin may request one
// retry; the second interruption throws and closes the turn as before.
export function guardCode(ctx) {
  const used = new WeakSet()
  const pending = new WeakSet()
  ctx.on('llm/stream', (options, next) => {
    if (options.provider !== 'openai-codex' || options.model !== 'gpt-6.3-astra' ||
        options.purpose !== undefined || !options.sessionId || options.signal?.aborted) return next()
    const signal = options.signal
    const retryable = signal !== undefined && !used.has(signal)
    return guardCodeStream(next(), signal, retryable ? (message) => {
      used.add(signal)
      pending.add(signal)
      return { code: CODE_STREAM_FAILURE, message }
    } : undefined)
  })
  ctx.on('agent/request-error', async (payload, next) => {
    if (payload.failure?.code !== CODE_STREAM_FAILURE || payload.signal?.aborted ||
        !pending.has(payload.signal)) return next()
    pending.delete(payload.signal)
    return { kind: 'retry' }
  })
}
