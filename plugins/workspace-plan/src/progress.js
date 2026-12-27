// Shared by the journal reader and the sandboxed viewer. Only immutable IDs join
// work to a scope. Neither ordering nor a dependency grants authority to act.
function requirementLinks(requirements) {
  const rows = new Map(requirements.map(row => [row.id, row])), result = new Map()
  const pending = new Map(), queue = []
  for (const [id, row] of rows) {
    const replacedBy = typeof row.replacedBy === 'string' && row.replacedBy.trim() ? row.replacedBy.trim() : null
    const inactive = (row.withdrawn !== undefined && row.withdrawn !== false) || !!replacedBy
    result.set(id, { inactive, replacedBy, reasons: [], dependencies: [], dependents: [] })
  }
  for (const [id, row] of rows) {
    const item = result.get(id), refs = row.dependsOn ?? []
    if (!Array.isArray(refs) || (row.replacedBy != null && !item.replacedBy)) item.reasons.push(id)
    let count = 0
    const unique = new Set()
    for (const ref of Array.isArray(refs) ? refs : []) {
      const target = ref?.id, other = result.get(target)
      if (typeof target !== 'string' || !target || unique.has(target)) { item.reasons.push(id); continue }
      unique.add(target)
      item.dependencies.push(target)
      if (other) { other.dependents.push(id); count++ }
      if (!other || other.inactive || !String(ref.version ?? '').trim() ||
          String(rows.get(target).version) !== String(ref.version)) item.reasons.push(target)
    }
    pending.set(id, count)
    if (!count) queue.push(id)
  }
  // Propagate the immediate reason, not the whole transitive closure. Nodes
  // left over are in, or depend on, a cycle. Never recurse on project input.
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i], item = result.get(id)
    for (const child of item.dependents) {
      const next = result.get(child)
      if (item.reasons.length && !next.reasons.includes(id)) next.reasons.push(id)
      pending.set(child, pending.get(child) - 1)
      if (!pending.get(child)) queue.push(child)
    }
  }
  for (const [id, n] of pending) if (n) {
    const item = result.get(id)
    for (const dep of item.dependencies) if (pending.get(dep) && !item.reasons.includes(dep)) item.reasons.push(dep)
  }
  return result
}

// A scope is only an ordered list of work references. Titles, versions, checks
// and observations belong to the actual intentions and work heads, never here.
function scopeProgress(scopes, intents, heads, assess) {
  if (!Array.isArray(scopes)) return []
  const claimed = new Set(), duplicates = new Set(), ids = new Set()
  for (const group of scopes) for (const s of Array.isArray(group?.steps) ? group.steps : []) {
    if (claimed.has(s?.work)) duplicates.add(s?.work)
    claimed.add(s?.work)
  }
  return scopes.map(group => {
    const id = String(group?.id ?? ''), title = String(group?.title ?? id).slice(0,200)
    const previous = new Map(), steps = []
    const invalid = !id || ids.has(id) || !Array.isArray(group?.steps) || !group.steps.length
    ids.add(id)
    if (invalid) return { id, title, invalid: true, steps, total: 0, checked: 0 }
    for (const spec of group.steps) {
      const work = typeof spec?.work === 'string' ? spec.work : ''
      const list = heads.get(work) ?? [], intent = intents.get(work), last = list[0] ?? intent
      const deps = spec?.dependsOn ?? []
      const broken = !work || duplicates.has(work) || !last || !Array.isArray(deps) ||
        deps.some(d => typeof d !== 'string' || !previous.has(d)) || new Set(deps).size !== deps.length
      const dependsOn = broken ? [] : deps.slice()
      const waiting = dependsOn.filter(d => previous.get(d).status !== 'checked')
      const observed = broken ? 'invalid' : list.length > 1 ? 'conflict' : assess(last) ||
        (list.length ? last.op : 'planned')
      const status = waiting.length && (observed === 'planned' || observed === 'checked') ? 'waiting' : observed
      const item = { work, status, dependsOn, waiting, event: last?.id, requirement: last?.requirement,
        version: String(last?.version ?? ''), title: String(last?.title ?? work).slice(0,160),
        next: String(last?.next ?? intent?.next ?? intent?.detail ?? '').slice(0,320) }
      previous.set(work, item)
      steps.push(item)
    }
    return { id, title, steps, total: steps.length, checked: steps.filter(s => s.status === 'checked').length }
  })
}

if (typeof module !== 'undefined') module.exports = { requirementLinks, scopeProgress }
