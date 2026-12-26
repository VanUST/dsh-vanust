import { errorText } from './projection.mjs'

/** One docs reply: {kind:'success'|'error'}, errors as 'docs: CODE; message'. Register goes to the panel /docs-register; clipboard and overview go to the state core /docs. */
export function parseDocsReply(result) {
  if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the docs command returned no result' }
  if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
  const outcome = result.value?.result
  if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the docs command returned no result' }
  if (outcome.kind === 'error') {
    const text = String(outcome.text ?? '')
    const match = /^docs:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
    if (match === null) return { ok: false, code: 'command_failed', message: text }
    return { ok: false, code: match[1], message: match[2] }
  }
  if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the docs command returned an unexpected result' }
  let payload
  try {
    payload = JSON.parse(outcome.text)
  } catch (error) {
    return { ok: false, code: 'command_result_invalid', message: errorText(error) }
  }
  if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the docs command returned no payload' }
  if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the docs command refused the change' }
  return { ok: true, payload }
}

export async function runDocsCommand(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
    return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so the document cannot be registered' }
  }
  let result
  try {
    const command = op?.op === 'register' ? '/docs-register ' : '/docs '
    result = await remote.commands.execute(sessionId, command + JSON.stringify(op), [])
  } catch (error) {
    return { ok: false, code: 'command_failed', message: errorText(error) }
  }
  return parseDocsReply(result)
}
