// Included once by workspace-plan, never registered as a separate DSH client.
// This editor lives in the trusted React host. No command handler in the viewer.
const { useCallback, useEffect, useRef, useState } = React
const FILE = '.dsh/rules.md'
const MAX_BYTES = 32 * 1024

    const CSS = `
.pr-modal{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l2);border-radius:14px;padding:0;width:min(840px,96vw);height:min(740px,92dvh);max-width:100vw;max-height:100dvh;font:14px/1.5 var(--dsw-font-family);box-shadow:0 12px 48px #0002}
.pr-modal::backdrop{background:rgb(0 0 0 / 30%)}
.pr-root{height:100%;display:flex;flex-direction:column}
.pr-root *{box-sizing:border-box}
.pr-top{display:flex;align-items:center;gap:9px;padding:9px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:none;min-height:46px;flex-wrap:wrap}
.pr-title{font-size:15px;font-weight:700;margin:0;letter-spacing:-.01em}
.pr-file{font-family:var(--ds-font-family-code,monospace);font-size:12px;color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);border-radius:999px;padding:1px 8px}
.pr-spacer{flex:1}
.pr-btn{display:inline-flex;align-items:center;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:7px;padding:5px 9px;font:inherit;font-size:12px;min-height:32px;font-weight:500;cursor:pointer;white-space:nowrap}
.pr-btn:hover{background:var(--dsw-alias-bg-layer-2)}
.pr-btn.primary{background:var(--dsw-alias-button-primary-fill,var(--dsw-alias-brand-primary));border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.pr-btn:disabled{opacity:.55;cursor:not-allowed}
.pr-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.pr-body{flex:1;min-height:0;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.pr-area{flex:1;min-height:0;width:100%;resize:none;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);padding:12px 14px;font:var(--dsh-content-font-size,14px)/1.6 var(--ds-font-family-code,monospace);tab-size:2}
.pr-area:focus{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:0;border-color:transparent}
.pr-hint{font-size:12px;color:var(--dsw-alias-label-secondary);display:flex;gap:10px;flex-wrap:wrap;min-height:15px}
.pr-error{color:var(--dsw-alias-state-error-primary);font-weight:600;overflow-wrap:anywhere}
.pr-note{color:var(--dsw-alias-label-secondary)}
.pr-actions{display:flex;gap:8px;align-items:center;justify-content:flex-end}
@media(max-width:600px){.pr-modal{width:100%;height:100dvh;border-radius:0}.pr-top{padding:10px}.pr-actions{width:100%}.pr-body{padding:10px}}
`

function isLiveSession(sessionsById, id) {
  return typeof id === 'string' && id !== '' && (sessionsById?.[id]?.retainedBy?.mainView ?? 0) > 0
}
/**
 * Read the rules file BYTE-EXACTLY through the command's `raw` op.
 *
 * WHY NOT `workspaceFiles.read`. That API is line-based: it splits on "\n" and joins
 * with "\n", so the final newline of a newline-terminated file belongs to no line and
 * never arrives. A panel that loaded 103 bytes of a 104-byte file and saved its draft
 * wrote 103 bytes back - a silent one-byte change on every untouched save. `raw` returns
 * the host's bytes in base64; the byte count is the host's count.
 *
 * @returns `{ text, bytes }` (empty when absent) or `{ error }`.
 */
async function readRulesRaw(remote, sessionId) {
  const result = await runOp(remote, sessionId, { op: 'raw' })
  if (!result.ok) return { error: result.error }
  let payload
  try { payload = JSON.parse(result.text) } catch { return { error: 'the raw read returned no bytes' } }
  if (payload === null || typeof payload !== 'object' || typeof payload.base64 !== 'string') return { error: 'the raw read returned no bytes' }
  try {
    const bytes = Uint8Array.from(atob(payload.base64), (character) => character.charCodeAt(0))
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), bytes: Number.isSafeInteger(payload.bytes) ? payload.bytes : bytes.length }
  } catch (error) {
    return { error: `the rules file is not valid UTF-8: ${error instanceof Error ? error.message : String(error)}` }
  }
}
async function runOp(remote, sessionId, op) {
  if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') return { ok: false, error: 'The project-rules command is unavailable in this view.' }
  const result = await remote.commands.execute(sessionId, `/project-rules ${JSON.stringify(op)}`, [])
  if (result === null || result === undefined || !result.ok) return { ok: false, error: result?.error?.message ?? result?.error?.code ?? 'command failed' }
  const outcome = result.value?.result
  if (outcome?.kind === 'error') return { ok: false, error: outcome.text ?? 'command failed' }
  if (outcome?.kind !== 'success') return { ok: false, error: 'The project-rules command returned an unexpected result.' }
  return { ok: true, text: outcome.text ?? '' }
}

function byteLength(text) {
  return new TextEncoder().encode(text).length
}
function RulesPage({ remote, sessionId, useSessions, onClose }) {
  const sessions = useSessions?.(snapshot => snapshot.byId) ?? {}
  const hasSession = Boolean(sessionId)
  const canEdit = isLiveSession(sessions, sessionId)
  const dialog = useRef(null)
  const [draft, setDraft] = useState('')
  // The size the HOST reported for the loaded file; `draft` differs from it only when the
  // human typed, so a one-byte difference is visible instead of silent.
  const [loadedBytes, setLoadedBytes] = useState(null)
  const [loaded, setLoaded] = useState(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  const controller = useRef(null)

  const dirty = loaded !== null && draft !== loaded
  const bytes = byteLength(draft)
  const fileBytes = Number.isSafeInteger(loadedBytes) ? loadedBytes : null
  const overLimit = bytes > MAX_BYTES

  const reload = useCallback(async () => {
    if (!hasSession) return
    controller.current?.abort()
    const next = new AbortController()
    controller.current = next
    setLoading(true)
    try {
      const result = await readRulesRaw(remote, sessionId)
      if (next.signal.aborted) return
      if (result.error) { setError(result.error); setLoaded(null); return }
      setError('')
      setDraft(result.text)
      setLoaded(result.text)
      // The counter is the HOST's byte count, not a re-encoding of the textarea.
      const size = Number.isSafeInteger(result.bytes) ? result.bytes : byteLength(result.text)
      setStatus(size?'Saved changes apply from the next turn.':'No rules yet. Saved changes apply from the next turn.')
      setLoadedBytes(size)
    } catch (failure) {
      if (!next.signal.aborted) setError(failure?.message ?? 'read failed')
    } finally {
      if (!next.signal.aborted) setLoading(false)
    }
  }, [remote, sessionId, hasSession])
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => {
    reload()
    return () => controller.current?.abort()
  }, [reload])
  const close = () => {
    if (!saving && (!dirty || window.confirm('Discard unsaved rule changes?'))) onClose()
  }
  const save = useCallback(async () => {
    if (!hasSession || !canEdit || overLimit || saving || loading || !dirty) return
    setSaving(true)
    try {
      const result = await runOp(remote, sessionId, { op: 'save', text: draft })
      if (!result.ok) { setError(result.error); return }
      let payload = null
      try { payload = JSON.parse(result.text) } catch { /* the re-read is the truth */ }
      setLoaded(draft)
      setError('')
      if (payload !== null && Number.isSafeInteger(payload.bytes)) {
        setStatus(`Saved ${payload.bytes} bytes exactly as typed. The next turn picks them up.`)
        setLoadedBytes(payload.bytes)
      }
      else setStatus('Saved. The next turn picks up the new rules.')
    } catch (failure) {
      setError(failure?.message ?? 'save failed')
    } finally {
      setSaving(false)
    }
  }, [remote, sessionId, hasSession, canEdit, draft, overLimit, saving, loading, dirty])
  const hint = !canEdit ? 'Read-only. Open a live chat to edit rules.' : overLimit ? 'File exceeds 32 KiB.'
    : dirty ? 'Unsaved changes. Saved rules apply from the next turn.' : status
  return h('dialog', { className:'pr-modal', ref:dialog, 'aria-labelledby':'pr-title', onCancel:e=>{e.preventDefault();close()} },
    h('div', { className:'pr-root' }, h('style', null, CSS),
      h('div', { className:'pr-top' },
        h('h2', { className:'pr-title', id:'pr-title' }, 'Project rules'), h('span', { className:'pr-file' }, FILE),
        h('span', {className:'pr-spacer'}),
        h('div', {className:'pr-actions'},
          h('button', { type:'button', className:'pr-btn', onClick:reload, disabled:loading || saving || dirty }, loading ? 'Loading…' : 'Reload'),
          h('button', { type:'button', className:'pr-btn primary', onClick:save, disabled:!dirty || saving || loading || !canEdit || overLimit }, saving ? 'Saving…' : 'Save'),
          h('button', { type:'button', className:'pr-btn', onClick:close, disabled:saving, 'aria-label':'Close rules' }, 'Close'))),
      h('div', { className:'pr-body' },
        h('textarea', { className:'pr-area', value:draft, onChange:e=>setDraft(e.target.value), spellCheck:false,
          readOnly:!canEdit || loaded===null || loading || saving, 'aria-label':'Workspace rules', 'aria-describedby':'pr-hint',
          placeholder:'Rules for every agent and subagent. Saved changes apply from the next turn.' }),
        h('div', { className:'pr-hint', id:'pr-hint', role:'status' },
          h('span',{className:error || overLimit?'pr-error':'pr-note'}, error || hint), h('span',{className:'pr-spacer'}),
          h('span', null, (fileBytes!==null && fileBytes!==bytes ? 'File: '+fileBytes+' bytes · ' : '') + bytes + ' / ' + MAX_BYTES + ' bytes')))))
}
