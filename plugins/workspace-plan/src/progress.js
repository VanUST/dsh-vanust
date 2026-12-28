// Shared by the journal reader and the sandboxed viewer. Only immutable IDs join
// work to a scope. Neither ordering nor a dependency grants authority to act.
// The plan keeps one append-only sequence per fact. Only a pinned, current
// revision can be used. Invalid links stop their consumers, not other work.
function taskContexts(plan) {
  const latest = new Map(), invalid = new Set(), result = new Map()
  const text = s => typeof s === 'string' && s.trim()
  for (const entry of Array.isArray(plan.context) ? plan.context : []) {
    const id = entry?.id, version = entry?.version
    if (!text(id) || !Number.isSafeInteger(version) || version < 1 ||
        !['fact','assumption','decision','question'].includes(entry.kind) ||
        !text(entry.source) || !text(entry.text) || (latest.get(id)?.version ?? 0) >= version) {
      invalid.add(id); continue
    }
    latest.set(id, { id, version, kind: entry.kind, text: entry.text, source: entry.source })
  }
  for (const row of plan.requirements) {
    if (!row || row.contextRefs === undefined) continue
    const entries = [], review = [], seen = new Set()
    if (!Array.isArray(row.contextRefs)) review.push(row.id)
    else for (const ref of row.contextRefs) {
      const id = ref?.id, current = latest.get(id)
      if (!current || invalid.has(id) || seen.has(id)) { review.push(text(id) ? id : row.id); continue }
      seen.add(id)
      entries.push(current)
      if (current.version !== ref.version || current.kind === 'question') review.push(id)
    }
    result.set(row.id, { entries, review })
  }
  return result
}

function validPlanId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-][A-Za-z0-9._:-]{0,95}$/.test(value) && !Object.hasOwn(Object.prototype, value)
}

function validCriteria(criteria) {
  return criteria === undefined || (Array.isArray(criteria) && criteria.length > 0 && criteria.length <= 100 &&
    criteria.every(c => validPlanId(c?.id) && typeof c.text === 'string' && c.text.trim()) &&
    new Set(criteria.map(c => c.id)).size === criteria.length)
}

function validReview(e, parent) {
  if (e.reviewRequired !== undefined && (e.op !== 'submit' || e.reviewRequired !== true)) return false
  if (e.review === undefined) return e.op !== 'checked' || !parent?.reviewRequired
  return e.op === 'checked' && ['intent','scenario','observed'].every(key =>
    typeof e.review?.[key] === 'string' && e.review[key].trim() && e.review[key].length <= 512)
}

function requirementLinks(requirements, contexts = new Map()) {
  const rows = new Map(requirements.map(row => [row.id, row])), result = new Map()
  const pending = new Map(), queue = []
  for (const [id, row] of rows) {
    const replacedBy = typeof row.replacedBy === 'string' && row.replacedBy.trim() ? row.replacedBy.trim() : null
    const inactive = (row.withdrawn !== undefined && row.withdrawn !== false) || !!replacedBy
    const context = contexts.get(id)
    const invalidCriteria = !validCriteria(row.criteria)
    result.set(id, { inactive, replacedBy, invalidCriteria, reasons: [], dependencies: [], dependents: [],
      ...(context && { context }),
      get needsReview() { return invalidCriteria || this.reasons.length > 0 || !!context?.review.length },
    })
  }
  for (const [id, row] of rows) {
    const item = result.get(id), refs = row.dependsOn === undefined ? [] : row.dependsOn
    if (!Array.isArray(refs) || (row.replacedBy != null && !item.replacedBy)) item.reasons.push(id)
    let count = 0
    const unique = new Set()
    for (const ref of Array.isArray(refs) ? refs : []) {
      const target = ref?.id, other = result.get(target)
      if (!validPlanId(target) || unique.has(target)) { item.reasons.push(id); continue }
      unique.add(target)
      item.dependencies.push(target)
      if (other) { other.dependents.push(id); count++ }
      if (!other || other.inactive || !['number','string'].includes(typeof ref.version) || !String(ref.version).trim() ||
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
      if (item.needsReview && !next.reasons.includes(id)) next.reasons.push(id)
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

if (typeof module !== 'undefined') module.exports = { requirementLinks, scopeProgress, taskContexts, validReview, validCriteria, validPlanId }
