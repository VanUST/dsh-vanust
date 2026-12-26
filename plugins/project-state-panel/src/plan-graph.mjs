/* Plan graph: plan items, requirements, cases and tasks as nodes, linked by the data's own ids.
   Orientation is left to right: plan item -> requirement -> case -> task. Wide screens draw the
   SVG, narrow screens get the list fallback from PlanMode. Nothing is derived here that the
   projections do not carry: an edge exists only where a row names the linked id. */
import { h, useEffect, useRef, useState } from './core.mjs'
import { clampTitle, orderedPlanItems, planWindow } from './plan-window.mjs'
import { HistoryReview } from './entity-history.mjs'

export const GRAPH_KINDS = ['plan', 'req', 'case', 'task']
export const GRAPH_KIND_WORD = { plan: 'Plan item', req: 'Requirement', case: 'Case', task: 'Task' }
export const GRAPH_COLUMNS = { plan: 'Plan items', req: 'Requirements', case: 'Cases', task: 'Tasks' }

/** True when the viewport is narrow enough for the list fallback (wide when matchMedia is absent). */
export function useNarrow(maxWidth = 760) {
  const query = '(max-width: ' + maxWidth + 'px)'
  const read = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false)
  const [narrow, setNarrow] = useState(read)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const media = window.matchMedia(query)
    const change = () => setNarrow(media.matches)
    change()
    if (typeof media.addEventListener === 'function') media.addEventListener('change', change)
    return () => { if (typeof media.removeEventListener === 'function') media.removeEventListener('change', change) }
  }, [query])
  return narrow
}

export function graphTone(status) {
  const key = String(status ?? '')
  if (key === 'proven' || key === 'verified' || key === 'done' || key === 'passing') return 'ok'
  if (key === 'violated' || key === 'failed' || key === 'failing' || key === 'blocked' || key === 'cancelled') return 'bad'
  if (key === 'deferred' || key === 'stale' || key === 'flaky' || key === 'review' || key === 'active') return 'warn'
  if (key === 'withdrawn' || key === 'superseded' || key === 'dropped' || key === 'retired') return 'muted'
  return 'info'
}

/**
 * Build the nodes and edges from the rows the screen already has. A node key is kind:source-key;
 * an edge is added only for a link the rows name, never for a guessed relationship.
 */
export function buildPlanGraph({ initiatives = [], rows = [], tasks = [], cases = [] } = {}) {
  const nodes = []
  const edges = []
  const byKey = new Map()
  const add = (kind, sourceKey, id, label, extra = {}) => {
    const key = kind + ':' + String(sourceKey)
    if (byKey.has(key)) return key
    const node = { key, kind, id: String(id ?? ''), title: String(label ?? id ?? ''), ...extra }
    byKey.set(key, node)
    nodes.push(node)
    return key
  }
  const edge = (from, to) => {
    if (from !== undefined && to !== undefined && from !== to && !edges.some((entry) => entry.from === from && entry.to === to)) edges.push({ from, to })
  }
  const planKeys = new Map()
  for (const initiative of Array.isArray(initiatives) ? initiatives : []) {
    const id = String(initiative?.id ?? '')
    if (id !== '') planKeys.set(id, add('plan', id, id, initiative?.title ?? id, { status: String(initiative?.status ?? '') }))
  }
  const rowKeys = new Map()
  for (const row of Array.isArray(rows) ? rows : []) {
    const id = String(row?.id ?? '')
    if (id === '') continue
    const sourceKey = String(row?.key ?? id)
    const planId = String(row?.initiative ?? '')
    if (planId !== '' && !planKeys.has(planId)) planKeys.set(planId, add('plan', planId, planId, planId, { status: 'ready' }))
    const key = add('req', sourceKey, id, row?.title ?? row?.text ?? id, {
      status: String(row?.status ?? ''),
      draft: row?.draft === true,
      proofLabel: row?.proofLabel ? String(row.proofLabel) : '',
    })
    rowKeys.set(String(row?.id ?? ''), key)
    if (planId !== '') edge(planKeys.get(planId), key)
  }
  for (const task of Array.isArray(tasks) ? tasks : []) {
    const id = String(task?.id ?? '')
    if (id === '') continue
    const key = add('task', id, id, task?.title ?? id, { status: String(task?.status ?? '') })
    const linked = Array.isArray(task?.reqIds) && task.reqIds.length > 0 ? task.reqIds : (task?.reqId ? [task.reqId] : [])
    for (const reqId of linked) {
      const target = rowKeys.get(String(reqId))
      if (target !== undefined) edge(target, key)
    }
  }
  for (const row of Array.isArray(cases) ? cases : []) {
    const id = String(row?.id ?? '')
    if (id === '') continue
    const key = add('case', id, id, row?.title ?? id, { status: String(row?.status ?? '') })
    const reqId = String(row?.reqId ?? '')
    if (reqId !== '' && rowKeys.has(reqId)) edge(rowKeys.get(reqId), key)
  }
  return { nodes, edges }
}

function wrapTitle(text, limit = 28) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const word of words) {
    const next = line === '' ? word : line + ' ' + word
    if (next.length <= limit) { line = next; continue }
    if (line !== '') lines.push(line)
    line = word.length > limit ? word.slice(0, limit - 1) + '…' : word
  }
  if (line !== '') lines.push(line)
  if (lines.length === 0) return ['']
  if (lines.length <= 2) return lines
  return [lines[0], lines[1].slice(0, limit - 1) + '…']
}

const GRAPH_SHAPES = { plan: { rx: 12, colour: 'var(--ps-accent)' }, req: { rx: 4, colour: '#FFB020' }, case: { rx: 12, colour: '#A3E635' }, task: { rx: 6, colour: '#38BDF8' } }

export function PlanGraph({ initiatives = [], rows = [], tasks = [], cases = [], onOpenRequirement, onOpenMode }) {
  const [selected, setSelected] = useState(null)
  const [zoom, setZoom] = useState(1)
  const narrow = useNarrow()
  const { nodes, edges } = buildPlanGraph({ initiatives, rows, tasks, cases })
  if (nodes.length === 0) return h('p', { className: 'ps-empty' }, 'No plan nodes yet: add a requirement or a task.')
  const width = 1112
  const nodeWidth = 224
  const nodeHeight = 80
  const pad = 10
  const colX = { plan: 24, req: 304, case: 584, task: 864 }
  const rowY = (index) => 48 + index * 96
  const ordered = GRAPH_KINDS.flatMap((kind) => nodes.filter((node) => node.kind === kind))
  const place = new Map()
  const counters = { plan: 0, req: 0, case: 0, task: 0 }
  for (const node of ordered) {
    const row = counters[node.kind] ?? 0
    counters[node.kind] = row + 1
    place.set(node.key, { x: colX[node.kind] ?? 24, y: rowY(row) })
  }
  const height = 48 + Math.max(1, ...Object.values(counters)) * 96
  const active = nodes.find((node) => node.key === selected) ?? null
  const linksOf = (node) => {
    const out = edges.filter((entry) => entry.from === node.key).map((entry) => nodes.find((candidate) => candidate.key === entry.to)).filter(Boolean)
    const into = edges.filter((entry) => entry.to === node.key).map((entry) => nodes.find((candidate) => candidate.key === entry.from)).filter(Boolean)
    return { out, into }
  }
  const select = (key) => setSelected(key)
  const solidKinds = new Set(['plan>req', 'req>case', 'req>task'])
  const setZoomTo = (next) => setZoom(Math.min(2, Math.max(1, next)))
  return h('section', { className: 'ps-graph', 'aria-label': 'Plan graph' },
    h('p', { className: 'ps-graphlegend' },
      GRAPH_KINDS.map((kind, at) => h('span', { key: kind, className: 'ps-graphlegenditem' },
        at > 0 ? h('span', { className: 'ps-grapharrow', 'aria-hidden': 'true' }, '→ ') : null,
        h('span', { className: 'ps-graphswatch ps-gkind-' + kind, 'aria-hidden': 'true' }),
        GRAPH_KIND_WORD[kind]))),
    narrow ? null : h('div', { className: 'ps-graphtools', role: 'group', 'aria-label': 'Graph zoom' },
      h('button', { type: 'button', className: 'ps-btn small', disabled: zoom <= 1, onClick: () => setZoomTo(zoom - 0.25) }, 'Zoom out'),
      h('span', { className: 'ps-meta', role: 'status' }, Math.round(zoom * 100) + '%'),
      h('button', { type: 'button', className: 'ps-btn small', disabled: zoom >= 2, onClick: () => setZoomTo(zoom + 0.25) }, 'Zoom in'),
      h('button', { type: 'button', className: 'ps-btn small', disabled: zoom === 1, onClick: () => setZoomTo(1) }, 'Reset zoom')),
    narrow
      ? h('ul', { className: 'ps-graphlist', 'aria-label': 'Plan graph as a list' }, ordered.map((node) => h('li', { key: node.key },
          h('button', { type: 'button', className: 'ps-graphlistitem ps-gkind-' + node.kind + ' ps-tone-' + graphTone(node.draft ? 'draft' : node.status) + (selected === node.key ? ' sel' : ''), onClick: () => select(node.key), 'aria-pressed': selected === node.key },
            h('span', { className: 'ps-graphkind' }, GRAPH_KIND_WORD[node.kind]),
            h('code', null, node.id),
            h('span', { className: 'ps-graphlisttitle' }, node.title),
            node.status ? h('span', { className: 'ps-graphstatus' }, node.status) : null,
            node.proofLabel ? h('span', { className: 'ps-graphlistdetail' }, node.proofLabel) : null))))
      : h('div', { className: 'ps-graphscroll' }, h('svg', {
      className: 'ps-graphsvg',
      viewBox: '0 0 ' + width + ' ' + height,
      style: { width: width * zoom + 'px', maxWidth: 'none' },
      role: 'group',
      'aria-label': 'Plan graph: plan items lead to requirements, requirements to cases and tasks',
      preserveAspectRatio: 'xMidYMin meet',
    },
      h('defs', null, h('marker', { id: 'ps-graph-arrow', markerWidth: 8, markerHeight: 8, refX: 7, refY: 4, orient: 'auto', markerUnits: 'strokeWidth' },
        h('path', { d: 'M 0 0 L 8 4 L 0 8 z', className: 'ps-grapharrowhead' }))),
      h('g', { 'aria-hidden': 'true' }, GRAPH_KINDS.map((kind) => h('text', {
        key: 'head-' + kind, x: (colX[kind] ?? 24) + pad, y: 28, className: 'ps-graphcol',
      }, GRAPH_COLUMNS[kind]))),
      h('g', { 'aria-hidden': 'true', className: 'ps-graphedges' }, edges.map((entry) => {
        const from = place.get(entry.from)
        const to = place.get(entry.to)
        if (from === undefined || to === undefined) return null
        const fromKind = entry.from.split(':')[0]
        const toKind = entry.to.split(':')[0]
        const solid = solidKinds.has(fromKind + '>' + toKind)
        const x1 = from.x + nodeWidth
        const y1 = from.y + nodeHeight / 2
        const x2 = to.x - 2
        const y2 = to.y + nodeHeight / 2
        const bend = Math.max(20, Math.abs(x2 - x1) / 2)
        return h('path', {
          key: entry.from + '>' + entry.to,
          className: 'ps-graphedge' + (solid ? '' : ' ps-graphedge-extra'),
          d: 'M ' + x1 + ' ' + y1 + ' C ' + (x1 + bend) + ' ' + y1 + ', ' + (x2 - bend) + ' ' + y2 + ', ' + x2 + ' ' + y2,
          markerEnd: 'url(#ps-graph-arrow)',
        })
      })),
      ordered.map((node) => {
        const at = place.get(node.key)
        const shape = GRAPH_SHAPES[node.kind]
        const marked = node.kind === 'case' || node.kind === 'task'
        const tx = at.x + pad + (marked ? 16 : 0)
        const statusText = node.draft ? 'draft' : String(node.status ?? '')
        const chipWidth = Math.min(100, 24 + statusText.length * 5.6)
        const chipX = at.x + nodeWidth - pad - chipWidth
        const titleLines = wrapTitle(node.title)
        return h('g', {
          key: node.key,
          'data-gkey': node.key,
          className: 'ps-gnode ps-gkind-' + node.kind + ' ps-tone-' + graphTone(node.draft ? 'draft' : node.status) + (selected === node.key ? ' sel' : ''),
          role: 'button',
          tabIndex: 0,
          onClick: () => select(node.key),
          onFocus: () => select(node.key),
          onKeyDown: (event) => {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(node.key); return }
            const delta = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key]
            if (delta === undefined) return
            event.preventDefault()
            const row = Math.round((at.y - 48) / 96)
            const kindAt = GRAPH_KINDS.indexOf(node.kind)
            const candidates = ordered.filter((candidate) => candidate.kind === GRAPH_KINDS[Math.min(GRAPH_KINDS.length - 1, Math.max(0, kindAt + delta[0]))])
            const target = delta[1] === 0 ? candidates[Math.min(candidates.length - 1, row)] : candidates[row + delta[1]]
            if (target === undefined) return
            select(target.key)
            const svg = event.currentTarget.ownerSVGElement
            if (svg !== null) {
              const el = Array.from(svg.querySelectorAll('[data-gkey]')).find((candidate) => candidate.getAttribute('data-gkey') === target.key)
              if (el !== undefined && typeof el.focus === 'function') el.focus()
            }
          },
        },
          h('rect', { x: at.x, y: at.y, width: nodeWidth, height: nodeHeight, rx: shape.rx, className: 'ps-gnodebox' }),
          node.kind === 'case' ? h('circle', { cx: at.x + pad + 5, cy: at.y + 17, r: 5, className: 'ps-gmark' })
            : node.kind === 'task' ? h('rect', { x: at.x + pad, y: at.y + 12, width: 10, height: 10, className: 'ps-gmark' }) : null,
          node.proofLabel ? h('desc', null, node.proofLabel) : null,
          h('text', { x: tx, y: at.y + 22 }, h('tspan', { className: 'ps-graphid' }, node.id)),
          statusText === '' ? null : [
            h('rect', { key: 'chip', x: chipX, y: at.y + pad, width: chipWidth, height: 18, rx: 9, className: 'ps-graphchipbox' }),
            h('circle', { key: 'dot', cx: chipX + 8, cy: at.y + pad + 9, r: 2.5, className: 'ps-graphchipdot' }),
            h('text', { key: 'ctext', x: chipX + 14, y: at.y + pad + 13 }, h('tspan', { className: 'ps-graphchiptext' }, statusText)),
          ],
          h('text', { x: at.x + pad, y: at.y + 46, className: 'ps-graphlabel' }, titleLines.map((line, index) =>
            h('tspan', { key: 'line' + index, x: at.x + pad, dy: index === 0 ? 0 : 18 }, line))),
        )
      }),
    )),
    active === null
      ? h('p', { className: 'ps-meta ps-graphhint' }, 'Select a node to see its details and links.')
      : (() => {
          const links = linksOf(active)
          return h('div', { className: 'ps-graphdetail', role: 'region', 'aria-label': 'Selected plan node' },
            h('p', { className: 'ps-kicker' }, GRAPH_KIND_WORD[active.kind]),
            h('h3', null, active.id + ' — ' + active.title),
            active.status ? h('p', { className: 'ps-meta' }, 'Status: ' + active.status + (active.draft ? ' · Draft' : '')) : null,
            active.proofLabel ? h('p', { className: 'ps-meta' }, active.proofLabel) : null,
            links.into.length > 0 ? h('p', { className: 'ps-meta' }, 'From: ' + links.into.map((entry) => entry.id).join(', ')) : null,
            links.out.length > 0 ? h('p', { className: 'ps-meta' }, 'Leads to: ' + links.out.map((entry) => entry.id).join(', ')) : null,
            active.kind === 'req' && typeof onOpenRequirement === 'function'
              ? h('button', { type: 'button', className: 'ps-btn small', onClick: () => { onOpenRequirement(active.id); if (typeof onOpenMode === 'function') onOpenMode('req') } }, 'Open requirement')
              : null,
            active.kind === 'case' && typeof onOpenMode === 'function'
              ? h('button', { type: 'button', className: 'ps-btn small', onClick: () => onOpenMode('trace') }, 'Open cases')
              : null,
            active.kind === 'task' && typeof onOpenMode === 'function'
              ? h('button', { type: 'button', className: 'ps-btn small', onClick: () => onOpenMode('board') }, 'Open tasks')
              : null)
        })(),
  )
}

function planRequirements(item) {
  const entries = Array.isArray(item?.requirements) ? item.requirements : []
  return entries.map((entry) => (typeof entry === 'string' ? { id: entry, title: entry, status: '' } : entry))
    .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.id === 'string' && entry.id !== '')
}

function requirementProgress(item) {
  const reqs = planRequirements(item)
  const proven = reqs.filter((req) => String(req.status ?? '') === 'proven').length
  return { proven, total: reqs.length }
}

/**
 * The chronology: plan items in order grouped by batch, requirements in a second column linked
 * one edge per (item, requirement). The window and capacities come from plan-window.mjs; no
 * selection or layout is stored, and the narrow screen is the same order as a list.
 */
/** Selected plan item details in the shared right column; Escape closes and focus returns. */
export function PlanDetail({ item, onClose, history, reviews, reviewSummary }) {
  const closeRef = useRef(null)
  useEffect(() => {
    if (closeRef.current !== null) closeRef.current.focus()
    const onKeyDown = (event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  if (item === null || item === undefined) return h('aside', { className: 'ps-drawer' }, h('p', { className: 'ps-empty' }, 'The plan item is not in the current window.'))
  return h('aside', { className: 'ps-drawer', 'aria-label': 'Selected plan item' },
    h('div', { className: 'ps-drawerhead' },
      h('div', { className: 'grow' }, h('p', { className: 'ps-kicker' }, 'Plan item'), h('h2', { id: 'ps-drawer-title' }, item.id + ' — ' + item.title)),
      h('button', { ref: closeRef, type: 'button', className: 'ps-btn close icon', onClick: onClose, title: 'Close details (Escape)', 'aria-label': 'Close details' }, '✕'),
    ),
    item.body ? h('p', null, String(item.body)) : null,
    Array.isArray(item.unresolvedLinks) && item.unresolvedLinks.length > 0
      ? h('p', { className: 'ps-warnline', role: 'status' }, 'Link unresolved: ' + item.unresolvedLinks.map((link) => String(link.kind ?? '') + '/' + String(link.id ?? '')).join(', '))
      : null,
    h('p', { className: 'ps-meta' }, 'Created ' + String(item.createdAt ?? 'not recorded') + ', changed ' + String(item.updatedAt ?? 'not recorded')),
    h('p', { className: 'ps-meta' }, 'Batch: ' + (String(item.batchId ?? '') || 'No batch')),
    item.verification ? h('p', { className: 'ps-meta' }, 'Verification: ' + String(item.verification)) : null,
    item.completionCondition ? h('p', { className: 'ps-meta' }, 'Done when: ' + String(item.completionCondition)) : null,
    Array.isArray(item.stopReasons) && item.stopReasons.length > 0 ? h('p', { className: 'ps-meta' }, 'Stop if: ' + item.stopReasons.join('; ')) : null,
    h('p', { className: 'ps-meta' }, 'Requirements: ' + (planRequirements(item).map((req) => req.id).join(', ') || 'none')),
    Array.isArray(item.tasks) && item.tasks.length > 0
      ? h('ul', { className: 'ps-planlist' }, item.tasks.map((task) => h('li', { key: String(task.id) }, h('code', null, String(task.id)), ' ', h('span', null, String(task.title ?? '')), ' ', String(task.status ?? ''))))
      : h('p', { className: 'ps-meta' }, 'Tasks: none'),
    item.status ? h('p', { className: 'ps-meta' }, 'Status: ' + String(item.status)) : null,
    h(HistoryReview, { entityId: item.id, entityKind: 'plan', currentVersion: item.version ?? item.updatedAt, history, reviews, reviewSummary }))
}

export function PlanChronology({ value, narrow: forceNarrow, onOpenRequirement, onOpenMode, onOpenItem }) {
  const narrow = useNarrow()
  const [focusId, setFocusId] = useState(null)
  const [selected, setSelected] = useState(null)
  const [timelineId, setTimelineId] = useState(null)
  const view = planWindow(value, { selectedId: focusId })
  const showList = typeof forceNarrow === 'boolean' ? forceNarrow : narrow
  const allItems = orderedPlanItems(value?.items)
  if (view.items.length === 0) return h('p', { className: 'ps-empty' }, 'No plan items yet: add a plan item.')
  const selectedItem = selected?.type === 'item' ? view.items.find((item) => item.id === selected.id) ?? null : null
  const selectedRequirement = selected?.type === 'req' ? view.requirements.find((req) => req.id === selected.id) ?? null : null
  const chooseItem = (id) => { setFocusId(id); setSelected({ type: 'item', id }); if (typeof onOpenItem === 'function') onOpenItem(id) }
  const chooseRequirement = (id) => setSelected({ type: 'req', id })
  const itemX = 16
  const reqX = 572
  const cardW = 236
  const cardH = 72
  const rowH = 96
  const width = 1084
  const itemPlace = new Map()
  const groupPlaces = []
  let cursorY = 24
  for (const group of view.groups) {
    const headerY = cursorY + 16
    cursorY += 28
    const rows = []
    for (const id of group.items) {
      const item = view.items.find((entry) => entry.id === id)
      if (item === undefined) continue
      rows.push({ item, x: itemX, y: cursorY })
      itemPlace.set(id, { x: itemX, y: cursorY, cy: cursorY + cardH / 2 })
      cursorY += rowH
    }
    groupPlaces.push({ group, headerY, rows })
  }
  const reqPlace = new Map()
  const usedY = new Set()
  for (const requirement of view.requirements) {
    let y = requirement.itemIds.map((id) => itemPlace.get(id)?.y).filter((entry) => entry !== undefined).sort((a, b) => a - b)[0] ?? 24
    while (usedY.has(y)) y += rowH
    usedY.add(y)
    reqPlace.set(requirement.id, { x: reqX, y, cy: y + cardH / 2 })
  }
  let maxY = cursorY
  for (const place of reqPlace.values()) maxY = Math.max(maxY, place.y + cardH)
  const height = Math.max(140, maxY + 24)
  const details = typeof onOpenItem === 'function' ? null : selectedItem !== null
    ? h('div', { className: 'ps-chronodetail', role: 'region', 'aria-label': 'Selected plan item' },
        h('p', { className: 'ps-kicker' }, (selectedItem.source === 'initiative' ? 'Initiative' : 'Plan item') + (selectedItem.planned ? ' · planned' : '')),
        h('h3', null, selectedItem.id + ' — ' + selectedItem.title),
        selectedItem.body ? h('p', null, String(selectedItem.body)) : null,
        Array.isArray(selectedItem.unresolvedLinks) && selectedItem.unresolvedLinks.length > 0
          ? h('p', { className: 'ps-warnline', role: 'status' }, 'Link unresolved: ' + selectedItem.unresolvedLinks.map((link) => String(link.kind ?? '') + '/' + String(link.id ?? '')).join(', '))
          : null,
        h('p', { className: 'ps-meta' }, 'Created ' + String(selectedItem.createdAt ?? 'not recorded') + ', changed ' + String(selectedItem.updatedAt ?? 'not recorded')),
        h('p', { className: 'ps-meta' }, 'Batch: ' + (String(selectedItem.batchId ?? '') || 'No batch')),
        selectedItem.verification ? h('p', { className: 'ps-meta' }, 'Verification: ' + String(selectedItem.verification)) : null,
        selectedItem.completionCondition ? h('p', { className: 'ps-meta' }, 'Done when: ' + String(selectedItem.completionCondition)) : null,
        Array.isArray(selectedItem.stopReasons) && selectedItem.stopReasons.length > 0 ? h('p', { className: 'ps-meta' }, 'Stop if: ' + selectedItem.stopReasons.join('; ')) : null,
        h('p', { className: 'ps-meta' }, 'Requirements: ' + (planRequirements(selectedItem).map((req) => req.id).join(', ') || 'none')),
        Array.isArray(selectedItem.tasks) && selectedItem.tasks.length > 0
          ? h('ul', { className: 'ps-planlist' }, selectedItem.tasks.map((task) => h('li', { key: String(task.id) }, h('code', null, String(task.id)), ' ', h('span', null, String(task.title ?? '')), ' ', String(task.status ?? ''))))
          : h('p', { className: 'ps-meta' }, 'Tasks: none'),
        selectedItem.status ? h('p', { className: 'ps-meta' }, 'Status: ' + String(selectedItem.status)) : null)
    : selectedRequirement !== null
      ? h('div', { className: 'ps-chronodetail', role: 'region', 'aria-label': 'Selected requirement' },
          h('p', { className: 'ps-kicker' }, 'Requirement'),
          h('h3', null, selectedRequirement.id + ' — ' + selectedRequirement.title),
          h('p', { className: 'ps-meta' }, 'Status: ' + String(selectedRequirement.status || 'not recorded')),
          selectedRequirement.criteria !== null && selectedRequirement.criteria !== undefined ? h('p', { className: 'ps-meta' }, 'Criteria: ' + String(selectedRequirement.criteria)) : null,
          h('h4', null, 'Cases (' + selectedRequirement.cases.length + ')'),
          selectedRequirement.cases.length === 0
            ? h('p', { className: 'ps-meta' }, 'No cases linked.')
            : h('ul', { className: 'ps-planlist' }, selectedRequirement.cases.map((row) => h('li', { key: String(row.id) }, h('code', null, String(row.id)), ' ', String(row.status ?? '')))),
          h('h4', null, 'Tasks (' + selectedRequirement.tasks.length + ')'),
          selectedRequirement.tasks.length === 0
            ? h('p', { className: 'ps-meta' }, 'No tasks linked.')
            : h('ul', { className: 'ps-planlist' }, selectedRequirement.tasks.map((row) => h('li', { key: String(row.id) }, h('code', null, String(row.id)), ' ', h('span', null, String(row.title ?? '')), ' ', String(row.status ?? '')))),
          h('button', { type: 'button', className: 'ps-btn small', onClick: () => setTimelineId(selectedRequirement.id) }, 'Show in timeline'),
          timelineId === selectedRequirement.id
            ? h('ul', { className: 'ps-planlist' }, allItems.filter((item) => planRequirements(item).some((req) => req.id === selectedRequirement.id))
                .map((item) => h('li', { key: item.id }, h('button', { type: 'button', className: 'ps-btn small', onClick: () => chooseItem(item.id) }, item.id + ' — ' + item.title))))
            : null,
          selectedRequirement.id && typeof onOpenRequirement === 'function'
            ? h('button', { type: 'button', className: 'ps-btn small', onClick: () => onOpenRequirement(selectedRequirement.id) }, 'Open requirement')
            : null)
      : h('p', { className: 'ps-meta' }, 'Select a card to see its details.')
  const chip = (status, x, y) => {
    const text = String(status ?? '')
    if (text === '') return null
    const widthOf = Math.min(96, 24 + text.length * 5.4)
    return [
      h('rect', { key: 'cb', x: x - widthOf, y, width: widthOf, height: 18, rx: 9, className: 'ps-graphchipbox' }),
      h('circle', { key: 'cd', cx: x - widthOf + 8, cy: y + 9, r: 2.5, className: 'ps-graphchipdot' }),
      h('text', { key: 'ct', x: x - widthOf + 14, y: y + 13 }, h('tspan', { className: 'ps-graphchiptext' }, text)),
    ]
  }
  const itemCard = (item, x, y) => {
    const progress = requirementProgress(item)
    const tone = item.planned ? 'draft' : item.status === 'approved' ? 'ok' : 'info'
    return h('g', {
      key: item.id, 'data-plan-id': item.id,
      className: 'ps-chronocard ps-chronoitem ps-tone-' + tone + (item.planned ? ' planned' : '') + (selected?.type === 'item' && selected.id === item.id ? ' sel' : ''),
      role: 'button', tabIndex: 0,
      onClick: () => chooseItem(item.id),
      onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); chooseItem(item.id) } },
    },
      h('rect', { x, y, width: cardW, height: cardH, rx: 12, className: 'ps-cardbox' }),
      h('text', { x: x + 12, y: y + 16 }, h('tspan', { className: 'ps-chronoid' }, item.id)),
      chip(item.source === 'initiative' ? 'initiative' : item.planned ? 'planned' : item.status, x + cardW - 10, y + 8),
      h('text', { x: x + 12, y: y + 34, className: 'ps-chronotitle' }, clampTitle(item.title).map((line, index) => h('tspan', { key: index, x: x + 12, dy: index === 0 ? 0 : 17 }, line))),
      h('text', { x: x + 12, y: y + 64 }, h('tspan', { className: 'ps-chronoprogress' }, progress.proven + ' of ' + progress.total + ' proven')),
    )
  }
  const requirementCard = (requirement) => {
    const place = reqPlace.get(requirement.id)
    if (place === undefined) return null
    return h('g', {
      key: requirement.id, 'data-req-id': requirement.id,
      className: 'ps-chronocard ps-chronoreq' + (selected?.type === 'req' && selected.id === requirement.id ? ' sel' : ''),
      role: 'button', tabIndex: 0,
      onClick: () => chooseRequirement(requirement.id),
      onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); chooseRequirement(requirement.id) } },
    },
      h('rect', { x: place.x, y: place.y, width: cardW, height: cardH, rx: 4, className: 'ps-cardbox' }),
      h('text', { x: place.x + 12, y: place.y + 16 }, h('tspan', { className: 'ps-chronoid' }, requirement.id)),
      chip(requirement.status, place.x + cardW - 10, place.y + 8),
      h('text', { x: place.x + 12, y: place.y + 34, className: 'ps-chronotitle' }, clampTitle(requirement.title).map((line, index) => h('tspan', { key: index, x: place.x + 12, dy: index === 0 ? 0 : 17 }, line))),
      requirement.itemIds.length > 1
        ? h('text', { x: place.x + cardW - 12, y: place.y + 66, textAnchor: 'end' }, h('tspan', { className: 'ps-chronobadge' }, requirement.itemIds.length + ' items'))
        : null,
    )
  }
  const navRows = h('div', { className: 'ps-chrononav' },
    view.earlier > 0
      ? h('button', { type: 'button', className: 'ps-btn small', onClick: () => { chooseItem(view.previousId) } }, 'Earlier: ' + view.earlier + ' items')
      : null,
    view.later > 0
      ? h('button', { type: 'button', className: 'ps-btn small', onClick: () => { chooseItem(view.nextId) } }, 'Later: ' + view.later + ' planned')
      : null,
    view.extraRequirements.length > 0
      ? h('details', { className: 'ps-graphdetail' }, h('summary', null, 'More ' + view.extraRequirements.length + ' requirements'),
          h('ul', { className: 'ps-planlist' }, view.extraRequirements.map((req) => h('li', { key: req.id }, h('code', null, req.id), ' ', h('span', null, req.title), ' ', h('span', { className: 'ps-meta' }, req.status))))) 
      : null)
  if (showList) {
    return h('section', { className: 'ps-chrono', 'aria-label': 'Plan chronology' },
      h('p', { className: 'ps-meta' }, 'Plan items ' + (view.earlier + 1) + '–' + (view.earlier + view.items.length) + ' of ' + view.all),
      navRows,
      h('ul', { className: 'ps-graphlist ps-chronolist', 'aria-label': 'Plan chronology as a list' },
        view.items.map((item) => {
          const open = selected?.type === 'item' && selected.id === item.id
          return h('li', { key: item.id },
            h('button', { type: 'button', className: 'ps-graphlistitem ps-tone-' + (item.planned ? 'draft' : item.status === 'approved' ? 'ok' : 'info'), 'aria-expanded': open, onClick: () => chooseItem(item.id) },
              h('code', null, item.id), h('span', { className: 'ps-graphlisttitle' }, item.title), h('span', { className: 'ps-graphstatus' }, item.source === 'initiative' ? 'initiative' : item.planned ? 'planned' : String(item.status ?? '')),
              h('span', { className: 'ps-graphlistdetail' }, requirementProgress(item).proven + ' of ' + requirementProgress(item).total + ' proven')),
            open ? h('ul', { className: 'ps-planlist' }, planRequirements(item).map((req) => h('li', { key: req.id },
              h('button', { type: 'button', className: 'ps-btn small', onClick: () => chooseRequirement(req.id) }, req.id + ' — ' + (req.title ?? ''))))) : null,
            open && item.body ? h('p', { className: 'ps-meta' }, String(item.body)) : null,
            open && Array.isArray(item.unresolvedLinks) && item.unresolvedLinks.length > 0
              ? h('p', { className: 'ps-warnline', role: 'status' }, 'Link unresolved: ' + item.unresolvedLinks.map((link) => String(link.kind ?? '') + '/' + String(link.id ?? '')).join(', '))
              : null)
        })),
      details,
    )
  }
  return h('section', { className: 'ps-chrono', 'aria-label': 'Plan chronology' },
    h('p', { className: 'ps-graphlegend' },
      h('span', { className: 'ps-graphlegenditem' }, h('span', { className: 'ps-graphswatch ps-gkind-plan', 'aria-hidden': 'true' }), 'Plan item'),
      h('span', { className: 'ps-graphlegenditem' }, h('span', { className: 'ps-graphswatch ps-gkind-req', 'aria-hidden': 'true' }), 'Requirement'),
      h('span', { className: 'ps-graphlegenditem' }, 'Dashed: planned')),
    navRows,
    h('div', { className: 'ps-graphscroll' }, h('svg', {
      className: 'ps-graphsvg ps-chronosvg',
      viewBox: '0 0 ' + width + ' ' + height,
      style: { width: width + 'px', maxWidth: 'none' },
      role: 'group',
      'aria-label': 'Plan chronology: plan items in order, requirements linked to them',
      preserveAspectRatio: 'xMidYMin meet',
    },
      h('defs', null, h('marker', { id: 'ps-chrono-arrow', markerWidth: 8, markerHeight: 8, refX: 7, refY: 4, orient: 'auto', markerUnits: 'strokeWidth' },
        h('path', { d: 'M 0 0 L 8 4 L 0 8 z', className: 'ps-grapharrowhead' }))),
      h('g', { 'aria-hidden': 'true' }, groupPlaces.map((place) => [
        h('rect', { key: 'bar-' + place.group.batchId, x: itemX, y: place.headerY - 12, width: 3, height: 14, className: 'ps-chronogroupbar' }),
        h('text', { key: 'head-' + place.group.batchId, x: itemX + 9, y: place.headerY, className: 'ps-chronogroup' }, place.group.label + ' · ' + place.group.items.length + ' items'),
      ])),
      h('g', { 'aria-hidden': 'true', className: 'ps-graphedges' }, view.edges.map((edge, index) => {
        const from = itemPlace.get(edge.from)
        const to = reqPlace.get(edge.to)
        if (from === undefined || to === undefined) return null
        const x1 = from.x + cardW
        const y1 = from.cy
        const x2 = to.x - 2
        const y2 = to.cy
        const lane = itemX + cardW + 32 + (index % 6) * 42
        return h('path', {
          key: edge.from + '>' + edge.to,
          className: 'ps-graphedge',
          d: 'M ' + x1 + ' ' + y1 + ' C ' + lane + ' ' + y1 + ', ' + lane + ' ' + y2 + ', ' + x2 + ' ' + y2,
          markerEnd: 'url(#ps-chrono-arrow)',
        })
      })),
      h('g', null, groupPlaces.flatMap((place) => place.rows.map((row) => itemCard(row.item, row.x, row.y)))),
      h('g', null, view.requirements.map(requirementCard)),
    )),
    details,
  )
}
