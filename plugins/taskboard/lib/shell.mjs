import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { checkRow as checkJournalRow } from './journal.mjs'
import { exportState } from './disk.mjs'
import { now } from './model.mjs'
import { RUNTIME_ROOTS } from './workspace.mjs'

import { storeFor } from './store.mjs'
export function closeRowRefusal(cwd, path, row, frameOwnsRow) {
  const journalStore = storeFor(path)
  const state = journalStore.load()
  if (state.damaged) return state.damageDetail
  if (state.chainOk === false) return state.chainDetail
  // The export is DERIVED. Behind the journal it is a harmless lagging projection; at the
  // journal's revision with different bytes, or ahead of it, it was not written from the
  // confirmed board. An open batch has written nothing yet, so its in-memory changes do not make
  // the on-disk export stale: the comparison is valid for every close, batch or single.
  const derived = exportState(path, state.board)
  if (derived.kind === 'ahead') return `the derived export is at revision ${derived.revision} but the confirmed journal is at ${state.board.revision}; a recorded change is missing from the journal`
  if (derived.kind === 'differs') return `the derived export holds a different board at revision ${derived.revision}, the revision the confirmed journal is at; the row was changed by hand`
  if (derived.kind === 'unreadable') return 'the derived export is not readable, so it cannot be compared with the confirmed journal'
  if (frameOwnsRow) return null
  const verdict = journalStore.verify(row)
  if (verdict.status === 'mismatch' || verdict.status === 'broken') return verdict.detail ?? 'the task does not match its journal'
  if (verdict.status === 'none') {
    const legacy = checkJournalRow(cwd, row)
    if (legacy.status === 'mismatch' || legacy.status === 'broken') return legacy.detail ?? 'the task does not match its journal'
  }
  return null
}

/**
 * The preset of the CALLING session, from the most reliable source first: the agentPresets
 * projection (it follows a live switch), the session header the child was created with, then the
 * legacy agent.preset field. A truly unknown preset stays '' and the shell gate refuses.
 */
export function executorPreset(ctx, agent) {
  try {
    const projected = ctx.get?.('agentPresets')?.presetForSession?.(agent?.session)
    if (typeof projected === 'string' && projected.trim() !== '') return projected.trim()
  } catch {
    // a provider that is not mounted is not a preset
  }
  const header = agent?.session?.header?.agentPreset
  if (typeof header === 'string' && header.trim() !== '') return header.trim()
  if (typeof agent?.preset === 'string' && agent.preset.trim() !== '') return agent.preset.trim()
  return ''
}

/** sha256 of a workspace file, or null when it is gone (the edit is gone with it). */
export function fileHash(cwd, file) {
  try {
    return createHash('sha256').update(readFileSync(join(cwd, file))).digest('hex')
  } catch {
    return null
  }
}

/**
 * The shell-audit gate for one close. A record of a product edit left by a shell refuses while
 * the file still carries the content the command left: the record stores the sha256 after the
 * command (proof-guard.mjs), so a file reverted to HEAD stops matching and stops refusing
 * (proof-guard-resolution AC-1). A record without hashes predates that format and is judged as
 * before, so a real edit stays refused. A record the area owner resolved no longer refuses (AC-2).
 * Shared by close and closeMany: no close path may skip it.
 * @returns `{entry, files}` when refused, null otherwise.
 */
/** The owner of a product area: plugins/ is BACKEND, docs/ is DOCS. null when mixed. */
export function shellAreaOwner(files) {
  const owners = new Set()
  for (const file of files) {
    if (file.startsWith('plugins/')) owners.add('backend')
    else if (file.startsWith('docs/')) owners.add('docs')
    else return null
  }
  if (owners.size === 0) return null
  return owners.size === 1 ? [...owners][0] : null
}

/**
 * The owner's resolution of a product-shell record. Without it the gate refuses exactly as
 * before. With it: a non-empty reason and `by` naming the owner of every changed area are
 * required; the acting preset must be that owner too, unless the actor is the human path.
 * The resolution is stored on THIS row only, so it never frees another row's violation.
 */
export function shellResolutionRefusal(files, resolution, actorPreset, actor, callerSessionId = '', rowParentSessionId = '') {
  const reason = typeof resolution?.reason === 'string' ? resolution.reason.trim() : ''
  if (reason === '') {
    return { ok: false, code: 'shell_resolution_reason_required', message: 'shellResolution needs a non-empty reason: what the owner of the area decided about the changed file(s)' }
  }
  const by = typeof resolution?.by === 'string' ? resolution.by.trim().toLowerCase() : ''
  // THE PARENT SESSION REMOVES A FALSE OR STALE RECORD (REQ-364/365). `root` is not a third
  // area owner and does not stand in for backend/docs: it is the row's PARENT session (the
  // orchestrator) saying the record does not describe its child's work, and it needs a reason
  // like every other resolution. A child, or any session that is not the row's parent, gets the
  // named refusal; the area-owner rule below is unchanged for the owner path.
  if (by === 'root') {
    const caller = typeof callerSessionId === 'string' ? callerSessionId.trim() : ''
    const parent = typeof rowParentSessionId === 'string' ? rowParentSessionId.trim() : ''
    if (caller === '' || parent === '' || caller !== parent) {
      return { ok: false, code: 'shell_resolution_root_required', message: 'shellResolution.by "root" is the row\'s parent session removing a false or stale record; this call comes from ' + (caller === '' ? '(no session)' : caller) + ' while the row\'s parent is ' + (parent === '' ? '(none)' : parent) }
    }
    return null
  }
  const owner = shellAreaOwner(files)
  if (owner === null || by !== owner) {
    const areas = owner === null ? 'plugins/ is BACKEND and docs/ is DOCS (a mixed record needs each area resolved by its owner)' : owner + ' owns ' + (owner === 'backend' ? 'plugins/' : 'docs/')
    return { ok: false, code: 'shell_resolution_role_required', message: 'shellResolution.by must be the owner of the changed area(s): ' + areas }
  }
  // THE PRESET IS CHECKED EVEN WHEN THE CALLER OMITS IT. A close without actorPreset used to
  // pass by=backend from the orchestrator: the owner's name was signed by the wrong session.
  // The human/panel path is the one named exception.
  if (String(actor ?? '').trim().toLowerCase() === 'human') return null
  const preset = typeof actorPreset === 'string' ? actorPreset.trim().toLowerCase() : ''
  if (preset !== by) {
    return { ok: false, code: 'shell_resolution_role_required', message: 'only the ' + by + ' preset may resolve ' + (by === 'backend' ? 'plugins/' : 'docs/') + '; this session runs as ' + (preset === '' ? '(no preset)' : preset) }
  }
  return null
}

export function shellViolationRefusal(cwd, row, child) {
  let violations = []
  try {
    const parsed = JSON.parse(readFileSync(join(cwd, '.dsh', 'proof-guard-violations.json'), 'utf8'))
    if (Array.isArray(parsed)) violations = parsed
  } catch {
    violations = []
  }
  const sessions = new Set(Array.isArray(row?.childSessionIds) ? row.childSessionIds.filter((value) => typeof value === 'string') : [])
  if (child !== '') sessions.add(child)
  if (typeof row?.parentSessionId === 'string' && row.parentSessionId !== '') sessions.add(row.parentSessionId)
  const productFiles = (entry) => (Array.isArray(entry.files) ? entry.files.filter((file) => typeof file === 'string' && !RUNTIME_ROOTS.some((root) => file === root.replace(/\/$/, '') || file.startsWith(root))) : [])
  for (const entry of violations) {
    if (entry === null || typeof entry !== 'object' || !sessions.has(entry.sessionId)) continue
    if (entry.resolved !== undefined && entry.resolved !== null) continue
    const files = productFiles(entry)
    if (files.length === 0) continue
    const still = entry.hashes === null || entry.hashes === undefined || typeof entry.hashes !== 'object'
      ? files
      : files.filter((file) => typeof entry.hashes[file] === 'string' && entry.hashes[file] === fileHash(cwd, file))
    if (still.length === 0) continue
    return { entry, files: still }
  }
  return null
}

/**
 * The product-shell files that still refuse this row, for the acceptance CLI. It is the same
 * filter close uses (session lineage, hashes, runtime roots), exposed so the CLI derives the
 * area owner from the same paths instead of a second rule.
 */
export function shellFilesForTask(cwd, task) {
  const found = shellViolationRefusal(cwd, task, typeof task?.parentSessionId === 'string' ? task.parentSessionId : '')
  return found === null ? [] : found.files
}

/**
 * Mark the guard's record RESOLVED, with the reason, once the row it held is closed. The record
 * itself is not deleted: the ledger keeps what was recorded and who removed it (ROOT for the
 * parent session's resolution, BACKEND/DOCS for the area owner), so the same decision stays
 * readable after the row leaves review. Only the named session's record over the files the gate
 * saw is touched; another row's record is never freed.
 */
export function resolveShellRecord(cwd, { sessionId, files, by, reason }) {
  if (typeof sessionId !== 'string' || sessionId === '' || !Array.isArray(files) || files.length === 0) return 0
  const path = join(cwd, '.dsh', 'proof-guard-violations.json')
  let records
  try {
    records = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return 0
  }
  if (!Array.isArray(records)) return 0
  const at = now()
  const who = by === 'root' ? 'ROOT' : String(by).toUpperCase()
  let resolved = 0
  for (const entry of records) {
    if (entry === null || typeof entry !== 'object' || entry.sessionId !== sessionId) continue
    if (entry.resolved !== undefined && entry.resolved !== null) continue
    const overlap = (Array.isArray(entry.files) ? entry.files : []).filter((file) => files.includes(file))
    if (overlap.length === 0) continue
    entry.resolved = { at, by: who, reason: String(reason), files: overlap }
    resolved += 1
  }
  if (resolved > 0) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify(records, null, 2) + '\n')
  }
  return resolved
}

/** A role row untouched for this long is a tombstone, not an active specialist. */
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000

/** A role label without its case and spacing, so BACKEND, Backend and back-end meet. */
export function normalizeAgentRole(value) {
  return String(value ?? '').trim().toLowerCase()
}
/** Hard failures block the task; a stop by hand leaves it active. */
export const FAILED_STOP_REASONS = ['error', 'timeout', 'failed']
export const INTERRUPTED_STOP_REASONS = ['interrupted', 'aborted', 'cancelled']

/**
 * Reconcile tasks the ledger can prove nobody is working on, without touching a live child.
 *
 * WHY. `childEnded` is the live path, and it only fires for a child this process saw settle.
 * A child that dies with its chat, or a Host that stops between the child's last event and
 * the ledger write, leaves `active` rows whose children are all finished - the state read as
 * "work in flight" forever. Measured in ~/tasks/autolabel_pipeline (2026-11-11): RESEARCH task
 * task-mwc4h93k-2v3s0c stayed `active` after child d864c24f ended with `error` at 32 s.
 *
 * WHAT IT MAY DECIDE. Only what the ledger records plus what the RUNTIME can prove: a task
 * with linked children whose every `children[]` entry is settled (status not
 * `active`/`paused`) has no running child. A child with no `children[]` entry at all is NOT
 * evidence of anything - it may be running - so the row is reported as `unknown` and left
 * alone, and the same holds for a child whose entry still reads `active`: the entry is only
 * the last write the process managed. `options.gone` closes that gap for the runtime that
 * holds the session: a child it can prove it no longer has is recorded as observed, not as finished.
 * The one case it cannot see is a child still running in ANOTHER process on the same
 * workspace - that process sends no event here, so its child reads gone. A task with no
 * linked children is the root's own inline work and is skipped.
 *
 * @param board - Parsed board; mutated in place.
 * @param limit - Timeline entries per task.
 * @param options - `{gone}`: `(childId) => boolean`, true only when the runtime proves the
 *   child is not there. Absent keeps the ledger-only rule.
 * @returns Counts and the ids it changed, so a caller can quote them.
 */
