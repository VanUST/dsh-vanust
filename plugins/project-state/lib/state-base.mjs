/**
 * PURPOSE
 *   The project state core: the single writer of the `state/` directory. It owns the entity
 *   schema, the sequential typed IDs (allocated under a lock), links with a content hash of
 *   their target, compare-and-set transitions for TASK, the append-only journal with replay,
 *   `verify()` and `snapshot()`.
 *
 * WHAT IT IS NOT
 *   No model tools, no projections under `state/views/` and no migrations: those are their own
 *   tasks. Every public method returns a value `{ ok: true, ... }` or `{ ok: false, code,
 *   message }` and never throws into another agent's turn — a caller checks the code.
 *
 * WHY A LOCK FOR IDS
 *   Two agents can ask for the next TASK at the same moment. `state/.lock` is created with
 *   `O_EXCL` (mkdir), the directory is scanned and the file written under it, so the sequence
 *   cannot hand the same number twice. The lock is stale-tolerant: a directory older than
 *   `lockStaleMs` is removed with a warning instead of blocking the workspace forever.
 */

import { existsSync, readFileSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parse } from './format.mjs'


/** A project root carries both the ledger and the profile the launcher mounts. */
export function isProjectRoot(dir) {
  return existsSync(join(dir, 'state')) && existsSync(join(dir, 'profile'))
}

/**
 * The one definition of the project root (ARCH-LOCATION-1), in this order:
 *   1. DSH_PROJECT_ROOT (the launcher exports it);
 *   2. the nearest ancestor of the start directory with state/ AND profile/;
 *   3. projectRoot in <home>/.dsh-kit-state.json, written by the installer.
 * Returns null when no source names a real project: the caller must say the journal is
 * unavailable instead of writing into the start directory.
 */
export function resolveProjectRoot(startCwd = process.cwd(), options = {}) {
  const explicit = String(options.env?.DSH_PROJECT_ROOT ?? process.env.DSH_PROJECT_ROOT ?? '').trim()
  if (explicit !== '') return isProjectRoot(resolve(explicit)) ? resolve(explicit) : null
  let dir = resolve(startCwd)
  while (true) {
    if (isProjectRoot(dir)) return dir
    if (options.walkAncestors === false) break
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  if (options.useInstallation === false) return null
  const home = resolve(options.home ?? process.env.DSH_HOME ?? join(homedir(), '.dsh'))
  try {
    const record = JSON.parse(readFileSync(join(home, '.dsh-kit-state.json'), 'utf8'))
    const root = typeof record?.projectRoot === 'string' ? record.projectRoot.trim() : ''
    if (root !== '' && isProjectRoot(resolve(root))) return resolve(root)
  } catch {
    // no installation record: not a source
  }
  return null
}

export const KINDS = {
  req: { prefix: 'REQ', status: ['proposed', 'open', 'accepted', 'done', 'rejected', 'dropped'] },
  decision: { prefix: 'DEC', status: ['proposed', 'accepted', 'superseded'] },
  task: { prefix: 'TASK', status: ['open', 'active', 'review', 'done', 'blocked', 'cancelled'] },
  // `deprecated` is terminal: its case was retired, the row stays as the requirement's trace.
  test: { prefix: 'TEST', status: ['unverified', 'verified', 'failing', 'stale', 'deprecated'] },
  // A plan item is proposed by the architect and confirmed by the owner (ARCH-PLAN-1).
  plan: { prefix: 'PLAN', status: ['proposed', 'approved', 'rejected'] },
}
export const DIRS = { req: 'req', decision: 'decision', task: 'task', test: 'test', plan: 'plan' }
export const ID_PATTERN = /^(REQ|DEC|TASK|TEST|PLAN)-(\d{3,})$/
export const KIND_BY_PREFIX = { REQ: 'req', DEC: 'decision', TASK: 'task', TEST: 'test', PLAN: 'plan' }

/** Who writes a plan item: `human`/`owner` is the owner, `architect` proposes; any other role is foreign. */
export function planActorOf(source = {}) {
  const actor = (value) => { const text = typeof value === 'string' ? value.trim().toLowerCase() : ''; return text === 'human' ? 'owner' : text }
  const own = actor(source?.origin), seat = actor(source?.role)
  return own !== '' && seat !== '' && own !== seat ? `conflict:${own}/${seat}` : (own || seat)
}

/**
 * THE FIELDS THE OWNER MAY EDIT BY HAND, per kind.
 *
 * The panel has an Edit mode for the register, and a write from it must be as safe as one from
 * a mirror: the core is still the single writer, the revision is still checked, and the journal
 * still records the change. What a hand edit may touch is this list, and nothing outside it is
 * accepted - not because the other fields are unimportant, but because they are KEYS the
 * mirrors find their row by (`analysisRef`, `boardId`, `caseId`), the WORKFLOW position the
 * owning tool sets (`revision`, `createdAt`), or values derived from other fields
 * (`criteriaHash`, `frozenHash`, `links`). Editing one of those from a text box would duplicate
 * a mirrored row or leave a hash that claims something the criteria no longer say.
 *
 * `body` is the entity's own text (a REQ's requirement text, a TASK's objective, a TEST's
 * description), so it is editable like any other field.
 */
export const HUMAN_EDITABLE = {
  req: ['title', 'status', 'body', 'criteria', 'source', 'reason'],
  decision: ['title', 'status', 'body', 'reason', 'supersededBy'],
  task: ['title', 'status', 'body', 'reqId', 'reqIds', 'scope', 'nonScope', 'acceptance', 'steps', 'stepsDone', 'role', 'preset', 'inline', 'ownerRole', 'reason', 'chore', 'choreReason', 'resultSummary', 'resultEvidence', 'resultArtifacts'],
  test: ['title', 'status', 'body', 'reqId', 'authorRole', 'command', 'testPath', 'evidenceRefs'],
  plan: ['title', 'status', 'body', 'order', 'verification', 'completionCondition', 'stopReasons', 'batchId', 'section', 'dependsOn', 'estimate', 'timeLimit'],
}
/** Keys a hand edit carries that are not fields: routing, the CAS and the mask release. */
export const PATCH_KEYS = ['origin', 'expectedRevision', 'release', 'preserveUpdatedAt', 'change']

export const nowIso = () => new Date().toISOString()
export const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex')
export const fail = (code, message) => ({ ok: false, code, message })

/** Trimmed non-empty strings from a value; anything else yields `[]`. */
export function stringList(value) {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item).trim()).filter((item) => item !== '')
}

/**
 * Acceptance criteria as `[{text, done}]`. A bare string is an open criterion; an object
 * keeps only a non-empty text and the explicit `done: true` (a missing mark is not done).
 */
export function acceptanceList(value) {
  if (!Array.isArray(value)) return []
  const rows = []
  for (const item of value) {
    if (typeof item === 'string') {
      if (item.trim() !== '') rows.push({ text: item.trim(), done: false })
      continue
    }
    if (item === null || typeof item !== 'object' || Array.isArray(item)) continue
    const text = typeof item.text === 'string' ? item.text.trim() : ''
    if (text === '') continue
    rows.push({ text, done: item.done === true })
  }
  return rows
}

/**
 * The sessions of a TASK as `[{sessionId, label, role, status, createdAt?}]`. The session id is
 * the only required field and repeats are folded, so a list-of-maps frontmatter stays readable.
 * `createdAt` is when the SESSION was created, which is not when it was linked to this task: a
 * role session is reused, so its age and the run's start are two different facts.
 */
export function sessionList(value) {
  if (!Array.isArray(value)) return []
  const rows = []
  const seen = new Set()
  for (const item of value) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) continue
    const sessionId = typeof item.sessionId === 'string' ? item.sessionId.trim() : ''
    if (sessionId === '' || seen.has(sessionId)) continue
    seen.add(sessionId)
    // THE SESSION'S OWN START IS KEPT, not only the fields the register happened to list. The
    // runtime header stores it as epoch ms; a writer may already have turned it into an ISO
    // string. Both are accepted, the string form is what the file records.
    const createdAt = typeof item.createdAt === 'string' && item.createdAt.trim() !== ''
      ? item.createdAt.trim().slice(0, 40)
      : Number.isSafeInteger(item.createdAt) && item.createdAt >= 0
        ? new Date(item.createdAt).toISOString()
        : undefined
    rows.push({
      sessionId,
      ...(typeof item.label === 'string' && item.label.trim() !== '' ? { label: item.label.trim().slice(0, 200) } : {}),
      ...(typeof item.role === 'string' && item.role.trim() !== '' ? { role: item.role.trim().slice(0, 200) } : {}),
      ...(typeof item.status === 'string' && item.status.trim() !== '' ? { status: item.status.trim().slice(0, 40) } : {}),
      ...(createdAt === undefined ? {} : { createdAt }),
    })
  }
  return rows
}

/** The owner of a TASK as `{kind, label, sessionId?}`, or undefined when it has no label. */
export function ownerOf(value) {  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const label = typeof value.label === 'string' ? value.label.trim() : ''
  if (label === '') return undefined
  return {
    kind: value.kind === 'human' ? 'human' : 'agent',
    label: label.slice(0, 200),
    ...(typeof value.sessionId === 'string' && value.sessionId.trim() !== '' ? { sessionId: value.sessionId.trim() } : {}),
  }
}

/** The canonical relative path of an entity. */
export function entityPath(kind, id) {
  return join('state', DIRS[kind], `${id}.md`)
}

/**
 * Create the state service bound to one workspace.
 *
 * @param {object} options
 * @param {string} options.cwd - workspace root; `state/` lives directly under it.
 * @param {() => string} [options.now] - clock, injectable for deterministic bytes in tests.
 * @param {number} [options.lockTimeoutMs] - how long to wait for the ID lock.
 * @param {number} [options.lockStaleMs] - a lock older than this is considered abandoned.
 * @param {{warn?: Function}} [options.logger]
 * @returns the service object; see README for the API.
 */
/**
 * The analysis records the plan view reads: docs/analysis/<initiative>.json, in id order.
 * A missing directory or an unreadable record is skipped, never guessed at; the plan then names
 * only initiatives the workspace can prove.
 */
export async function loadInitiatives(cwd) {
  let names
  try {
    names = await readdir(join(cwd, 'docs', 'analysis'))
  } catch {
    return []
  }
  const records = []
  for (const name of names.filter((entry) => entry.endsWith('.json')).sort()) {
    try {
      const parsed = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', name), 'utf8'))
      if (parsed !== null && typeof parsed === 'object' && typeof parsed.id === 'string') records.push(parsed)
    } catch {
      // skipped: an unreadable record is not a plan entry
    }
  }
  return records.sort((a, b) => String(a.id).localeCompare(String(b.id)))
}

/**
 * The case records the cases view reads: docs/cases/<id>.json, in id order.
 *
 * The case library is the third level of the panel's hierarchy and lives outside `state/`; this
 * is the only read of it. A missing directory or an unreadable record is skipped, never guessed
 * at: the index then names only cases the workspace can prove.
 */
export async function loadCases(cwd) {
  let names
  try {
    names = await readdir(join(cwd, 'docs', 'cases'))
  } catch {
    return []
  }
  const records = []
  for (const name of names.filter((entry) => entry.endsWith('.json')).sort()) {
    try {
      const parsed = JSON.parse(await readFile(join(cwd, 'docs', 'cases', name), 'utf8'))
      if (parsed !== null && typeof parsed === 'object' && typeof parsed.id === 'string') records.push(parsed)
    } catch {
      // skipped: an unreadable case is not an index entry
    }
  }
  return records.sort((a, b) => String(a.id).localeCompare(String(b.id)))
}

