import { parseEntityText, readJson, readText, validateIndex } from './projection.mjs'
import { INDEX_PATH, KIND_DIR } from '../core.mjs'
import { runTaskboard } from './tasks.mjs'

export async function loadWorkspace(remote, sessionId, signal) {
  const indexRead = await readJson(remote, sessionId, INDEX_PATH, signal)
  if (indexRead.ok !== true) {
    if (indexRead.missing === true) return { phase: 'empty', reason: 'missing-index' }
    return { phase: 'error', code: indexRead.code ?? 'index_unreadable', message: indexRead.message ?? 'index.json could not be read' }
  }
  const invalid = validateIndex(indexRead.value)
  if (invalid !== null) return { phase: 'error', code: 'projections_invalid', message: invalid }
  const index = indexRead.value
  const { workspace, legacy } = workspaceFromIndex(index)
  // A LEGACY index (written before the rows carried titles) still has to read as text:
  // the rows without a title are filled from their entity files, and only those. A current
  // index never enters this branch, so the fast path keeps its single read.
  // AN ALL-LEGACY INDEX IS NOT PATCHED BY READING 400+ FILES: that is the old several-second
  // open the owner complained about, and the titles come back the moment the state core
  // regenerates the projection. It is named instead, so the wait is one read, not 449.
  const rowCount = index.reqs.length + index.tasks.length + index.tests.length + index.decisions.length
  if (legacy.length > 0 && legacy.length < rowCount) {
    await Promise.all(legacy.map(async ({ kind, id }) => {
      const path = `state/${KIND_DIR[kind]}/${id}.md`
      const read = await readText(remote, sessionId, path, signal)
      if (read.ok !== true) return
      const parsed = parseEntityText(read.text)
      workspace.entities.set(id, { kind, id, path, frontmatter: parsed.frontmatter, body: parsed.body })
    }))
  } else if (legacy.length > 0) {
    workspace.issues.push('index.json carries no titles (old projection); regenerate state/views to restore titles')
  }
  // THE ROW'S RUN COMES FROM THE BOARD (OV-4). state/views carries no child start, and a
  // session's own age is the wrong fact for a reused role: the taskboard writes startedAt
  // when the child LINKED to this task. One small read, taken on load and on Refresh only -
  // the window stays static, and a failed read leaves the row on its updated time.
  const runs = {}
  const boardRuns = await runTaskboard(remote, sessionId, { op: 'runs' })
  if (boardRuns.ok === true) {
    const rows = boardRuns.payload?.runs
    for (const [sessionId, run] of Object.entries(rows !== null && typeof rows === 'object' ? rows : {})) {
      if (run === null || typeof run !== 'object') continue
      if (run.state !== 'working' && run.state !== 'waiting') continue
      runs[sessionId] = run
    }
  }
  return { ...workspace, runs, sessionId }
}

/**
 * The panel state of one index: the list fields are drawn from the rows, and the entity
 * map is a lookup over those same rows. Building it from a CACHED index lets the next open
 * paint before the network answers (stale-while-revalidate).
 */
export function workspaceFromIndex(index) {
  const entities = new Map()
  const legacy = []
  const track = (kind, row) => {
    if (row === null || typeof row !== 'object' || typeof row.id !== 'string') return
    entities.set(row.id, {
      kind,
      id: row.id,
      path: `state/${KIND_DIR[kind]}/${row.id}.md`,
      frontmatter: { ...row, id: row.id, kind, title: typeof row.title === 'string' && row.title !== '' ? row.title : row.id },
      body: undefined,
    })
    if (typeof row.title !== 'string' || row.title === '') legacy.push({ kind, id: row.id })
  }
  for (const row of index.reqs) track('req', row)
  for (const row of index.tasks) track('task', row)
  for (const row of index.tests) track('test', row)
  for (const row of index.decisions) track('decision', row)
  return { workspace: { phase: 'ready', index, entities, analysis: [], analysisLoaded: false, issues: [], runs: {} }, legacy }
}

export const INDEX_CACHE_PREFIX = 'dsh:project-state-panel:index:'
export function readCachedIndex(sessionId) {
  try {
    const text = sessionStorage.getItem(INDEX_CACHE_PREFIX + sessionId)
    if (typeof text !== 'string' || text === '') return null
    const index = JSON.parse(text)
    return validateIndex(index) === null ? index : null
  } catch {
    return null
  }
}
export function writeCachedIndex(sessionId, index) {
  try {
    sessionStorage.setItem(INDEX_CACHE_PREFIX + sessionId, JSON.stringify(index))
  } catch {
    /* private mode or quota: the cache is an optimisation, never a requirement */
  }
}

/** Fetch one entity file for the drawer body; the index already drew its card. */
export async function loadEntity(remote, sessionId, id, kind, signal) {
  const path = `state/${KIND_DIR[kind]}/${id}.md`
  const read = await readText(remote, sessionId, path, signal)
  if (read.ok !== true) return { error: read.message ?? read.code ?? 'unreadable' }
  const parsed = parseEntityText(read.text)
  return { kind, id, path, frontmatter: parsed.frontmatter, body: parsed.body }
}


/* ---------- cross-links ---------- */

export function kindOfId(id) {
  const text = String(id ?? '')
  if (text.startsWith('REQ-')) return 'req'
  if (text.startsWith('TASK-')) return 'task'
  if (text.startsWith('TEST-')) return 'test'
  if (text.startsWith('DEC-')) return 'decision'
  return 'evidence'
}

export function buildAnalysisLinks(analysis, entities) {
  const reqByAnalysisKey = new Map()
  for (const entity of entities.values()) {
    if (entity.kind !== 'req') continue
    const ref = entity.frontmatter?.analysisRef
    if (ref === null || typeof ref !== 'object') continue
    reqByAnalysisKey.set(`${String(ref.initiative ?? '')}#${String(ref.requirementId ?? '')}`, entity.id)
  }
  const componentReqs = new Map()
  for (const record of analysis?.records ?? []) {
    const recordId = String(record?.id ?? '')
    const trace = Array.isArray(record?.trace) ? record.trace : []
    for (const row of trace) {
      if (row === null || typeof row !== 'object') continue
      const componentId = String(row.componentId ?? '')
      if (componentId === '') continue
      const reqId = reqByAnalysisKey.get(`${recordId}#${String(row.requirementId ?? '')}`)
      if (reqId === undefined) continue
      if (!componentReqs.has(componentId)) componentReqs.set(componentId, new Set())
      componentReqs.get(componentId).add(reqId)
    }
  }
  return { componentReqs, reqByAnalysisKey }
}

export function requirementsForNode(node, links) {
  if (node === null || node === undefined || links === null || links === undefined) return []
  const ids = new Set()
  const nodeId = String(node.id ?? '')
  const suffix = nodeId.includes('.') ? nodeId.slice(nodeId.lastIndexOf('.') + 1) : nodeId
  for (const componentId of [nodeId, suffix]) {
    const set = links.componentReqs.get(componentId)
    if (set !== undefined) for (const id of set) ids.add(id)
  }
  for (const [componentId, set] of links.componentReqs) {
    if (nodeId.endsWith(`.${componentId}`)) for (const id of set) ids.add(id)
  }
  return [...ids].sort()
}



/* ---------- the analysis record as the requirement model (DEC-PANEL-1) ---------- */

/**
 * The requirement statuses the Analysis Record owns, and the words the owner reads. The
 * record's identifiers are English; the panel does not translate them into a second
 * vocabulary (the owner's decision on labels), it capitalises the one name.
 */
export const REQUIREMENT_STATUSES = ['unverified', 'proven', 'violated', 'deferred', 'withdrawn', 'superseded']
export const REQUIREMENT_STATUS_WORD = {
  unverified: 'Unverified', planned: 'Unverified', proven: 'Proven', violated: 'Violated',
  deferred: 'Deferred', withdrawn: 'Withdrawn', superseded: 'Superseded', rejected: 'Rejected',
}
export const REQUIREMENT_TIER_WORD = { must: 'Must', normal: 'Normal', backlog: 'Backlog' }
// THE OWNER READS RUSSIAN. The record keeps the English identifiers; only the words the
// Requirements and Plan screens draw are translated here, so the other modes keep their own
// vocabulary until their own task translates them.
export const REQUIREMENT_STATUS_LABELS = {
  unverified: 'Not proven', planned: 'Not proven', proven: 'Proven', violated: 'Violated',
  deferred: 'Deferred', withdrawn: 'Retired', superseded: 'Superseded', rejected: 'Rejected',
}
export const REQUIREMENT_TIER_LABELS = { must: 'Must', normal: 'Normal', backlog: 'Later' }
export const REQUIREMENT_LEGEND = [
  { status: 'unverified', meaning: 'No accepted proof yet. In debt unless it is backlog.' },
  { status: 'proven', meaning: 'One accepted run covers every criterion. Not debt.' },
  { status: 'violated', meaning: 'A measured run failed a live criterion. In debt.' },
  { status: 'deferred', meaning: 'The owner parked it until a UTC date with a quote. In debt only after that date.' },
  { status: 'withdrawn', meaning: 'The owner withdrew it with a quote. Not debt.' },
  { status: 'superseded', meaning: 'Another requirement replaced it. Not debt.' },
]

export function requirementStatusOf(raw) {
  const status = String(raw?.status ?? 'unverified')
  return status === 'planned' ? 'unverified' : status
}

export function requirementStatusWord(status) {
  const key = String(status ?? '')
  if (key === '') return 'Unknown'
  return REQUIREMENT_STATUS_WORD[key] ?? key
}

export function requirementTierWord(tier) {
  const key = String(tier ?? '') === '' ? 'normal' : String(tier)
  return REQUIREMENT_TIER_WORD[key] ?? key
}

export function requirementStatusLabel(status) {
  const key = String(status ?? '')
  return REQUIREMENT_STATUS_LABELS[key] ?? (key === '' ? 'unknown' : key)
}

export function requirementTierLabel(tier) {
  const key = String(tier ?? '') === '' ? 'normal' : String(tier)
  return REQUIREMENT_TIER_LABELS[key] ?? key
}

let dateFormat, dateTimeFormat
export function dateLabel(value) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return 'date not recorded'
  try {
    dateFormat ??= new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    return dateFormat.format(time)
  } catch {
    return new Date(time).toISOString().slice(0, 10)
  }
}

/** The same date with the time, for the last run and the recorded evidence. */
export function dateTimeLabel(value) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return 'time not recorded'
  try {
    dateTimeFormat ??= new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    return dateTimeFormat.format(time)
  } catch {
    return new Date(time).toISOString().slice(0, 16).replace('T', ' ')
  }
}

/** The criteria with stable ids: explicit entries win, otherwise acceptance by position. */
export function requirementCriteriaOf(raw) {
  const explicit = (Array.isArray(raw?.criteria) ? raw.criteria : [])
    .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.text === 'string')
    .map((entry, at) => ({ id: String(entry.id ?? 'AC-' + (at + 1)), text: String(entry.text) }))
  if (explicit.length > 0) return explicit
  const acceptance = (Array.isArray(raw?.acceptance) ? raw.acceptance : [])
    .map((entry) => String(entry))
    .filter((entry) => entry.trim() !== '')
  return acceptance.map((text, at) => ({ id: 'AC-' + (at + 1), text }))
}

/** The latest evidence object the record's trace holds for one requirement, if any. */
export function requirementEvidenceOf(record, requirementId) {
  const entries = []
  for (const row of Array.isArray(record?.trace) ? record.trace : []) {
    if (row === null || typeof row !== 'object' || String(row.requirementId ?? '') !== String(requirementId)) continue
    for (const task of Array.isArray(row.tasks) ? row.tasks : []) {
      for (const entry of Array.isArray(task?.evidence) ? task.evidence : []) {
        if (entry !== null && typeof entry === 'object' && !Array.isArray(entry)) entries.push(entry)
      }
    }
  }
  entries.sort((left, right) => String(right.finishedAt ?? '').localeCompare(String(left.finishedAt ?? '')))
  return entries.length === 0 ? null : entries[0]
}

/**
 * THE HUMAN LAYER THE RECORD CARRIES, as the four strings the row renders. A requirement's own
 * layer wins; the record's layer is the fallback. Absent or all-empty reads undefined, so a row
 * without a human delta does not draw an empty band.
 */
export function analysisHumanOf(value) {
  if (value === null || typeof value !== 'object') return undefined
  const human = {
    what: String(value.what ?? ''),
    why: String(value.why ?? ''),
    status: String(value.status ?? ''),
    fromYou: String(value.fromYou ?? ''),
  }
  return human.what === '' && human.why === '' && human.status === '' && human.fromYou === '' ? undefined : human
}

/** A row title from the requirement text: the first sentence, clipped, never invented. */
export function requirementTitleOf(raw) {
  const text = String(raw?.text ?? '').trim()
  if (text === '') return String(raw?.id ?? '')
  const first = text.split(/(?<=[.!?])\s/)[0] || text
  return first.length > 120 ? first.slice(0, 117) + '…' : first
}

/**
 * THE REQUIREMENTS SCREEN READS THE ANALYSIS RECORD. A row carries what the record owns -
 * status, tier, source, criteria with ids, the evidence object, a deferral or a replacement -
 * and the mirror REQ id only as a link for the other modes. The debt flag comes from the
 * projection's list (index.debt.items), never from a second count in the panel.
 */
export function analysisRequirementRows(data) {
  const records = Array.isArray(data?.analysis) ? data.analysis : []
  const mirrorByKey = new Map()
  for (const entity of data?.entities instanceof Map ? data.entities.values() : []) {
    if (entity?.kind !== 'req') continue
    const ref = entity.frontmatter?.analysisRef
    if (ref !== null && typeof ref === 'object') mirrorByKey.set(String(ref.initiative ?? '') + '#' + String(ref.requirementId ?? ''), entity.id)
  }
  const rows = []
  for (const record of records) {
    if (record === null || typeof record !== 'object') continue
    const initiative = String(record.id ?? '')
    for (const [order, raw] of (Array.isArray(record.requirements) ? record.requirements : []).entries()) {
      if (raw === null || typeof raw !== 'object') continue
      const id = String(raw.id ?? '')
      if (id === '') continue
      const status = requirementStatusOf(raw)
      const criteria = requirementCriteriaOf(raw)
      const evidence = requirementEvidenceOf(record, id)
      const covered = evidence !== null && Array.isArray(evidence.coveredCriterionIds) ? evidence.coveredCriterionIds.map(String) : []
      // THE BASIS IS A DOCUMENT AND A SECTION, not only a name: the record carries
      // source.document {path, sha256, section}, and the card names where the requirement was
      // stated. A record written before that field says so instead of inventing a section.
      const sourceDocument = raw.source !== null && typeof raw.source === 'object' && raw.source.document !== null && typeof raw.source.document === 'object'
        ? { path: String(raw.source.document.path ?? ''), section: String(raw.source.document.section ?? '') }
        : null
      const source = raw.source !== null && typeof raw.source === 'object'
        ? { by: String(raw.source.by ?? 'agent'), quote: String(raw.source.quote ?? ''), ...(sourceDocument === null ? {} : { document: sourceDocument }) }
        : { by: 'agent', quote: '' }
      const deferred = status === 'deferred' || raw.expiresAt !== undefined || raw.reason !== undefined
      rows.push({
        key: initiative + '#' + id,
        id,
        initiative,
        order,
        record,
        raw,
        reqId: mirrorByKey.get(initiative + '#' + id) ?? null,
        status,
        draft: raw.draft === true,
        archivedAt: raw.archivedAt === undefined ? '' : String(raw.archivedAt),
        archiveReason: String(raw.archiveReason ?? ''),
        tier: String(raw.tier ?? '') === '' ? 'normal' : String(raw.tier),
        ownerQuote: String(raw.ownerQuote ?? ''),
        source,
        text: String(raw.text ?? ''),
        title: requirementTitleOf(raw),
        human: analysisHumanOf(raw.human ?? record.human),
        capability: String(raw.capability ?? ''),
        criteria,
        covered,
        criteriaHash: String(raw.criteriaHash ?? ''),
        evidence,
        deferral: deferred
          ? { reason: String(raw.reason ?? ''), expiresAt: String(raw.expiresAt ?? ''), ownerQuote: String(raw.ownerQuote ?? raw.source?.quote ?? '') }
          : null,
        replacedBy: status === 'superseded' ? String(raw.by ?? '') : '',
        debt: false,
      })
    }
  }
  const items = Array.isArray(data?.index?.debt?.items) ? data.index.debt.items : []
  const debtKeys = new Set(items.map((item) => String(item?.initiative ?? '') + '#' + String(item?.requirementId ?? '')))
  for (const row of rows) row.debt = debtKeys.has(row.key)
  return rows
}


/**
 * THE STATUS A REQUIREMENT ROW SHOWS IS THE ANALYSIS RECORD'S, NEVER THE REQ MIRROR'S.
 * `state/req/*.md` carries `proposed`/`done` — the register's own vocabulary (CT-REQUIREMENT);
 * displaying it as the requirement status put a second, stale word on the panel. A REQ with
 * no loaded record returns null and the caller shows no status rather than the mirror word.
 */
export function analysisStatusOf(data, row) {
  const ref = row?.analysisRef !== null && typeof row?.analysisRef === 'object' ? row.analysisRef : row
  const initiative = String(ref?.initiative ?? '')
  const requirementId = String(ref?.requirementId ?? '')
  if (initiative === '' || requirementId === '') return null
  for (const record of Array.isArray(data?.analysis) ? data.analysis : []) {
    if (String(record?.id ?? '') !== initiative) continue
    for (const raw of Array.isArray(record.requirements) ? record.requirements : []) {
      if (String(raw?.id ?? '') === requirementId) return requirementStatusOf(raw)
    }
  }
  return null
}
/** True when a deferred row's deadline has passed (the row is in debt by CT-DEBT). */
export function deferralOverdue(row, nowMs = Date.now()) {
  if (row?.deferral === null || row?.deferral === undefined) return false
  const expires = Date.parse(String(row.deferral.expiresAt ?? ''))
  return Number.isFinite(expires) ? expires <= nowMs : row.status === 'deferred'
}

/** The one sentence the owner reads under every row: what the requirement needs from THEM. */
export function requirementOwnerNeed(row, nowMs = Date.now()) {
  if (row === null || row === undefined) return 'The requirement cannot be read; there is nothing to say about it.'
  if (row.tier === 'backlog') return 'Nothing now: this is backlog and it does not count as debt.'
  switch (row.status) {
    case 'proven': return 'Nothing. The proof holds until the criteria or the build change.'
    case 'unverified': return 'Proof needed: close a task with an accepted case run that covers every criterion.'
    case 'violated': return 'A decision is needed: fix and re-check, or defer with a reason, a date and your quote.'
    case 'deferred':
      if (!deferralOverdue(row, nowMs)) return 'Until ' + dateLabel(row.deferral?.expiresAt) + ' — nothing. After that date the requirement returns to debt on its own.'
      return 'The deferral expired: give proof, or defer again with a new date and your quote.'
    case 'withdrawn': return 'Nothing. The requirement was withdrawn; the quote explains why.'
    case 'superseded': return 'Nothing. The requirement was replaced by ' + (row.replacedBy === '' ? 'another requirement' : row.replacedBy) + '.'
    default: return 'The status is not recognized; the panel does not guess what it means.'
  }
}

/** The short proof state a row shows: a run, a failure, a deferral date, or none. */
export function requirementProofState(row) {
  const evidence = row?.evidence
  if (evidence !== null && evidence !== undefined) {
    const ok = Number(evidence.exitCode) === 0
    // AN ACCEPTED RUN IS NOT A STANDING PROOF: while the requirement is unverified the run is
    // history, and the row must not read "Accepted run" beside "unverified".
    // THE WORD FOLLOWS THE RUN, NOT THE STATUS: a proven requirement whose last run failed
    // must not read "Accepted run" (found by the plan-groups test, 2026-12-06).
    const label = ok
      ? (row?.status === 'proven' ? 'Accepted run' : 'Last run accepted')
      : 'Last run refused'
    return label + ' · ' + dateTimeLabel(evidence.finishedAt)
  }
  if (row?.status === 'deferred') {
    const date = row.deferral?.expiresAt ? 'Deferred until ' + dateLabel(row.deferral.expiresAt) : 'Deferred without a date'
    const reason = String(row.deferral?.reason ?? '').trim()
    return reason === '' ? date : date + ' · ' + reason
  }
  if (row?.status === 'withdrawn') return 'Withdrawn'
  if (row?.status === 'superseded') return 'Superseded'
  return 'No evidence'
}

export function shortValue(value) {
  const text = String(value ?? '')
  if (text === '') return 'not recorded'
  const bare = text.startsWith('sha256:') ? text.slice(7) : text
  return (text.startsWith('sha256:') ? 'sha256:' : '') + bare.slice(0, 12) + '…'
}

/**
 * One class per status, not four shared tones: `active` and `review` used to be the same
 * colour, and `open` had none, so a board could not be read by colour. Unknown statuses
 * fall back to a neutral chip instead of looking like a completed one.
 */
export const STATUS_TONE = {
  proposed: 'proposed', open: 'open', active: 'active', running: 'running', idle: 'muted', review: 'review',
  blocked: 'blocked', failing: 'failing', rejected: 'rejected', done: 'done',
  verified: 'verified', accepted: 'accepted', cancelled: 'cancelled', superseded: 'superseded',
  dropped: 'dropped', stale: 'stale', unverified: 'unverified',
  proven: 'proven', violated: 'violated', deferred: 'deferred', withdrawn: 'withdrawn',
  'needs-rebrief': 'attention',
}
export function statusTone(status) {
  return STATUS_TONE[String(status ?? '')] ?? 'muted'
}

export function titleOf(entity, fallback) {
  const title = entity?.frontmatter?.title
  return typeof title === 'string' && title.trim() !== '' ? title : fallback ?? String(entity?.id ?? '')
}

export function shortHash(value) {
  if (typeof value !== 'string' || value === '') return 'no hash recorded'
  const bare = value.startsWith('sha256:') ? value.slice(7) : value
  return `${value.startsWith('sha256:') ? 'sha256:' : ''}${bare.slice(0, 12)}…`
}

