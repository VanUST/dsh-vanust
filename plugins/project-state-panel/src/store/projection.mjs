import { ANALYSIS_DIR } from '../core.mjs'
import { taskCounts } from './tasks.mjs'; import { planV2Problem } from '../plan-window.mjs'

let shortDate
export function relativeLabel(value, nowMs = Date.now()) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return '—'
  const delta = nowMs - time
  const abs = Math.abs(delta)
  if (abs < 45_000) return 'now'
  if (abs < 3_600_000) return `${delta < 0 ? 'in ' : ''}${Math.max(1, Math.round(abs / 60_000))} min ${delta < 0 ? '' : 'ago'}`.trim()
  if (abs < 86_400_000) return `${delta < 0 ? 'in ' : ''}${Math.max(1, Math.round(abs / 3_600_000))} h ${delta < 0 ? '' : 'ago'}`.trim()
  if (abs < 30 * 86_400_000) return `${delta < 0 ? 'in ' : ''}${Math.max(1, Math.round(abs / 86_400_000))} d ${delta < 0 ? '' : 'ago'}`.trim()
  try {
    shortDate ??= new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' })
    return shortDate.format(time)
  } catch {
    return new Date(time).toISOString().slice(0, 10)
  }
}

/**
 * HOW LONG A RUN HAS BEEN GOING, as a duration: "12 min" is the answer to the owner's
 * question ("is it working, and how long?"), while "12 min ago" makes the reader subtract.
 */
export function durationLabel(value, nowMs = Date.now()) {
  const time = Date.parse(String(value ?? ''))
  if (!Number.isFinite(time)) return ''
  const abs = Math.max(0, nowMs - time)
  if (abs < 45_000) return '<1 min'
  if (abs < 3_600_000) return `${Math.max(1, Math.round(abs / 60_000))} min`
  if (abs < 86_400_000) return `${Math.max(1, Math.round(abs / 3_600_000))} h`
  return `${Math.max(1, Math.round(abs / 86_400_000))} d`
}

/** Kept for callers that want the wall clock; the list and the drawer use relativeLabel. */
export function updatedLabel(value) {
  const text = String(value ?? '')
  return text === '' ? '—' : text.replace('T', ' ').slice(0, 16)
}

/**
 * The sessions a TASK recorded, with the live state folded in. The register stores the
 * status at write time; the session snapshot knows whether the child runs NOW, so a
 * running child wins and a finished one keeps its recorded word. Read-only.
 */
export function taskSessions(frontmatter, sessionsById, runs = {}) {
  const rows = Array.isArray(frontmatter?.sessions) ? frontmatter.sessions : []
  const out = []
  const seen = new Set()
  for (const row of rows) {
    if (row === null || typeof row !== 'object' || typeof row.sessionId !== 'string' || row.sessionId === '') continue
    if (seen.has(row.sessionId)) continue
    seen.add(row.sessionId)
    const live = sessionsById?.[row.sessionId]
    // THE MODEL ROUTE COMES FROM THE SESSION, NOT FROM THE TASK. The ledger stores the role;
    // the session projection stores the provider and the model its steps actually use, so a
    // board can say which model a role runs on without asking the owner to open the drawer.
    // A session that has not made a step yet carries `next` only; lastUsed wins when present.
    const selection = live?.projectionValues?.modelSelection ?? null
    const chosen = selection?.lastUsed ?? selection?.next ?? null
    // Only active tasks own live work, even after session reuse.
    const liveAllowed = frontmatter?.status === 'active'
    const running = liveAllowed && live?.running === true
    const recorded = typeof row.status === 'string' && row.status !== '' ? row.status : ''
    out.push({
      sessionId: row.sessionId,
      label: typeof row.label === 'string' && row.label !== '' ? row.label : (typeof live?.title === 'string' && live.title !== '' ? live.title : row.sessionId),
      role: typeof row.role === 'string' ? row.role : '',
      model: typeof chosen?.model === 'string' ? chosen.model : '',
      ...(chosen?.reasoningEffort ? { reasoningEffort: chosen.reasoningEffort } : {}),
      provider: typeof chosen?.provider === 'string' ? chosen.provider : '',
      // LIVE MEANS RUNNING OR NOT. The ledger writes `active` when a child is linked and
      // only settles it later, so echoing that status as "active" next to "running" made
      // two different states look alike. The recorded word stays as the tooltip history.
      status: running ? 'running' : 'idle',
      recorded,
      running,
      // THE RUN ON THIS TASK, keyed by session id (OV-4). It comes from the board, which
      // writes startedAt when the child LINKED here: a reused role session carries the start
      // of this run, not the age of the session. Absent when the board reports no run, so a
      // row without one carries exactly the fields it always did.
      ...(runs?.[row.sessionId] === undefined || runs?.[row.sessionId] === null ? {} : { run: runs[row.sessionId] }),
    })
  }
  return out
}
/** Trimmed non-empty strings from a frontmatter list; anything else yields `[]`. */
export function listOf(value) {
  return Array.isArray(value) ? value.map((item) => String(item).trim()).filter((item) => item !== '') : []
}

/* ---------- read + parse helpers (read-only) ---------- */

export function isMissing(error) {
  const text = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase()
  return text.includes('not-found') || text.includes('not found') || text.includes('no such file') || text.includes('enoent') || text.includes('no entry at')
}

export function errorText(error) {
  if (error === null || error === undefined) return 'unknown error'
  return String(error.message ?? error.code ?? error)
}

export async function readText(remote, sessionId, path, signal) {
  if (remote?.workspaceFiles === undefined || typeof remote.workspaceFiles.read !== 'function') {
    return { ok: false, code: 'workspace_files_unavailable', message: 'This build has no workspaceFiles read API.' }
  }
  let offset = 1
  let text = ''
  let complete = false
  for (let page = 0; page < 60; page += 1) {
    let result
    try {
      // 5000 is the gateway's maximum page; the index is kept under it so a read is one trip.
      result = await remote.workspaceFiles.read(sessionId, path, { offset, limit: 5000 }, signal)
    } catch (error) {
      return { ok: false, code: 'read_failed', message: errorText(error) }
    }
    if (result?.ok !== true) return { ok: false, code: result?.error?.code ?? 'read_failed', message: errorText(result?.error), missing: isMissing(result?.error) }
    const value = result.value
    if (value === null || value === undefined) return { ok: false, code: 'read_failed', message: `${path}: read returned no value` }
    text += value.text
    if (value.eof) {
      complete = true
      break
    }
    if (value.lines === 0) return { ok: false, code: 'read_too_large', message: `${path}: the read did not reach EOF` }
    offset = value.offset + value.lines
    text += '\n'
  }
  if (!complete) return { ok: false, code: 'read_too_large', message: `${path}: more than 60 pages` }
  return { ok: true, text }
}

export async function readJson(remote, sessionId, path, signal) {
  const read = await readText(remote, sessionId, path, signal)
  if (read.ok !== true) return read
  if (read.text.trim() === '') return { ok: false, code: 'empty_file', message: `${path} is empty` }
  try {
    return { ok: true, value: JSON.parse(read.text), text: read.text }
  } catch (error) {
    return { ok: false, code: 'invalid_json', message: `${path}: ${errorText(error)}` }
  }
}

export function unquoteScalar(text) {
  const trimmed = String(text ?? '').trim()
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      return JSON.parse(trimmed)
    } catch {
      return trimmed.slice(1, -1)
    }
  }
  if (trimmed === 'true') return true
  if (trimmed === 'false') return false
  if (trimmed === 'null' || trimmed === '~') return null
  // The state writer emits a number unquoted and quotes a numeric STRING, so a bare
  // number here is a number (stepsDone, revision) and never a lost title.
  if (/^-?\d+$/.test(trimmed)) return Number(trimmed)
  if (/^-?\d+\.\d+$/.test(trimmed)) return Number(trimmed)
  return trimmed
}

/**
 * Split an inline list on commas OUTSIDE a JSON string. The state writer quotes an item
 * that would not read back as itself, so an item may contain a comma or a bracket; a
 * backslash escapes only inside a double-quoted string, and an apostrophe is literal.
 */
export function splitInlineList(value) {
  const out = []
  let current = ''
  let quoted = false
  let escaped = false
  for (const character of String(value)) {
    if (escaped) {
      current += character
      escaped = false
    } else if (quoted && character === '\\') {
      current += character
      escaped = true
    } else if (character === '"') {
      quoted = !quoted
      current += character
    } else if (character === ',' && !quoted) {
      out.push(current)
      current = ''
    } else {
      current += character
    }
  }
  if (current.trim() !== '') out.push(current)
  return out.map(unquoteScalar)
}

/** The state entity format is line-based (lib/format.mjs); this reads only its subset. */
export function parseEntityText(text) {
  const normalized = String(text ?? '').replace(/\r\n/g, '\n')
  const lines = normalized.split('\n')
  if (lines[0] !== '---') return { frontmatter: {}, body: normalized }
  const close = lines.indexOf('---', 1)
  if (close < 0) return { frontmatter: {}, body: normalized }
  const frontmatter = {}
  let currentList = null
  let currentMap = null
  for (let index = 1; index < close; index += 1) {
    const line = lines[index]
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    const top = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
    if (top !== null) {
      const key = top[1]
      const value = top[2]
      currentList = null
      currentMap = null
      if (value.trim() === '') {
        let next = ''
        for (let probe = index + 1; probe < close; probe += 1) {
          if (lines[probe].trim() === '') continue
          next = lines[probe]
          break
        }
        if (/^\s{2}[A-Za-z][\w-]*:\s/.test(next)) {
          frontmatter[key] = {}
          currentMap = frontmatter[key]
        } else {
          frontmatter[key] = []
          currentList = frontmatter[key]
        }
        continue
      }
      if (value.trim().startsWith('[') && value.trim().endsWith(']')) {
        frontmatter[key] = splitInlineList(value.trim().slice(1, -1).trim())
        continue
      }
      frontmatter[key] = unquoteScalar(value)
      continue
    }
    const item = /^\s{2}-\s*(.*)$/.exec(line)
    if (item !== null && currentList !== null) {
      const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(item[1])
      if (pair !== null) currentList.push({ [pair[1]]: unquoteScalar(pair[2]) })
      else currentList.push(unquoteScalar(item[1]))
      continue
    }
    const nested = /^\s{2,4}([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
    if (nested !== null && currentMap !== null) currentMap[nested[1]] = unquoteScalar(nested[2])
    // A LIST OF MAPS (acceptance `- text:` + `done:`, sessions `- sessionId:` + `role:`):
    // the later fields belong to the entry the `- ` line opened, not to the enclosing map.
    else if (nested !== null && currentList !== null && currentList.length > 0) {
      const last = currentList[currentList.length - 1]
      if (last !== null && typeof last === 'object' && !Array.isArray(last)) last[nested[1]] = unquoteScalar(nested[2])
    }
  }
  const body = lines.slice(close + 1).join('\n').replace(/^\n+/, '').replace(/\n+$/, '')
  return { frontmatter, body }
}

/* ---------- data loading ---------- */

export function validateIndex(index) {
  if (index === null || typeof index !== 'object' || Array.isArray(index)) return 'index.json is not an object'
  if (index.schemaVersion !== 1) return `unsupported index schemaVersion ${String(index.schemaVersion)}; this panel reads version 1`
  for (const key of ['reqs', 'tasks', 'tests', 'decisions']) {
    if (!Array.isArray(index[key])) return `index.json has no ${key} array`
  }
  if (index.reqs.some((row) => typeof row?.id !== 'string')) return 'index.json has a REQ row without an id'
  return null
}

/**
 * The counters projection the badge is willing to draw. A missing file is the OLD BUILD and
 * the caller falls back to one index read; a broken or older-schema file is "not measured",
 * never a zero.
 *
 * @returns {string|null} the first problem, or null when the projection is complete.
 */
export function validateCounters(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'counters.json is not an object'
  if (value.schemaVersion !== 1) return `unsupported counters schemaVersion ${String(value.schemaVersion)}; this panel reads version 1`
  if (value.tasks === null || typeof value.tasks !== 'object') return 'counters.json has no task counters'
  if (!Number.isInteger(value.tasks.unfinished) || !Number.isInteger(value.tasks.active)) return 'counters.json has no unfinished/active task count'
  if (value.requirements === null || typeof value.requirements !== 'object') return 'counters.json has no requirement counters'
  for (const key of ['unverified', 'proven', 'violated', 'deferred']) {
    if (!Number.isInteger(value.requirements[key])) return `counters.json has no ${key} requirement count`
  }
  if (!(value.debt === null || (typeof value.debt === 'object' && Number.isInteger(value.debt.count)))) return 'counters.json has no debt answer'
  if (!(value.drift === null || typeof value.drift === 'object')) return 'counters.json has no drift answer'
  if (!Number.isInteger(value.lastSeq)) return 'counters.json has no lastSeq'
  return null
}

/** The badge's numbers from the counters projection: one small file, no index read. */
export function badgeCountsOfCounters(value) {
  return {
    phase: 'ready',
    source: 'counters',
    unfinished: value.tasks.unfinished,
    active: value.tasks.active,
    debt: value.debt !== null && typeof value.debt === 'object' && Number.isInteger(value.debt.count) ? value.debt.count : null,
  }
}

/** The same numbers from a full index.json: the old build's ONE read, never a poll. */
export function badgeCountsOfIndex(index) {
  const next = taskCounts(index.tasks)
  return {
    phase: 'ready',
    source: 'index',
    unfinished: next.unfinished,
    active: next.active,
    debt: index.debt !== null && typeof index.debt === 'object' && Number.isInteger(index.debt.count) ? index.debt.count : null,
  }
}

/**
 * The coverage projection the panel is willing to draw. A missing, syntactically broken or
 * structurally incomplete document is UNAVAILABLE, never an empty matrix: the caller shows
 * that word instead of "no cases". The optional analysis records let the panel check that
 * every (initiative, requirementId) pair of the current records has its row.
 *
 * @returns {string|null} the first problem, or null when the projection is complete.
 */
export function validateCoverage(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'coverage.json is not an object'
  if (value.schemaVersion !== 1) return `unsupported coverage schemaVersion ${String(value.schemaVersion)}`
  if (value.complete !== true) return 'coverage.json is marked incomplete'
  if (value.inputs === null || typeof value.inputs !== 'object' || Array.isArray(value.inputs)) return 'coverage.json has no input digests'
  for (const key of ['analysis', 'cases', 'mirrors']) {
    if (typeof value.inputs[key] !== 'string' || value.inputs[key] === '') return `coverage.json input ${key} is empty`
  }
  for (const key of ['requirements', 'rows', 'unresolved']) {
    if (!Array.isArray(value[key])) return `coverage.json has no ${key} array`
  }
  const pairKey = (initiative, requirementId) => String(initiative) + '#' + String(requirementId)
  const declared = new Set()
  for (const row of value.requirements) {
    if (row === null || typeof row !== 'object' || typeof row.initiative !== 'string' || typeof row.requirementId !== 'string') return 'coverage.json has a requirement row without a pair'
    declared.add(pairKey(row.initiative, row.requirementId))
  }
  const covered = new Set()
  for (const row of value.rows) {
    if (row === null || typeof row !== 'object') return 'coverage.json has a row that is not an object'
    for (const field of ['initiative', 'requirementId', 'state']) {
      if (typeof row[field] !== 'string' || row[field] === '') return `coverage.json has a row without ${field === 'initiative' ? 'a plan reference' : field}`
    }
    for (const field of ['case', 'run', 'runState', 'fingerprint', 'reason']) {
      if (typeof row[field] !== 'string') return `coverage.json has a row without ${field === 'initiative' ? 'a plan reference' : field}`
    }
    covered.add(pairKey(row.initiative, row.requirementId))
  }
  for (const key of declared) if (!covered.has(key)) return `coverage.json is incomplete: no row for ${key}`
  for (const row of value.unresolved) {
    if (row === null || typeof row !== 'object' || typeof row.case !== 'string' || row.case === '' || typeof row.reason !== 'string' || row.reason === '') return 'coverage.json has an unresolved row without a case and a reason'
  }
  // Completeness is decided from the projection alone: every requirement the projection
  // declares must have its row. The panel does not reconstruct links or re-read the
  // analysis records here, so a concurrent analysis write cannot pin an old pair list and
  // turn a good matrix into a false "unavailable".
  return null
}

/**
 * The machine plan the panel is willing to draw. A missing, syntactically broken, older
 * schema or incomplete document is UNAVAILABLE, never an empty plan: the screen names the
 * reason and points at plan.md. The panel checks the shape the screen draws and the one rule
 * it must not silently accept - a requirement listed twice.
 *
 * @returns {string|null} the first problem, or null when the plan is complete.
 */
export function validatePlan(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'plan.json is not an object'
  if (value.schemaVersion === 2) return planV2Problem(value)
  if (value.schemaVersion !== 1) return `unsupported plan schemaVersion ${String(value.schemaVersion)}; this panel reads version 1`
  if (value.complete !== true) {
    const problems = Array.isArray(value.problems) ? value.problems.map(String).filter((problem) => problem !== '') : []
    return 'plan.json is marked incomplete' + (problems.length === 0 ? '' : ': ' + problems.join('; '))
  }
  if (value.counts === null || typeof value.counts !== 'object' || Array.isArray(value.counts)) return 'plan.json has no counters'
  if (!Array.isArray(value.initiatives)) return 'The plan has no list of items'
  for (const key of ['openTasks', 'decisions', 'drafts', 'archived']) {
    if (!Array.isArray(value[key])) return `plan.json has no ${key} array`
  }
  for (const initiative of value.initiatives) {
    if (initiative === null || typeof initiative !== 'object' || typeof initiative.id !== 'string' || initiative.id === '') return 'A plan item has no id'
    if (typeof initiative.title !== 'string') return `A plan item has no title`
    if (!Array.isArray(initiative.groups)) return `A plan item has no groups`
    const listed = new Set()
    for (const group of initiative.groups) {
      if (group === null || typeof group !== 'object' || typeof group.id !== 'string' || group.id === '') return `A plan item has a group without an id`
      if (typeof group.label !== 'string' || group.label === '') return `A plan item has a group without a label`
      if (!Array.isArray(group.requirements)) return `A plan item group ${group.id} has no requirements`
      for (const requirement of group.requirements) {
        if (requirement === null || typeof requirement !== 'object' || typeof requirement.id !== 'string' || requirement.id === '') return `A plan item has a requirement without an id`
        // ONE REQUIREMENT, ONE GROUP. A row listed twice is the duplicate the core's rule
        // removed; the panel refuses to draw such a file instead of showing it twice.
        if (listed.has(requirement.id)) return `A plan item lists ${requirement.id} twice`
        listed.add(requirement.id)
        if (typeof requirement.title !== 'string' || typeof requirement.status !== 'string') return `plan.json requirement ${requirement.id} has no title or status`
        if (requirement.debt !== null && requirement.debt !== true && requirement.debt !== false) return `plan.json requirement ${requirement.id} has no debt answer`
      }
    }
    if (!Array.isArray(initiative.openTasks)) return `A plan item has no openTasks array`
  }
  return null
}

export async function loadAnalysis(remote, sessionId, signal) {
  if (remote?.workspaceFiles === undefined || typeof remote.workspaceFiles.list !== 'function') {
    return { records: [], error: 'The workspaceFiles listing API is unavailable.' }
  }
  let listing
  try {
    listing = await remote.workspaceFiles.list(sessionId, ANALYSIS_DIR, signal)
  } catch (error) {
    return { records: [], error: errorText(error) }
  }
  if (listing?.ok !== true) {
    if (isMissing(listing?.error)) return { records: [], error: null, note: 'no docs/analysis directory' }
    return { records: [], error: errorText(listing?.error) }
  }
  const entries = Array.isArray(listing.value?.entries) ? listing.value.entries : []
  const allFiles = entries.filter((entry) => entry.type === 'file' && String(entry.name).endsWith('.json'))
  const files = allFiles.slice(0, 40)
  // ONE BATCH, NOT ONE FILE AT A TIME. Each record is a separate read of the workspace
  // files API; awaited in a loop, the requirements screen waited for the sum of the record
  // count's round trips. They are independent reads, so they run together and the screen
  // waits for one round trip; the order of the records is the listing order, as before.
  const reads = await Promise.all(files.map((file) => readJson(remote, sessionId, `${ANALYSIS_DIR}/${file.name}`, signal)))
  const records = reads
    .filter((read) => read.ok === true && read.value !== null && typeof read.value === 'object' && !Array.isArray(read.value))
    .map((read) => read.value)
  // THE CAP IS NAMED, NOT SILENT: more than 40 analysis files is an incomplete list and the
  // selection says so; the owner must not read a smaller plan as the whole project.
  return { records, error: null, truncated: listing.value?.truncated === true || allFiles.length > files.length, count: files.length }
}

/**
 * Keep the entity files already read when the workspace object is replaced (the cached
 * paint, the fresh read, a reload after a save). The drawer for an open entity would
 * otherwise lose its fields. A fresh index replaces matching entities, including their bodies.
 */
export function withLoadedEntities(previous, next) {
  if (next?.phase !== 'ready' && next?.phase !== 'refreshing' && next?.phase !== 'loading') return next
  const merged = { ...next }
  // THE ANALYSIS RECORDS START WITH THE INDEX, so the index result must not drop the
  // records that finished first. They are the same records, from the same files.
  if (previous?.analysisLoaded === true && previous.analysisSession === next?.sessionId) {
    merged.analysis = Array.isArray(previous.analysis) ? previous.analysis : []
    merged.analysisLoaded = true
    merged.analysisError = previous.analysisError ?? null
    merged.analysisSession = previous.analysisSession
    merged.analysisTruncated = previous.analysisTruncated === true
  }
  if (previous?.entities instanceof Map && previous.entities.size > 0) {
    merged.entities = new Map([...previous.entities, ...(next.entities ?? new Map())])
  }
  return merged
}

