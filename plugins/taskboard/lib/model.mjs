import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
export const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
export const { workingDir, humanFieldProblem, humanExplained, humanEscape, HUMAN_PARTS, HUMAN_PLACEHOLDER } = hostKit

/** Ledger format version. A different version is refused, never reinterpreted. */
export const BOARD_VERSION = 1

/**
 * THE LIFECYCLE. Eight states, and no two of them mean the same thing.
 *
 *   open      created, nobody is working on it yet
 *   active    a specialist child or the owner itself is working on it
 *   paused    held, with its children interrupted; continue with task_resume
 *   review    work is claimed finished and waits for acceptance
 *   done      accepted. Only task_close (or the human) may set it
 *   blocked   cannot proceed; carries the `reason` it cannot
 *   cancelled terminal; not reachable from done
 *
 * `proposed` and `ready` were two names for "not started", which is why a board
 * could show a column nobody could act on. They are not states any more: rows
 * written before this merge are DISPLAY-MAPPED to `open` on read (see
 * `displayStatus`) and the file is never rewritten by a read. The board format
 * version stays 1 for the same reason.
 */
export const STATUSES = ['open', 'active', 'paused', 'review', 'done', 'blocked', 'cancelled', 'needs-rebrief']
export const PRIORITIES = ['low', 'normal', 'high']
/** The statuses an ordinary compare-and-set update may set: paused and done are lifecycle tools. */
export const EDITABLE_STATUSES = ['open', 'active', 'review', 'blocked', 'cancelled', 'needs-rebrief']
/** The retired names, mapped on read only. */
export const LEGACY_STATUS = { proposed: 'open', ready: 'open' }
/**
 * The journal TASK statuses a missing board row is restored from; done and cancelled are
 * terminal. `needs-rebrief` is an OPEN row: its work is not done, it is waiting for a brief.
 */
export const RESTORABLE_STATUSES = ['open', 'active', 'review', 'blocked', 'needs-rebrief']

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'taskboard'

/** The tools and command registries are required. */
export const inject = ['tools', 'commands']

/** A fresh task id: sortable enough for a board, unique enough for one workspace. */
export function taskId() {
  return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** ISO timestamp for durable records. */
export function now() {
  return new Date().toISOString()
}

/**
 * The status a board SHOWS for a stored value.
 *
 * A row written before the merge still says `proposed` or `ready` in the file; both
 * meant "not started", so both read as `open`. Nothing about a read writes the file:
 * the mapping is applied to the projection, so an old row keeps its bytes until a
 * real transition replaces the value.
 *
 * @param value - The stored status.
 * @returns One of STATUSES; an unknown value reads as `open`, which is the state a
 *   task nobody has moved to is in.
 */
export function displayStatus(value) {
  if (Object.hasOwn(LEGACY_STATUS, value)) return LEGACY_STATUS[value]
  return STATUSES.includes(value) ? value : 'open'
}

/** A status a WRITE may store: the retired names are folded into `open`. */
export function statusOf(value, fallback = 'open') {
  if (Object.hasOwn(LEGACY_STATUS, value)) return LEGACY_STATUS[value]
  return STATUSES.includes(value) ? value : fallback
}

/**
 * Why the case gate refused one acceptance case, in the words the closer reads.
 *
 * ONE OWNER FOR THE SENTENCE (W2-T5). The case library declares the wording for every refusal
 * code in `REASONS` (plugins/test-cases/lib/acceptance.mjs); the board renders THAT sentence and
 * keeps no second copy, so the same refusal reads the same wherever it appears. The library is
 * loaded through the two layouts a plugin runs in - the installed profile
 * (`@cc/dsh-test-cases`) and a checkout (`../test-cases`) - with `createRequire`, which returns
 * the ESM namespace synchronously. A composition without the library still closes tasks: the
 * generic sentence below is the only wording the board owns. The raw code stays on the blocker
 * for the tools; no refusal condition changes here.
 */
export const CASE_LIBRARY = createRequire(import.meta.url)
export const CASE_GATE_REASON = (() => {
  const candidates = ['@cc/dsh-test-cases/lib/acceptance.mjs', '../../test-cases/lib/acceptance.mjs']
  // The library's export map publishes the package, not every file in it, so the installed
  // profile is reached through the package manifest the map DOES publish.
  try {
    candidates.push(join(dirname(CASE_LIBRARY.resolve('@cc/dsh-test-cases/package.json')), 'lib', 'acceptance.mjs'))
  } catch {
    // The checkout has no installed package entry; the relative candidate covers it.
  }
  for (const specifier of candidates) {
    try {
      const loaded = CASE_LIBRARY(specifier)
      if (loaded !== null && typeof loaded === 'object' && loaded.REASONS !== null && typeof loaded.REASONS === 'object') {
        return loaded.REASONS
      }
    } catch {
      // Try the next layout.
    }
  }
  return {}
})()

/** One refusal line: which case, which fact. */
export function describeBlocker(entry) {
  const id = typeof entry?.id === 'string' && entry.id !== '' ? entry.id : 'unknown case'
  const status = typeof entry?.status === 'string' && entry.status !== ''
    ? entry.status
    : (entry?.reason === 'CASE_MISSING' ? 'missing' : 'unknown status')
  const reason = CASE_GATE_REASON[entry?.reason] ?? 'its provenance does not support acceptance'
  return `${id} (${status}: ${reason})`
}

/**
 * The case ids a task row owns.
 *
 * WHY THE ROW CARRIES THEM. The case library is a directory of files: a deleted file is
 * indistinguishable from a task that never had a case, so the LINK has to live somewhere that
 * outlives the deletion. It lives on the task row. Ids are de-duplicated and bounded: this is a
 * reference list, not a payload.
 */
export function caseIdsOf(value) {
  if (!Array.isArray(value)) return []
  const list = value
    .map((entry) => (typeof entry === 'string' ? entry.trim().slice(0, 120) : ''))
    .filter((entry) => entry !== '')
  return [...new Set(list)].slice(0, 50)
}

/**
 * The verification level a task declares (P2, the proportional standard).
 *
 * `proof` - run the product and quote it (L0, a local edit). `case` - the same, plus one case when
 * the behaviour is worth pinning (L1, a contained feature). `independent` - another preset wrote
 * and ran the acceptance case against a wrong-product red (L2, or any risk trigger). A row written
 * before the level existed has none, and keeps the pre-P2 behaviour: the case gate decides.
 */
export const VERIFICATION_LEVELS = ['proof', 'case', 'independent']

/** A declared level, or '' for a row that predates the field. */
export function verificationOf(value) {
  return typeof value === 'string' && VERIFICATION_LEVELS.includes(value.trim()) ? value.trim() : ''
}

/**
 * CT-INDEPENDENCE: the preset RECORDED on the task that changed the product. It is handed to the
 * Analysis Record with the run references, so the record's provenance verdict compares the case
 * author and runner against the session that did the work. A row with a role and no preset leaves
 * it unknown, and the case library then refuses: an unknown implementer is not an independent one.
 * Inline (and role-less) work is the owner's own, and the owner is the orchestrator.
 */
export function implementerPresetOf(task) {
  if (task === null || typeof task !== 'object') return ''
  if (typeof task.preset === 'string' && task.preset.trim() !== '') return task.preset.trim()
  return task.inline === true || typeof task.role !== 'string' || task.role.trim() === '' ? 'orchestrator' : ''
}

/**
 * Acceptance criteria with STABLE ids.
 *
 * The id is what a case names (`criterionId`) and what the close counts, so it must survive an
 * edit of its text: a bare string gets `AC-<n>` by position, an object keeps the id it was given.
 * Duplicates are dropped - two criteria with one id cannot be counted twice.
 */
export function criteriaOf(value) {
  const entries = Array.isArray(value) ? value : []
  const seen = new Set()
  const list = []
  for (const entry of entries) {
    let id = ''
    let text = ''
    if (typeof entry === 'string') text = entry.trim()
    else if (entry !== null && typeof entry === 'object') {
      id = typeof entry.id === 'string' ? entry.id.trim() : ''
      text = typeof entry.text === 'string' ? entry.text.trim() : ''
    }
    if (text === '') continue
    if (id === '') id = `AC-${list.length + 1}`
    if (seen.has(id)) continue
    seen.add(id)
    list.push({ id: id.slice(0, 40), text })
    if (list.length >= 40) break
  }
  return list
}

/**
 * The ids a REVIEW task reviews in one pass (P2.1 batch review), or null when the value is not a
 * usable batch.
 *
 * WHY IT IS A FIELD AND NOT A LINK LIST. One REVIEWER child judges SEVERAL tasks and returns a
 * verdict per task; the row has to name them, or the brief and the close cannot tell which tasks
 * one review covered. The batch is 2-8: one task is a normal review (delegate_task), more than
 * eight is a queue that hides a task instead of reviewing it.
 */
export const REVIEW_BATCH_MIN = 2
export const REVIEW_BATCH_MAX = 8

export function reviewedTaskIdsOf(value) {
  if (!Array.isArray(value)) return null
  const ids = [...new Set(value.filter((entry) => typeof entry === 'string' && entry.trim() !== '').map((entry) => entry.trim()))].slice(0, REVIEW_BATCH_MAX + 1)
  return ids
}

/** Why a batch is unusable, or null. `board` and `self` are checked by the caller that can see them. */
export function batchRefusal(ids, selfId) {
  if (ids === null || ids.length === 0) return null
  if (ids.length < REVIEW_BATCH_MIN) return 'review_batch_too_small'
  if (ids.length > REVIEW_BATCH_MAX) return 'review_batch_too_large'
  if (selfId !== undefined && ids.includes(selfId)) return 'review_batch_self'
  return null
}

/**
 * The fields task_update copies from the call into the row.
 *
 * WHY IT IS EXPORTED AND TESTED. The tool declares its parameters and then copies this list; the
 * two drifted once already (`reviewedTaskIds`/`reviewResults` were declared, accepted and dropped,
 * and the row came back {ok:true} with nothing written). A test now compares this list with the
 * tool's own parameters, so a field declared and not written fails the suite instead of the caller.
 */
export const TASK_UPDATE_FIELDS = Object.freeze(['status', 'title', 'objective', 'scope', 'nonScope', 'expectedFiles', 'expectedNetLines', 'acceptance', 'priority', 'reason', 'reqIds', 'steps', 'stepsDone', 'caseIds', 'verification', 'changeClass', 'criteria', 'constraints', 'reviewedTaskIds', 'reviewResults', 'dependsOn', 'chore', 'choreReason', 'waiver', 'class', 'severity', 'classBy', 'human'])
// THE ONE CLASS SET LIVES IN `plugins/analysis/store.mjs`: it decides which class skips the
// Analysis Record, and the board only decides which class a row may declare. Read the owner
// rather than restating it, or `ops` exists on one side and drifts on the other (E1).
export const analysisClasses = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-analysis/store', '../../analysis/store.mjs']) {
    try {
      return load(specifier).CHANGE_CLASSES
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-analysis/store is not installed next to the taskboard plugin; the change-class set has one owner')
})()
export const CHANGE_CLASSES = Object.freeze([...analysisClasses])

/** A row's incident class, severity and who set it (ARCH-INCIDENT-1). */
export const TASK_CLASSES = Object.freeze(['incident', 'committed', 'improvement', 'invariant'])
export const TASK_SEVERITIES = Object.freeze(['blocker', 'major', 'minor'])
export const INCIDENT_LANE = 2

/** A task's specialty: a role with its preset, or `inline` for work the owner does itself. */