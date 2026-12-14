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
import { mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { homedir, hostname } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { parse, serialize } from './format.mjs'
import { buildModel, renderPlanYaml, renderViews, VIEW_DIR } from './views.mjs'
import { collectCoverage, coverageProjection } from './coverage.mjs'


/** A project root carries both the ledger and the profile the launcher mounts. */
function isProjectRoot(dir) {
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

const KINDS = {
  req: { prefix: 'REQ', status: ['proposed', 'open', 'accepted', 'done', 'rejected', 'dropped'] },
  decision: { prefix: 'DEC', status: ['proposed', 'accepted', 'superseded'] },
  task: { prefix: 'TASK', status: ['open', 'active', 'review', 'done', 'blocked', 'cancelled'] },
  // `deprecated` is terminal: its case was retired, the row stays as the requirement's trace.
  test: { prefix: 'TEST', status: ['unverified', 'verified', 'failing', 'stale', 'deprecated'] },
}
const DIRS = { req: 'req', decision: 'decision', task: 'task', test: 'test' }
const ID_PATTERN = /^(REQ|DEC|TASK|TEST)-(\d{3,})$/
const KIND_BY_PREFIX = { REQ: 'req', DEC: 'decision', TASK: 'task', TEST: 'test' }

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
const HUMAN_EDITABLE = {
  req: ['title', 'status', 'body', 'criteria', 'source', 'reason'],
  decision: ['title', 'status', 'body', 'reason', 'supersededBy'],
  task: ['title', 'status', 'body', 'reqId', 'reqIds', 'scope', 'nonScope', 'acceptance', 'steps', 'stepsDone', 'role', 'preset', 'inline', 'ownerRole', 'reason', 'chore', 'choreReason', 'resultSummary', 'resultEvidence', 'resultArtifacts'],
  test: ['title', 'status', 'body', 'reqId', 'authorRole', 'command', 'testPath', 'evidenceRefs'],
}
/** Keys a hand edit carries that are not fields: routing, the CAS and the mask release. */
const PATCH_KEYS = ['origin', 'expectedRevision', 'release', 'preserveUpdatedAt']

const nowIso = () => new Date().toISOString()
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex')
const fail = (code, message) => ({ ok: false, code, message })

/** Trimmed non-empty strings from a value; anything else yields `[]`. */
function stringList(value) {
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
function ownerOf(value) {  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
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
async function loadInitiatives(cwd) {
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
async function loadCases(cwd) {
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

export function createStateService(options = {}) {
  const requestedCwd = options.cwd ?? process.cwd()
  // THE HARNESS HOME the installer writes its state into. The launcher exports DSH_HOME so the
  // process agrees with the home it converged; a caller (a test) can pass it explicitly.
  const home = resolve(options.home ?? process.env.DSH_HOME ?? join(homedir(), '.dsh'))
  // THE LEDGER BELONGS TO THE PROJECT, NOT THE DIRECTORY THE PROCESS STARTED IN. A launch from
  // /home writes into the project's state when one of the three sources names it; a caller that
  // passes no recognised root keeps the old cwd behaviour, so the core stays usable in fixtures.
  // An explicit cwd is the caller's workspace; the installer's projectRoot is only right for a
  // LAUNCH (state-feed resolves it before opening), not for a test or a panel fixture in /tmp.
  // A cwd handed to the core is already the workspace: do not walk up into a parent kit just
  // because a fixture lives under its .cache; the launcher resolves the root before opening.
  // THE LAUNCHER'S PROJECT ROOT IS NOT EVERY WORKSPACE'S ROOT. The wrapper always exports
  // DSH_PROJECT_ROOT=<the kit it booted>, and resolveProjectRoot reads that variable before
  // anything else, so a chat opened in ANOTHER project resolved to the kit and its
  // /state regenerate wrote the kit's state/views while the owner's project got nothing
  // (measured 2026-12-07 on /home/iustimov/tasks/autolabel_pipeline: "Refresh views" rewrote
  // dsh-kit/state/views and the panel still read an empty workspace).
  //
  // An explicit cwd is a session's workspace and wins, unless it lies INSIDE the launcher's
  // project: a session started in <kit>/plugins still belongs to the kit's ledger, and the
  // launch-time answer (state-feed asks service.projectRoot before opening) is unchanged.
  const launcherRoot = String(options.env?.DSH_PROJECT_ROOT ?? process.env.DSH_PROJECT_ROOT ?? '').trim()
  let envForRoot = options.env ?? process.env
  if (typeof options.cwd === 'string' && options.cwd !== '' && launcherRoot !== '') {
    const here = resolve(options.cwd)
    const launcher = resolve(launcherRoot)
    const insideLauncher = here === launcher || here.startsWith(launcher + sep)
    if (!insideLauncher) envForRoot = { ...(options.env ?? {}), DSH_PROJECT_ROOT: '' }
  }
  const projectRoot = resolveProjectRoot(requestedCwd, { home, env: envForRoot, useInstallation: false, walkAncestors: false })
  const cwd = projectRoot ?? requestedCwd
  const root = join(cwd, typeof options.stateDir === 'string' && options.stateDir !== '' ? options.stateDir : 'state')
  const now = options.now ?? nowIso
  const lockTimeoutMs = options.lockTimeoutMs ?? 3000
  const lockStaleMs = options.lockStaleMs ?? 10000
  const logger = options.logger ?? { warn() {} }
  // The Analysis Record's debt(cwd), asked through the service that owns it. A composition
  // without the analysis row has no source, and its projections carry no debt at all.
  const debtSource = options.debtSource
  // THE RUN THIS PROCESS ACTUALLY IS. Only the start event this core wrote can be "current";
  // the last event of another process or machine is never adopted as this run.
  let currentStart = null
  // A unique temp name per counter write: the creation-time regenerateViews and a consumer's
  // first journal() can write the same counter concurrently, and a shared temp name made one
  // rename lose with ENOENT (observed in the waiver path).
  let seqTemp = 0
  // The one timer a projection keeps: it fires at the NEXT deferral deadline and nowhere else.
  // Between deadlines, unchanged input keeps byte-identical views; the debt number moves only
  // when a record is written or a deadline passes.
  let debtBoundaryTimer = null

  const abs = (rel) => join(cwd, rel)

  /**
   * Schedule one forced regeneration at the nearest deferral deadline.
   *
   * `debt.nextExpiry` is the Analysis Record's own answer; a composition without that row
   * passes nothing and no timer is kept. The timer is unref'd, so it never keeps a process
   * alive, and a later regeneration replaces it: exactly one write per boundary.
   */
  const scheduleDebtBoundary = (debt) => {
    if (debtBoundaryTimer !== null) {
      clearTimeout(debtBoundaryTimer)
      debtBoundaryTimer = null
    }
    const at = typeof debt?.nextExpiry === 'string' ? Date.parse(debt.nextExpiry) : Number.NaN
    if (Number.isNaN(at)) return
    const delay = at - Date.now()
    // Only a future deadline inside the platform's timer range is scheduled; a past one is
    // already reflected by the regeneration that computed it.
    if (delay < 0 || delay > 2147483647) return
    debtBoundaryTimer = setTimeout(() => {
      debtBoundaryTimer = null
      Promise.resolve(service.regenerateViews({})).catch((error) => {
        logger.warn?.(`project-state: the debt-boundary refresh failed: ${error instanceof Error ? error.message : String(error)}`)
      })
    }, delay)
    if (typeof debtBoundaryTimer.unref === 'function') debtBoundaryTimer.unref()
  }
  /** A {name: version} map of non-empty strings, sorted; null when the value is not one. */
  function normaliseVersions(value) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
    const out = {}
    for (const name of Object.keys(value).sort()) {
      const version = value[name]
      if (typeof version === 'string' && version.trim() !== '') out[name] = version.trim()
    }
    return out
  }

  /**
   * The installed side of the comparison: what kit-update --apply last wrote.
   *
   * Returns null when there is no record at all, and profileHash/plugins are null when that
   * version of the installer did not write them. A missing field is NOT an empty one: the
   * comparison must answer unknown rather than 'nothing changed'.
   */
  async function readInstalled() {
    let raw
    try {
      raw = JSON.parse(await readFile(join(home, '.dsh-kit-state.json'), 'utf8'))
    } catch {
      return null
    }
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null
    return {
      appliedAt: typeof raw.appliedAt === 'string' ? raw.appliedAt : null,
      profileHash: /^[0-9a-f]{64}$/.test(String(raw.profileHash ?? '')) ? raw.profileHash : null,
      plugins: normaliseVersions(raw.pluginVersions),
    }
  }

  /**
   * Compare the run this process started with the last installation, ARCH-DRIFT-1.
   *
   * count is one per differing profile plus one per added, removed or version-changed plugin;
   * time is never compared. When either side is missing a comparable value the answer is
   * unknown with count null - a zero would claim the server was measured and matched.
   */
  async function computeDrift() {
    const installed = await readInstalled()
    const running = currentStart === null
      ? null
      : {
          runId: currentStart.runId,
          startedAt: currentStart.startedAt,
          pid: currentStart.pid,
          profileHash: currentStart.profileHash,
          plugins: currentStart.plugins,
          pluginsSource: currentStart.pluginsSource,
        }
    // MEASURED CHANGES ONLY, AND UNMEASURED IS NAMED (ARCH-DRIFT-2). A run not started
    // through the launcher has no composition, and an event written before this decision
    // carries {} without a source; neither may be read as "zero plugins". The profile hash
    // covers the composition files the kit writes before its snapshot (cordis.patch.yml, the
    // MCP server spec), not node_modules and not the files pnpm rewrites, so a fresh restart
    // on an unchanged composition reads in-sync while a hand-edited file still reads behind.
    const unmeasured = []
    const profileKnown = running !== null && installed !== null
      && running.profileHash !== null && installed.profileHash !== null
    const pluginsKnown = running !== null && installed !== null
      && running.plugins !== null && installed.plugins !== null
    if (!profileKnown) unmeasured.push('profile')
    if (!pluginsKnown) unmeasured.push('plugins')
    const changes = []
    if (profileKnown && running.profileHash !== installed.profileHash) {
      changes.push({ kind: 'profile', change: 'changed', installed: installed.profileHash, running: running.profileHash })
    }
    if (pluginsKnown) {
      const names = [...new Set([...Object.keys(running.plugins), ...Object.keys(installed.plugins)])].sort()
      for (const name of names) {
        const live = running.plugins[name]
        const disk = installed.plugins[name]
        if (disk === undefined) {
          changes.push({ kind: 'plugin', name, change: 'removed', running: live })
        } else if (live === undefined) {
          changes.push({ kind: 'plugin', name, change: 'added', installed: disk })
        } else if (live !== disk) {
          changes.push({ kind: 'plugin', name, change: 'changed', installed: disk, running: live })
        }
      }
    }
    const sortedUnmeasured = unmeasured.sort()
    // BEHIND WINS over an incomplete comparison: one measured change is real even when the
    // other side was not measured. In-sync needs both sides measured and no change; anything
    // else is unknown with count null, never zero.
    if (changes.length > 0) {
      return { status: 'behind', count: changes.length, changes, unmeasured: sortedUnmeasured, running, installed }
    }
    if (sortedUnmeasured.length === 0) {
      return { status: 'in-sync', count: 0, changes: [], unmeasured: [], running, installed }
    }
    return { status: 'unknown', count: null, changes: [], unmeasured: sortedUnmeasured, running, installed }
  }

  /** Run `fn` while holding `state/.lock`; finally removes the lock. */
  async function withLock(fn) {
    await mkdir(root, { recursive: true })
    const lock = join(root, '.lock')
    const started = Date.now()
    for (;;) {
      try {
        await mkdir(lock)
        break
      } catch (error) {
        if (error.code !== 'EEXIST') throw error
        try {
          const info = await stat(lock)
          if (Date.now() - info.mtimeMs > lockStaleMs) {
            logger.warn?.(`project-state: removing stale lock ${lock}`)
            await rm(lock, { recursive: true, force: true })
            continue
          }
        } catch {
          continue
        }
        if (Date.now() - started > lockTimeoutMs) throw new Error(`state lock busy: ${lock}`)
        await new Promise((resolve) => setTimeout(resolve, 10))
      }
    }
    try {
      return await fn()
    } finally {
      await rm(lock, { recursive: true, force: true })
    }
  }

  /** Read the journal lines; a malformed line is a finding, not a crash. */
  async function readJournal() {
    let text
    try {
      text = await readFile(join(root, 'events.jsonl'), 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw error
    }
    const events = []
    for (const line of text.split('\n')) {
      if (line.trim() === '') continue
      try {
        events.push(JSON.parse(line))
      } catch {
        events.push({ malformed: line })
      }
    }
    return events
  }

  /**
   * THE SEQ COUNTER, next to the journal.
   *
   * WHY. `appendJournal` used to read and parse the WHOLE journal before every write, only to
   * learn the highest `seq`: measured 140 ms on the 7.69 MB / 3158-line journal of
   * ~/tasks/autolabel_pipeline (2026-11-27), and the cost grew with every event ever written.
   * `events.seq` holds that number as one line; it is written atomically (temp + rename) right
   * after the event's own append, so the two cannot disagree by more than one crash.
   *
   * WHY THE TAIL IS READ TOO. A crash between the append and the counter write, a journal edited
   * by hand, or a merged journal all leave the counter behind the file. The last 64 KB of the
   * journal are parsed on every append (a constant-size read) and the higher of the two wins, so
   * a number is never handed out twice. Without a counter at all (the first run of this version)
   * the journal is read once, as before, and the counter is seeded from it.
   */
  const SEQ_FILE = 'events.seq'

  /** The highest `seq` in the journal's last 64 KB, or 0. A malformed line is not a source. */
  async function journalTailSeq() {
    let handle
    try {
      handle = await open(join(root, 'events.jsonl'), 'r')
    } catch (error) {
      if (error.code === 'ENOENT') return 0
      throw error
    }
    try {
      const { size } = await handle.stat()
      const span = Math.min(size, 64 * 1024)
      if (span === 0) return 0
      const buffer = Buffer.alloc(span)
      await handle.read(buffer, 0, span, size - span)
      let max = 0
      for (const line of buffer.toString('utf8').split('\n')) {
        const text = line.trim()
        if (text === '' || text[0] !== '{') continue
        try {
          const parsed = JSON.parse(text)
          if (typeof parsed?.seq === 'number' && parsed.seq > max) max = parsed.seq
        } catch {
          // A line cut by the 64 KB window, or a malformed one: not a seq source.
        }
      }
      return max
    } finally {
      await handle.close()
    }
  }

  async function readSeqCounter() {
    try {
      const value = Number.parseInt((await readFile(join(root, SEQ_FILE), 'utf8')).trim(), 10)
      return Number.isSafeInteger(value) && value >= 0 ? value : null
    } catch {
      return null
    }
  }

  async function writeSeqCounter(seq) {
    const target = join(root, SEQ_FILE)
    const temp = `${target}.${process.pid}.${++seqTemp}.tmp`
    // A workspace with no state yet still has a journal position (zero); the counter write is
    // what creates `state/` there, so a first regenerate can answer instead of failing ENOENT.
    await mkdir(root, { recursive: true })
    await writeFile(temp, `${seq}\n`, { encoding: 'utf8' })
    await rename(temp, target)
  }

  /** The journal's highest `seq`, in constant time; see the counter note above. */
  async function journalLastSeq() {
    const counter = await readSeqCounter()
    if (counter === null) {
      const events = await readJournal()
      const migrated = events.reduce((max, entry) => (typeof entry?.seq === 'number' && entry.seq > max ? entry.seq : max), 0)
      await writeSeqCounter(migrated)
      return migrated
    }
    const tail = await journalTailSeq()
    if (tail > counter) {
      await writeSeqCounter(tail)
      return tail
    }
    return counter
  }

  async function appendJournal(event) {
    await mkdir(root, { recursive: true })
    // `seq` is the line number, not an identity: a merged journal can hold a malformed line, so
    // the next number is one past the HIGHEST, never the line count (which would repeat a number).
    const seq = (await journalLastSeq()) + 1
    const record = { seq, at: now(), ...event }
    // `eid` is the event's content identity: two machines can write the same change, and the
    // state merge (scripts/state-merge.mjs) deduplicates on it. `seq` cannot serve, because each
    // machine numbers its own lines.
    record.eid = sha256([record.at, record.op ?? '', record.kind ?? '', record.id ?? '', JSON.stringify(record.record ?? null), typeof record.body === 'string' ? record.body : ''].join('|'))
    await writeFile(join(root, 'events.jsonl'), `${JSON.stringify(record)}\n`, { flag: 'a', encoding: 'utf8' })
    // AFTER the append: a counter that ran ahead would leave a hole in the numbering if the
    // process died here, while a counter that lags is repaired by the tail read above.
    await writeSeqCounter(seq)
    return record
  }

  async function readEntity(rel) {
    let text
    try {
      text = await readFile(abs(rel), 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') return null
      throw error
    }
    const parsed = parse(text)
    if (parsed.ok === false) return { invalid: true, rel, error: parsed.error, line: parsed.line, text }
    return { rel, text, frontmatter: parsed.frontmatter, body: parsed.body }
  }

  async function writeEntity(rel, frontmatter, body) {
    const text = serialize({ frontmatter, body })
    await mkdir(dirname(abs(rel)), { recursive: true })
    await writeFile(abs(rel), text, { encoding: 'utf8' })
    return text
  }

  /** The next sequence number for a kind, from the files that exist now. */
  async function peekNextId(kind) {
    const dir = join(root, DIRS[kind])
    let names = []
    try {
      names = await readdir(dir)
    } catch (error) {
      if (error.code === 'ENOENT') return `${KINDS[kind].prefix}-001`
      throw error
    }
    let max = 0
    for (const name of names) {
      const match = /^([A-Z]+)-(\d+)\.md$/.exec(name)
      if (match === null) continue
      max = Math.max(max, Number(match[2]))
    }
    return `${KINDS[kind].prefix}-${String(max + 1).padStart(3, '0')}`
  }

  function normaliseKind(kind) {
    return typeof kind === 'string' && KINDS[kind] !== undefined ? kind : undefined
  }

  /** Fill the defaults of one kind and reject a field the kind does not declare. */
  function buildFrontmatter(kind, input, id) {
    const spec = KINDS[kind]
    const at = now()
    const status = input.status ?? spec.status[0]
    if (!spec.status.includes(status)) return fail('status_invalid', `status "${status}" is not one of ${spec.status.join(', ')}`)
    const frontmatter = {
      id,
      kind,
      title: String(input.title ?? ''),
      status,
      revision: 1,
      createdAt: at,
      updatedAt: at,
    }
    if (kind === 'req') {
      frontmatter.criteria = Array.isArray(input.criteria) ? input.criteria.map(String) : []
      frontmatter.source = input.source ?? 'agent'
      // The analysis mirror: the originating record is the REQ's justification, and the criteria
      // hash is frozen when the REQ was accepted from a proven requirement.
      if (input.analysisRef !== undefined && input.analysisRef !== null && typeof input.analysisRef === 'object') {
        frontmatter.analysisRef = { initiative: String(input.analysisRef.initiative ?? ''), requirementId: String(input.analysisRef.requirementId ?? '') }
      }
      if (typeof input.criteriaHash === 'string' && input.criteriaHash !== '') frontmatter.criteriaHash = input.criteriaHash
    }
    if (kind === 'task') {
      if (input.reqId !== undefined) frontmatter.reqId = String(input.reqId)
      if (input.chore === true) frontmatter.chore = true
      if (input.choreReason !== undefined) frontmatter.choreReason = String(input.choreReason)
      if (input.ownerRole !== undefined) frontmatter.ownerRole = String(input.ownerRole)
      // The taskboard's stable key: the TASK row keeps the id of the board task it mirrors.
      if (typeof input.boardId === 'string' && input.boardId !== '') frontmatter.boardId = input.boardId
      // BATCHING (FR15): one TASK may cover several requirements and a list of steps with a
      // progress counter; a task is the unit of acceptance, not a micro-step.
      if (Array.isArray(input.reqIds) && stringList(input.reqIds).length > 0) frontmatter.reqIds = stringList(input.reqIds)
      if (Array.isArray(input.steps) && stringList(input.steps).length > 0) {
        frontmatter.steps = stringList(input.steps)
        if (Number.isSafeInteger(input.stepsDone) && input.stepsDone >= 0) frontmatter.stepsDone = input.stepsDone
      }
      // THE CONCRETE TASK: the same fields the Tasks panel edits, so the register and the
      // board agree on what a task is. Empty values are omitted; the file stays readable.
      const scope = stringList(input.scope)
      if (scope.length > 0) frontmatter.scope = scope
      const nonScope = stringList(input.nonScope)
      if (nonScope.length > 0) frontmatter.nonScope = nonScope
      const acceptance = acceptanceList(input.acceptance)
      if (acceptance.length > 0) frontmatter.acceptance = acceptance
      if (typeof input.role === 'string' && input.role.trim() !== '') frontmatter.role = input.role.trim().slice(0, 80)
      if (typeof input.preset === 'string' && input.preset.trim() !== '') frontmatter.preset = input.preset.trim().slice(0, 80)
      if (input.inline === true) frontmatter.inline = true
      const owner = ownerOf(input.owner)
      if (owner !== undefined) frontmatter.owner = owner
      const sessions = sessionList(input.sessions)
      if (sessions.length > 0) frontmatter.sessions = sessions
      if (typeof input.resultSummary === 'string' && input.resultSummary.trim() !== '') frontmatter.resultSummary = input.resultSummary.trim()
      const resultEvidence = stringList(input.resultEvidence)
      if (resultEvidence.length > 0) frontmatter.resultEvidence = resultEvidence
      const resultArtifacts = stringList(input.resultArtifacts)
      if (resultArtifacts.length > 0) frontmatter.resultArtifacts = resultArtifacts
    }
    if (kind === 'test') {
      if (input.reqId !== undefined) frontmatter.reqId = String(input.reqId)
      if (input.authorRole !== undefined) frontmatter.authorRole = String(input.authorRole)
      if (input.command !== undefined) frontmatter.command = String(input.command)
      if (input.testPath !== undefined) frontmatter.testPath = String(input.testPath)
      if (input.frozenHash !== undefined) frontmatter.frozenHash = String(input.frozenHash)
      if (Array.isArray(input.evidenceRefs)) frontmatter.evidenceRefs = input.evidenceRefs.map(String)
      if (typeof input.caseId === 'string' && input.caseId !== '') frontmatter.caseId = input.caseId
    }
    if (kind === 'decision') {
      if (input.supersedes !== undefined) frontmatter.supersedes = String(input.supersedes)
    }
    frontmatter.links = []
    return { ok: true, frontmatter, body: typeof input.body === 'string' ? input.body : '' }
  }

  /** All entity files as `{rel, kind, id}`; unreadable/invalid files are listed separately. */
  async function scanEntities() {
    const entities = []
    const invalid = []
    for (const kind of Object.keys(DIRS)) {
      let names = []
      try {
        names = await readdir(join(root, DIRS[kind]))
      } catch (error) {
        if (error.code === 'ENOENT') continue
        throw error
      }
      for (const name of names.sort()) {
        if (!name.endsWith('.md')) continue
        const rel = entityPath(kind, name.slice(0, -3))
        const record = await readEntity(rel)
        if (record === null) continue
        if (record.invalid === true) {
          invalid.push(record)
          continue
        }
        entities.push({ ...record, kind, fileKind: kind })
      }
    }
    return { entities, invalid }
  }

  /** The current index projection, or null when it is missing or unreadable. */
  async function readIndexView() {
    try {
      return JSON.parse(await readFile(join(root, VIEW_DIR, 'index.json'), 'utf8'))
    } catch {
      return null
    }
  }

  /**
   * True when every file the projection manifest names is on disk AND the manifest names the
   * badge's counters.json. A build older than that file writes a complete-looking manifest, and
   * without the second half `skipIfFresh` would call it fresh forever: the panel's Refresh would
   * answer "no write" and the new projection would never appear without a journal event.
   */
  async function viewsComplete() {
    try {
      const manifest = JSON.parse(await readFile(join(root, VIEW_DIR, '.hashes.json'), 'utf8'))
      const names = Object.keys(manifest.files ?? {})
      if (names.length === 0) return false
      if (manifest.files?.['counters.json'] === undefined) return false
      for (const name of names) await stat(join(root, VIEW_DIR, name))
      return true
    } catch {
      return false
    }
  }

  /**
   * True when coverage.json is structurally complete and its three input digests still match
   * the files on disk. A missing, corrupt or incomplete projection is never fresh; an input
   * addition, a same-size replacement, a removal or a recovery changes the digest, so Refresh
   * regenerates the matrix without needing a new journal event.
   */
  async function coverageFresh() {
    try {
      // THE MANIFEST BINDS THE BYTES. A valid-looking shell with no rows or requirements is
      // not the projection a previous regenerate wrote, even when its input fields agree.
      const manifest = JSON.parse(await readFile(join(root, VIEW_DIR, '.hashes.json'), 'utf8'))
      const expected = manifest?.files?.['coverage.json']
      if (typeof expected !== 'string' || expected === '') return false
      const raw = await readFile(join(root, VIEW_DIR, 'coverage.json'))
      if (createHash('sha256').update(raw).digest('hex') !== expected) return false
      const parsed = JSON.parse(raw.toString('utf8'))
      if (parsed?.schemaVersion !== 1 || parsed.complete !== true) return false
      if (!Array.isArray(parsed.requirements) || !Array.isArray(parsed.rows) || !Array.isArray(parsed.unresolved)) return false
      const inputs = await collectCoverage(cwd)
      if (inputs.complete !== true) return false
      return parsed.inputs?.analysis === inputs.inputs.analysis
        && parsed.inputs?.cases === inputs.inputs.cases
        && parsed.inputs?.mirrors === inputs.inputs.mirrors
    } catch {
      return false
    }
  }

  /** A missing journal is a named state, not an empty one: the panel shows it by name. */
  async function journalAbsent() {
    try {
      await stat(join(root, 'events.jsonl'))
      return false
    } catch {
      return true
    }
  }

  const service = {
    /** The state root, absolute. */
    get root() {
      return root
    },

    /**
     * The next ID for a kind, WITHOUT reserving it. Advisory for a model that wants to quote an
     * ID before writing; `create` is the authoritative allocation, under the lock.
     */
    async issueId(kind) {
      const clean = normaliseKind(kind)
      if (clean === undefined) return fail('kind_invalid', `kind must be one of ${Object.keys(KINDS).join(', ')}`)
      try {
        const id = await withLock(() => peekNextId(clean))
        return { ok: true, id }
      } catch (error) {
        return fail('lock_failed', error.message)
      }
    },

    /**
     * Append one journal record (the FR8 waiver trail): the code that was waived, the reason
     * and the human. Public so a gate that accepted an explicit waiver leaves the decision in
     * the state journal.
     */
    async journal(event) {
      if (event === null || typeof event !== 'object') return fail('journal_invalid', 'event must be an object')
      return appendJournal({ kind: 'waiver', ...event })
    },


    /**
     * Record THIS process's server start: the profile hash and plugin composition the launcher
     * measured before exec, and the launch time in UTC (ARCH-DRIFT-2).
     *
     * The event is appended through the journal (the core is its only writer) with a run id
     * unique to this process; the projection accepts only this run as current. A launch
     * outside the wrapper sends no source and records null on both fields; an old event with
     * an empty map and no source stays unmeasured, and the projection says unknown.
     *
     * @param {{profileHash?: string|null, plugins?: object|null, pluginsSource?: string|null, startedAt?: string}} [input]
     * @returns {{ok: boolean, runId?: string, profileHash?: string|null, plugins?: number|null, pluginsSource?: string|null, startedAt?: string, seq?: number}}
     */
    async recordStart(input = {}) {
      const startedAt = typeof input.startedAt === 'string' && !Number.isNaN(Date.parse(input.startedAt))
        ? new Date(input.startedAt).toISOString()
        : now()
      const profileHash = /^[0-9a-f]{64}$/.test(String(input.profileHash ?? '')) ? input.profileHash : null
      // THE LAUNCHER SAYS WHO MEASURED. A composition without a source, or an empty map,
      // is unknown: old events carry {} and must not become "zero plugins". A server started
      // outside the wrapper sends no source and records null on both fields.
      const measured = normaliseVersions(input.plugins)
      const pluginsSource = input.pluginsSource === 'launcher' && measured !== null && Object.keys(measured).length > 0 ? 'launcher' : null
      const plugins = pluginsSource === null ? null : measured
      const host = hostname()
      const runId = sha256([host, process.pid, startedAt, randomUUID()].join('|')).slice(0, 24)
      try {
        const event = await withLock(async () => appendJournal({
          op: 'start',
          kind: 'start',
          id: runId,
          profileHash,
          plugins,
          pluginsSource,
          startedAt,
          pid: process.pid,
          host,
        }))
        currentStart = { runId, profileHash, plugins, pluginsSource, startedAt, pid: process.pid }
        // The projections are the reader's view of this fact; regenerate them now so the
        // index carries the drift of the run that just started, not the previous one.
        await service.regenerateViews().catch(() => undefined)
        return { ok: true, runId, profileHash, pluginsSource, pluginCount: plugins === null ? null : Object.keys(plugins).length, startedAt, seq: event.seq }
      } catch (error) {
        return fail('write_failed', error.message)
      }
    },

    /** Create one entity and append its event to the journal. */
    async create(kind, input = {}) {
      const clean = normaliseKind(kind)
      if (clean === undefined) return fail('kind_invalid', `kind must be one of ${Object.keys(KINDS).join(', ')}`)
      if (typeof input.title !== 'string' || input.title.trim() === '') return fail('title_required', 'title must be a non-empty string')
      try {
        return await withLock(async () => {
          const id = await peekNextId(clean)
          const built = buildFrontmatter(clean, input, id)
          if (built.ok === false) return built
          const rel = entityPath(clean, id)
          const text = await writeEntity(rel, built.frontmatter, built.body)
          const event = await appendJournal({ op: 'create', id, kind: clean, revision: 1, record: built.frontmatter, body: built.body })
          return { ok: true, id, path: rel, revision: 1, hash: sha256(text), event: event.seq }
        })
      } catch (error) {
        return fail('write_failed', error.message)
      }
    },

    /** Read one entity. */
    async get(id) {
      const match = ID_PATTERN.exec(String(id))
      if (match === null) return fail('id_invalid', `id "${id}" is not a typed id`)
      const kind = KIND_BY_PREFIX[match[1]]
      const record = await readEntity(entityPath(kind, String(id)))
      if (record === null) return fail('not_found', `no entity ${id}`)
      if (record.invalid === true) return fail('frontmatter_invalid', `${record.rel}: ${record.error}`)
      return { ok: true, id: String(id), kind, path: record.rel, hash: sha256(record.text), frontmatter: record.frontmatter, body: record.body }
    },

    /** List entities, optionally of one kind; sorted by id. */
    async list(kind) {
      const clean = kind === undefined ? undefined : normaliseKind(kind)
      if (kind !== undefined && clean === undefined) return fail('kind_invalid', `kind must be one of ${Object.keys(KINDS).join(', ')}`)
      try {
        const { entities, invalid } = await scanEntities()
        const rows = entities
          .filter((entity) => clean === undefined || entity.fileKind === clean)
          .map((entity) => ({ id: entity.frontmatter.id, kind: entity.fileKind, title: entity.frontmatter.title, status: entity.frontmatter.status, revision: entity.frontmatter.revision, path: entity.rel, ...(entity.frontmatter.analysisRef === undefined ? {} : { analysisRef: entity.frontmatter.analysisRef }), ...(entity.frontmatter.criteriaHash === undefined ? {} : { criteriaHash: entity.frontmatter.criteriaHash }), ...(entity.frontmatter.boardId === undefined ? {} : { boardId: entity.frontmatter.boardId }), ...(entity.frontmatter.reqId === undefined ? {} : { reqId: entity.frontmatter.reqId }), ...(entity.frontmatter.authorRole === undefined ? {} : { authorRole: entity.frontmatter.authorRole }), ...(entity.frontmatter.caseId === undefined ? {} : { caseId: entity.frontmatter.caseId }), ...(entity.frontmatter.evidenceRefs === undefined ? {} : { evidenceRefs: entity.frontmatter.evidenceRefs }), ...(entity.frontmatter.reqIds === undefined ? {} : { reqIds: entity.frontmatter.reqIds }), ...(entity.frontmatter.steps === undefined ? {} : { steps: entity.frontmatter.steps }), ...(entity.frontmatter.stepsDone === undefined ? {} : { stepsDone: entity.frontmatter.stepsDone }) }))
          .sort((a, b) => String(a.id).localeCompare(String(b.id)))
        return { ok: true, rows, invalid: invalid.map((entry) => ({ path: entry.rel, error: entry.error })) }
      } catch (error) {
        return fail('read_failed', error.message)
      }
    },

    /** Compare-and-set update: a stale `expectedRevision` refuses and writes nothing. */
    async update(id, patch = {}) {
      // LIFE-8 (owner: FR8): a decision is replaced only by a named successor and a stated
      // reason; a decision cannot be dropped without one.
      if (patch && patch.status === 'superseded') {
        const current = await service.get(id)
        if (current?.ok !== false && current.kind === 'decision') {
          const successor = typeof patch.supersededBy === 'string' ? patch.supersededBy.trim() : ''
          const reason = typeof patch.reason === 'string' ? patch.reason.trim() : ''
          if (successor === '' || reason === '') {
            return fail('decision_superseded', 'superseding a decision needs supersededBy (the successor id) and reason')
          }
          if (successor === id) return fail('decision_superseded', 'a decision cannot supersede itself')
          const target = await service.get(successor)
          if (target?.ok === false) return fail('decision_superseded', `successor ${successor} does not exist`)
        }
      }
      const match = ID_PATTERN.exec(String(id))
      if (match === null) return fail('id_invalid', `id "${id}" is not a typed id`)
      const kind = KIND_BY_PREFIX[match[1]]
      // A HAND EDIT IS VALIDATED BEFORE THE LOCK, so a refused field never leaves a partly
      // applied entity on disk. Only the fields of the kind's own schema are accepted; the
      // source keys and derived values are named in the refusal instead of being ignored.
      const human = patch?.origin === 'human'
      if (human) {
        const editable = HUMAN_EDITABLE[kind] ?? []
        const refused = Object.keys(patch).filter((key) => !PATCH_KEYS.includes(key) && !editable.includes(key))
        if (refused.length > 0) {
          return fail('field_not_editable', `${refused.map((key) => `"${key}"`).join(', ')} cannot be edited by hand; a ${kind} accepts: ${editable.join(', ')} (plus release)`)
        }
        const fields = Object.keys(patch).filter((key) => !PATCH_KEYS.includes(key))
        if (fields.length === 0 && !Array.isArray(patch.release)) {
          return fail('nothing_to_edit', 'a hand edit needs at least one field, or a release of the fields to return to their source')
        }
        if (patch.title !== undefined && String(patch.title).trim() === '') {
          return fail('title_required', 'a title cannot be cleared')
        }
      }
      const expected = patch.expectedRevision
      if (!Number.isInteger(expected)) return fail('revision_required', 'expectedRevision must be an integer')
      try {
        return await withLock(async () => {
          const rel = entityPath(kind, String(id))
          const record = await readEntity(rel)
          if (record === null) return fail('not_found', `no entity ${id}`)
          if (record.invalid === true) return fail('frontmatter_invalid', `${record.rel}: ${record.error}`)
          const current = record.frontmatter
          if (Number(current.revision) !== expected) {
            return fail('revision_conflict', `expected revision ${expected}, file has ${current.revision}`)
          }
          const next = { ...current, revision: expected + 1, updatedAt: now() }
          // A schema backfill adds fields to an old entity; it must not reset the file's own
          // last-change time, which the panels order by. This flag keeps it, and is not stored.
          if (patch.preserveUpdatedAt === true && typeof current.updatedAt === 'string') next.updatedAt = current.updatedAt
          for (const field of ['title', 'status', 'ownerRole', 'reqId', 'command', 'choreReason', 'criteriaHash', 'boardId', 'testPath', 'frozenHash', 'caseId', 'stepsDone', 'supersededBy', 'reason', 'source']) {
            if (patch[field] !== undefined) next[field] = patch[field]
          }
          if (human && typeof next.title === 'string') next.title = next.title.trim()
          if (patch.analysisRef !== undefined && patch.analysisRef !== null && typeof patch.analysisRef === 'object') {
            next.analysisRef = { initiative: String(patch.analysisRef.initiative ?? ''), requirementId: String(patch.analysisRef.requirementId ?? '') }
          }
          if (Array.isArray(patch.criteria)) next.criteria = patch.criteria.map(String)
          if (Array.isArray(patch.evidenceRefs)) next.evidenceRefs = patch.evidenceRefs.map(String)
          // An empty list or an empty string CLEARS the field: the Tasks panel can remove a
          // scope line, and the register must follow instead of keeping the stale value.
          const assignList = (field, list) => {
            if (list.length === 0) delete next[field]
            else next[field] = list
          }
          const assignText = (field, value) => {
            const text = String(value ?? '').trim()
            if (text === '') delete next[field]
            else next[field] = text
          }
          if (Array.isArray(patch.reqIds)) assignList('reqIds', stringList(patch.reqIds))
          if (Array.isArray(patch.steps)) {
            assignList('steps', stringList(patch.steps))
            // A cleared plan has no progress: a lone stepsDone would claim a plan that is gone.
            if (stringList(patch.steps).length === 0) delete next.stepsDone
          }
          if (Array.isArray(patch.scope)) assignList('scope', stringList(patch.scope))
          if (Array.isArray(patch.nonScope)) assignList('nonScope', stringList(patch.nonScope))
          if (Array.isArray(patch.acceptance)) assignList('acceptance', acceptanceList(patch.acceptance))
          if (Array.isArray(patch.sessions)) assignList('sessions', sessionList(patch.sessions))
          if (Array.isArray(patch.resultEvidence)) assignList('resultEvidence', stringList(patch.resultEvidence))
          if (Array.isArray(patch.resultArtifacts)) assignList('resultArtifacts', stringList(patch.resultArtifacts))
          if (patch.role !== undefined) assignText('role', patch.role)
          if (patch.preset !== undefined) assignText('preset', patch.preset)
          if (patch.resultSummary !== undefined) assignText('resultSummary', patch.resultSummary)
          if (patch.inline !== undefined) {
            if (patch.inline === true) next.inline = true
            else delete next.inline
          }
          if (patch.owner !== undefined) {
            const owner = ownerOf(patch.owner)
            if (owner === undefined) delete next.owner
            else next.owner = owner
          }
          if (kind === 'task' && patch.chore !== undefined) {
            // The editor can clear the chore mark (and its reason): `false` deletes it rather
            // than writing a `chore: false`, which every reader would have to special-case.
            if (patch.chore === true) next.chore = true
            else delete next.chore
          }
          // An emptied progress field clears the counter; the plan itself is not touched here.
          if (patch.stepsDone === null) delete next.stepsDone
          if (next.status !== undefined && !KINDS[kind].status.includes(next.status)) {
            return fail('status_invalid', `status "${next.status}" is not one of ${KINDS[kind].status.join(', ')}`)
          }
          // ── THE OWNER'S OWN FIELDS ─────────────────────────────────────────────────────
          // A field the owner edited by hand stays theirs until they release it: a later
          // AUTOMATIC write (a mirror) puts the stored value back, and a write that would change
          // nothing else is not written at all, so the revision does not churn on every mirror
          // pass. `origin: 'human'` is set only by the /state command, which is reached from the
          // panel; every mirror and every tool call leaves it out.
          const previousMask = stringList(current.manualFields)
          const released = human ? stringList(patch.release) : []
          if (!human) {
            for (const field of previousMask) {
              if (field === 'body') continue
              if (current[field] === undefined) delete next[field]
              else next[field] = current[field]
              // A plan and its progress are one value: a frozen `steps` must not let a mirror
              // move `stepsDone` to a number the plan no longer has.
              if (field === 'steps') {
                if (current.stepsDone === undefined) delete next.stepsDone
                else next.stepsDone = current.stepsDone
              }
            }
          }
          let body = typeof patch.body === 'string' ? patch.body : record.body
          if (!human && previousMask.includes('body')) body = record.body
          let mask = previousMask.filter((field) => !released.includes(field))
          if (human) {
            const edited = Object.keys(patch).filter((key) => !PATCH_KEYS.includes(key))
            mask = [...new Set([...mask, ...edited])].sort()
            next.manualAt = now()
          }
          if (mask.length > 0) next.manualFields = mask
          else {
            delete next.manualFields
            delete next.manualAt
          }
          const contentOf = (frontmatter) => {
            const copy = { ...frontmatter }
            delete copy.revision
            delete copy.updatedAt
            return JSON.stringify(copy)
          }
          if (!human && contentOf(next) === contentOf(current) && body === record.body) {
            return { ok: true, id: String(id), revision: current.revision, manualFields: previousMask, skipped: 'manual', hash: sha256(record.text) }
          }
          const text = await writeEntity(rel, next, body)
          const event = await appendJournal({ op: 'update', id: String(id), kind, revision: next.revision, record: next, body, origin: human ? 'human' : 'mirror', ...(mask.length === 0 ? {} : { manualFields: mask }) })
          return { ok: true, id: String(id), revision: next.revision, hash: sha256(text), event: event.seq, ...(mask.length === 0 ? {} : { manualFields: mask }) }
        })
      } catch (error) {
        return fail('write_failed', error.message)
      }
    },

    /** Transition a TASK to done under CAS; shorthand for `update` with a fixed status. */
    async complete(id, patch = {}) {
      return service.update(id, { ...patch, status: 'done' })
    },

    /** Add a link to another entity with the hash of the target's bytes at this moment. */
    async link(fromId, toId) {
      const from = ID_PATTERN.exec(String(fromId))
      if (from === null) return fail('id_invalid', `id "${fromId}" is not a typed id`)
      const target = ID_PATTERN.exec(String(toId))
      if (target === null) return fail('id_invalid', `id "${toId}" is not a typed id`)
      const kind = KIND_BY_PREFIX[from[1]]
      const targetKind = KIND_BY_PREFIX[target[1]]
      try {
        return await withLock(async () => {
          const rel = entityPath(kind, String(fromId))
          const record = await readEntity(rel)
          if (record === null) return fail('not_found', `no entity ${fromId}`)
          if (record.invalid === true) return fail('frontmatter_invalid', `${record.rel}: ${record.error}`)
          const targetRel = entityPath(targetKind, String(toId))
          const targetRecord = await readEntity(targetRel)
          if (targetRecord === null) return fail('link_target_missing', `no entity ${toId}`)
          if (targetRecord.invalid === true) return fail('frontmatter_invalid', `${targetRecord.rel}: ${targetRecord.error}`)
          const next = { ...record.frontmatter, revision: Number(record.frontmatter.revision) + 1, updatedAt: now() }
          const links = Array.isArray(next.links) ? [...next.links] : []
          if (links.some((entry) => entry.id === String(toId))) return fail('link_duplicate', `${fromId} already links ${toId}`)
          links.push({ kind: targetKind, id: String(toId), hash: sha256(targetRecord.text) })
          next.links = links
          const text = await writeEntity(rel, next, record.body)
          const event = await appendJournal({ op: 'link', id: String(fromId), kind, revision: next.revision, record: next, body: record.body })
          return { ok: true, id: String(fromId), path: rel, revision: next.revision, link: links[links.length - 1], hash: sha256(text), event: event.seq }
        })
      } catch (error) {
        return fail('write_failed', error.message)
      }
    },

    /**
     * Remove ONE link, under the same lock as `link`, and record the removal in the journal.
     *
     * WHY IT EXISTS. A link stores the target's hash, so it is not a label a hand edit may
     * change: the journal is the source of truth and `replay()` rebuilds the entity from its
     * events. Without this operation a wrong link was permanent - `update` ignores `links`, the
     * panel refuses it as `field_not_editable`, and `link` only appends - so a decision stayed
     * pointed at a requirement that had been rejected (measured on DEC-004 -> REQ-300, where the
     * measurement behind the decision had moved to the accepted REQ-298 of the same initiative).
     *
     * @param fromId - the entity that holds the link.
     * @param toId - the target whose link is removed.
     */
    async unlink(fromId, toId) {
      const from = ID_PATTERN.exec(String(fromId))
      if (from === null) return fail('id_invalid', `id "${fromId}" is not a typed id`)
      if (ID_PATTERN.exec(String(toId)) === null) return fail('id_invalid', `id "${toId}" is not a typed id`)
      const kind = KIND_BY_PREFIX[from[1]]
      try {
        return await withLock(async () => {
          const rel = entityPath(kind, String(fromId))
          const record = await readEntity(rel)
          if (record === null) return fail('not_found', `no entity ${fromId}`)
          if (record.invalid === true) return fail('frontmatter_invalid', `${record.rel}: ${record.error}`)
          const links = Array.isArray(record.frontmatter.links) ? [...record.frontmatter.links] : []
          const kept = links.filter((entry) => entry?.id !== String(toId))
          if (kept.length === links.length) return fail('link_missing', `${fromId} does not link ${toId}`)
          const next = { ...record.frontmatter, revision: Number(record.frontmatter.revision) + 1, updatedAt: now() }
          // An emptied list is CLEARED, the same way a cleared scope line is: a `links: []` would
          // claim a list that is not there and every reader would have to special-case it.
          if (kept.length === 0) delete next.links
          else next.links = kept
          const text = await writeEntity(rel, next, record.body)
          const event = await appendJournal({ op: 'unlink', id: String(fromId), kind, revision: next.revision, record: next, body: record.body })
          return { ok: true, id: String(fromId), path: rel, revision: next.revision, removed: { id: String(toId) }, hash: sha256(text), event: event.seq }
        })
      } catch (error) {
        return fail('write_failed', error.message)
      }
    },

    /** Claim a TASK for one owner (status active, a lease in the body is the caller's). */
    async claim(id, { owner } = {}) {
      if (typeof owner !== 'string' || owner.trim() === '') return fail('owner_required', 'claim needs a non-empty owner')
      const record = await service.get(id)
      if (record.ok === false) return record
      if (record.frontmatter.kind !== 'task') return fail('kind_invalid', 'only a TASK can be claimed')
      return service.update(id, { expectedRevision: record.frontmatter.revision, status: 'active', ownerRole: owner })
    },

    /** Release a claim: back to open, owner cleared. */
    async release(id) {
      const record = await service.get(id)
      if (record.ok === false) return record
      if (record.frontmatter.kind !== 'task') return fail('kind_invalid', 'only a TASK can be released')
      return service.update(id, { expectedRevision: record.frontmatter.revision, status: 'open', ownerRole: '' })
    },

    /**
     * Regenerate every projection under `state/views/` from the current entities, then write
     * the hash manifest `views/.hashes.json`. Read-only with respect to `state/` itself: only
     * `state/views/` and `state/plan.yaml` are written.
     *
     * `options.skipIfFresh` is the panel's refresh path: when the index already names this
     * journal revision and every file the manifest names is present, nothing is written and the
     * answer says `fresh: true`. `generatedAt` is sticky per revision, so unchanged state keeps
     * identical bytes even though the timestamp is a wall clock (no new event, same timestamp).
     */
    async regenerateViews(options = {}) {
      try {
        const lastSeq = await journalLastSeq()
        const absent = await journalAbsent()
        const previous = await readIndexView()
        const previousSeq = Number.isInteger(previous?.lastSeq) ? previous.lastSeq : null
        // A legacy index without `generatedAt` is not fresh for this feature: the first refresh
        // backfills the timestamp instead of reporting a view it cannot date.
        if (options.skipIfFresh === true && previousSeq === lastSeq && typeof previous?.generatedAt === 'string' && await viewsComplete() && await coverageFresh()) {
          return {
            ok: true,
            fresh: true,
            wrote: false,
            journal: absent ? 'absent' : 'present',
            seq: lastSeq,
            previousSeq,
            lag: 0,
            generatedAt: typeof previous.generatedAt === 'string' ? previous.generatedAt : null,
            files: [],
          }
        }
        const generatedAt = previousSeq === lastSeq && typeof previous?.generatedAt === 'string' ? previous.generatedAt : now()
        // `invalid` is kept: a broken entity is a broken plan input, and plan.json names it.
        const { entities, invalid } = await scanEntities()
        const pick = (kind) => entities.filter((entity) => entity.fileKind === kind).map((entity) => entity.frontmatter)
        // THE ANALYSIS RECORD OWNS THE REQUIREMENT STATUS (ARCH-STATUS-1). The REQ mirror carries
        // a workflow status written at intake; reading that beside the record made the panel show
        // `deferred`/`proposed` for a requirement the record has proven. The index rows take the
        // record's status and deferral when the mirror names an analysisRef.
        const plan = await loadInitiatives(cwd)
        const analysisStatus = new Map()
        for (const record of Array.isArray(plan) ? plan : []) {
          for (const requirement of Array.isArray(record?.requirements) ? record.requirements : []) {
            if (requirement?.id === undefined) continue
            analysisStatus.set(String(record.id) + '#' + String(requirement.id), requirement)
          }
        }
        const reqs = pick('req').map((req) => {
          const ref = req?.analysisRef
          const owned = ref === null || typeof ref !== 'object' ? undefined : analysisStatus.get(String(ref.initiative ?? '') + '#' + String(ref.requirementId ?? ''))
          if (owned === undefined) return req
          return {
            ...req,
            status: String(owned.status ?? req.status),
            ...(owned.reason === undefined ? {} : { reason: owned.reason }),
            ...(owned.expiresAt === undefined ? {} : { expiresAt: owned.expiresAt }),
            ...(owned.ownerQuote === undefined ? {} : { ownerQuote: owned.ownerQuote }),
          }
        })
        const model = buildModel({ reqs, tasks: pick('task'), tests: pick('test'), decisions: pick('decision') })
        // Stale links: a REQ whose incoming link hash no longer matches the target bytes.
        const staleIds = new Set()
        for (const entity of entities) {
          for (const link of Array.isArray(entity.frontmatter.links) ? entity.frontmatter.links : []) {
            const target = entities.find((candidate) => candidate.frontmatter.id === link.id)
            if (target !== undefined && link.hash !== sha256(target.text)) {
              staleIds.add(entity.fileKind === 'req' ? entity.frontmatter.id : link.id)
            }
          }
        }
        // The plan view reads the analysis records beside the journal: same renderer, same
        // manifest, one owner of state/views/.
        // The case library is the panel's third level: it lives in docs/cases/, so the caller
        // reads it once here (the renderer stays pure) and the index carries it in one file.
        const cases = await loadCases(cwd)
        // THE COVERAGE MATRIX is a fourth projection with its own inputs. collectCoverage reads
        // the same files again so it can date each byte (a same-size replacement must be a
        // different digest) and tell an incomplete input from a valid empty workspace.
        const collected = await collectCoverage(cwd)
        const coverage = coverageProjection(collected, { generatedAt })
        // ONE OWNER, ONE NUMBER. The debt is asked live from the Analysis Record; an absent
        // source (a composition without that plugin) leaves the key out of every projection,
        // and a failing source never blocks the state views.
        let debt
        if (typeof debtSource === 'function') {
          try {
            debt = await debtSource(cwd)
          } catch (error) {
            logger.warn?.(`project-state: debt source failed: ${error instanceof Error ? error.message : String(error)}`)
            debt = undefined
          }
        }
        // THE RUN vs THE INSTALLATION. The comparison is derived here, once, from this
        // process's own start event and the installer's record; the panel reads the answer
        // and never recomputes it.
        const drift = await computeDrift()
        // THE PLAN'S OWN COMPLETENESS. plan.json reads the analysis records, the cases and the
        // journal's entities. The coverage read is the one place that reports an unreadable
        // analysis or case file, and the entity scan reports a broken entity; an incomplete read
        // is named inside plan.json instead of rendering a smaller plan as a complete one.
        const files = renderViews(model, {
          lastSeq, staleIds, plan, cases, generatedAt, debt, drift, coverage, docsRoot: cwd,
          planInputs: coverage.inputs,
          planComplete: coverage.complete === true && invalid.length === 0,
          planProblems: [
            ...collected.problems,
            ...invalid.map((entry) => `${entry.rel}: ${String(entry.error ?? 'unreadable')}`),
          ],
        })
        // The number is current as of this write; the next change without a write is the
        // nearest deadline, and only that instant schedules another pass.
        scheduleDebtBoundary(debt)
        const viewsDir = join(root, VIEW_DIR)
        await mkdir(viewsDir, { recursive: true })
        // Remove a map subgraph whose REQ is gone, so a rename never leaves an orphan projection.
        try {
          for (const name of await readdir(join(viewsDir, 'map'))) {
            const rel = `map/${name}`
            if (files[rel] === undefined) await rm(join(viewsDir, name))
          }
        } catch {
          // No map directory yet.
        }
        const hashes = {}
        for (const [relPath, text] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
          await mkdir(dirname(join(viewsDir, relPath)), { recursive: true })
          await writeFile(join(viewsDir, relPath), text, { encoding: 'utf8' })
          hashes[relPath] = sha256(text)
        }
        // `state/plan.yaml` is the plan summary the state feed puts in a new session's first
        // message; it lives at the state root, not under `state/views/`, because that is where
        // the feed reads it. Same pass, same `plan` input, same renderer as `plan.md`.
        const planYaml = renderPlanYaml(plan, model, cases)
        await writeFile(join(root, 'plan.yaml'), planYaml, { encoding: 'utf8' })
        const manifest = { schemaVersion: 1, files: hashes, stateFiles: { 'plan.yaml': sha256(planYaml) } }
        await writeFile(join(viewsDir, '.hashes.json'), `${JSON.stringify(manifest, null, 2)}\n`, { encoding: 'utf8' })
        // No journal event: a projection is derived, and appending one would move `lastSeq` on
        // every run — the digest would stop being byte-identical on unchanged state. The answer
        // names the revision the views now reflect and how far the previous index lagged behind.
        return {
          ok: true,
          fresh: false,
          wrote: true,
          journal: absent ? 'absent' : 'present',
          seq: lastSeq,
          previousSeq,
          lag: previousSeq === null ? null : lastSeq - previousSeq,
          generatedAt,
          files: Object.keys(hashes),
          digestBytes: Buffer.byteLength(files['digest.md'], 'utf8'),
        }
      } catch (error) {
        return fail('views_failed', error.message)
      }
    },

    /** Hash every state file; the replay comparison uses this map. */
    async snapshot() {
      const { entities, invalid } = await scanEntities()
      const files = {}
      for (const entity of entities) files[entity.rel.split(sep).join('/')] = sha256(entity.text)
      for (const entry of invalid) files[entry.rel.split(sep).join('/')] = sha256(entry.text)
      return { ok: true, files }
    },

    /**
     * Replay the journal into entities, serialize them with the same writer and compare the
     * bytes against the files on disk. Read-only; a mismatch names the file.
     */
    async replay() {
      try {
        const events = await readJournal()
        const state = new Map()
        const problems = []
        for (const event of events) {
          if (event === null || typeof event !== 'object' || event.malformed !== undefined) {
            problems.push({ seq: null, code: 'journal_invalid', message: 'unparsable journal line' })
            continue
          }
          // `unlink` carries the frontmatter AFTER the removal, like every other write: the
          // replayed bytes are the file's bytes, so a removed link cannot come back through the
          // journal (the reason this event had to be added together with the operation).
          if (event.op === 'create' || event.op === 'update' || event.op === 'link' || event.op === 'unlink' || event.op === 'claim' || event.op === 'release' || event.op === 'complete') {
            if (event.kind === undefined || event.record === undefined) {
              problems.push({ seq: event.seq, code: 'journal_invalid', message: 'event without kind/record' })
              continue
            }
            state.set(event.id, { kind: event.kind, frontmatter: event.record, body: event.body ?? '' })
          }
        }
        const { entities } = await scanEntities()
        const mismatches = []
        const seen = new Set()
        for (const entity of entities) {
          seen.add(entity.frontmatter.id)
          const replayed = state.get(entity.frontmatter.id)
          const expected = replayed === undefined ? undefined : serialize({ frontmatter: replayed.frontmatter, body: replayed.body })
          if (expected === undefined) {
            mismatches.push({ id: entity.frontmatter.id, reason: 'missing_in_journal' })
          } else if (expected !== entity.text) {
            mismatches.push({ id: entity.frontmatter.id, reason: 'bytes_differ' })
          }
        }
        for (const id of state.keys()) if (!seen.has(id)) mismatches.push({ id, reason: 'missing_on_disk' })
        return { ok: mismatches.length === 0 && problems.length === 0, events: events.length, mismatches, problems }
      } catch (error) {
        return fail('replay_failed', error.message)
      }
    },

    /**
     * Structured findings; reads only. Codes: frontmatter_invalid, link_broken, link_stale,
     * req_criteria_missing, task_req_missing, orphan, status_invalid, id_mismatch.
     */
    async verify() {
      const findings = []
      try {
        const { entities, invalid } = await scanEntities()
        for (const entry of invalid) findings.push({ code: 'frontmatter_invalid', path: entry.rel.split(sep).join('/'), message: `${entry.error} (line ${entry.line})` })
        const byId = new Map()
        for (const entity of entities) {
          const fm = entity.frontmatter
          const id = fm.id
          const path = entity.rel.split(sep).join('/')
          if (typeof id !== 'string' || ID_PATTERN.exec(id) === null) {
            findings.push({ code: 'frontmatter_invalid', path, message: 'missing or malformed id' })
            continue
          }
          const expectedKind = KIND_BY_PREFIX[ID_PATTERN.exec(id)[1]]
          if (expectedKind !== entity.fileKind) findings.push({ code: 'id_mismatch', id, path, message: `id says ${expectedKind}, file is under ${entity.fileKind}/` })
          if (byId.has(id)) findings.push({ code: 'id_duplicate', id, path, message: `duplicate id, first at ${byId.get(id).rel}` })
          else byId.set(id, entity)
          if (fm.status !== undefined && !KINDS[entity.fileKind].status.includes(fm.status)) findings.push({ code: 'status_invalid', id, path, message: `status "${fm.status}"` })
        }
        const incoming = new Map()
        for (const entity of entities) {
          const fm = entity.frontmatter
          const id = fm.id
          if (typeof id !== 'string') continue
          const path = entity.rel.split(sep).join('/')
          const links = Array.isArray(fm.links) ? fm.links : []
          if (entity.fileKind === 'req' && (!Array.isArray(fm.criteria) || fm.criteria.filter((item) => String(item).trim() !== '').length === 0)) {
            findings.push({ code: 'req_criteria_missing', id, path, message: 'REQ has no acceptance criteria' })
          }
          // A TASK names its requirements in `reqId` (one) or `reqIds` (a batch); either spelling
          // answers "which requirement does this task serve". Reading only `reqId` made a batch
          // task look like a task without a requirement.
          const taskReqIds = [fm.reqId, ...(Array.isArray(fm.reqIds) ? fm.reqIds : [])].filter((value) => typeof value === 'string' && value.trim() !== '')
          if (entity.fileKind === 'task' && taskReqIds.length === 0 && !(fm.chore === true && typeof fm.choreReason === 'string' && fm.choreReason.trim() !== '')) {
            findings.push({ code: 'task_req_missing', id, path, message: 'TASK has no requirement (reqId or reqIds) and is not chore+reason' })
          }
          for (const link of links) {
            const target = byId.get(link.id)
            if (target === undefined) {
              findings.push({ code: 'link_broken', id, path, message: `link to ${link.id} has no target` })
              continue
            }
            incoming.set(link.id, (incoming.get(link.id) ?? 0) + 1)
            if (link.hash !== sha256(target.text)) findings.push({ code: 'link_stale', id, path, message: `link to ${link.id} is stale: hash differs from the target's bytes` })
          }
          if (entity.fileKind !== 'req' && links.length === 0 && (incoming.get(id) ?? 0) === 0) {
            findings.push({ code: 'orphan', id, path, message: `${entity.fileKind} has no incoming or outgoing link` })
          }
        }
        // Projections: the manifest records what regenerateViews() wrote. A different or
        // missing file is a hand edit that regeneration would overwrite — report, never repair.
        try {
          const manifest = JSON.parse(await readFile(join(root, VIEW_DIR, '.hashes.json'), 'utf8'))
          for (const [relPath, expected] of Object.entries(manifest.files ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
            let actual = null
            try {
              actual = await readFile(join(root, VIEW_DIR, relPath), 'utf8')
            } catch {
              actual = null
            }
            if (actual === null) {
              findings.push({ code: 'view_modified', path: `${VIEW_DIR}/${relPath}`, message: 'projection is missing; run regenerateViews()' })
            } else if (sha256(actual) !== expected) {
              findings.push({ code: 'view_modified', path: `${VIEW_DIR}/${relPath}`, message: 'projection was edited by hand; run regenerateViews()' })
            }
          }
          // The same guard for the one projection outside state/views/: state/plan.yaml feeds
          // the first message of a session, so a hand edit there would reach the model unseen.
          for (const [relPath, expected] of Object.entries(manifest.stateFiles ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
            let actual = null
            try {
              actual = await readFile(join(root, relPath), 'utf8')
            } catch {
              actual = null
            }
            if (actual === null || sha256(actual) !== expected) {
              findings.push({ code: 'view_modified', path: relPath, message: 'projection was edited by hand; run regenerateViews()' })
            }
          }
        } catch {
          // No manifest yet: nothing was generated, so nothing can have been modified.
        }
        return { ok: findings.length === 0, findings }
      } catch (error) {
        return fail('verify_failed', error.message)
      }
    },
  }

  // THE VIEWS ARE GENERATED ARTEFACTS AND ARE NOT IN GIT. A clean clone has none, and the panel
  // reads the files before it sends any command, so waiting for a manual /state regenerate shows
  // an empty directory to the first reader. Kick the same generation the command runs, once, when
  // the service is created; `skipIfFresh` keeps a warm workspace read-only (same journal revision
  // and every manifest file present writes nothing). `ready` is the promise a caller or a test
  // awaits, and it resolves to the same answer the command returns.
  /** The same three-source answer, for callers that must decide before opening the ledger. */
  service.projectRoot = (start) => resolveProjectRoot(start, { home })

  service.ready = Promise.resolve()
    .then(() => service.regenerateViews({ skipIfFresh: true }))
    .catch((error) => fail('views_failed', error instanceof Error ? error.message : String(error)))

  return service
}

export { KINDS, DIRS }
