import { appendFileSync, mkdirSync, readdirSync } from 'node:fs'
import { runFingerprint } from '../run-fingerprint.mjs'
import { join, resolve } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { CLARITY_JOURNAL, CLOSED_REQUIREMENT_STATUSES, DEBT_THRESHOLD, OPEN_REQUIREMENT_STATUSES, affectedOf, asString, asStringArray, fingerprintOf, normalizedInitiative, plainObject, surfaceHashOf, tierOf } from '../store.mjs'

export function createServiceReads(fields, scope) {
  const { historyLimit } = fields
  const admitCloseRuns = (...args) => scope.admitCloseRuns(...args)
  const change = (...args) => scope.change(...args)
  const describe = (...args) => scope.describe(...args)
  const gate = (...args) => scope.gate(...args)
  const invariant = (...args) => scope.invariant(...args)
  const list = (...args) => scope.list(...args)
  const load = (...args) => scope.load(...args)
  const read = (...args) => scope.read(...args)
  const storeDir = (...args) => scope.storeDir(...args)
  const timestamp = (...args) => scope.timestamp(...args)
  const write = (...args) => scope.write(...args)
  const claritySignal = (cwd, input = {}) => {
    const address = asString(input.address).trim()
    if (address === '') return { ok: false, code: 'clarity_address_required', message: 'clarity needs the record address (file path or requirement id)' }
    const quote = asString(input.quote).trim()
    if (quote === '') return { ok: false, code: 'clarity_quote_required', message: 'clarity needs the owner\'s verbatim quote; the signal is an observation, not a summary' }
    const event = { at: timestamp(), kind: 'clarity', address, quote, by: asString(input.by) || 'owner' }
    mkdirSync(join(cwd, 'state'), { recursive: true })
    appendFileSync(join(cwd, CLARITY_JOURNAL), JSON.stringify(event) + '\n')
    return { ok: true, event }
  }

  const check = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative, { tolerateUnknownKeys: true })
    if (!loaded.ok) return { ok: false, code: loaded.code, message: loaded.message }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: `no Analysis Record "${initiative}" in ${storeDir(cwd)}` }
    const described = describe(loaded.record, loaded.fingerprint, loaded.unknownKeys, cwd)
    const forCompletion = input.forCompletion === true
    const findings = forCompletion ? [...described.check.findings, ...described.completion.findings] : described.check.findings
    return {
      ok: forCompletion ? described.completion.ok : described.check.ok,
      initiative,
      rev: described.rev,
      status: described.status,
      fingerprintMatches: described.fingerprintMatches,
      stale: described.stale,
      findings,
      readiness: described.check,
      check: described.check,
      completion: described.completion,
    }
  }

  const impact = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative)
    if (!loaded.ok) return { ok: false, code: loaded.code === 'malformed' ? 'analysis_required' : loaded.code, message: loaded.message }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: `no Analysis Record "${initiative}" to receive an impact` }
    const record = loaded.record
    const fingerprintState = loaded.fingerprint ?? { matches: false }
    if (fingerprintState.matches !== true) return { ok: false, code: 'fingerprint_mismatch', currentRev: record.rev, message: `the Analysis Record "${initiative}" was edited outside analysis_upsert; repair it before recording an impact` }
    if (!Number.isSafeInteger(input.expectedRev)) return { ok: false, code: 'needs_revision', currentRev: record.rev, message: `analysis_impact needs the expectedRev it read (current rev ${record.rev})` }
    if (input.expectedRev !== record.rev) return { ok: false, code: 'stale', currentRev: record.rev, message: `expected rev ${input.expectedRev}, the record is at rev ${record.rev}` }
    const change = asString(input.change)
    if (change === '') return { ok: false, code: 'needs_change', message: 'analysis_impact needs the change it is asking about' }
    const kind = asString(input.kind) || 'requirement'
    if (!['requirement', 'process', 'component', 'contract', 'data', 'invariant', 'architecture', 'design'].includes(kind)) {
      return { ok: false, code: 'invalid_kind', message: `kind must be requirement, process, component, contract, data, invariant, architecture or design; got ${JSON.stringify(kind)}` }
    }
    const requirementId = asString(input.requirementId)
    if (requirementId !== '' && !record.requirements.some((requirement) => requirement.id === requirementId)) {
      return { ok: false, code: 'analysis_required', message: `the record has no requirement "${requirementId}"` }
    }
    const targetId = asString(input.targetId)
    const affected = affectedOf(record, { kind, requirementId, targetId })
    const now = timestamp()
    const next = JSON.parse(JSON.stringify(record))
    next.rev = record.rev + 1
    next.updatedAt = now
    next.updatedBy = 'agent'
    next.status = record.status === 'ready' || record.status === 'completed' ? 'draft' : record.status
    const entry = {
      id: `impact-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      at: now,
      source: 'analysis_impact',
      // The agent asked what this change affects; the reopening is execution state it may close.
      by: 'agent',
      kind,
      requirementId,
      targetId,
      change,
      status: 'pending',
      affected,
    }
    next.pendingImpacts = [...record.pendingImpacts, entry]
    next.fingerprint = fingerprintOf(next)
    next.history = [...record.history, {
      revision: next.rev,
      at: now,
      editedBy: 'agent',
      action: 'impact',
      status: next.status,
      summary: change,
    }].slice(-historyLimit)
    write(loaded.path, next)
    return {
      ok: true,
      code: 'analysis_stale',
      stale: true,
      initiative,
      rev: next.rev,
      impactId: entry.id,
      affected,
      status: next.status,
      message: `"${initiative}" is stale after: ${change}; affected requirement(s): ${affected.requirementIds.join(', ') || 'all'}. Update the record and resolve the impact before delegating again.`,
    }
  }

  const linkTask = (cwd, input = {}) => {
    const initiative = normalizedInitiative(input.initiative)
    const taskId = asString(input.taskId)
    const requirementIds = asStringArray(input.requirementIds)
    if (taskId === '') return { ok: false, code: 'invalid_task', message: 'linkTask needs a taskId' }
    if (requirementIds.length === 0) return { ok: false, code: 'analysis_required', message: 'linkTask needs at least one requirementId' }
    const loaded = load(cwd, initiative)
    if (!loaded.ok) return { ok: false, code: loaded.code, message: loaded.message }
    if (!loaded.exists) return { ok: false, code: 'analysis_required', message: `no Analysis Record "${initiative}" to trace the task on` }
    const record = loaded.record
    if (Number.isSafeInteger(input.expectedRev) && input.expectedRev !== record.rev) {
      return { ok: false, code: 'stale', currentRev: record.rev, message: `linkTask read rev ${input.expectedRev}, the record is at rev ${record.rev}` }
    }
    const fingerprintState = loaded.fingerprint ?? { matches: false }
    if (fingerprintState.matches !== true) return { ok: false, code: 'analysis_stale', message: `the Analysis Record "${initiative}" no longer matches its semantic fingerprint` }
    if (loaded.ambiguousOwnership === true) {
      return { ok: false, code: 'analysis_stale', message: `the Analysis Record "${initiative}" has unresolved legacy data ownership; resolve data[].ownerComponentId to one owner before linking a task` }
    }
    if (record.pendingImpacts.length > 0) return { ok: false, code: 'analysis_stale', message: `the Analysis Record "${initiative}" has ${record.pendingImpacts.length} unresolved impact(s)` }
    if (record.status !== 'ready') return { ok: false, code: 'analysis_required', message: `the Analysis Record "${initiative}" is ${record.status}, not ready` }
    const unavailable = requirementIds.filter((id) => {
      const status = record.requirements.find((requirement) => requirement.id === id)?.status
      return CLOSED_REQUIREMENT_STATUSES.has(status)
    })
    if (unavailable.length > 0) return { ok: false, code: 'analysis_required', message: `requirement ${unavailable.join(', ')} is closed by a recorded decision (deferred/withdrawn/superseded/rejected); reopen it before starting work` }
    const missing = requirementIds.filter((id) => !record.trace.some((row) => row.requirementId === id))
    if (missing.length > 0) return { ok: false, code: 'unresolved_trace', message: `the record has no trace row for ${missing.join(', ')}; update the trace before delegating` }
    const next = JSON.parse(JSON.stringify(record))
    const now = timestamp()
    for (const row of next.trace) {
      if (!requirementIds.includes(row.requirementId)) continue
      if (!row.tasks.some((task) => task.taskId === taskId)) {
        row.tasks.push({ taskId, role: asString(input.role), at: now, evidence: [] })
      }
    }
    next.rev = record.rev + 1
    next.updatedAt = now
    next.updatedBy = 'agent'
    // Linking a task is trace-only and moves no semantic bytes, so the stored fingerprint is
    // left exactly as written. Re-sealing it here would silently "migrate" a recognised legacy
    // record as a side effect of an operational link; semantic writes do that explicitly.
    next.history = [...record.history, {
      revision: next.rev,
      at: now,
      editedBy: 'agent',
      action: 'link_task',
      status: next.status,
      summary: `${taskId} -> ${requirementIds.join(', ')}`,
    }].slice(-historyLimit)
    write(loaded.path, next)
    return { ok: true, rev: next.rev, linked: requirementIds, taskId }
  }

  /** Every record plus the raw text of the ones that could not be parsed. */
  const loadAll = (cwd) => {
    const path = storeDir(cwd)
    if (!existsSync(path)) return { records: [], malformed: [] }
    const records = []
    const malformed = []
    for (const name of readdirSync(path).filter((entry) => entry.endsWith('.json')).sort()) {
      const initiative = name.slice(0, -'.json'.length)
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) continue
      // THE CLOSE-GUARD AND THE PROJECTIONS READ TOLERANTLY: a record written by a newer shape
      // must not make a task unclosable just because an old reader does not know one key.
      const loaded = load(cwd, initiative, { tolerateUnknownKeys: true })
      if (loaded.exists !== true) continue
      if (loaded.ok === true) {
        records.push({ initiative, record: loaded.record, fingerprint: loaded.fingerprint, ambiguousOwnership: loaded.ambiguousOwnership, unknownKeys: loaded.unknownKeys })
        continue
      }
      let text = ''
      try { text = readFileSync(loaded.path, 'utf8') } catch { text = '' }
      malformed.push({ initiative, path: loaded.path, code: loaded.code, message: loaded.message, text })
    }
    return { records, malformed }
  }

  /**
   * The evidence debt: every requirement that still owes proof, oldest first, and the most
   * recent closed task the trace names (when the caller passed `closedTaskIds`). This is the
   * ONE place the number is derived: the delegation gate, the state projections and the panel
   * read this response and never recount.
   *
   * DEBT (ARCH-STATUS-1) = unverified (including the legacy `planned`) + violated + deferred
   * whose expiresAt has passed. Excluded: proven, withdrawn, superseded, rejected and tier
   * `backlog`, plus a deferral whose deadline is still in the future. A deferral is VISIBLE at
   * all times; expiry returns it to the count without another write.
   */
  const debt = (cwd, input = {}) => {
    const { records } = loadAll(cwd)
    const items = []
    const nowMs = Date.now()
    let nextExpiryMs = null
    for (const { initiative, record } of records) {
      for (const [rank, requirement] of record.requirements.entries()) {
        // A DRAFT IS NOT OWED YET: the intake writes it for the owner to confirm, and the
        // projections promise it is not in the plan, the debt or the gates. Counting its
        // unverified status as debt made a fresh intake look like a regression.
        if (requirement.draft === true) continue
        if (tierOf(requirement) === 'backlog') continue
        const status = requirement.status
        let owed = false
        if (status === 'deferred') {
          const expires = Date.parse(asString(requirement.expiresAt))
          if (Number.isNaN(expires) || expires <= nowMs) owed = true
          else if (nextExpiryMs === null || expires < nextExpiryMs) nextExpiryMs = expires
        } else if (OPEN_REQUIREMENT_STATUSES.has(status) || status === 'violated') {
          owed = true
        }
        if (!owed) continue
        items.push({
          initiative,
          requirementId: requirement.id,
          text: requirement.text,
          createdAt: record.createdAt,
          status,
          tier: tierOf(requirement),
          ...(asString(requirement.expiresAt) === '' ? {} : { expiresAt: asString(requirement.expiresAt) }),
          rank,
        })
      }
    }
    // Oldest first; a record's requirements share its createdAt, so the record order is the
    // deterministic tie-break and the age is the record's own stored date, never a computed one.
    items.sort((left, right) => String(left.createdAt).localeCompare(String(right.createdAt))
      || left.initiative.localeCompare(right.initiative)
      || left.rank - right.rank)
    for (const item of items) delete item.rank

    const closed = new Set(asStringArray(input.closedTaskIds))
    let lastTracedClosure = null
    if (closed.size > 0) {
      for (const { initiative, record } of records) {
        for (const row of record.trace) {
          const requirement = record.requirements.find((entry) => entry.id === row.requirementId)
          for (const task of row.tasks) {
            if (!closed.has(task.taskId)) continue
            const candidate = {
              taskId: task.taskId,
              initiative,
              requirementId: row.requirementId,
              at: task.at,
              proved: row.status === 'proven' && requirement?.status === 'proven' && task.evidence.length > 0,
            }
            if (lastTracedClosure === null || String(candidate.at).localeCompare(String(lastTracedClosure.at)) > 0) {
              lastTracedClosure = candidate
            }
          }
        }
      }
    }
    return {
      ok: true,
      count: items.length,
      threshold: DEBT_THRESHOLD,
      items,
      lastTracedClosure,
      // The next deadline at which the number changes without a write. The projection owner
      // schedules one refresh at that instant and none in between.
      nextExpiry: nextExpiryMs === null ? null : new Date(nextExpiryMs).toISOString(),
    }
  }

  /**
   * The deterministic fingerprint of the bytes a case names: its surface files, sorted.
   *
   * This is the EXISTING tree fingerprint the case library already records (and the
   * independence gate already compares with the workspace). The build/start event with the
   * hash of the build actually running arrives with ARCH-DRIFT-1 (B2); until then the evidence
   * names `kind: 'tree'` and this hash, not an invented source.
   */
  // THE COMPONENT MAY BE A DIRECTORY (CT-SURFACE): the tree hash is the case library's rule, so a
  // change under `scripts/ledger/analysis/` invalidates the run exactly as that library says it does.
  const fileHashOf = (cwd, path) => surfaceHashOf(cwd, path)

  const treeBuildOf = (caseRecord, artifact) => {
    // THE RUN'S OWN MEASUREMENT WINS (B10): the saved build or the complete set of hashes
    // recorded in run.json at the moment the command executed, not the case's later view of
    // them. A run with an incomplete surface list is unknown here, so the LEGACY case-level
    // fallbacks below still belong to the analysis record alone.
    const measuredRun = runFingerprint(artifact)
    if (measuredRun !== null) {
      // THE EVIDENCE SHAPE IS build:{kind,hash}. A tree keeps the run's testHash and surface
      // files only for the caller's drift comparison; admitCloseRuns writes kind and hash into
      // the record, never the helper's whole object.
      return measuredRun.kind === 'tree'
        ? { kind: 'tree', hash: measuredRun.hash, testHash: measuredRun.testHash, surfaceFiles: measuredRun.surfaceFiles }
        : { kind: 'build', hash: measuredRun.hash }
    }
    const surfaces = (Array.isArray(caseRecord?.surfaceFiles) ? caseRecord.surfaceFiles : [])
      .filter((entry) => plainObject(entry) && asString(entry.path) !== '' && asString(entry.sha256) !== '')
      .map((entry) => ({ path: asString(entry.path), sha256: asString(entry.sha256) }))
      .sort((left, right) => left.path.localeCompare(right.path))
    if (surfaces.length > 0) {
      return { kind: 'tree', hash: createHash('sha256').update(JSON.stringify(surfaces)).digest('hex') }
    }
    const testHash = asString(caseRecord?.testHash)
    if (testHash === '') return undefined
    return { kind: 'tree', hash: createHash('sha256').update(testHash).digest('hex') }
  }

  const caseRecordOf = (cwd, caseId) => {
    try {
      const parsed = JSON.parse(readFileSync(resolve(cwd, 'docs', 'cases', `${caseId}.json`), 'utf8'))
      return plainObject(parsed) ? parsed : null
    } catch {
      return null
    }
  }

  /**
   * Which run references a close may write as evidence for one requirement.
   *
   * A run is ADMISSIBLE when its case is active (a retired or quarantined case gives no new
   * evidence), belongs to this task, names a CURRENT criterion of the requirement, and the
   * run the case records is a passing green run whose artifact on disk agrees. A case that is
   * about this requirement but names no current criterion is a REFUSAL, not a skip: that is
   * the link the owner must repair (AC-4).
   */
  /**
   * R-CONTROL AC-2: the requirement tombstones removeRequirement appends to
   * docs/analysis/.removed.jsonl. Replay reads them beside the live rows so a removed requirement
   * is still a row of the history, marked deleted; a missing or unreadable file is an empty
   * history, never a crash.
   */
  const removedRequirements = (cwd, initiative) => {
    const id = normalizedInitiative(initiative)
    let text
    try {
      text = readFileSync(join(storeDir(cwd), '.removed.jsonl'), 'utf8')
    } catch {
      return []
    }
    const rows = []
    for (const line of text.split('\n')) {
      if (line.trim() === '') continue
      let entry
      try {
        entry = JSON.parse(line)
      } catch {
        continue
      }
      if (!plainObject(entry) || asString(entry.initiative) !== id || asString(entry.requirementId) === '' || !plainObject(entry.requirement)) continue
      rows.push(entry)
    }
    return rows
  }

  return { caseRecordOf, check, claritySignal, debt, fileHashOf, impact, linkTask, loadAll, removedRequirements, treeBuildOf }
}
