import { DIRS, HUMAN_EDITABLE, ID_PATTERN, KINDS, KIND_BY_PREFIX, PATCH_KEYS, acceptanceList, entityPath, fail, nowIso, ownerOf, resolveProjectRoot, sessionList, sha256, stringList } from './state-base.mjs'
import { join, resolve, sep } from 'node:path'
import { homedir, hostname } from 'node:os'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, stat } from 'node:fs/promises'
import { createStateFiles } from './state-files.mjs'
import { createStateModel } from './state-model.mjs'
import { createStateReads } from './state-service-reads.mjs'
import { createStateEntities } from './state-service-entities.mjs'
import { createStateEdit } from './state-service-edit.mjs'
import { createStateLink } from './state-service-link.mjs'
import { completionContext } from './completion-context.mjs'
import { createStateViews } from './state-service-views.mjs'
import { createStateRestore } from './state-service-restore.mjs'

export function createStateService(options = {}) {
  const requestedCwd = options.cwd ?? process.cwd()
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

  const files = createStateFiles({ DIRS, KINDS, abs, now, root, sha256 })
  const { appendJournal, journalLastSeq, journalTailSeq, peekNextId, readEntity, readJournal, readSeqCounter, writeEntity, writeSeqCounter } = files
  const model = createStateModel({ DIRS, KINDS, acceptanceList, cwd, entityPath, fail, now, ownerOf, readEntity, root, sessionList, sha256, stringList })
  const { buildFrontmatter, coverageFresh, journalAbsent, normaliseKind, readIndexView, scanEntities, viewsComplete } = model
  const service = {}
  Object.assign(service,
    createStateReads({ KINDS, appendJournal, fail, normaliseKind, peekNextId, root, withLock }),
    {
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

    /**
     * Record one architect review, idempotent by messageId. The review event carries the
     * question basis, requirement/file versions, remarks, replies and measurement; a reply to
     * a remark is a separate event linked by remarkId.
     */
    async recordReview(input = {}) {
      const op = String(input.op ?? 'review')
      if (op !== 'review' && op !== 'review-reply') return fail('review_op_invalid', 'review op must be review or review-reply')
      const messageId = String(input.messageId ?? '')
      if (messageId === '') return fail('review_message_required', 'a review needs messageId')
      try {
        return await withLock(async () => {
          const events = await readJournal()
          const prior = events.find((event) => event !== null && typeof event === 'object' && event.op === op && event.messageId === messageId)
          if (prior !== undefined) return { ok: true, duplicate: true, eid: prior.eid, seq: prior.seq, messageId }
          const event = await appendJournal({ ...input, op, kind: 'review', id: messageId, at: input.at ?? now() })
          return { ok: true, duplicate: false, eid: event.eid, seq: event.seq, messageId }
        })
      } catch (error) {
        return fail('review_write_failed', error.message)
      }
    },

    /** Create one entity and append its event to the journal. */
    },
    createStateEntities({ ID_PATTERN, KINDS, KIND_BY_PREFIX, appendJournal, buildFrontmatter, entityPath, fail, normaliseKind, peekNextId, readEntity, scanEntities, sha256, withLock, writeEntity }),
    createStateEdit({ HUMAN_EDITABLE, ID_PATTERN, KINDS, KIND_BY_PREFIX, PATCH_KEYS, acceptanceList, appendJournal, entityPath, fail, now, ownerOf, readEntity, readJournal, service, sessionList, sha256, stringList, withLock, writeEntity }),
    createStateLink({ ID_PATTERN, KIND_BY_PREFIX, appendJournal, entityPath, fail, now, readEntity, service, sha256, withLock, writeEntity }),
    createStateViews({ computeDrift, coverageFresh, cwd, debtSource, fail, journalAbsent, journalLastSeq, logger, now, options, readIndexView, readJournal, root, scanEntities, scheduleDebtBoundary, sha256, viewsComplete }),
    createStateRestore({ ID_PATTERN, KINDS, KIND_BY_PREFIX, fail, readJournal, root, scanEntities, sha256 }),
  )

  // THE VIEWS ARE GENERATED ARTEFACTS AND ARE NOT IN GIT. A clean clone has none, and the panel
  // reads the files before it sends any command, so waiting for a manual /state regenerate shows
  // an empty directory to the first reader. Kick the same generation the command runs, once, when
  // the service is created; `skipIfFresh` keeps a warm workspace read-only (same journal revision
  // and every manifest file present writes nothing). `ready` is the promise a caller or a test
  // awaits, and it resolves to the same answer the command returns.
  /** The same three-source answer, for callers that must decide before opening the ledger. */
  service.projectRoot = (start) => resolveProjectRoot(start, { home })

  service.completionContext = completionContext
  service.ready = Promise.resolve()
    .then(() => service.regenerateViews({ skipIfFresh: true }))
    .catch((error) => fail('views_failed', error instanceof Error ? error.message : String(error)))

  return service
}

export { KINDS, DIRS, resolveProjectRoot } from './state-base.mjs'
export { acceptanceList, entityPath, sessionList } from './state-base.mjs'
