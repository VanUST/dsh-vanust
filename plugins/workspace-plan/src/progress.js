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

// The owner's list is independent of the decomposition. Bind only the conditions
// for this work, so a change elsewhere does not discard an unrelated observation.
function ownerInputs(scopes) {
  const inputs = new Map()
  for (const group of Array.isArray(scopes) ? scopes : []) {
    if (!Array.isArray(group?.conditions) || !Array.isArray(group.steps)) continue
    const mapped = new Map(group.steps.map(s => [s?.work, []]))
    for (const c of group.conditions) mapped.get(c?.work)?.push([c?.id, c?.text, c?.criterionId])
    for (const [work, rows] of mapped) inputs.set(work, [group.id, group.source, rows])
  }
  return inputs
}

// Recover the independent list from the first planning event (and later additions).
// Never infer a withdrawal simply because a row disappeared from the editable plan.
function originalScopes(events) {
  const saved = new Map()
  for (const e of events) {
    const o = e?.originalScope
    if (!validPlanId(o?.id) || !Array.isArray(o.works) || !Array.isArray(o.conditions)) continue
    if (!saved.has(o.id)) saved.set(o.id, { id:o.id, title:o.title, source:o.source, works:new Set(), conditions:new Map() })
    const group = saved.get(o.id)
    for (const work of o.works) if (validPlanId(work)) group.works.add(work)
    for (const c of o.conditions) if (validPlanId(c?.id) && !group.conditions.has(c.id)) group.conditions.set(c.id, c)
  }
  return saved
}

function checkOwner(group, previous, requirements, original) {
  const seen = new Set(), linked = new Set(), gaps = new Set(), omitted = []
  const filled = s => typeof s === 'string' && !!s.trim()
  function gap(key, step) {
    gaps.add(key)
    if (step) (step.gaps ??= []).push(key)
  }
  if (!filled(group.source)) for (const s of previous.values()) gap('source', s)
  if (!Array.isArray(group.conditions) || !group.conditions.length) gap('conditions')
  for (const c of Array.isArray(group.conditions) ? group.conditions : []) {
    const step = previous.get(c?.work), req = requirements?.get(step?.requirement)
    if (!validPlanId(c?.id) || seen.has(c.id) || !filled(c.text) || !step || step.status === 'invalid' ||
        !filled(req?.source) || !validCriteria(req.criteria) || !req.criteria?.some(a => a.id === c.criterionId)) {
      gap(validPlanId(c?.id) ? c.id : 'condition', step)
    } else linked.add(step.work)
    seen.add(c?.id)
  }
  for (const [work, step] of previous) if (!linked.has(work)) gap(work, step)
  if (original) {
    for (const work of original.works) if (!previous.has(work)) gap(work)
    for (const c of original.conditions.values()) if (!seen.has(c.id)) {
      gap(c.id, previous.get(c.work))
      omitted.push(c)
    }
  }
  return { gaps: [...gaps], ...(omitted.length && { omitted }) }
}

// A version change before execution retains the original work and its owner conditions.
function matchesIntent(start, intent) {
  if (!start) return true
  if (start.op !== 'start' || start.requirement !== intent.requirement) return false
  const version = String(intent.version)
  if (start.plannedVersion === undefined) return start.version === version
  return start.plannedVersion === version && start.version !== version && start.agent?.role === 'architect' &&
    typeof start.detail === 'string' && !!start.detail.trim() && typeof start.next === 'string' && !!start.next.trim()
}

function scopeProgress(scopes, intents, heads, assess, requirements, stamps, originals = new Map()) {
  const groups = Array.isArray(scopes) ? [...scopes] : []
  const present = new Set(groups.map(g => g?.id))
  for (const g of originals.values()) if (!present.has(g.id)) groups.push({ id:g.id, title:g.title, steps:[] })
  const claimed = new Set(), duplicates = new Set(), ids = new Set()
  for (const group of groups) for (const s of Array.isArray(group?.steps) ? group.steps : []) {
    if (claimed.has(s?.work)) duplicates.add(s?.work)
    claimed.add(s?.work)
  }
  return groups.map(group => {
    const id = String(group?.id ?? ''), title = String(group?.title ?? id).slice(0,200)
    const previous = new Map(), steps = [], original = originals.get(id), unconfirmed = []
    const invalid = !validPlanId(id) || ids.has(id) || !Array.isArray(group?.steps) || !group.steps.length
    ids.add(id)
    if (invalid) return { id, title, invalid:true, steps, total:0, checked:0, complete:false,
      gaps:original ? [...original.works] : ['steps'] }
    const tracked = !!original || group.conditions !== undefined || group.steps.some(s => heads.get(s?.work)?.[0]?.ownerStamp)
    for (const spec of group.steps) {
      const work = typeof spec?.work === 'string' ? spec.work : ''
      const list = heads.get(work) ?? [], intent = intents.get(work), last = list[0] ?? intent
      const deps = spec?.dependsOn ?? []
      const broken = !work || duplicates.has(work) || !last || !Array.isArray(deps) ||
        deps.some(d => typeof d !== 'string' || !previous.has(d)) || new Set(deps).size !== deps.length
      const dependsOn = broken ? [] : deps.slice()
      const changed = last?.ownerStamp && last.ownerStamp !== stamps?.get(work)
      const status = broken ? 'invalid' : list.length > 1 ? 'conflict' : assess(last) ||
        (changed ? 'stale' : list.length ? last.op : 'planned')
      // A manually added step can precede its intent. Report the gap, never emit undefined.
      const item = { work, status, dependsOn, waiting:[],
        ...(last && { event:last.id, requirement:last.requirement }),
        version: String(last?.version ?? ''), title: String(last?.title ?? work).slice(0,160),
        next: String(last?.next ?? intent?.next ?? intent?.detail ?? '').slice(0,320) }
      if (tracked && status === 'checked' && (!last.ownerStamp || !last.review ||
          !requirements?.get(last.requirement)?.criteria?.every?.(c => last.observations?.some(o => o.criterionId === c.id && o.detail?.trim?.())))) {
        item.unconfirmed = true
        unconfirmed.push(work)
      }
      if (['blocked','question','issue','handoff','pause'].includes(status) && last.detail) item.reason = String(last.detail).slice(0,240)
      previous.set(work, item)
      steps.push(item)
    }
    const review = tracked ? checkOwner(group, previous, requirements, original) : null
    for (const item of steps) {
      item.waiting = item.dependsOn.filter(d => {
        const prior = previous.get(d)
        return prior.status !== 'checked' || prior.gaps?.length || prior.unconfirmed
      })
      if (item.waiting.length && ['planned','checked'].includes(item.status)) item.status = 'waiting'
      if (item.waiting.length && !item.reason) item.reason = 'Нужна проверка: ' + item.waiting.slice(0,5).join(', ')
    }
    const checked = steps.filter(s => s.status === 'checked').length
    return { id, title, steps, total: steps.length, checked,
      ...(tracked && { ...review, ...(unconfirmed.length && { unconfirmed }),
        complete: !review.gaps.length && !unconfirmed.length && checked === steps.length }) }
  })
}

if (typeof module !== 'undefined') module.exports = { matchesIntent, originalScopes, ownerInputs, requirementLinks, scopeProgress, taskContexts, validReview, validCriteria, validPlanId }
