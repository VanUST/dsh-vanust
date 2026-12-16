/**
 * PURPOSE
 *   The state-ledger half of document intake: match parsed plan items to state/plan/PLAN-nnn.md,
 *   resolve their links to REQ/TEST/TASK rows, preview added/changed/removed items and commit the
 *   owner's plan items through the project state core after requirements and cases are written.
 * INPUTS
 *   cwd, parsed plan items, the project state core (provided or loaded from the checkout).
 * OUTPUTS
 *   planPreviewItems -> {added, changed, removed}; commitPlanItems -> committed.items groups.
 * KEYWORDS
 *   document intake, plan item, state core, links, revision, idempotent
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const textOf = (value) => typeof value === 'string' ? value.trim() : ''
const stringsOf = (value) => Array.isArray(value) ? value.filter((entry) => typeof entry === 'string').map((entry) => entry.trim()).filter((entry) => entry !== '') : []
const same = (left, right) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null)

/** The state core for this workspace: an injected service or the checkout's project-state core. */
export async function stateFor(cwd, input = {}) {
  const provided = input.state ?? input.core
  if (provided !== undefined && provided !== null) {
    try { return typeof provided.open === 'function' ? provided.open(cwd) : provided } catch { return null }
  }
  const candidates = [
    join(cwd, 'plugins', 'project-state', 'lib', 'core.mjs'),
    fileURLToPath(new URL('../../../plugins/project-state/lib/core.mjs', import.meta.url)),
    fileURLToPath(new URL('../../../plugins/dsh-project-state/lib/core.mjs', import.meta.url)),
  ]
  for (const path of candidates) {
    if (!existsSync(path)) continue
    try {
      const mod = await import(pathToFileURL(path).href)
      if (typeof mod.createStateService !== 'function') continue
      const state = mod.createStateService({ cwd })
      if (state?.ready) await state.ready
      return state
    } catch {
      // Try the next location of the project state core.
    }
  }
  return null
}

async function stateRows(state, kind) {
  if (state === null || state === undefined) return []
  try {
    const listed = await state.list(kind)
    return Array.isArray(listed?.rows) ? listed.rows : []
  } catch {
    return []
  }
}

/** The plan items the ledger already holds for this analysis record, keyed by itemId. */
export async function currentPlanItems(state, initiative) {
  const items = new Map()
  if (state === null || state === undefined || initiative === '') return items
  for (const row of await stateRows(state, 'plan')) {
    if (row.recordId !== initiative || textOf(row.itemId) === '') continue
    let full = null
    try {
      const got = await state.get(row.id)
      if (got?.ok !== false) full = got
    } catch {
      full = null
    }
    items.set(row.itemId, { planId: row.id, frontmatter: full?.frontmatter ?? row, body: full?.body ?? '', revision: full?.frontmatter?.revision ?? row.revision })
  }
  return items
}

/** Resolve document link references to the typed state entities the plan link can point at. */
export async function resolvePlanLinks(state, initiative, links = []) {
  const resolved = []
  const unresolved = []
  if (!Array.isArray(links) || links.length === 0) return { resolved, unresolved }
  const reqs = await stateRows(state, 'req')
  const tests = await stateRows(state, 'test')
  const tasks = await stateRows(state, 'task')
  for (const link of links) {
    const kind = textOf(link?.kind)
    const id = textOf(link?.id)
    if (id === '') continue
    let target = null
    if (kind === 'req') {
      if (/^REQ-\d+$/.test(id)) target = { kind: 'req', id }
      else {
        const row = reqs.find((candidate) => candidate.id === id
          || (candidate.analysisRef?.initiative === initiative && String(candidate.analysisRef?.requirementId ?? '') === id))
        if (row !== undefined) target = { kind: 'req', id: row.id }
      }
    } else if (kind === 'test' || kind === 'case') {
      if (/^TEST-\d+$/.test(id)) target = { kind: 'test', id }
      else {
        const row = tests.find((candidate) => candidate.id === id || String(candidate.caseId ?? '') === id)
        if (row !== undefined) target = { kind: 'test', id: row.id }
      }
    } else if (kind === 'task') {
      if (/^TASK-\d+$/.test(id)) target = { kind: 'task', id }
      else {
        const row = tasks.find((candidate) => candidate.id === id || String(candidate.boardId ?? '') === id)
        if (row !== undefined) target = { kind: 'task', id: row.id }
      }
    }
    if (target === null) unresolved.push({ kind, id })
    else if (!resolved.some((entry) => entry.kind === target.kind && entry.id === target.id)) resolved.push(target)
  }
  return { resolved, unresolved }
}

/** The canonical execution fields of one parsed plan item. */
export function planCanonical(item, initiative, index) {
  return {
    recordId: initiative,
    itemId: textOf(item.id),
    title: textOf(item.title) || textOf(item.id),
    body: textOf(item.body) || textOf(item.description),
    order: Number.isSafeInteger(item.order) ? item.order : index,
    verification: textOf(item.verification) || null,
    completionCondition: textOf(item.completionCondition) || null,
    stopReasons: stringsOf(item.stopReasons),
    batchId: textOf(item.batchId) || null,
  }
}

/** The status an owner commit reaches: unresolved links keep the item proposed, never approved. */
export function planStatusOf(item, unresolved) {
  const asked = textOf(item.askedStatus === undefined ? item.status : item.askedStatus)
  if (asked === 'rejected') return 'rejected'
  if (asked === 'proposed') return 'proposed'
  return unresolved.length > 0 ? 'proposed' : 'approved'
}

const linksOfFrontmatter = (fm) => (Array.isArray(fm?.links) ? fm.links : []).map((link) => ({ kind: String(link.kind ?? ''), id: String(link.id ?? '') }))
const linksDiffer = (existing, wanted) => existing.length !== wanted.length || wanted.some((link) => !existing.some((item) => item.kind === link.kind && item.id === link.id))

/** Preview the plan items against the ledger's current plan rows. */
export async function planPreviewItems(state, currentPlans, parsedItems, initiative) {
  const added = []
  const changed = []
  const removed = []
  const parsedIds = new Set(parsedItems.map((entity) => entity.id))
  for (let index = 0; index < parsedItems.length; index += 1) {
    const entity = parsedItems[index]
    const canonical = planCanonical(entity, initiative, index)
    const resolved = await resolvePlanLinks(state, initiative, entity.links)
    const desiredStatus = planStatusOf(entity, resolved.unresolved)
    const existing = currentPlans.get(canonical.itemId)
    const shown = { ...entity, order: canonical.order, askedStatus: textOf(entity.status) || null, status: desiredStatus, ...(resolved.unresolved.length === 0 ? {} : { unresolvedLinks: resolved.unresolved }) }
    if (existing === undefined) {
      added.push(shown)
      continue
    }
    const fm = existing.frontmatter
    const diffs = []
    if (canonical.title !== textOf(fm.title)) diffs.push('title')
    if (canonical.body !== textOf(existing.body)) diffs.push('body')
    if (canonical.order !== (Number.isSafeInteger(fm.order) ? fm.order : canonical.order)) diffs.push('order')
    if (canonical.verification !== null && canonical.verification !== (textOf(fm.verification) || null)) diffs.push('verification')
    if (canonical.completionCondition !== null && canonical.completionCondition !== (textOf(fm.completionCondition) || null)) diffs.push('completionCondition')
    if (!same(canonical.stopReasons, stringsOf(fm.stopReasons))) diffs.push('stopReasons')
    if (canonical.batchId !== null && canonical.batchId !== (textOf(fm.batchId) || null)) diffs.push('batchId')
    if (desiredStatus !== textOf(fm.status)) diffs.push('status')
    if (linksDiffer(linksOfFrontmatter(fm), resolved.resolved)) diffs.push('links')
    if (diffs.length > 0) changed.push({ ...shown, changes: diffs })
  }
  for (const [itemId, entry] of currentPlans) {
    if (parsedIds.has(itemId)) continue
    removed.push({ id: itemId, planId: entry.planId, title: textOf(entry.frontmatter.title), status: textOf(entry.frontmatter.status) })
  }
  return { added, changed, removed }
}

/** Commit the plan items through the state core in the owner's name; updates are idempotent. */
export async function commitPlanItems({ state, currentPlans, parsed, added, changed, committed, initiative }) {
  for (const item of [...added, ...changed]) {
    const index = Math.max(parsed.items.findIndex((row) => row.id === item.id), 0)
    const canonical = planCanonical(item, initiative, index)
    const resolved = await resolvePlanLinks(state, initiative, item.links)
    const desiredStatus = planStatusOf(item, resolved.unresolved)
    if (state === null || state === undefined) {
      committed.items.refused.push({ id: canonical.itemId, code: 'state_core_unavailable', message: 'no project state core to write the plan item', part: 'plan' })
      continue
    }
    if (initiative === '') {
      committed.items.refused.push({ id: canonical.itemId, code: 'analysis_required', message: 'no Analysis Record id to own the plan item', part: 'plan' })
      continue
    }
    const existing = currentPlans.get(canonical.itemId)
    try {
      if (existing === undefined) {
        const payload = {
          title: canonical.title, body: canonical.body, recordId: initiative, itemId: canonical.itemId,
          order: canonical.order, origin: 'human', status: 'proposed',
          ...(canonical.verification === null ? {} : { verification: canonical.verification }),
          ...(canonical.completionCondition === null ? {} : { completionCondition: canonical.completionCondition }),
          ...(canonical.stopReasons.length === 0 ? {} : { stopReasons: canonical.stopReasons }),
          ...(canonical.batchId === null ? {} : { batchId: canonical.batchId }),
          ...(resolved.resolved.length === 0 ? {} : { links: resolved.resolved }),
        }
        const created = await state.create('plan', payload)
        if (created?.ok === false) {
          committed.items.refused.push({ id: canonical.itemId, code: created.code ?? 'plan_write_failed', message: created.message ?? 'the state core refused the plan item', part: 'plan' })
          continue
        }
        let revision = Number.isInteger(created.revision) ? created.revision : 1
        let status = 'proposed'
        if (desiredStatus !== 'proposed') {
          const confirmed = await state.update(created.id, { expectedRevision: revision, origin: 'human', status: desiredStatus })
          if (confirmed?.ok === false) {
            committed.items.refused.push({ id: canonical.itemId, planId: created.id, code: confirmed.code ?? 'plan_confirm_failed', message: confirmed.message ?? 'the owner confirmation was refused', part: 'plan' })
          } else {
            revision = Number.isInteger(confirmed.revision) ? confirmed.revision : revision
            status = desiredStatus
          }
        }
        committed.items.written.push({ id: canonical.itemId, planId: created.id, action: 'created', revision, status })
        if (status !== 'approved') {
          committed.items.unapproved.push({ id: canonical.itemId, planId: created.id, status, ...(resolved.unresolved.length > 0 ? { code: 'plan_link_unresolved', message: 'an unresolved link keeps the plan item unapproved', links: resolved.unresolved } : { code: 'plan_status_not_approved', message: `the plan item is ${status}` }) })
        }
        continue
      }
      const fm = existing.frontmatter
      const existingLinks = linksOfFrontmatter(fm)
      const linksToRemove = existingLinks.filter((link) => !resolved.resolved.some((wanted) => wanted.kind === link.kind && wanted.id === link.id))
      const linksToAdd = resolved.resolved.filter((wanted) => !existingLinks.some((link) => link.kind === wanted.kind && link.id === wanted.id))
      const changes = Array.isArray(item.changes) ? item.changes : []
      if (changes.length === 0 && linksToAdd.length === 0 && linksToRemove.length === 0) {
        continue
      }
      let revision = Number(existing.revision ?? fm.revision ?? 0)
      let failure = null
      for (const link of linksToRemove) {
        const result = await state.unlink(existing.planId, link.id, { origin: 'human', expectedRevision: revision })
        if (result?.ok === false) { failure = result; break }
        revision = Number(result.revision ?? revision)
      }
      if (failure === null) {
        for (const link of linksToAdd) {
          const result = await state.link(existing.planId, link.id, { origin: 'human', expectedRevision: revision })
          if (result?.ok === false) { failure = result; break }
          revision = Number(result.revision ?? revision)
        }
      }
      if (failure === null) {
        const patch = { expectedRevision: revision, origin: 'human' }
        if (changes.includes('title')) patch.title = canonical.title
        if (changes.includes('body')) patch.body = canonical.body
        if (changes.includes('order')) patch.order = canonical.order
        if (changes.includes('verification')) patch.verification = canonical.verification
        if (changes.includes('completionCondition')) patch.completionCondition = canonical.completionCondition ?? ''
        if (changes.includes('stopReasons')) patch.stopReasons = canonical.stopReasons
        if (changes.includes('batchId')) patch.batchId = canonical.batchId ?? ''
        if (changes.includes('status')) patch.status = desiredStatus
        if (Object.keys(patch).length > 2) {
          const updated = await state.update(existing.planId, patch)
          if (updated?.ok === false) failure = updated
          else revision = Number(updated.revision ?? revision)
        }
      }
      if (failure !== null) {
        committed.items.refused.push({ id: canonical.itemId, planId: existing.planId, code: failure.code ?? 'plan_write_failed', message: failure.message ?? 'the state core refused the plan item', part: 'plan' })
        continue
      }
      const finalStatus = changes.includes('status') ? desiredStatus : textOf(fm.status)
      committed.items.written.push({ id: canonical.itemId, planId: existing.planId, action: 'updated', revision, status: finalStatus })
      if (finalStatus !== 'approved') {
        committed.items.unapproved.push({ id: canonical.itemId, planId: existing.planId, status: finalStatus, ...(resolved.unresolved.length > 0 ? { code: 'plan_link_unresolved', message: 'an unresolved link keeps the plan item unapproved', links: resolved.unresolved } : { code: 'plan_status_not_approved', message: `the plan item is ${finalStatus}` }) })
      }
    } catch (error) {
      committed.items.refused.push({ id: canonical.itemId, code: 'plan_write_failed', message: error instanceof Error ? error.message : String(error), part: 'plan' })
    }
  }
  const writtenIds = new Set(committed.items.written.map((row) => row.id))
  const refusedIds = new Set(committed.items.refused.map((row) => row.id))
  committed.items.unchanged = parsed.items.filter((entity) => !writtenIds.has(entity.id) && !refusedIds.has(entity.id)).map((entity) => entity.id)
}
