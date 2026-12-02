#!/usr/bin/env node
/**
 * PURPOSE
 *   One-off debt revision: every requirement still `planned` in docs/analysis/*.json is either
 *   PROVEN from a closed traced task whose trace already carries evidence, left PLANNED while a
 *   traced task is still open, or DEFERRED with a factual reason. The write goes through
 *   createService().upsert (compare-and-set + fingerprint), never through a text replacement.
 *   `--archive` applies the owner's decision of 2026-12-02 to the debt left from the past: every
 *   `planned` and `deferred` requirement outside the active record becomes `rejected`, with the
 *   decision quoted verbatim as its reason.
 *
 * WHY IT EXISTS
 *   The evidence-debt gate refuses new work above DEBT_THRESHOLD while requirements with no task
 *   or no evidence stay `planned`. This tool is the deliberate cleanup: it names every change,
 *   proves only what the Analysis Record already records as proof, and parks the rest with the
 *   fact that stopped it (no traced task, no closed task, no evidence in the trace).
 *
 * USAGE
 *   node scripts/debt-revision.mjs                 dry run: counts and every proposed change
 *   node scripts/debt-revision.mjs --apply         write the changes, then print debt().count
 *   node scripts/debt-revision.mjs --archive       dry run: every requirement the archive rejects
 *   node scripts/debt-revision.mjs --archive --apply  write them, then print the status counts
 *   node scripts/debt-revision.mjs --apply --json  the same, machine-readable
 *   node scripts/debt-revision.mjs --cwd <dir>     another workspace
 *
 * WHAT IT MAY CHANGE
 *   Only a requirement's status and, for a deferred one, its reason. Requirement text,
 *   acceptance and capability are copied byte-for-byte, and the record's own status is carried
 *   through unchanged. The revision never writes `rejected`: that is the owner's decision, and
 *   `--archive` applies that decision to every `planned` and `deferred` requirement except the
 *   active record named in ARCHIVE_KEPT. Trace rows are not rewritten; a requirement whose trace
 *   row is not already `proven` with evidence is not called proven. A record with no planned
 *   requirement is not opened by the revision.
 *
 * OUTPUTS
 *   One line per changed requirement: initiative, requirement, old -> new, and the evidence or
 *   the fact that prevented proof. The last line is the debt count before and after, or for the
 *   archive the requirement status counts before and after. Exit 0 on a clean run; 1 on a refused
 *   record or an unreadable projection.
 *
 * KEYWORDS
 *   evidence debt, planned, proven, deferred, rejected, archive, Analysis Record,
 *   compare-and-set, dry run
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createService } from '../plugins/analysis/analysis.mjs'

const REVISION_STAMP = '2026-12-02'
const CLOSED_TASK_STATUSES = new Set(['done', 'cancelled'])
const REASON_LIMIT = 1000

const OWNER_DECISION_STAMP = '2026-12-02'
// The owner's decision of 2026-12-02, quoted verbatim: the debt left from the past is closed
// retroactively instead of being examined requirement by requirement. It is the reason the
// archive stores on every requirement it rejects.
const OWNER_DECISION = 'касательно 322 требований — разрешаю задним числом закрыть их все или удалить\\архивировать — нет смысла разбираться с тех долгом прошлого'
const ARCHIVE_REASON = `архив долга прошлого (решение владельца ${OWNER_DECISION_STAMP}): «${OWNER_DECISION}»`
const ARCHIVE_FROM = new Set(['planned', 'deferred'])
// The record of the active work: its requirements are not past debt, so the archive skips the
// whole record. `proven` is never archived, whatever record it sits in.
const ARCHIVE_KEPT = new Set(['requirement-or-task'])

const argv = process.argv.slice(2)
const flag = (name) => argv.includes(name)
const value = (name) => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : ''
}
const cwd = resolve(value('--cwd') !== '' ? value('--cwd') : process.cwd())
const apply = flag('--apply')
const json = flag('--json')
const archive = flag('--archive')

const service = createService({}, { warn() {}, info() {} })

/** The frontmatter of one state/task/*.md file, enough for id, boardId, status and evidence. */
function frontmatterOf(text) {
  const lines = String(text).split('\n')
  if (lines[0] !== '---') return {}
  const end = lines.indexOf('---', 1)
  if (end < 0) return {}
  const fields = {}
  let listKey = null
  for (const line of lines.slice(1, end)) {
    const field = /^([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/.exec(line)
    if (field !== null) {
      const [, key, raw] = field
      if (raw === '') {
        fields[key] = []
        listKey = key
      } else {
        fields[key] = raw
        listKey = null
      }
      continue
    }
    const item = /^\s+-\s+(.*)$/.exec(line)
    if (item !== null && listKey !== null) fields[listKey].push(item[1])
  }
  return fields
}

const scalar = (value) => String(value ?? '').trim().replace(/^(['"])(.*)\1$/, '$2')

/** state/task/*.md, keyed by both TASK id and boardId (the Analysis Record traces the latter). */
function taskIndex() {
  const directory = join(cwd, 'state', 'task')
  const tasks = new Map()
  if (!existsSync(directory)) return tasks
  for (const name of readdirSync(directory).filter((entry) => entry.endsWith('.md')).sort()) {
    let fields
    try {
      fields = frontmatterOf(readFileSync(join(directory, name), 'utf8'))
    } catch {
      continue
    }
    const id = scalar(fields.id)
    if (id === '') continue
    let evidence = Array.isArray(fields.resultEvidence) ? fields.resultEvidence : []
    if (typeof fields.resultEvidence === 'string' && fields.resultEvidence.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(fields.resultEvidence)
        if (Array.isArray(parsed)) evidence = parsed
      } catch {
        /* an unparseable inline list is no evidence */
      }
    }
    const task = {
      id,
      boardId: scalar(fields.boardId),
      status: scalar(fields.status),
      evidence: evidence.map((entry) => String(entry)),
    }
    tasks.set(id, task)
    if (task.boardId !== '') tasks.set(task.boardId, task)
  }
  return tasks
}

const taskOf = (tasks, taskId) => tasks.get(String(taskId ?? ''))

function evidenceSummary(evidence) {
  const items = evidence.map((entry) => String(entry).trim()).filter((entry) => entry !== '')
  if (items.length === 0) return 'no evidence'
  const first = items[0].length > 180 ? `${items[0].slice(0, 177)}...` : items[0]
  return `${items.length} item(s): ${first}`
}

function reasonFor(requirementId, traceTasks, tasks) {
  if (traceTasks.length === 0) {
    return `no traced task in the Analysis Record; deferred by the debt revision ${REVISION_STAMP}`
  }
  const details = traceTasks.slice(0, 5).map((task) => {
    const state = taskOf(tasks, task.taskId)
    const status = state?.status === undefined || state.status === '' ? 'absent from state/task' : state.status
    return `${task.taskId}=${status} (trace evidence ${task.evidence.length}, task evidence ${state?.evidence.length ?? 0})`
  }).join('; ')
  const text = `no closed traced task with evidence in the trace for ${requirementId}: ${details}; deferred by the debt revision ${REVISION_STAMP}`
  return text.length <= REASON_LIMIT ? text : `${text.slice(0, REASON_LIMIT - 3)}...`
}

function decide(record, requirement, tasks) {
  const rows = record.trace.filter((row) => row.requirementId === requirement.id)
  const traceTasks = rows.flatMap((row) => row.tasks.map((task) => ({ ...task })))
  for (const row of rows) {
    if (row.status !== 'proven') continue
    for (const task of row.tasks) {
      const state = taskOf(tasks, task.taskId)
      if (!CLOSED_TASK_STATUSES.has(state?.status)) continue
      if (task.evidence.length === 0) continue
      return {
        action: 'proven',
        evidence: `task ${task.taskId} (${state.status}): ${evidenceSummary(task.evidence)}`,
      }
    }
  }
  return { action: 'deferred', reason: reasonFor(requirement.id, traceTasks, tasks) }
}

function report(entry, line) {
  if (!json) process.stdout.write(`${entry.initiative} ${entry.requirementId} ${line}\n`)
}

/** Requirement status counts over every Analysis Record that reads cleanly. */
function statusCounts() {
  const counts = { records: 0, planned: 0, proven: 0, deferred: 0, rejected: 0 }
  const listed = service.list(cwd)
  if (listed.ok !== true) return { ok: false, message: listed.message ?? 'cannot list the Analysis Records' }
  for (const row of listed.records) {
    if (row.ok !== true) return { ok: false, message: `${row.id} is ${row.code}: ${row.message ?? ''}` }
    const loaded = service.read(cwd, { initiative: row.id })
    if (loaded?.exists !== true) continue
    counts.records += 1
    for (const requirement of loaded.record.requirements) counts[requirement.status] = (counts[requirement.status] ?? 0) + 1
  }
  return { ok: true, counts }
}

const statusLine = (counts) =>
  `${counts.planned} planned, ${counts.proven} proven, ${counts.deferred} deferred, ${counts.rejected} rejected in ${counts.records} record(s)`

/**
 * The owner's decision of 2026-12-02 applied to the debt left from the past: every `planned` and
 * `deferred` requirement of every record outside ARCHIVE_KEPT becomes `rejected` with the decision
 * quoted as its reason. `proven` is never touched; the record's own status is carried through, so
 * a completed record stays completed and a ready record stays ready.
 */
function archiveRun() {
  const listed = service.list(cwd)
  if (listed.ok !== true) {
    process.stderr.write(`debt-revision: cannot list ${join(cwd, 'docs', 'analysis')}\n`)
    return 1
  }
  const before = statusCounts()
  if (before.ok !== true) {
    process.stderr.write(`debt-revision: ${before.message}; nothing was written\n`)
    return 1
  }

  const entries = []
  const counts = { records: 0, planned: 0, deferred: 0 }
  const kept = []
  for (const row of listed.records) {
    if (ARCHIVE_KEPT.has(row.id)) {
      const loaded = service.read(cwd, { initiative: row.id })
      if (loaded?.ok !== true || loaded.exists !== true) {
        process.stderr.write(`debt-revision: cannot read the active record ${row.id}: ${loaded?.code ?? 'not found'}; nothing was written\n`)
        return 1
      }
      const open = loaded.record.requirements.filter((requirement) => ARCHIVE_FROM.has(requirement.status)).length
      kept.push({ initiative: row.id, open })
      continue
    }
    if (row.ok !== true) {
      process.stderr.write(`debt-revision: cannot read ${row.id}: ${row.code} ${row.message ?? ''}; nothing was written\n`)
      return 1
    }
    const loaded = service.read(cwd, { initiative: row.id })
    if (loaded?.ok !== true || loaded.exists !== true) {
      process.stderr.write(`debt-revision: cannot read ${row.id}: ${loaded?.code ?? 'not found'}; nothing was written\n`)
      return 1
    }
    if (loaded.fingerprintMatches !== true || loaded.stale !== null) {
      process.stderr.write(`debt-revision: ${row.id} is stale or does not match its fingerprint (${loaded.stale?.code ?? 'fingerprint_mismatch'}); nothing was written\n`)
      return 1
    }
    const changes = []
    for (const requirement of loaded.record.requirements) {
      if (!ARCHIVE_FROM.has(requirement.status)) continue
      counts[requirement.status] += 1
      changes.push({ requirementId: requirement.id, from: requirement.status, to: 'rejected', reason: ARCHIVE_REASON })
      report({ initiative: row.id, requirementId: requirement.id }, `${requirement.status} -> rejected: ${ARCHIVE_REASON}`)
    }
    if (changes.length > 0) {
      counts.records += 1
      entries.push({ initiative: row.id, rev: loaded.rev, status: loaded.record.status, record: loaded.record, changes })
    }
  }

  const summary = {
    mode: 'archive',
    dryRun: !apply,
    reason: ARCHIVE_REASON,
    counts,
    kept,
    before: before.counts,
    after: before.counts,
    written: [],
    records: entries.map((entry) => ({ initiative: entry.initiative, rev: entry.rev, status: entry.status, changes: entry.changes })),
  }

  if (apply) {
    for (const entry of entries) {
      const changeById = new Map(entry.changes.map((change) => [change.requirementId, change]))
      const requirements = entry.record.requirements.map((requirement) => {
        const change = changeById.get(requirement.id)
        if (change === undefined) return requirement
        return { ...requirement, status: 'rejected', reason: change.reason }
      })
      const result = service.upsert(cwd, {
        initiative: entry.initiative,
        expectedRev: entry.rev,
        // Archiving a requirement is the scope change, and the same deliberate write acknowledges
        // it; the record's own status is carried through so a ready or completed record never
        // falls back to draft.
        resolveImpacts: 'all',
        patch: { status: entry.status, requirements },
      })
      if (result?.ok !== true) {
        process.stderr.write(`debt-revision: ${entry.initiative} refused: ${result?.code ?? 'unknown'} ${result?.message ?? ''}; stopped after ${summary.written.length} record(s)\n`)
        return 1
      }
      summary.written.push({ initiative: entry.initiative, rev: result.rev })
      if (!json) process.stdout.write(`applied ${entry.initiative} rev ${entry.rev} -> ${result.rev}\n`)
    }
    const after = statusCounts()
    if (after.ok === true) summary.after = after.counts
  }

  if (json) {
    process.stdout.write(`${JSON.stringify(summary)}\n`)
  } else {
    for (const record of kept) process.stdout.write(`${record.initiative} kept: ${record.open} requirement(s) of the active work are not archived\n`)
    const moved = counts.planned + counts.deferred
    const verb = summary.dryRun ? 'would move' : 'moved'
    process.stdout.write(`archive: ${moved} requirement(s) in ${counts.records} record(s) ${verb} to rejected (${counts.planned} planned, ${counts.deferred} deferred)\n`)
    process.stdout.write(summary.dryRun
      ? `statuses before: ${statusLine(summary.before)}\n`
      : `statuses before -> after: ${statusLine(summary.before)} -> ${statusLine(summary.after)}\n`)
    if (summary.dryRun) process.stdout.write('dry run: nothing was written; repeat with --archive --apply to write these changes\n')
  }
  return 0
}

function main() {
  if (!existsSync(join(cwd, 'docs', 'analysis'))) {
    process.stderr.write(`debt-revision: no docs/analysis under ${cwd}\n`)
    return 1
  }
  if (archive) return archiveRun()
  const tasks = taskIndex()
  const debt = service.debt(cwd)
  const byInitiative = new Map()
  for (const item of debt.items) {
    if (!byInitiative.has(item.initiative)) byInitiative.set(item.initiative, [])
    byInitiative.get(item.initiative).push(item)
  }

  const entries = []
  const counts = { proven: 0, deferred: 0 }
  for (const initiative of [...byInitiative.keys()].sort()) {
    const loaded = service.read(cwd, { initiative })
    if (loaded?.ok !== true || loaded.exists !== true) {
      process.stderr.write(`debt-revision: cannot read ${initiative}: ${loaded?.code ?? 'not found'}; nothing was written\n`)
      return 1
    }
    if (loaded.fingerprintMatches !== true || loaded.stale !== null) {
      process.stderr.write(`debt-revision: ${initiative} is stale or does not match its fingerprint (${loaded.stale?.code ?? 'fingerprint_mismatch'}); nothing was written\n`)
      return 1
    }
    const changes = []
    for (const item of byInitiative.get(initiative)) {
      const requirement = loaded.record.requirements.find((row) => row.id === item.requirementId)
      if (requirement === undefined || requirement.status !== 'planned') continue
      const decision = decide(loaded.record, requirement, tasks)
      if (decision.action === 'proven') {
        counts.proven += 1
        changes.push({ requirementId: requirement.id, from: requirement.status, to: 'proven', evidence: decision.evidence })
        report(item, `planned -> proven: ${decision.evidence}`)
        continue
      }
      counts.deferred += 1
      changes.push({ requirementId: requirement.id, from: requirement.status, to: 'deferred', reason: decision.reason })
      report(item, `planned -> deferred: ${decision.reason}`)
    }
    if (changes.length > 0) entries.push({ initiative, rev: loaded.rev, record: loaded.record, changes })
  }

  const summary = {
    dryRun: !apply,
    before: debt.count,
    threshold: debt.threshold,
    planned: debt.items.length,
    counts,
    records: entries.map((entry) => ({ initiative: entry.initiative, rev: entry.rev, changes: entry.changes })),
  }

  if (apply) {
    const written = []
    for (const entry of entries) {
      const changeById = new Map(entry.changes.map((change) => [change.requirementId, change]))
      const requirements = entry.record.requirements.map((requirement) => {
        const change = changeById.get(requirement.id)
        if (change === undefined) return requirement
        if (change.to === 'proven') return { ...requirement, status: 'proven' }
        return { ...requirement, status: 'deferred', reason: change.reason }
      })
      const result = service.upsert(cwd, {
        initiative: entry.initiative,
        expectedRev: entry.rev,
        // The scope change creates its own impact; the same deliberate write acknowledges it.
        // A record that was ready stays ready: the revision changes requirement scope, not the
        // record's readiness, and a draft record would block closing its traced task.
        resolveImpacts: 'all',
        patch: {
          ...(entry.record.status === 'ready' ? { status: 'ready' } : {}),
          requirements,
        },
      })
      if (result?.ok !== true) {
        process.stderr.write(`debt-revision: ${entry.initiative} refused: ${result?.code ?? 'unknown'} ${result?.message ?? ''}; stopped after ${written.length} record(s)\n`)
        return 1
      }
      written.push({ initiative: entry.initiative, rev: result.rev })
      if (!json) process.stdout.write(`applied ${entry.initiative} rev ${entry.rev} -> ${result.rev}\n`)
    }
    summary.after = service.debt(cwd).count
    summary.written = written
  }

  if (json) {
    process.stdout.write(`${JSON.stringify(summary)}\n`)
  } else {
    process.stdout.write(`debt ${summary.dryRun ? 'before' : 'before/after'}: ${summary.before}${apply ? ` -> ${summary.after}` : ''}; threshold ${summary.threshold}; ${counts.proven} proven, ${counts.deferred} deferred\n`)
    if (summary.dryRun) process.stdout.write('dry run: nothing was written; repeat with --apply to write these changes\n')
  }
  return 0
}

process.exitCode = main()
