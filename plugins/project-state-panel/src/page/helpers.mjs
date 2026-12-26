/* Page helpers: sessions, icons, boundary and task status patching. */
import { React, SESSION_KEY, h } from '../core.mjs'
export const HERO = {
  status: ['Owner status', 'Nine answers from the state projections; missing data is named.'],
  plan: ['Plan', 'See what is proven, what remains and what needs your decision.'],
  req: ['Requirements', 'Open a requirement to edit its text, criteria or verification method.'],
  board: ['Tasks', 'Open a task to edit it or check the result.'],
  trace: ['Cases', 'See what was checked, when and how the result changed.'],
  docs: ['Documents', 'Find documents and check which ones need review.'],
  map: ['Map', 'Project pages and their links.'],
  intake: ['Import Markdown', 'Check the preview. Nothing changes until you confirm.'],
}

/** One metric: an ordinary link with its name and number. No definition list, no data is not a zero. */
export function metricCell(label, done, total, options = {}) {
  if (options.loading === true) return h('span', { className: 'ps-metric' }, label + ' Reading…')
  if (typeof options.unavailable === 'string' && options.unavailable !== '') {
    return h('span', { className: 'ps-metric' }, label + ' Not measured: ' + options.unavailable,
      typeof options.onReload === 'function' ? h('button', { type: 'button', className: 'ps-btn small', onClick: options.onReload }, 'Reload') : null)
  }
  const max = Number.isFinite(total) && total > 0 ? total : 0
  const value = Number.isFinite(done) ? done : null
  if (value === null || max === 0) return h('span', { className: 'ps-metric' }, label + ' ' + (options.emptyText ?? 'No data'))
  const text = value + ' of ' + max
  if (typeof options.onClick === 'function') {
    return h('a', { className: 'ps-metric-link', href: '#ps-panel', title: options.title ?? label, onClick: (event) => { event.preventDefault(); options.onClick() } },
      label, ' ', h('b', null, text))
  }
  return h('span', { className: 'ps-metric' }, label, ' ', h('b', null, text))
}

/* ---------- page ---------- */

export function sessionsOfWorkspace(workspace) {
  return Array.isArray(workspace?.sessionIds) ? workspace.sessionIds.filter((id) => typeof id === 'string' && id !== '') : []
}

export function pickSession(workspaces, sessionsById) {
  let stored = null
  try {
    stored = sessionStorage.getItem(SESSION_KEY)
  } catch {
    stored = null
  }
  const storedLive = typeof stored === 'string' && stored !== '' && sessionsById?.[stored] !== undefined && (sessionsById[stored]?.retainedBy?.mainView ?? 0) > 0
  if (storedLive) return stored
  const candidates = (Array.isArray(workspaces) ? workspaces : []).filter((workspace) => sessionsOfWorkspace(workspace).length > 0)
    .slice()
    .sort((left, right) => String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')))
  for (const workspace of candidates) {
    const ids = sessionsOfWorkspace(workspace)
    const live = ids.find((id) => (sessionsById?.[id]?.retainedBy?.mainView ?? 0) > 0)
    if (live !== undefined) return live
  }
  if (typeof stored === 'string' && stored !== '' && sessionsById?.[stored] !== undefined) return stored
  return candidates[0] === undefined ? null : sessionsOfWorkspace(candidates[0])[0] ?? null
}

export class PanelBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidCatch(error, info) {
    console.error('[project-state-panel] render failed:', error, info?.componentStack ?? '')
  }
  render() {
    if (this.state.error === null) return this.props.children
    return h('div', { className: 'ps-root', role: 'main', 'aria-label': 'Project state' },
      h('div', { role: 'alert', style: { padding: 16 } },
      h('h1', { className: 'ps-title' }, 'Project state panel failed'),
      h('p', null, 'The projections were not drawn. The error is below and in the browser console.'),
      h('pre', { className: 'ps-pre' }, String(this.state.error?.message ?? this.state.error)),
      ),
    )
  }
}

export function BackIcon({ size = 16 }) {
  return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
    h('path', { d: 'M14.5 5.5 8 12l6.5 6.5', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }),
  )
}

export function SidebarToggleIcon({ size = 16 }) {
  return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
    h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2, stroke: 'currentColor', strokeWidth: 1.6 }),
    h('path', { d: 'M9.5 4.5v15', stroke: 'currentColor', strokeWidth: 1.6 }),
    h('path', { d: 'M6 9.5h1.5M6 12h1.5M6 14.5h1.5', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
  )
}

export function RightColumnIcon({ size = 16 }) {
  return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
    h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2, stroke: 'currentColor', strokeWidth: 1.6 }),
    h('path', { d: 'M14.5 4.5v15', stroke: 'currentColor', strokeWidth: 1.6 }),
    h('path', { d: 'M6.5 9.5h5M6.5 12.5h5', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
  )
}

/**
 * The owner's optimistic status, applied to the panel's one data object.
 *
 * WHY IT IS A PURE HELPER. The status badge is a controlled select: until `data` carries the
 * new status, the browser paints the old one back even though the board and the TASK already
 * changed. The patch therefore runs BEFORE the command, and after a refusal it is undone
 * with the same helper. It touches the index row and the loaded entity, nothing else.
 */
export function applyTaskStatus(data, taskId, status, written = null) {
  if (data === null || typeof data !== 'object') return data
  if (data.phase !== 'ready' && data.phase !== 'refreshing') return data
  if (data.index === null || typeof data.index !== 'object' || !Array.isArray(data.index.tasks)) return data
  // THE BOARD ALREADY ANSWERED WITH THE ROW IT WROTE. Its revision and updatedAt are the
  // same facts a re-read of the projection would return, so the row is patched from the
  // reply instead of reloading 484 rows for one status (REQ-306). A caller that has no
  // reply (the optimistic paint, a restore after a refusal) passes nothing.
  const patch = { status }
  if (written !== null && typeof written === 'object') {
    if (Number.isSafeInteger(written.revision)) patch.revision = written.revision
    if (typeof written.updatedAt === 'string' && written.updatedAt !== '') patch.updatedAt = written.updatedAt
  }
  const tasks = data.index.tasks.map((row) => (row.id === taskId ? { ...row, ...patch } : row))
  const entities = new Map(data.entities)
  const current = entities.get(taskId)
  if (current !== undefined && current.frontmatter !== undefined) {
    entities.set(taskId, { ...current, frontmatter: { ...current.frontmatter, ...patch } })
  }
  return { ...data, index: { ...data.index, tasks }, entities }
}

/**
 * The list behind the first number of the header. It draws the projection's own rows
 * (initiative, requirement, text, createdAt); the age is computed HERE for display only,
 * so unchanged analysis records keep the projection byte-identical.
 */
/**
 * THE DEBT LIST, IN THE WORDS OF CT-DEBT. Debt is the Analysis Record's answer, carried by
 * index.debt: unverified (including the legacy planned), violated, and a deferred
 * requirement whose date has passed; proven, withdrawn, superseded, backlog and a deferral
 * still in the future are not debt. Each row carries the status, the weight and the date,
 * because "still planned" was the wrong explanation of a number that also counts failures.
 */
