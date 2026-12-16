/* Small shared components used by more than one screen. */
import { KIND_LABEL, TYPE_COLOR, h } from './core.mjs'
import { statusTone } from './store/requirement-rows.mjs'

/* ---------- small shared components ---------- */

export function TypeChip({ kind, id, title, onClick, static: isStatic }) {
  const label = KIND_LABEL[kind] ?? KIND_LABEL.evidence
  const style = { '--ps-type': TYPE_COLOR[kind] ?? TYPE_COLOR.evidence }
  const className = `ps-chip ${isStatic === true || typeof onClick !== 'function' ? 'static' : ''} ${kind === 'evidence' ? 'evidence' : ''}`
  const content = [
    h('span', { className: 'mark', key: 'mark', 'aria-hidden': 'true' }),
    h('code', { key: 'id' }, String(id ?? '')),
  ]
  if (isStatic === true || typeof onClick !== 'function') {
    return h('span', { className, style, title: title ?? `${label} ${id}` }, ...content)
  }
  return h('button', { type: 'button', className, style, onClick, title: title ?? `${label} ${id}`, 'aria-label': title ?? `Open ${label} ${id}` }, ...content)
}

export function Status({ status }) {
  return h('span', { className: `ps-status ${statusTone(status)}` }, String(status ?? 'unknown'))
}

export function Gap({ children, onClick, title, static: isStatic }) {
  if (isStatic === true || typeof onClick !== 'function') return h('span', { className: 'ps-gap static' }, children)
  return h('button', { type: 'button', className: 'ps-gap', onClick, title: title ?? children }, children)
}

export function Alert({ code, children }) {
  return h('div', { className: 'ps-alert', role: 'alert' }, code === undefined ? null : h('code', null, `${code}: `), children)
}

// THE SAVE CLOSES THE CARD, SO THE MESSAGE OUTLIVES IT: the same notice state is drawn at the
// mode header while no card is open. A card that is open draws its own copy, so the owner
// never reads the same sentence twice. The tone and the live region are the panel's existing
// ones (ps-notice, role=status), not a second notification channel.
export function RequirementNotice({ notice, cardOpen }) {
  if (notice === null || notice === undefined || cardOpen === true) return null
  const ok = notice.code === null || notice.code === undefined
  return h('div', {
    className: `ps-notice ${ok ? 'ok' : 'bad'}`,
    role: ok ? 'status' : 'alert',
    'aria-live': ok ? 'polite' : 'assertive',
  },
    ok ? null : h('code', null, `${notice.code}: `),
    notice.message ?? notice.text,
  )
}

export function Empty({ title, children, onReload }) {
  return h('div', { className: 'ps-empty' },
    h('h2', null, title),
    children,
    typeof onReload === 'function' ? h('button', { type: 'button', className: 'ps-btn small', onClick: onReload, style: { marginTop: 8 } }, 'Reload') : null,
  )
}

