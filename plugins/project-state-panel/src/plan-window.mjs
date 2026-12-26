/* Plan window: the pure slice of the v2 plan projection the chronology screen draws. It reads
   the file the core wrote and returns the same shape for every caller; nothing is stored here.
   Budgets: at most 8 plan items (up to 2 before the focus item, the item, the rest after), at
   most 12 requirement nodes linked by those items, at most 80 edges. */
export const PLAN_WINDOW_LIMITS = { before: 2, items: 8, requirements: 12, edges: 80 }

const orderOf = (item) => (typeof item?.order === 'number' && Number.isFinite(item.order) ? item.order : 0)

/** Order of the sequence: order ascending, then id ascending. Rejected items are not rows. */
export function orderedPlanItems(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => item !== null && typeof item === 'object' && typeof item.id === 'string' && item.id !== '' && item.status !== 'rejected')
    .slice()
    .sort((left, right) => orderOf(left) - orderOf(right) || left.id.localeCompare(right.id))
}

function requirementsOf(item) {
  const entries = Array.isArray(item?.requirements) ? item.requirements : []
  return entries.map((entry) => (typeof entry === 'string' ? { id: entry, title: entry, status: '' } : entry))
    .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.id === 'string' && entry.id !== '')
}

/** Two lines of at most 26 characters from the title; the full title stays on the selected item. */
export function clampTitle(title) {
  const value = String(title ?? '').replace(/\s+/g, ' ').trim()
  const limit = 52
  if (value.length <= limit) {
    const lines = []
    let rest = value
    while (rest.length > 26) { lines.push(rest.slice(0, 26).trim()); rest = rest.slice(26).trim() }
    if (rest !== '') lines.push(rest)
    return lines.slice(0, 2)
  }
  const kept = value.slice(0, limit - 1).trimEnd() + '…'
  return [kept.slice(0, 26).trim(), kept.slice(26, 52).trim()].filter(Boolean)
}

function linkedCasesAndTasks(value, visibleItems, requirementId) {
  const cases = []
  const tasks = []
  const seen = new Set()
  const addCase = (row) => { if (row && typeof row === 'object' && !seen.has('c:' + row.id)) { seen.add('c:' + row.id); cases.push(row) } }
  const addTask = (row) => { if (row && typeof row === 'object' && !seen.has('t:' + row.id)) { seen.add('t:' + row.id); tasks.push(row) } }
  for (const row of Array.isArray(value?.cases) ? value.cases : []) if (String(row?.reqId ?? '') === requirementId) addCase(row)
  for (const row of Array.isArray(value?.tasks) ? value.tasks : []) {
    const linked = Array.isArray(row?.reqIds) ? row.reqIds : (row?.reqId ? [row.reqId] : [])
    if (linked.map(String).includes(requirementId)) addTask(row)
  }
  for (const item of visibleItems) {
    if (!requirementsOf(item).some((entry) => entry.id === requirementId)) continue
    for (const row of Array.isArray(item?.cases) ? item.cases : []) addCase(row)
    for (const row of Array.isArray(item?.tasks) ? item.tasks : []) addTask(row)
  }
  return { cases, tasks }
}

export function planWindow(value, options = {}) {
  const limits = {
    before: Number.isFinite(options.before) ? options.before : PLAN_WINDOW_LIMITS.before,
    items: Number.isFinite(options.items) ? options.items : PLAN_WINDOW_LIMITS.items,
    requirements: Number.isFinite(options.requirements) ? options.requirements : PLAN_WINDOW_LIMITS.requirements,
    edges: Number.isFinite(options.edges) ? options.edges : PLAN_WINDOW_LIMITS.edges,
  }
  const all = orderedPlanItems(value?.items)
  if (all.length === 0) {
    return { all: 0, items: [], requirements: [], extraRequirements: [], edges: [], groups: [], earlier: 0, later: 0, laterPlanned: 0, item: null, anchorId: null, moreRequirements: 0, requirementTotal: 0 }
  }
  const idOf = (candidate) => (candidate === null || candidate === undefined ? null : String(candidate))
  const anchorId = idOf(value?.anchor?.planId)
  const selectedId = idOf(options.selectedId)
  const focusId = (selectedId !== null && all.some((item) => item.id === selectedId) ? selectedId
    : anchorId !== null && all.some((item) => item.id === anchorId) ? anchorId
      : all[0].id)
  const focusIndex = all.findIndex((item) => item.id === focusId)
  const start = Math.max(0, Math.min(all.length - limits.items, focusIndex - limits.before))
  const visible = all.slice(start, start + limits.items)
  const earlier = start
  const later = all.length - start - visible.length
  const laterPlanned = all.slice(start + visible.length).filter((item) => item.planned === true || item.status === 'proposed').length

  const byRequirement = new Map()
  for (const item of visible) {
    for (const requirement of requirementsOf(item)) {
      let entry = byRequirement.get(requirement.id)
      if (entry === undefined) {
        entry = { id: requirement.id, reqId: requirement.reqId ?? requirement.id, title: String(requirement.title ?? requirement.id), status: String(requirement.status ?? ''), criteria: requirement.criteria ?? null, itemIds: [] }
        byRequirement.set(requirement.id, entry)
      }
      if (!entry.itemIds.includes(item.id)) entry.itemIds.push(item.id)
    }
  }
  const requirementTotal = byRequirement.size
  const requirements = []
  const extraRequirements = []
  const edges = []
  for (const [id, entry] of byRequirement) {
    if (requirements.length >= limits.requirements) { extraRequirements.push({ id, title: entry.title, status: entry.status, itemIds: entry.itemIds }); continue }
    const pair = linkedCasesAndTasks(value, visible, id)
    requirements.push({ ...entry, items: entry.itemIds, cases: pair.cases, tasks: pair.tasks })
  }
  for (const item of visible) {
    for (const requirement of requirementsOf(item)) {
      if (!requirements.some((node) => node.id === requirement.id)) continue
      if (edges.length >= limits.edges) break
      if (!edges.some((edge) => edge.from === item.id && edge.to === requirement.id)) edges.push({ from: item.id, to: requirement.id })
    }
  }

  const groups = []
  const groupOfBatch = new Map(Array.isArray(value?.groups) ? value.groups.map((group) => [String(group?.batchId ?? ''), group]) : [])
  for (const item of visible) {
    const batchId = String(item?.batchId ?? '')
    let group = groups.find((entry) => entry.batchId === batchId)
    if (group === undefined) {
      const source = groupOfBatch.get(batchId)
      group = { batchId, label: batchId === '' ? 'No batch' : batchId, total: Array.isArray(source?.items) ? source.items.length : 0, items: [] }
      groups.push(group)
    }
    group.items.push(item.id)
    if (group.total === 0) group.total = group.items.length
  }
  return {
    all: all.length,
    items: visible,
    requirements,
    edges,
    groups,
    earlier,
    later,
    laterPlanned,
    item: all[focusIndex],
    anchorId: focusId,
    previousId: start > 0 ? all[start - 1].id : null,
    nextId: start + visible.length < all.length ? all[start + visible.length].id : null,
    moreRequirements: Math.max(0, requirementTotal - requirements.length),
    extraRequirements,
    requirementTotal,
  }
}
/** The first shape problem of the v2 projection the window reads, or null when it can be drawn. */
export function planV2Problem(value) {
  if (value.complete !== true) {
    const problems = Array.isArray(value.problems) ? value.problems.map(String).filter((problem) => problem !== '') : []
    return 'plan.json is marked incomplete' + (problems.length === 0 ? '' : ': ' + problems.join('; '))
  }
  if (value.counts === null || typeof value.counts !== 'object' || Array.isArray(value.counts)) return 'plan.json has no counters'
  if (!Array.isArray(value.items)) return 'The plan has no list of items'
  const ids = new Set()
  for (const item of value.items) {
    if (item === null || typeof item !== 'object' || typeof item.id !== 'string' || item.id === '') return 'A plan item has no id'
    if (ids.has(item.id)) return `A plan item lists ${item.id} twice`
    ids.add(item.id)
    if (typeof item.title !== 'string') return 'A plan item has no title'
    if (typeof item.order !== 'number' || !Number.isFinite(item.order)) return `A plan item ${item.id} has no order`
    if (typeof item.status !== 'string') return `A plan item ${item.id} has no status`
    if (!Array.isArray(item.requirements)) return `A plan item ${item.id} has no requirements`
  }
  if (value.groups !== undefined && !Array.isArray(value.groups)) return 'plan.json has no groups array'
  return null
}

/** Status tone shared by the graph nodes and chips. */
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

export function wrapTitle(text, limit = 28) {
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

export function planRequirements(item) {
  const entries = Array.isArray(item?.requirements) ? item.requirements : []
  return entries.map((entry) => (typeof entry === 'string' ? { id: entry, title: entry, status: '' } : entry))
    .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.id === 'string' && entry.id !== '')
}

export function requirementProgress(item) {
  const reqs = planRequirements(item)
  const proven = reqs.filter((req) => String(req.status ?? '') === 'proven').length
  return { proven, total: reqs.length }
}
