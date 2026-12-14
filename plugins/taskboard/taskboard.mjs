/**
 * PURPOSE
 *   A workspace task ledger with the fields the subagent catalog never had:
 *   objective, scope, non-scope, acceptance, status, owner, results and a timeline.
 *   The ledger is one JSON file in the session workspace (`.dsh/taskboard.json`),
 *   so it survives a Host restart, travels with the checkout, and is readable by
 *   the browser through the existing `workspaceFiles` Remote. The model writes it
 *   through tools; the browser writes it through the `/taskboard` command; both go
 *   through the same service, so there is one schema and one compare-and-set rule.
 *
 *   A CHAT HAS ITS OWN BOARD. Every task records the chat it belongs to (`chatId`,
 *   the root session of its lineage), reads default to that chat, and a task created
 *   by a delegated child lands on the parent chat's board. The file still holds the
 *   whole workspace history: `task_list` with the workspace scope reads it on
 *   request, and the panel has an explicit toggle. Fresh chat, fresh board, nothing
 *   lost - the two requirements pull in opposite directions, and one file with a chat
 *   column satisfies both without a second store to drift.
 *
 * INPUTS
 *   Config (all optional):
 *     file     ledger path relative to the session workspace. Default `.dsh/taskboard.json`.
 *     maxTasks tasks that can still be acted on (open, active, paused, review, blocked).
 *              Default 200. Terminal rows (done, cancelled) do not count against it.
 *              `0` is UNLIMITED (explicitly: no work-in-flight cap at all); a negative,
 *              a string or a missing value keeps the 200 default.
 *     maxRows  hard row limit for the ledger file itself. NO DEFAULT: without this key the
 *              board has no row limit. A positive integer is a limit (a create past it is
 *              refused with `board_rows_full`), `0` is the explicit spelling of no limit, and
 *              nothing is ever evicted. A limit that fires without the owner asking for it
 *              stopped a real workspace at 1000 rows, which is why the default is "none".
 *     timelineLimit maximum timeline entries per task. Default 120.
 *     staleAfterMs  how old an untouched role row must be to report `stale`.
 *                   Default 86400000 (one day).
 *     lockWaitMs    how long a writer waits for another process's board lock before it
 *                   refuses by name. Default 10000.
 *     lockStaleMs   last-resort age at which an ownerless or unknown-host lock is taken over.
 *                   A lock whose recorded owner pid is gone is taken over at once. Default 30000.
 *
 * OUTPUTS
 *   A `taskboard` service (ctx.provide) used by the orchestrator's `delegate_task`
 *   and by these tools: task_create, task_get, task_list, task_update, task_note,
 *   task_link. A `/taskboard` command applies one JSON operation for the UI.
 *   No prompt section and no session event; the file is application state, not
 *   model history.
 *
 * KEYWORDS
 *   tasks, taskboard, ledger, scope, non-scope, results, timeline, delegation
 *
 * BEHAVIOUR ON EDGE CASES
 *   - A missing ledger is an empty board, not an error.
 *   - A malformed ledger fails the operation loudly; silently replacing it would
 *     lose the human's edits.
 *   - A write is temp-file + rename, so a crash cannot leave half a JSON document.
 *   - Every read-modify-write holds a directory lock next to the file (<file>.lock, created
 *     with mkdir, which is O_EXCL on the filesystem). The holder records {pid, host, at} inside
 *     it; a second process WAITS instead of overwriting the first process's rows, and a lock
 *     whose owner pid is provably gone is taken over at once (lockStaleMs is the last resort).
 *   - The export and the panel projection are derived: rebuilt from the journal after every
 *     confirmed write and on load, so a reader's file cannot lag behind the journal.
 *   - A stale `expectedRevision` returns `stale` with the current task; it never
 *     overwrites the newer value.
 *   - A child start/end with no linked task is ignored; the orchestrator can link
 *     it later with `task_link`.
 *   - Writes are serialized inside one process by the synchronous mutate() and across
 *     processes by the file lock; the file stays the authority for both.
 *   - Role rows are annotated when read, never rewritten by a read: `orphan: true` when
 *     the row's lastTaskId is no longer in the board, `stale: true` when it has not been
 *     touched for staleAfterMs. Both mean "nothing is running behind this role" - measured
 *     2026-10-30: a row read `active` for four days after its chat died, and the panel
 *     counted it as a subagent.
 *   - Removing a task clears agent rows that point at it through lastTaskId, not only
 *     those reachable through the removed task's childSessionIds (a delegation that
 *     registered its role but never linked the task was invisible to that cleanup).
 *   - A task created by a delegated child belongs to the parent chat: `chatId` is the
 *     root of the session lineage (`parentSession`), found by walking the live agents,
 *     so a child's rows land on the board the human is looking at.
 *   - A task with no chat at all (legacy row, hand-written ledger) is visible in the
 *     workspace scope and writable only by the human. No chat can claim it, so no agent
 *     rewrites history it cannot see.
 *   - A write from another chat is refused with `other_chat` rather than landing on a
 *     board the caller cannot read; `task_get` still reads any task by id, because
 *     knowing the id is the reason to look. A ROOT agent may widen a note or an edit to
 *     another chat's task on purpose with `scope: 'workspace'` - one ledger per workspace,
 *     a chat board is a view of it - and the timeline records which chat the write came
 *     from. A child session cannot widen.
 *   - ONE CHILD SERVES ONE TASK. `linkChild` transfers the lease: every other task loses
 *     the id, its child row becomes `moved`, and the transfer is on that task's timeline.
 *     The role row keeps `currentTaskId`; `interruptChildren` stops a child only when THIS
 *     task holds its lease and reports the ones it left alone as `skipped`. Measured
 *     2026-11-12: two tasks listed one child, and closing the first stopped the work the
 *     second had been given.
 *   - A task is BORN OPEN (or blocked with a reason): `create` refuses any other starting
 *     status with `initial_status`, so `done` cannot be minted without an acceptance.
 *   - `task_cancel` is a lifecycle action, not a transition: it interrupts the children and
 *     then writes `cancelled`, which is the only door for a paused task and for a task that
 *     still has children (the transition table refuses a bare edit into those states).
 *   - `task_close` needs the result summary somebody wrote before it accepts; a linked child
 *     settling still moves the task to review, but "the child finished" is not an acceptance.
 *   - The command path (`/taskboard`, the human's panel) is a COMPARE-AND-SET like the tools:
 *     every mutating op needs the `expectedRevision` it read (`needs_revision` otherwise,
 *     `stale` when it moved). The model tools carry the revision in their schema; agents use
 *     the tools, the client uses the command.
 *   - The lifecycle is enforced HERE, in one function (`transitionRefusal`), because the
 *     model tools and the human's panel reach the same service. `open -> active` needs a
 *     specialist role AND an owner, or `inline: true` (`needs_role_or_inline`); `-> review`
 *     needs a result summary (`needs_result`) and one evidence item (`needs_evidence`);
 *     `-> blocked` needs a reason (`needs_reason`); paused and done are lifecycle tools
 *     (`use_pause`, `use_close`) and leaving paused is `use_resume`; done and cancelled are
 *     terminal (`terminal`); `task_close` accepts only a task in review (`needs_review`).
 *     A refusal is a value, not a throw: the caller quotes the code.
 *   - THE OWNER'S DOOR IS THE COMMAND ONLY. `op: "owner-status"` writes any status without
 *     `transitionRefusal` (the owner's own decision, asked for on 2026-11-19), stops the
 *     children of a terminal or held target, writes a `status` timeline entry with actor
 *     `human` and a `waiver` journal event with code `owner_status_override` carrying
 *     from/to/reason/boardId/taskId. No model tool exposes it: an agent stays under the
 *     lifecycle, and the human is the only caller that can mint an acceptance.
 *   - THE BOARD HAS NO ROW LIMIT UNLESS THE WORKSPACE ASKS. `maxRows` has no default; the
 *     shipped 1000-row guard refused new work on a real 1000-row board, and a limit that
 *     fires without the owner's decision is the defect, not the safety. Nothing is evicted.
 *   - A row with `proposed` or `ready` was written before those two names were merged into
 *     `open`. It is DISPLAY-MAPPED on read (`displayStatus`) and never rewritten by a read:
 *     a save that does not change the state leaves the stored value alone. The board
 *     version therefore stays 1.
 *   - A task is never role-less: it carries a `role` (with the `preset` its child runs with)
 *     or `inline: true` for work the owner does itself. `create` refuses the third case with
 *     `needs_role_or_inline`; the panel labels a pre-rule row `unassigned` instead of
 *     pretending it has one.
 *   - The chat scope is resolved once per call from the live agent tree. A session
 *     whose parent is no longer loaded stops at the id it can prove, which is that
 *     session's own chat - never an invented root.
 */

import { defineTool } from '@deepseek-ai/dsh-tools'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mirrorTask, registerStatus } from './mirror.mjs'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'

const LANGUAGE_RULES = JSON.parse(readFileSync(new URL('./language-rules.json', import.meta.url), 'utf8'))
const HUMAN_PARTS = ['what', 'why', 'status', 'fromYou']
const HUMAN_PLACEHOLDER = /^(?:todo|tbd|n\/a|na|—|-|\.{2,})$/i
const humanEscape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function humanExplained(text, name) {
  return new RegExp(humanEscape(name) + '\\s*(?:\\(|—|:|\\s-\\s)', 'i').test(text)
}
function humanFieldProblem(human, cwd) {
  if (human === undefined || human === null) return { ok: false, code: 'human_required', message: 'human {what, why, status, fromYou} is required for a new or changed record' }
  if (typeof human !== 'object' || Array.isArray(human)) return { ok: false, code: 'human_invalid', message: 'human must be an object with what, why, status, fromYou' }
  const value = {}
  for (const part of HUMAN_PARTS) {
    const text = typeof human[part] === 'string' ? human[part].trim() : ''
    if (text === '' || HUMAN_PLACEHOLDER.test(text)) return { ok: false, code: 'human_placeholder', message: 'human.' + part + ' is empty or a placeholder (TODO, —, n/a)' }
    value[part] = text
  }
  const all = HUMAN_PARTS.map((part) => value[part]).join(' ')
  if (all.length > 500) return { ok: false, code: 'human_too_long', message: 'human is ' + all.length + ' characters; the limit is 500' }
  for (const rule of LANGUAGE_RULES.rules.forbiddenSubstitutes) {
    if (new RegExp('(^|\\W)' + humanEscape(rule.term) + '(?=\\W|$)', 'i').test(all)) return { ok: false, code: 'human_jargon', message: 'human uses "' + rule.term + '"; say "' + rule.say + '"' }
  }
  for (const rule of LANGUAGE_RULES.rules.internalNames) {
    if (new RegExp('(^|\\W)' + humanEscape(rule.name) + '(?=\\W|$)', 'i').test(all) && !humanExplained(all, rule.name)) return { ok: false, code: 'human_name_unexplained', message: 'internal name "' + rule.name + '" needs its human explanation: ' + rule.fact }
  }
  for (const id of LANGUAGE_RULES.rules.identifiersRequiringGlossaryRow) {
    if (all.includes(id) && !humanExplained(all, id)) return { ok: false, code: 'human_identifier_unglossed', message: 'identifier "' + id + '" needs a human explanation or a glossary row' }
  }
  const warnings = []
  for (const match of all.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = match[1]
    if (/^(?:https?:|mailto:|#)/i.test(target)) continue
    if (!existsSync(join(cwd, target))) warnings.push({ code: 'human_link_broken', target })
  }
  return { ok: true, value, warnings }
}

import { checkRow as checkJournalRow } from './lib/journal.mjs'
import { createStore, exportText, SNAPSHOT_EVERY } from './lib/store.mjs'
import { createRequire } from 'node:module'
import { homedir, hostname } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'

// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
export const { workingDir } = hostKit

/** Ledger format version. A different version is refused, never reinterpreted. */
const BOARD_VERSION = 1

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
const STATUSES = ['open', 'active', 'paused', 'review', 'done', 'blocked', 'cancelled', 'needs-rebrief']
const PRIORITIES = ['low', 'normal', 'high']
/** The statuses an ordinary compare-and-set update may set: paused and done are lifecycle tools. */
const EDITABLE_STATUSES = ['open', 'active', 'review', 'blocked', 'cancelled', 'needs-rebrief']
/** The retired names, mapped on read only. */
const LEGACY_STATUS = { proposed: 'open', ready: 'open' }
/**
 * The journal TASK statuses a missing board row is restored from; done and cancelled are
 * terminal. `needs-rebrief` is an OPEN row: its work is not done, it is waiting for a brief.
 */
const RESTORABLE_STATUSES = ['open', 'active', 'review', 'blocked', 'needs-rebrief']

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'taskboard'

/** The tools and command registries are required. */
export const inject = ['tools', 'commands']

/** A fresh task id: sortable enough for a board, unique enough for one workspace. */
function taskId() {
  return `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** ISO timestamp for durable records. */
function now() {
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
function displayStatus(value) {
  if (Object.hasOwn(LEGACY_STATUS, value)) return LEGACY_STATUS[value]
  return STATUSES.includes(value) ? value : 'open'
}

/** A status a WRITE may store: the retired names are folded into `open`. */
function statusOf(value, fallback = 'open') {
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
const CASE_LIBRARY = createRequire(import.meta.url)
const CASE_GATE_REASON = (() => {
  const candidates = ['@cc/dsh-test-cases/lib/acceptance.mjs', '../test-cases/lib/acceptance.mjs']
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
function describeBlocker(entry) {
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
function caseIdsOf(value) {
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
function verificationOf(value) {
  return typeof value === 'string' && VERIFICATION_LEVELS.includes(value.trim()) ? value.trim() : ''
}

/**
 * CT-INDEPENDENCE: the preset RECORDED on the task that changed the product. It is handed to the
 * Analysis Record with the run references, so the record's provenance verdict compares the case
 * author and runner against the session that did the work. A row with a role and no preset leaves
 * it unknown, and the case library then refuses: an unknown implementer is not an independent one.
 * Inline (and role-less) work is the owner's own, and the owner is the orchestrator.
 */
function implementerPresetOf(task) {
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
function criteriaOf(value) {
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
    list.push({ id: id.slice(0, 40), text: text.slice(0, 500) })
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

function reviewedTaskIdsOf(value) {
  if (!Array.isArray(value)) return null
  const ids = [...new Set(value.filter((entry) => typeof entry === 'string' && entry.trim() !== '').map((entry) => entry.trim()))].slice(0, REVIEW_BATCH_MAX + 1)
  return ids
}

/** Why a batch is unusable, or null. `board` and `self` are checked by the caller that can see them. */
function batchRefusal(ids, selfId) {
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
export const TASK_UPDATE_FIELDS = Object.freeze(['status', 'title', 'objective', 'scope', 'nonScope', 'acceptance', 'priority', 'reason', 'reqIds', 'steps', 'stepsDone', 'caseIds', 'verification', 'changeClass', 'criteria', 'constraints', 'reviewedTaskIds', 'reviewResults', 'dependsOn', 'chore', 'choreReason', 'waiver', 'class', 'severity', 'classBy', 'human'])
export const CHANGE_CLASSES = Object.freeze(['L0', 'L1', 'L2'])

/** A row's incident class, severity and who set it (ARCH-INCIDENT-1). */
export const TASK_CLASSES = Object.freeze(['incident', 'committed', 'improvement', 'invariant'])
export const TASK_SEVERITIES = Object.freeze(['blocker', 'major', 'minor'])
const INCIDENT_LANE = 2

/** A task's specialty: a role with its preset, or `inline` for work the owner does itself. */
function assignmentOf(task) {
  const role = typeof task?.role === 'string' && task.role.trim() !== '' ? task.role.trim() : ''
  if (role !== '') return { role, preset: typeof task?.preset === 'string' && task.preset !== '' ? task.preset : null, inline: false }
  return { role: null, preset: null, inline: task?.inline === true }
}

/**
 * The measured route of the child that works a task: `{ provider, model, reasoningEffort? }`,
 * or null when the value is not a route.
 *
 * THE ROUTE IS A MEASUREMENT, NOT AN EDITABLE FIELD. The orchestrator writes it from the child
 * session's `request/header`; `task_update` deliberately does not copy it, so no model can type
 * a route the machine never ran. The reasoning effort stays absent when the adapter defaulted
 * it: that is the adapter's default, not a budget the machine chose, and the panel says so.
 */
function routeOf(value) {
  if (value === null || typeof value !== 'object') return null
  const provider = typeof value.provider === 'string' ? value.provider.trim().slice(0, 80) : ''
  const model = typeof value.model === 'string' ? value.model.trim().slice(0, 120) : ''
  if (provider === '' || model === '') return null
  const effort = typeof value.reasoningEffort === 'string' ? value.reasoningEffort.trim().slice(0, 40) : ''
  return { provider, model, ...(effort === '' ? {} : { reasoningEffort: effort }) }
}

/** A priority the schema accepts, or `normal`. */
/** Paths changed from a commit to the working tree, including untracked non-ignored files. */
function worktreePaths(cwd, base) {
  try {
    const tracked = execFileSync('git', ['-C', cwd, 'diff', '--name-only', base], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const untracked = execFileSync('git', ['-C', cwd, 'ls-files', '--others', '--exclude-standard'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    return [...new Set([...tracked.split('\n'), ...untracked.split('\n')].map((line) => line.trim()).filter((line) => line !== ''))]
      // The ledger and its projections are not product diff: closing a row must not change its own class.
      .filter((path) => !path.startsWith('.dsh/') && !path.startsWith('state/'))
  } catch {
    return null
  }
}

function hashOfFile(cwd, path) {
  try {
    return createHash('sha256').update(readFileSync(join(cwd, path))).digest('hex')
  } catch {
    return null
  }
}

/**
 * The concrete paths a task's scope names. Scope entries are human text too ("reports/x.md —
 * the answer, not the contract", "read-only: ..."), so only single-token paths and globs are
 * usable; prose is not a file. An empty result keeps the old whole-worktree measure.
 */
function taskScopePaths(scope) {
  return (Array.isArray(scope) ? scope : [])
    .filter((entry) => typeof entry === 'string')
    .map((entry) => entry.trim().replace(/^read-only:\s*/i, '').replace(/^\.?\/+/, ''))
    .filter((entry) => entry !== '' && !entry.includes(' '))
}

/** Does one changed path belong to one scope entry (file, directory or a * glob)? */
function pathInScope(path, entry) {
  const wanted = entry.replace(/\/+$/, '')
  if (wanted === '') return false
  if (wanted.includes('*')) {
    const pattern = '^' + wanted.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$'
    return new RegExp(pattern).test(path)
  }
  return path === wanted || path.startsWith(wanted + '/')
}

/** The content of files that were ALREADY dirty when the row started (ARCH-LANE-1 baseline). */
function dirtyBaseline(cwd, base) {
  if (base === null) return null
  const paths = worktreePaths(cwd, base)
  if (paths === null) return null
  const baseline = {}
  for (const path of paths) {
    // A path deleted before the row is part of the baseline as null: unchanged null/null stays
    // ignored, while a file created after the row has no baseline entry and is owned.
    baseline[path] = hashOfFile(cwd, path)
  }
  return baseline
}

/** The git commit a row starts from, so a close can classify the REAL diff, not the claimed scope. */
function gitHead(cwd) {
  try {
    const out = execFileSync('git', ['-C', cwd, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return /^[0-9a-f]{7,64}$/.test(out) ? out : null
  } catch {
    return null
  }
}

/**
 * THE BASELINE IS BOUNDED. It exists to tell a row's own change from dirt that was already there,
 * and the exact map costs one hash per dirty file. In a worktree with thousands of uncommitted
 * files that is ~1.8 MB per row: 826 rows made `.dsh/taskboard.json` larger than V8's maximum
 * string (~512 MB) and the board stopped loading (incident 2026-12-06). Above the cap the field is
 * omitted and the close falls back to the coarse `git-base` measure, still filtered by the row's
 * own scope - the same answer for every reasonable row, and a board that stays small.
 */
const MAX_BASELINE_ENTRIES = 200
const MAX_BASELINE_BYTES = 64 * 1024

/** Base commit and the content of already-dirty files, recorded at row creation. */
function startBase(cwd) {
  const base = gitHead(cwd)
  if (base === null) return {}
  const baseline = dirtyBaseline(cwd, base)
  if (baseline === null) return { baseCommit: base }
  const entries = Object.keys(baseline).length
  if (entries > MAX_BASELINE_ENTRIES || Buffer.byteLength(JSON.stringify(baseline), 'utf8') > MAX_BASELINE_BYTES) {
    return { baseCommit: base }
  }
  return { baseCommit: base, baseline }
}

function priorityOf(value) {
  return PRIORITIES.includes(value) ? value : 'normal'
}

function classOf(value, fallback = 'committed') {
  return TASK_CLASSES.includes(value) ? value : fallback
}

function severityOf(value) {
  return TASK_SEVERITIES.includes(value) ? value : undefined
}

function classByOf(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const by = value.by === 'owner' ? 'owner' : (value.by === 'agent' ? 'agent' : null)
  if (by === null) return null
  const quote = typeof value.quote === 'string' ? value.quote.trim() : ''
  return quote === '' ? { by } : { by, quote: quote.slice(0, 2000) }
}

/**
 * The incident lane: class=incident and severity are the owner's, or an agent quoting the owner
 * verbatim. The lane is reserved, not unlimited: two unclosed incidents at most, one blocker.
 * Refusals are named for the caller: incident_owner_required, severity_requires_incident,
 * incident_lane_full, incident_blocker_busy.
 */
function incidentRefusal(board, { className, severity, classBy }, currentId) {
  const nextClass = classOf(className, 'committed')
  if (nextClass !== 'incident' && severity !== undefined) {
    return { ok: false, code: 'severity_requires_incident', message: 'severity belongs to class "incident" only; set class: "incident" with the owner\'s authority or leave severity out' }
  }
  if (nextClass !== 'incident') return null
  const owner = classBy?.by === 'owner' || (typeof classBy?.quote === 'string' && classBy.quote.trim() !== '')
  if (!owner) {
    return { ok: false, code: 'incident_owner_required', message: 'class "incident" needs the owner: classBy {by:"owner"} or an agent carrying {by:"agent", quote:<the owner\'s verbatim words>}' }
  }
  const incidents = (Array.isArray(board?.tasks) ? board.tasks : []).filter((task) => task.id !== currentId && classOf(task.class, 'committed') === 'incident' && !['done', 'cancelled'].includes(displayStatus(task.status)))
  if (incidents.length >= INCIDENT_LANE) {
    return { ok: false, code: 'incident_lane_full', message: 'the incident lane holds ' + incidents.length + ' unclosed incidents (limit ' + INCIDENT_LANE + '); close or reclassify one before adding another' }
  }
  if (severity === 'blocker' && incidents.some((task) => task.severity === 'blocker')) {
    return { ok: false, code: 'incident_blocker_busy', message: 'another unclosed incident is the blocker; only one blocker may hold the lane' }
  }
  return null
}



/** Strings, trimmed, deduplicated, with empty entries dropped. */
function strings(value, limit = 50) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const out = []
  for (const entry of value) {
    if (typeof entry !== 'string') continue
    const text = entry.trim()
    if (text === '' || seen.has(text)) continue
    seen.add(text)
    out.push(text.slice(0, 500))
    if (out.length >= limit) break
  }
  return out
}

/** Acceptance items accept either strings or `{text, done}` objects. */
function acceptance(value, existing = []) {
  if (!Array.isArray(value)) return []
  const previous = new Map()
  for (const entry of Array.isArray(existing) ? existing : []) {
    const text = typeof entry === 'string' ? entry : entry?.text
    if (typeof text !== 'string' || text.trim() === '') continue
    const key = text.trim().slice(0, 500)
    if (!previous.has(key)) previous.set(key, [])
    previous.get(key).push(entry !== null && typeof entry === 'object' && entry.done === true)
  }
  const out = []
  for (const entry of value) {
    if (typeof entry === 'string' && entry.trim() !== '') {
      const text = entry.trim().slice(0, 500)
      const queue = previous.get(text)
      out.push({ text, done: Array.isArray(queue) && queue.length > 0 ? queue.shift() === true : false })
    } else if (entry !== null && typeof entry === 'object' && typeof entry.text === 'string' && entry.text.trim() !== '') {
      out.push({ text: entry.text.trim().slice(0, 500), done: entry.done === true })
    }
    if (out.length >= 50) break
  }
  return out
}

/**
 * The run references a close carries: `{caseId, runId, coveredCriterionIds}` each.
 *
 * These are REFERENCES TO MEASUREMENTS, not a text claim: the analysis record writes evidence
 * only from a run the case library holds. A malformed reference is dropped here and therefore
 * proves nothing; it never becomes evidence by shape.
 */
function runsOf(value) {
  if (!Array.isArray(value)) return []
  const out = []
  const seen = new Set()
  for (const entry of value) {
    if (entry === null || typeof entry !== 'object') continue
    const caseId = typeof entry.caseId === 'string' ? entry.caseId.trim() : ''
    const runId = typeof entry.runId === 'string' ? entry.runId.trim() : ''
    const coveredCriterionIds = Array.isArray(entry.coveredCriterionIds)
      ? entry.coveredCriterionIds.filter((id) => typeof id === 'string' && id.trim() !== '').map((id) => id.trim())
      : []
    if (caseId === '' || runId === '' || coveredCriterionIds.length === 0) continue
    const key = `${caseId}|${runId}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ caseId, runId, coveredCriterionIds })
    if (out.length >= 20) break
  }
  return out
}

/** A result object from the fields the tools accept. */
function resultOf(input, existing = undefined) {
  const result = existing !== null && typeof existing === 'object' ? { ...existing } : {}
  if (input !== null && typeof input === 'object' && Object.hasOwn(input, 'summary')) {
    if (typeof input.summary === 'string' && input.summary.trim() !== '') result.summary = input.summary.trim().slice(0, 4000)
    else delete result.summary
  }
  for (const key of ['evidence', 'artifacts', 'decisions', 'risks']) {
    if (input === null || typeof input !== 'object' || !Object.hasOwn(input, key)) continue
    const list = strings(input[key], 50)
    if (list.length > 0) result[key] = list
    else delete result[key]
  }
  if (input !== null && typeof input === 'object' && Object.hasOwn(input, 'runs')) {
    const runs = runsOf(input.runs)
    if (runs.length > 0) result.runs = runs
    else delete result.runs
  }
  return Object.keys(result).length > 0 ? result : undefined
}

/**
 * The acceptance gate: a result is a claim only when it says what was achieved and carries at
 * least one piece of evidence. The same check guards a move to review and an acceptance, so a
 * close cannot accept a result a review would have refused.
 */
function acceptanceRefusal(result) {
  if (typeof result?.summary !== 'string' || result.summary.trim() === '') return 'needs_result'
  if (!Array.isArray(result?.evidence) || result.evidence.length === 0) return 'needs_evidence'
  return null
}

/**
 * The board's close rule over a task-shaped row, WITHOUT writing: the row must be in review and
 * its result must carry a summary and at least one evidence item.
 *
 * ONE RULE, TWO DOORS. `closeOne` uses it for `task_close`, and the state command asks the
 * taskboard service for it before it would accept a TASK status edit, so the state panel cannot
 * close a row the board's close would refuse (the 2026-11-29 bypass: `status` was a hand-editable
 * field, so /state set a task to done with no result and no evidence).
 */
export function closeRefusal(task) {
  if (displayStatus(task?.status) !== 'review') return 'needs_review'
  return acceptanceRefusal(task?.result)
}

/** One close finding: the refusal and the action that clears it. */
function closeFinding(code, message, action, extra = {}) {
  return { code, message, ...(action === undefined ? {} : { action }), ...extra }
}

/**
 * The case gate's refusal as one close finding, with the action that clears it. The gate names
 * an uncovered criterion in `coverage`; the action lists those ids so the caller does not have
 * to read the whole answer to know what to link.
 */
function caseGateFinding(gate) {
  const uncovered = Array.isArray(gate.coverage)
    ? gate.coverage.filter((entry) => entry?.covered !== true).map((entry) => entry?.id).filter((id) => typeof id === 'string')
    : []
  const action = gate.code === 'CRITERIA_REQUIRED'
    ? 'pass criteria: [{id, text}, ...] with this close, or record them with task_update criteria'
    : gate.code === 'CRITERIA_UNCOVERED'
      ? 'link an acceptable case to every uncovered criterion (' + (uncovered.join(', ') || 'see coverage') + '), then pass its measured run in resultRuns with this close'
      : gate.code === 'cases_unreadable'
        ? 'repair or remove the case file(s) named in the message: a file that cannot be read cannot be judged'
        : 'the linked acceptance case must be measured green by another preset (case_run) with its test file unchanged, and the close passes its run in resultRuns'
  const extra = {}
  for (const key of ['coverage', 'blockers', 'evidence', 'errors']) {
    if (gate[key] !== undefined) extra[key] = gate[key]
  }
  return closeFinding(gate.code ?? 'cases_not_green', gate.message, action, extra)
}

/**
 * ONE REFUSAL FOR EVERY FINDING. A close used to answer with its first refusal, so a row with a
 * missing criterion, a class lighter than its diff and no accepted run took three calls to
 * discover. The first finding keeps its own fields, so a caller that reads `code`, `coverage`
 * or `blockers` keeps its answer, and `findings` names every other refusal with its action.
 */
function closeBlocked(findings, task) {
  const [first, ...rest] = findings
  const text = (entry) => (typeof entry.message === 'string' && entry.message !== '' ? entry.message : (entry.code ?? 'refused'))
  const message = rest.length === 0 ? text(first) : text(first) + '; also: ' + rest.map(text).join('; ')
  return { ok: false, ...first, message, findings, ...(task === undefined ? {} : { task }) }
}

/**
 * THE CORRECTIONS A CLOSE MAY CARRY FOR ITS OWN ROW: the declared class, the acceptance criteria
 * and a verification level. A wrong class or an empty criteria list used to need `task_update`
 * and a second close; the same call now states them, and the gates below are measured on the
 * corrected row, so a correction that still leaves a violation is refused in the same answer.
 *
 * The corrections are applied to a COPY. The row is written only together with the close, so a
 * refused close leaves it exactly as it was.
 *
 * A LEVEL MAY BE RAISED, NEVER LOWERED. The level decides whether a case is owed and whether
 * the criteria must be covered; a close that could lower it would weaken its own gate.
 *
 * A batch close states a correction on the row's own entry (`results[]`); a single close states
 * it on the call. The entry wins, like every other per-task field.
 */
function closeCorrections(task, input, incoming) {
  const row = { ...task }
  const fields = {}
  const findings = []
  const perRow = incoming !== null && typeof incoming === 'object' && typeof incoming.id === 'string' ? incoming : undefined
  const fix = (key) => (perRow !== undefined && perRow[key] !== undefined ? perRow[key] : input?.[key])
  const wantedClass = fix('changeClass')
  if (wantedClass !== undefined && wantedClass !== null && String(wantedClass).trim() !== '') {
    const next = String(wantedClass).trim()
    if (!CHANGE_CLASSES.includes(next)) {
      findings.push(closeFinding('change_class_invalid', 'changeClass "' + next + '" is not one of ' + CHANGE_CLASSES.join(', '), 'pass changeClass as one of ' + CHANGE_CLASSES.join(', ')))
    } else if (task.changeClass !== next) {
      row.changeClass = next
      fields.changeClass = next
    }
  }
  const wantedCriteria = fix('criteria')
  if (wantedCriteria !== undefined) {
    const next = criteriaOf(wantedCriteria)
    if (JSON.stringify(next) !== JSON.stringify(Array.isArray(task.criteria) ? task.criteria : [])) {
      row.criteria = next
      fields.criteria = next
    }
  }
  const wantedLevel = fix('verification')
  if (wantedLevel !== undefined && wantedLevel !== null && String(wantedLevel).trim() !== '') {
    const next = String(wantedLevel).trim()
    const current = verificationOf(task.verification)
    const rank = (value) => VERIFICATION_LEVELS.indexOf(value)
    if (!VERIFICATION_LEVELS.includes(next)) {
      findings.push(closeFinding('verification_invalid', 'verification "' + next + '" is not one of ' + VERIFICATION_LEVELS.join(', '), 'pass verification as one of ' + VERIFICATION_LEVELS.join(', ')))
    } else if (current !== '' && rank(next) < rank(current)) {
      findings.push(closeFinding('verification_lowered', 'task "' + task.id + '" is recorded at verification ' + current + '; a close may not lower it to ' + next + ', because the level is what the row is accepted against', 'keep ' + current + ' and pass the criteria it requires with this close'))
    } else if (current !== next) {
      row.verification = next
      fields.verification = next
    }
  }
  return { row, fields, findings }
}

/**
 * FR8: an explicit waiver turns a lifecycle refusal into an accepted, RECORDED decision.
 * A waiver is `{reason, by: 'human'}`: both fields are required, and only the human may waive.
 * A missing waiver leaves the gate's own code; a malformed one is `waiver_required`.
 */
export function validWaiver(waiver) {
  return waiver !== null && typeof waiver === 'object'
    && typeof waiver.reason === 'string' && waiver.reason.trim() !== ''
    && waiver.by === 'human'
}

/** The refusal caused by a MALFORMED waiver, or null (absent keeps the gate's own code). */
export function waiverRefusal(code, waiver) {
  if (waiver === undefined) return null
  if (validWaiver(waiver)) return null
  return { ok: false, code: 'waiver_required', message: `${code} is waived only with {reason, by:'human'}; both fields are required` }
}

/**
 * Fill the result fields supplied at acceptance, without rewriting anything already recorded.
 *
 * WHY FILL-ONLY. A batch cleanup accepts rows whose children already settled; their result is
 * the only record of what happened, and a shared cleanup summary must not overwrite it. The
 * same rule lets one call fill the 19 legacy rows that are in review with no result at all:
 * the supplied summary lands only where there is none, and the evidence list is filled only
 * when it is empty.
 *
 * @param existing - The task's stored result, if any.
 * @param incoming - Result fields supplied with the close; absent means keep the stored result.
 * @returns A new result object; the stored object is never mutated.
 */
function fillResult(existing, incoming) {
  const base = existing !== null && typeof existing === 'object' ? { ...existing } : {}
  const provided = resultOf(incoming)
  if (provided === undefined) return base
  if ((typeof base.summary !== 'string' || base.summary.trim() === '') && typeof provided.summary === 'string') {
    base.summary = provided.summary
  }
  for (const key of ['evidence', 'artifacts', 'decisions', 'risks']) {
    const current = Array.isArray(base[key]) ? base[key] : []
    if (current.length === 0 && Array.isArray(provided[key]) && provided[key].length > 0) base[key] = provided[key]
  }
  // A retry after an interrupted trace write needs the run references it accepted. Fill-only,
  // like every other field: a recorded result is never rewritten by a later close.
  if (!Array.isArray(base.runs) && Array.isArray(provided.runs) && provided.runs.length > 0) base.runs = provided.runs
  return base
}

/** Append one timeline event and trim the oldest entries. */
function timeline(task, kind, actor, text, extra = {}, limit = 120) {
  const entry = { at: now(), kind, actor, text: String(text).slice(0, 1000), ...extra }
  task.timeline = [...(Array.isArray(task.timeline) ? task.timeline : []), entry].slice(-limit)
}

/**
 * THE ROW ONE OPEN JOURNAL TASK RESTORES.
 *
 * The journal is durable and the board is its view (CT-RESTORE in docs/ARCHITECTURE.md), so a
 * TASK opened before the board lost its file is brought back with the journal's own title,
 * status, objective and task fields. Two fields are the board's, not the journal's: `revision`
 * is 1 - the board's own write counter, so the panel's compare-and-set still converges because
 * it re-reads before writing, while a copied journal revision would claim writes this board
 * never made - and the chat is absent because the journal does not store one, so the row shows
 * in the workspace scope and only the root (`scope: "workspace"`) or the human (panel) writes it.
 *
 * The timeline carries the restore itself: exactly one record per restored row, so the panel and
 * the owner can see where the row came from. Nothing else is invented: a field the journal omits
 * keeps the board's empty shape.
 */
function restoredTask(record) {
  const frontmatter = record?.frontmatter ?? {}
  const at = typeof frontmatter.updatedAt === 'string' && frontmatter.updatedAt !== '' ? frontmatter.updatedAt : now()
  const createdAt = typeof frontmatter.createdAt === 'string' && frontmatter.createdAt !== '' ? frontmatter.createdAt : at
  const role = typeof frontmatter.role === 'string' ? frontmatter.role.trim() : ''
  const owner = frontmatter.owner !== null && typeof frontmatter.owner === 'object' && typeof frontmatter.owner.label === 'string' && frontmatter.owner.label.trim() !== ''
    ? {
        kind: frontmatter.owner.kind === 'human' ? 'human' : 'agent',
        label: frontmatter.owner.label.trim(),
        ...(typeof frontmatter.owner.sessionId === 'string' && frontmatter.owner.sessionId !== '' ? { sessionId: frontmatter.owner.sessionId } : {}),
      }
    : (role === '' ? undefined : { kind: 'agent', label: role })
  const result = {
    ...(typeof frontmatter.resultSummary === 'string' && frontmatter.resultSummary.trim() !== '' ? { summary: frontmatter.resultSummary } : {}),
    ...(strings(frontmatter.resultEvidence).length === 0 ? {} : { evidence: strings(frontmatter.resultEvidence) }),
    ...(strings(frontmatter.resultArtifacts).length === 0 ? {} : { artifacts: strings(frontmatter.resultArtifacts) }),
  }
  const steps = strings(frontmatter.steps, 20)
  const task = {
    id: String(frontmatter.boardId),
    revision: 1,
    title: String(frontmatter.title ?? '').slice(0, 200),
    objective: String(record?.body ?? '').slice(0, 4000),
    scope: strings(frontmatter.scope),
    nonScope: strings(frontmatter.nonScope),
    acceptance: acceptance(frontmatter.acceptance),
    status: String(frontmatter.status),
    priority: 'normal',
    ...(role === '' ? {} : { role }),
    ...(owner === undefined ? {} : { owner }),
    ...(frontmatter.inline === true ? { inline: true } : {}),
    ...(role !== '' && typeof frontmatter.preset === 'string' && frontmatter.preset !== '' ? { preset: frontmatter.preset } : {}),
    caseIds: [],
    ...(typeof frontmatter.reqId === 'string' && frontmatter.reqId !== '' ? { reqId: frontmatter.reqId } : {}),
    ...(strings(frontmatter.reqIds, 10).length === 0 ? {} : { reqIds: strings(frontmatter.reqIds, 10) }),
    ...(steps.length === 0 ? {} : { steps }),
    ...(steps.length > 0 && Number.isSafeInteger(frontmatter.stepsDone) ? { stepsDone: Math.max(0, Math.min(steps.length, frontmatter.stepsDone)) } : {}),
    ...(frontmatter.chore === true ? { chore: true } : {}),
    ...(typeof frontmatter.choreReason === 'string' && frontmatter.choreReason !== '' ? { choreReason: frontmatter.choreReason } : {}),
    dependsOn: [],
    childSessionIds: [],
    children: [],
    ...(Object.keys(result).length === 0 ? {} : { result }),
    timeline: [],
    createdAt,
    updatedAt: at,
  }
  timeline(task, 'restored', 'orchestrator', `Restored from the project journal (${String(frontmatter.id ?? frontmatter.boardId ?? '')})`)
  return task
}

/**
 * The ids this task declares in `dependsOn` that are not accepted yet.
 *
 * A missing row counts as open: a dependency this board cannot show as done is not a
 * dependency anybody can prove is finished, and starting the work on that assumption is
 * the failure the field exists to prevent.
 */
function openDependencies(task, board) {
  const declared = Array.isArray(task?.dependsOn) ? task.dependsOn.filter((id) => typeof id === 'string' && id !== '') : []
  if (declared.length === 0) return []
  const tasks = Array.isArray(board?.tasks) ? board.tasks : []
  const byId = new Map(tasks.map((entry) => [entry.id, entry]))
  return declared.filter((id) => {
    const dependency = byId.get(id)
    return dependency === undefined || displayStatus(dependency.status) !== 'done'
  })
}

/**
 * Why this task may not become active yet, or null. THE ONE RULE both doors read: the status
 * patch (transitionRefusal) and the child link (linkChild, which is how delegate_task starts
 * a task). A rule kept in one of them only would let a delegated task run beside the step it
 * consumes - a tester measuring half the old build - with every gate green.
 */
function dependencyRefusal(task, board) {
  const waitingOn = openDependencies(task, board)
  if (waitingOn.length === 0) return null
  return {
    code: 'dependency_open',
    waitingOn,
    message: `dependency_open: "${task.id}" waits for ${waitingOn.map((id) => `"${id}"`).join(', ')}; a task starts only after the work whose output it consumes is done`,
  }
}

/**
 * Why one status change is refused, or null when the Host accepts it.
 *
 * The rules live HERE, not in the panel. A model tool and the human's panel go through
 * the same service, so a UI that forgot a rule cannot write a board the Host would have
 * refused; every refusal names itself with a code the caller can quote.
 *
 *   needs_role_or_inline  open -> active without a specialist role AND owner, and not inline
 *   needs_result          -> review without a result summary, or task_close without one
 *   needs_evidence        -> review without one evidence item
 *   needs_reason          -> blocked without a reason, or a BLANK reason on a blocked task
 *   initial_status        task_create with any status other than open (or blocked with a reason)
 *   needs_revision        a command-path write without the revision it read (the CAS)
 *   use_pause             -> paused through an ordinary update
 *   use_close             -> done through an ordinary update
 *   use_resume            any move out of paused through an ordinary update
 *   terminal              any move out of done or cancelled
 *   needs_review          task_close on a task that is not in review
 *   dependency_open       -> active while a task it depends on is not done (the refusal
 *                         names those tasks; see dependencyRefusal)
 *
 * @param task - The stored task.
 * @param patch - The requested patch.
 * @param board - The stored board, for the dependency check. Omitted by a caller that has
 *   only the row; a task that declares no dependency is decided the same either way.
 * @returns The refusal code, or null.
 */
function transitionRefusal(task, patch, board) {
  if (patch === null || typeof patch !== 'object') return null
  const from = displayStatus(task.status)
  // A BLANK REASON IS NOT A REASON. On the way into blocked it is a missing reason; on an
  // already-blocked task it would silently erase what the task waits on, which is why this
  // check sits BEFORE the "no transition" early return. An untouched reason (the key absent)
  // keeps the current text.
  const enteringBlocked = patch.status !== undefined && statusOf(patch.status, from) === 'blocked'
  if (typeof patch.reason === 'string' && patch.reason.trim() === '' && (from === 'blocked' || enteringBlocked)) return 'needs_reason'
  if (patch.status === undefined) return null
  const to = statusOf(patch.status, from)
  if (to === from) return null
  if (to === 'paused') return 'use_pause'
  if (to === 'done') return 'use_close'
  if (from === 'paused') return 'use_resume'
  // cancelled is terminal, and done is the one state acceptance reached: neither can be
  // reopened by an edit. That is what makes "done" mean accepted rather than touched last.
  if (from === 'done' || from === 'cancelled') return 'terminal'
  if (to === 'cancelled' && Array.isArray(task.childSessionIds) && task.childSessionIds.length > 0) return 'use_close'
  if (to === 'active') {
    // ORDER IS MECHANICAL, NOT REMEMBERED. A task whose `dependsOn` is not done does not
    // start: "deploy, then measure the deployed build" is a fact on the board, not a note in
    // the orchestrator's head. Checked before the role rule, because a role does not make a
    // task startable - the dependency does.
    if (dependencyRefusal(task, board) !== null) return 'dependency_open'
    // A task that starts moving belongs to somebody: a specialist role with an owner, or
    // inline work the owner does itself. A role without an owner is a task nobody picked up.
    // The assignment may arrive in the same patch (`inline`, `role`, `owner`), which is how
    // a pre-role row is adopted instead of edited in two steps.
    const role = typeof patch.role === 'string' && patch.role.trim() !== '' ? patch.role.trim() : (typeof task.role === 'string' ? task.role.trim() : '')
    const owner = patch.owner !== undefined && patch.owner !== null && typeof patch.owner === 'object' ? patch.owner : (patch.owner === null ? null : task.owner)
    const owned = owner !== null && typeof owner === 'object' && typeof owner.label === 'string' && owner.label.trim() !== ''
    const inline = patch.inline === true || (patch.inline !== false && task.inline === true)
    if (!inline && (role === '' || !owned)) return 'needs_role_or_inline'
  }
  if (to === 'review') {
    // FR15/FR8: the batch gate. A task whose steps are not all done cannot claim review
    // unless an explicit waiver says why.
    const done = Number.isSafeInteger(patch.stepsDone) ? patch.stepsDone : (Number.isSafeInteger(task.stepsDone) ? task.stepsDone : 0)
    if (Array.isArray(task.steps) && task.steps.length > 0 && done < task.steps.length) {
      if (patch.waiver === undefined) return 'steps_incomplete'
      return validWaiver(patch.waiver) ? null : 'waiver_required'
    }
    const result = patch.result !== undefined ? resultOf(patch.result, task.result) : task.result
    const refusal = acceptanceRefusal(result)
    if (refusal !== null) return refusal
  }
  if (to === 'blocked') {
    const reason = typeof patch.reason === 'string' && patch.reason.trim() !== '' ? patch.reason.trim() : (typeof task.reason === 'string' ? task.reason.trim() : '')
    if (reason === '') return 'needs_reason'
  }
  return null
}

/** The statuses a NEW task may start in. Everything else is reached by a transition. */
export const INITIAL_STATUSES = ['open', 'blocked']

/**
 * The statuses a task can still be acted on in. `done` and `cancelled` are history: they are
 * the record of work that finished, and counting them against a cap on WORK IN FLIGHT is
 * what made a 198-row board with almost nothing active refuse a new task.
 */
/** The checkpoint a pause leaves: what is done, the step, what remains and the result. */
/** A structured break: question, options and the executor's recommendation with its reason. */
function breakOf(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  const question = typeof value.question === 'string' ? value.question.trim() : ''
  const options = (Array.isArray(value.options) ? value.options : [])
    .map((entry) => typeof entry === 'string' ? entry.trim() : (entry !== null && typeof entry === 'object' && typeof entry.label === 'string' ? entry.label.trim() : ''))
    .filter((entry) => entry !== '')
  const recommendation = typeof value.recommendation === 'string' ? value.recommendation.trim() : ''
  if (question === '' || options.length === 0 || recommendation === '') return null
  return { question, options, recommendation, ...(typeof value.rationale === 'string' && value.rationale.trim() !== '' ? { rationale: value.rationale.trim() } : {}) }
}

function checkpointOf(task) {
  const steps = Array.isArray(task?.steps) ? task.steps : []
  const step = Number.isSafeInteger(task?.stepsDone) ? Math.max(0, Math.min(steps.length, task.stepsDone)) : 0
  const result = task?.result !== null && typeof task?.result === 'object' ? task.result : null
  return {
    step,
    total: steps.length,
    done: steps.slice(0, step),
    remaining: steps.slice(step),
    result,
    at: now(),
  }
}

const ACTIVE_STATUSES = ['open', 'active', 'paused', 'review', 'blocked', 'needs-rebrief']

/**
 * The roots the runtime writes on its own (the project ledger and the session scratch directory).
 * A shell audit record that names only files under them is not an edit the role made, so it does
 * not refuse a close. Mirrors RUNTIME_ROOTS in plugins/proof-guard/proof-guard.mjs, which keeps
 * them out of the product manifest in the first place; `reports/` and `docs/` are deliverables a
 * role writes on purpose and stay in the product surface.
 */
const RUNTIME_ROOTS = ['state/', '.dsh/']

/**
 * The row count past which the FILE, not the work, is the thing at risk. There is no default
 * limit: a board that grew past 1000 rows stopped accepting new work in a real workspace, and
 * "the file is full" was never the owner's decision. A workspace that wants a cap sets
 * `maxRows` explicitly.
 */
const NO_ROW_LIMIT = Number.POSITIVE_INFINITY

/** The most ids one batch lifecycle call may carry. A cleanup batch is tens of rows, not thousands. */
const MAX_BATCH = 100

/** Every command operation that edits or removes a row, and therefore needs its revision. */
const MUTATING_OPS = ['update', 'note', 'link', 'pause', 'resume', 'close', 'cancel', 'remove', 'owner-status']

/**
 * The board's real store: the snapshot plus the journal tail, the genesis migration and the
 * damaged-snapshot recovery all live in lib/store.mjs. One store per absolute board path per
 * process, so the second read is two stats.
 */
const stores = new Map()
let storeLogger = null

function storeFor(path) {
  let store = stores.get(path)
  if (store === undefined) {
    store = createStore({ boardPath: path, logger: { warn: (message) => storeLogger?.warn?.(message) } })
    stores.set(path, store)
  }
  return store
}

/**
 * A board read through the store: snapshot plus journal tail. The export is DERIVED and may lag,
 * so it never decides the row a close verifies or the row a caller reads; a workspace with
 * neither snapshot nor journal still reads its export exactly as before (store.mjs readExport).
 *
 * @param path - Absolute ledger path.
 * @returns The folded board.
 */
function readBoard(path) {
  let parsed
  try {
    // THE JOURNAL, NOT THE EXPORT, IS THE STATE. Reading the small export because it happens to be
    // fresh made a lagging export resurrect a row that the journal had already changed (observed:
    // a close after a rollback would write the old title back). The export is checked against the
    // journal by the close (exportState), never trusted in its place.
    parsed = storeFor(path).load().board
  } catch (error) {
    throw new Error(`taskboard: ${path} is not readable: ${error.message}`)
  }
  if (parsed === null || typeof parsed !== 'object' || !Array.isArray(parsed.tasks)) {
    throw new Error(`taskboard: ${path} has no tasks array`)
  }
  if (parsed.version !== BOARD_VERSION) {
    throw new Error(`taskboard: ${path} has version ${JSON.stringify(parsed.version)}; this plugin writes version ${BOARD_VERSION}`)
  }
  if (!Array.isArray(parsed.tasks)) throw new Error(`taskboard: ${path} has no tasks array`)
  const malformed = parsed.tasks.filter((task) => task === null || typeof task !== 'object' || typeof task.id !== 'string')
  if (malformed.length > 0) throw new Error(`taskboard: ${path} has ${malformed.length} malformed task record(s); refusing to drop them`)
  const agents = Array.isArray(parsed.agents)
    ? parsed.agents.filter((agent) => agent !== null && typeof agent === 'object' && typeof agent.role === 'string' && typeof agent.sessionId === 'string')
    : []
  return {
    version: BOARD_VERSION,
    revision: Number.isSafeInteger(parsed.revision) ? parsed.revision : 0,
    tasks: parsed.tasks,
    agents,
  }
}

/** How long a writer waits for another process's lock before it refuses by name. */
const LOCK_WAIT_MS = 10000
/** A lock older than this was left by a process that died holding it; it is taken over. */
const LOCK_STALE_MS = 30000
/** The pause between two lock attempts. Short: a board write is milliseconds, not seconds. */
const LOCK_POLL_MS = 10
/** The owner record inside the lock directory: who holds it, on which host, since when. */
const LOCK_OWNER_FILE = 'owner.json'
/** A lock directory without an owner record may be a creator killed mid-creation; this grace is far below any wait. */
const LOCK_OWNER_GRACE_MS = 500

/** The owner record of a lock, or null when it is absent or unreadable. */
function lockOwnerOf(lock) {
  try {
    const owner = JSON.parse(readFileSync(join(lock, LOCK_OWNER_FILE), 'utf8'))
    return owner !== null && typeof owner === 'object' && !Array.isArray(owner) ? owner : null
  } catch {
    return null
  }
}

/** Whether a pid on THIS host still exists: 'alive', 'dead', or 'unknown' when it cannot be told. */
function pidState(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return 'unknown'
  try {
    process.kill(pid, 0)
    return 'alive'
  } catch (error) {
    // EPERM means the process exists but belongs to another user; that is still alive.
    return error?.code === 'EPERM' ? 'alive' : 'dead'
  }
}

/** Sleep without a timer: every ledger operation is synchronous by design. */
function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/**
 * Run `operation` while holding the cross-process lock of one ledger file.
 *
 * WHY A DIRECTORY. `mkdir` is atomic and fails with EEXIST on every filesystem this kit
 * runs on, which is the O_EXCL primitive Node does not expose for files; a second process
 * WAITS (see LOCK_POLL_MS) instead of writing a board it read before the first process wrote
 * its rows - that lost update is why two servers on one workspace dropped tasks.
 *
 * THE OWNER IS RECORDED INSIDE THE LOCK. A directory alone cannot tell a slow writer from a
 * dead one: the holder writes `{pid, host, at}` to `<lock>/owner.json`. A waiter that can prove
 * the owner is gone (same host, pid no longer exists) takes the lock over AT ONCE instead of
 * waiting out `staleMs`; the age stays as the fallback for an ownerless lock (an older version,
 * a creator killed between mkdir and the owner write) and for a host whose pids cannot be asked.
 *
 * @param path - Absolute ledger path; the lock lives next to it as `<path>.lock`.
 * @param operation - Synchronous work.
 * @param options - `{waitMs, staleMs}` overrides, for tests and constrained filesystems.
 * @returns Whatever `operation` returns.
 */
function withBoardLock(path, operation, options = {}) {
  const waitMs = Number.isSafeInteger(options.waitMs) && options.waitMs >= 0 ? options.waitMs : LOCK_WAIT_MS
  const staleMs = Number.isSafeInteger(options.staleMs) && options.staleMs > 0 ? options.staleMs : LOCK_STALE_MS
  const lock = `${path}.lock`
  mkdirSync(dirname(path), { recursive: true })
  const started = Date.now()
  let held = false
  while (!held) {
    try {
      mkdirSync(lock)
    } catch (error) {
      // WINDOWS: mkdir can fail with EPERM instead of EEXIST when the other writer is creating or
      // removing the same directory at that instant (measured: a parallel suite run died with
      // "EPERM ... taskboard.json.lock"). It is the SAME contention EEXIST describes, so it is
      // treated as contention - wait and retry - instead of failing the writer.
      if (error?.code !== 'EEXIST' && error?.code !== 'EPERM' && error?.code !== 'EACCES') throw error
      let age = 0
      try {
        age = Date.now() - statSync(lock).mtimeMs
      } catch {
        continue
      }
      const owner = lockOwnerOf(lock)
      const ownerState = owner === null ? 'unknown' : (owner.host === hostname() ? pidState(owner.pid) : 'unknown')
      const deadOwner = ownerState === 'dead'
      const ownerless = owner === null && age > LOCK_OWNER_GRACE_MS
      if (deadOwner || ownerless || age > staleMs) {
        // Take over only the lock that was just judged: a new owner may have replaced it
        // between the read and the removal.
        if (deadOwner) {
          const confirm = lockOwnerOf(lock)
          if (confirm === null || confirm.pid !== owner.pid || confirm.host !== owner.host || pidState(confirm.pid) !== 'dead') continue
        }
        try {
          rmSync(lock, { recursive: true, force: true })
        } catch {
          // Somebody else took it over first; the next attempt sees their lock.
        }
        continue
      }
      if (Date.now() - started >= waitMs) {
        throw new Error(`taskboard: timed out after ${waitMs} ms waiting for the lock ${lock}; another process is writing this board`)
      }
      sleepSync(LOCK_POLL_MS)
      continue
    }
    // The directory exists but is not a lock until its owner is named. A failed owner write
    // removes it again instead of leaving a directory nobody can attribute.
    try {
      writeFileSync(join(lock, LOCK_OWNER_FILE), JSON.stringify({ pid: process.pid, host: hostname(), at: new Date().toISOString() }), 'utf8')
    } catch (error) {
      try {
        rmSync(lock, { recursive: true, force: true })
      } catch {
        // Nothing else to release.
      }
      throw error
    }
    held = true
  }
  try {
    return operation()
  } finally {
    try {
      rmSync(lock, { recursive: true, force: true })
    } catch {
      // The operation may have removed it (a stale-takeover race); nothing to release.
    }
  }
}

/**
 * Write a board atomically under the file lock: the public single-write entry.
 *
 * @param path - Absolute ledger path.
 * @param board - Complete board.
 * @param options - `{waitMs, staleMs}` lock overrides.
 */
function writeBoard(path, board, options = {}) {
  withBoardLock(path, () => {
    const store = storeFor(path)
    let known = []
    try {
      known = (store.load().board.tasks ?? []).map((task) => task?.id)
    } catch {
      known = []
    }
    const rows = Array.isArray(board?.tasks) ? board.tasks : []
    const ids = new Set(rows.map((task) => task?.id))
    const genesis = !existsSync(store.paths.events) || statSync(store.paths.events).size === 0
    // THE RECORD GOES IN BEFORE THE DERIVED EXPORT. Publishing the export first meant a refused
    // append left an export that ran ahead of the journal, and every later close refused a board
    // that was never written. A failed export write after a written record is only a lagging
    // projection, which the close accepts.
    store.append({
      at: now(),
      op: genesis ? 'genesis' : 'board',
      revision: Number.isSafeInteger(board?.revision) ? board.revision : 0,
      version: Number.isSafeInteger(board?.version) ? board.version : BOARD_VERSION,
      rows,
      removed: known.filter((id) => !ids.has(id)),
      agents: Array.isArray(board?.agents) ? board.agents : [],
    })
    store.writeExport(board)
    store.writeSnapshot(board)
    store.adopt({ version: BOARD_VERSION, revision: Number.isSafeInteger(board?.revision) ? board.revision : 0, tasks: rows, agents: Array.isArray(board?.agents) ? board.agents : [] })
    try {
      writeRowsNow(path, board)
    } catch (error) {
      logger?.warn?.(`taskboard: could not write the panel projection beside ${path}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }, options)
}

/**
 * What the derived export says about the confirmed board, without trusting it in the journal's
 * place. 'missing' and 'lagging' are harmless (the export is derived); 'ahead' means a recorded
 * change is missing from the journal, and 'differs' means the export holds a different row at the
 * confirmed revision - both are refused by the close instead of being confirmed again.
 */
function exportState(path, board) {
  if (!existsSync(path)) return { kind: 'missing', revision: null }
  let parsed
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return { kind: 'unreadable', revision: null }
  }
  if (parsed === null || typeof parsed !== 'object') return { kind: 'unreadable', revision: null }
  const revision = Number.isSafeInteger(parsed.revision) ? parsed.revision : 0
  if (revision > board.revision) return { kind: 'ahead', revision }
  if (revision < board.revision) return { kind: 'lagging', revision }
  return { kind: exportText(parsed) === exportText(board) ? 'ok' : 'differs', revision }
}

/**
 * The close's journal gate for ONE row: a damaged record, a broken chain, an export ahead of the
 * journal or different at the same revision, or a row that changed after its last record all
 * refuse. `frameOwnsRow` is true when the open batch changed the row: its record is written when
 * the frame closes, so it is accepted on that pending record. Shared with closeMany, which closes
 * rows through closeOne inside one frame and must not skip the gate.
 * @returns The refusal message, or null.
 */
function closeRowRefusal(cwd, path, row, frameOwnsRow) {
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
function executorPreset(ctx, agent) {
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
function fileHash(cwd, file) {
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
function shellResolutionRefusal(files, resolution, actorPreset, actor, callerSessionId = '', rowParentSessionId = '') {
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

function shellViolationRefusal(cwd, row, child) {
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
function resolveShellRecord(cwd, { sessionId, files, by, reason }) {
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
    entry.resolved = { at, by: who, reason: String(reason).slice(0, 500), files: overlap }
    resolved += 1
  }
  if (resolved > 0) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify(records, null, 2) + '\n')
  }
  return resolved
}

/** A role row untouched for this long is a tombstone, not an active specialist. */
const STALE_AFTER_MS = 24 * 60 * 60 * 1000

/** A role label without its case and spacing, so BACKEND, Backend and back-end meet. */
function normalizeAgentRole(value) {
  return String(value ?? '').trim().toLowerCase()
}

/** The stop reasons that mean the child did NOT finish its work. */
const FAILED_STOP_REASONS = ['error', 'aborted', 'interrupted', 'cancelled', 'timeout', 'failed']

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
 * holds the session: a child it can prove it no longer has is settled like a finished one.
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
export function reconcileTasks(board, limit = 120, options = {}) {
  const result = { checked: 0, fixed: 0, blocked: 0, review: 0, running: 0, unknown: 0, vanished: 0, ids: [] }
  // THE SECOND WITNESS. The ledger's `children[].status` is written when a child links and when
  // one settles; a child that died with its process wrote neither, so the row says `active`
  // forever. `options.gone` is the runtime's answer for one session id (`true` only when the
  // runtime can prove it holds no such child), and it is what lets a load-time sweep settle
  // the rows a restart left behind. Without the predicate this function keeps its old rule and
  // touches nothing it cannot prove from the ledger.
  const goneProof = typeof options?.gone === 'function' ? options.gone : () => false
  const vanished = (childId) => {
    try {
      return goneProof(childId) === true
    } catch {
      return false
    }
  }
  for (const task of Array.isArray(board?.tasks) ? board.tasks : []) {
    if (displayStatus(task?.status) !== 'active') continue
    const linked = Array.isArray(task.childSessionIds) ? task.childSessionIds.filter((id) => typeof id === 'string' && id !== '') : []
    if (linked.length === 0) continue
    result.checked += 1
    const children = Array.isArray(task.children) ? task.children : []
    const known = linked.map((id) => children.find((entry) => entry?.sessionId === id))
    const running = linked.findIndex((childId, index) => {
      const entry = known[index]
      return entry !== undefined && (entry.status === 'active' || entry.status === 'paused') && !vanished(childId)
    })
    if (running >= 0) {
      // A genuinely running child is never touched: that is the one claim `active` makes.
      result.running += 1
      continue
    }
    const unproven = linked.findIndex((childId, index) => known[index] === undefined && !vanished(childId))
    if (unproven >= 0) {
      result.unknown += 1
      continue
    }
    const disappeared = linked.filter((childId, index) => {
      const entry = known[index]
      return vanished(childId) && (entry === undefined || entry.status === 'active' || entry.status === 'paused')
    })
    if (disappeared.length > 0) result.vanished += disappeared.length
    const failed = known.filter((entry) => entry !== undefined && FAILED_STOP_REASONS.includes(String(entry.stopReason ?? '').toLowerCase()))
    task.status = failed.length === 0 ? 'review' : 'blocked'
    if (failed.length > 0) task.reason = `reconciled: child ${failed[0].sessionId} ended with ${failed[0].stopReason}`
    task.revision = (Number.isSafeInteger(task.revision) ? task.revision : 1) + 1
    task.updatedAt = now()
    const vanishedNote = disappeared.length === 0
      ? ''
      : `; ${disappeared.length} of them had disappeared from the runtime (no subagent/end arrived)`
    timeline(task, 'reconciled', 'orchestrator', failed.length === 0
      ? `Task moved to review: its ${linked.length} linked child session(s) had all settled${vanishedNote}`
      : `Task blocked: child ${failed[0].sessionId} ended with ${failed[0].stopReason}${vanishedNote}`, { sessionIds: linked }, limit)
    result.fixed += 1
    result[failed.length === 0 ? 'review' : 'blocked'] += 1
    result.ids.push(task.id)
  }
  return result
}

/**
 * Release role rows whose recorded child the RUNTIME proves it no longer holds.
 *
 * WHY THIS EXISTS. `childEnded` is the live path, and it never fires for a child that died with
 * its chat or with the Host: the row keeps `status: active` and `currentTaskId`, so the
 * delegator reads a dead child as a busy socket. Measured 2026-12-02: BACKEND child 65173473
 * died in a restart without an ending event, its task row stayed `active` and the next
 * delegation of that task was told the role was still running it.
 *
 * WHAT IT MAY DECIDE. Only what the runtime proves: a row is released when the runtime answers
 * "gone" for its session AND the row still claims work. A child in neither the registry nor the
 * roster is one the runtime holds no session for, so no `subagent/end` will ever arrive for it.
 * A runtime that cannot answer (no agents service, a registry without a roster) proves nothing
 * and every row is left exactly as it was - the ledger never invents a liveness flag.
 *
 * WHAT IT CANNOT SEE. A child still running in ANOTHER process on the same workspace is not in
 * this runtime's registry either, so its row is released here as well - the ledger has no
 * cross-process view, and `reconcileTasks` above carries the same limitation for task rows.
 *
 * HOW IT RELEASES. The way `childEnded` does: `status: sleeping`, `currentTaskId: null`. The
 * `sessionId` stays, so the role's recorded session is still what a same-task delegation
 * continues (the reuse rule reads the row, not the runtime).
 *
 * @param board - Parsed board; mutated in place.
 * @param gone - `(childId) => boolean`, true only when the runtime proves it holds no such child.
 * @returns The released rows as `{sessionId, role, taskId}`, so a caller can quote them.
 */
export function releaseGoneAgents(board, gone) {
  const released = []
  const rows = Array.isArray(board?.agents) ? board.agents : []
  for (const agent of rows) {
    if (agent === null || typeof agent !== 'object') continue
    const sessionId = typeof agent.sessionId === 'string' ? agent.sessionId : ''
    if (sessionId === '') continue
    const taskId = typeof agent.currentTaskId === 'string' ? agent.currentTaskId : ''
    // A row that claims no work is already free; releasing it would be a write with no news.
    if (agent.status !== 'active' && taskId === '') continue
    let vanished = false
    try {
      vanished = typeof gone === 'function' && gone(sessionId) === true
    } catch {
      vanished = false
    }
    if (!vanished) continue
    released.push({ sessionId, role: typeof agent.role === 'string' ? agent.role : '', taskId })
    agent.status = 'sleeping'
    agent.currentTaskId = null
    agent.updatedAt = now()
  }
  return released
}

/**
 * Mark role rows with what the ledger can actually know.
 *
 * WHY THIS EXISTS. A specialist session belongs to the chat that started it, so after
 * that chat ends the row is a tombstone - and nothing used to clear it. Measured on a
 * real board (2026-10-30): a role still read `active` four days after its chat died, its
 * lastTaskId pointed at a task that had been removed, and the panel header counted it as
 * a running subagent. The ledger cannot ask the runtime whether a session is live, so it
 * reports the two things it CAN prove: the task it claims is gone, and it has not been
 * touched for a day.
 *
 * @param board - Parsed board.
 * @returns Copies of the role rows with `stale` and/or `orphan` set.
 */
function annotateAgents(board, staleAfterMs = STALE_AFTER_MS) {
  const ids = new Set((Array.isArray(board?.tasks) ? board.tasks : []).map((task) => task.id))
  const nowMs = Date.now()
  const rows = Array.isArray(board?.agents) ? board.agents : []
  // A ROLE IS (name, preset), and the LEDGER must say when it cannot be one. `preset` is the
  // child's tool composition: a row without one predates the roster, so reusing its session
  // would run a brief on a composition nobody chose (`legacy`). Two rows with one name and two
  // presets is the AUDIT split that never happened - the old ledger keyed on the label alone
  // and let the later write win silently (`conflict`).
  //
  // WHY THE CHAT IS PART OF THE KEY. A specialist session belongs to the chat that started
  // it, so the same role in two chats is two rows - the normal shape, not a collision. The
  // name collides only when ONE chat holds two rows for it; counting rows across the whole
  // board would flag every per-chat role the moment a second chat delegated.
  const byLabel = new Map()
  for (const row of rows) {
    const label = normalizeAgentRole(row?.role)
    if (label === '') continue
    const key = `${label}|${typeof row?.chatSessionId === 'string' ? row.chatSessionId : ''}`
    byLabel.set(key, (byLabel.get(key) ?? 0) + 1)
  }
  return rows.map((agent) => {
    const lastTaskId = typeof agent.lastTaskId === 'string' ? agent.lastTaskId : ''
    const orphan = lastTaskId !== '' && !ids.has(lastTaskId)
    const updated = Date.parse(String(agent.updatedAt ?? agent.createdAt ?? ''))
    const stale = Number.isNaN(updated) ? false : nowMs - updated > staleAfterMs
    const legacy = typeof agent.preset !== 'string' || agent.preset.trim() === ''
    const conflict = (byLabel.get(`${normalizeAgentRole(agent.role)}|${typeof agent.chatSessionId === 'string' ? agent.chatSessionId : ''}`) ?? 0) > 1
    return {
      ...agent,
      ...(orphan ? { orphan: true } : {}),
      ...(stale ? { stale: true } : {}),
      ...(legacy ? { legacy: true } : {}),
      ...(conflict ? { conflict: true } : {}),
    }
  })
}

/**
 * The rows file: what the panel draws, in one small document beside the board.
 *
 * WHY. The panel reads a workspace file, and a 13 MB board is written whole only on the
 * snapshot threshold, so the file it read lagged behind the journal. This projection carries
 * only the fields the panel renders - no timeline, no scope prose - so it costs a fraction of
 * the board. It is DERIVED: written after every confirmed board write and rebuilt from the
 * journal on load, so a timer window (and a kill inside it) can no longer leave it behind.
 */
const ROWS_FILE = 'taskboard.rows.json'
/** The fields the panel renders: the card, the list row and the filter all read only these. */
const ROW_FIELDS = ['id', 'chatId', 'title', 'status', 'role', 'preset', 'route', 'inline', 'priority', 'class', 'changeClass', 'baseCommit', 'severity', 'classBy', 'checkpoint', 'break', 'owner', 'reason', 'childSessionIds', 'revision', 'updatedAt']

/** The panel's projection of one board: a valid JSON document, one row per line. */
function rowsText(board) {
  const tasks = Array.isArray(board?.tasks) ? board.tasks : []
  const rows = tasks.map((task) => {
    const row = {}
    for (const field of ROW_FIELDS) if (task?.[field] !== undefined) row[field] = task[field]
    return JSON.stringify(row)
  })
  return `{"version":${JSON.stringify(board?.version ?? 1)},"revision":${Number.isSafeInteger(board?.revision) ? board.revision : 0},"at":${JSON.stringify(new Date().toISOString())},"tasks":[${rows.length === 0 ? '' : '\n'}${rows.join(',\n')}${rows.length === 0 ? '' : '\n'}]}\n`
}

/** Write the projection atomically: a reader never sees half a document. */
function writeRowsNow(path, board) {
  const target = join(dirname(path), ROWS_FILE)
  const text = rowsText(board)
  const temp = `${target}.${process.pid}.tmp`
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(temp, text, 'utf8')
  renameSync(temp, target)
  return Buffer.byteLength(text, 'utf8')
}

/** The array methods that write in place; a nested call through one marks its row. */
const WRITE_ARRAY_METHODS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin'])

/**
 * The board a mutate callback sees, with every write recorded.
 *
 * WHY A TRACKER AND NOT A DIFF. A callback changes rows in place (`task.title = …`), so "which
 * rows changed" cannot be read off the callback's result; and diffing the previous board would
 * mean serializing all 1553 rows (≈90 ms) on every operation - the cost the journal exists to
 * remove. Rows are wrapped on READ, so only the rows the callback actually touches are ever
 * wrapped, and a write anywhere inside one records its id.
 *
 * @param board - The board about to be handed to the callback.
 * @returns `{view, delta(after)}`: the board to pass on, and the rows/removals/agents to journal.
 */
function trackBoard(board) {
  const beforeIds = board.tasks.map((task) => task?.id)
  const beforeSet = new Set(beforeIds)
  const dirty = new Set()
  let agentsDirty = false
  const rawOf = new WeakMap()
  const proxyOf = new WeakMap()

  const wrap = (value, mark) => {
    if (value === null || typeof value !== 'object') return value
    const known = proxyOf.get(value)
    if (known !== undefined) return known
    const isArray = Array.isArray(value)
    const proxy = new Proxy(value, {
      get(target, key) {
        const out = Reflect.get(target, key, target)
        if (isArray && WRITE_ARRAY_METHODS.has(key) && typeof out === 'function') {
          return (...args) => {
            mark()
            return Array.prototype[key].apply(target, args.map((argument) => rawOf.get(argument) ?? argument))
          }
        }
        return out !== null && typeof out === 'object' ? wrap(out, mark) : out
      },
      set(target, key, next) {
        mark()
        target[key] = rawOf.get(next) ?? next
        return true
      },
      deleteProperty(target, key) {
        mark()
        return Reflect.deleteProperty(target, key)
      },
    })
    proxyOf.set(value, proxy)
    rawOf.set(proxy, value)
    return proxy
  }

  const rowProxy = (row) => {
    if (row === null || typeof row !== 'object') return row
    const known = proxyOf.get(row)
    if (known !== undefined) return known
    return wrap(row, () => dirty.add(String(row.id)))
  }

  const marker = () => agentsDirty = true
  const tasks = new Proxy(board.tasks, {
    get(target, key) {
      const out = Reflect.get(target, key, target)
      if (key === 'length' || typeof key === 'symbol') return out
      if (typeof out === 'function' && WRITE_ARRAY_METHODS.has(key)) {
        return (...args) => Array.prototype[key].apply(target, args.map((argument) => rawOf.get(argument) ?? argument))
      }
      if (typeof out === 'object' && out !== null) return rowProxy(out)
      return out
    },
    set(target, key, next) {
      target[key] = rawOf.get(next) ?? next
      return true
    },
  })

  const agents = new Proxy(Array.isArray(board.agents) ? board.agents : [], {
    get(target, key) {
      const out = Reflect.get(target, key, target)
      if (key === 'length' || typeof key === 'symbol') return out
      if (typeof out === 'function' && WRITE_ARRAY_METHODS.has(key)) {
        return (...args) => {
          marker()
          return Array.prototype[key].apply(target, args.map((argument) => rawOf.get(argument) ?? argument))
        }
      }
      if (typeof out === 'object' && out !== null) return wrap(out, marker)
      return out
    },
    set(target, key, next) {
      marker()
      target[key] = rawOf.get(next) ?? next
      return true
    },
  })

  const view = new Proxy(board, {
    get(target, key) {
      if (key === 'tasks') return tasks
      if (key === 'agents') return agents
      return Reflect.get(target, key, target)
    },
    set(target, key, next) {
      if (key === 'agents') agentsDirty = true
      target[key] = next
      return true
    },
  })

  /** What the callback changed, as the event carries it: full rows, removed ids, agents, order. */
  /** The ids this frame changed: rows written through the view, plus rows it added. */
  const changedIds = () => {
    const ids = new Set(dirty)
    for (const task of board.tasks) {
      if (task !== null && typeof task === 'object' && typeof task.id === 'string' && !beforeSet.has(task.id)) ids.add(task.id)
    }
    return ids
  }

  const delta = (after) => {
    const ids = after.tasks.map((task) => task?.id)
    const afterSet = new Set(ids)
    const rows = new Map()
    for (const id of dirty) {
      const row = after.tasks.find((task) => task?.id === id)
      if (row !== undefined) rows.set(id, row)
    }
    for (const row of after.tasks) if (!beforeSet.has(row?.id)) rows.set(row?.id, row)
    const keptBefore = beforeIds.filter((id) => afterSet.has(id))
    const keptAfter = ids.filter((id) => beforeSet.has(id))
    const reordered = keptBefore.length === keptAfter.length && !keptBefore.every((id, at) => id === keptAfter[at])
    return {
      rows: [...rows.values()].map((row) => JSON.parse(JSON.stringify(row))),
      removed: beforeIds.filter((id) => !afterSet.has(id)),
      ...(agentsDirty ? { agents: JSON.parse(JSON.stringify(after.agents ?? [])) } : {}),
      ...(reordered ? { order: ids } : {}),
    }
  }

  return { view, delta, changedIds }
}

/**
 * Build the ledger service.
 *
 * @param config - Raw plugin config.
 * @param logger - Cordis logger, for the one warning the service emits.
 * @returns The service placed on `ctx.taskboard`.
 */
function createService(config, logger, hooks = {}) {
  storeLogger = logger
  const file = typeof config.file === 'string' && config.file !== '' ? config.file : '.dsh/taskboard.json'
  // `maxTasks` keeps its name and its default (200) but counts tasks that can still be
  // ACTED ON; `maxRows` bounds the file itself when a workspace asks for that.
  //
  // `0` is UNLIMITED for both, and it has to be spelled `0` for maxTasks: a workspace that
  // does not want a cap on work in flight says so explicitly, while every other unusable
  // value (a negative, a string, `null`, a missing key) still falls back to 200. For maxRows
  // the default IS no limit: the shipped cap fired without the owner's decision and refused
  // new work at 1000 rows, so a missing key now means unlimited and only an explicit positive
  // integer bounds the file.
  const maxTasks = config.maxTasks === 0
    ? Number.POSITIVE_INFINITY
    : (Number.isSafeInteger(config.maxTasks) && config.maxTasks > 0 ? config.maxTasks : 200)
  const maxRows = Number.isSafeInteger(config.maxRows) && config.maxRows > 0 ? config.maxRows : NO_ROW_LIMIT
  const timelineLimit = Number.isSafeInteger(config.timelineLimit) && config.timelineLimit > 0 ? config.timelineLimit : 120
  const staleAfterMs = Number.isSafeInteger(config.staleAfterMs) && config.staleAfterMs > 0 ? config.staleAfterMs : STALE_AFTER_MS
  // The cross-process lock: a writer WAITS for another process for `lockWaitMs`, and a lock
  // directory older than `lockStaleMs` belongs to a process that died holding it.
  const lockWaitMs = Number.isSafeInteger(config.lockWaitMs) && config.lockWaitMs >= 0 ? config.lockWaitMs : LOCK_WAIT_MS
  const lockStaleMs = Number.isSafeInteger(config.lockStaleMs) && config.lockStaleMs > 0 ? config.lockStaleMs : LOCK_STALE_MS
  const linksFile = typeof config.linksFile === 'string' && config.linksFile !== '' ? config.linksFile : join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'taskboard-child-links.json')
  /** Persisted child -> task/workspace links survive a Host or plugin reload. */
  const readLinks = () => {
    if (!existsSync(linksFile)) return {}
    try {
      const value = JSON.parse(readFileSync(linksFile, 'utf8'))
      return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}
    } catch (error) {
      logger?.warn?.(`taskboard: could not read child links ${linksFile}: ${error.message}`)
      return {}
    }
  }
  const writeLinks = (map) => {
    try {
      mkdirSync(dirname(linksFile), { recursive: true })
      const temp = `${linksFile}.${process.pid}.tmp`
      writeFileSync(temp, `${JSON.stringify(Object.fromEntries(map), null, 2)}\n`)
      renameSync(temp, linksFile)
    } catch (error) {
      logger?.warn?.(`taskboard: could not write child links ${linksFile}: ${error.message}`)
    }
  }
  const normalizeLinkEntry = (value) => {
    if (Array.isArray(value)) return value.filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.cwd === 'string' && typeof entry.id === 'string')
    return value !== null && typeof value === 'object' && typeof value.cwd === 'string' && typeof value.id === 'string' ? [value] : []
  }
  const childLinks = new Map(Object.entries(readLinks()).map(([childId, value]) => [childId, normalizeLinkEntry(value)]))

  /** Absolute ledger path for a session directory. */
  const pathFor = (cwd) => isAbsolute(file) ? file : resolve(cwd, file)

  /**
   * Read one board, run a synchronous operation, and write it atomically when the operation
   * reports a change.
   *
   * THE READ AND THE WRITE SIT INSIDE ONE LOCK. Serializing only the write keeps a second
   * process's read-then-write pair intact, and that pair is what loses rows: two servers on
   * one workspace each read the whole board, each add a row, and the later rename drops the
   * earlier row. With the
   * lock around both, the second process reads what the first one wrote.
   */
  /**
   * ONE READ AND ONE WRITE PER TOP-LEVEL CALL.
   *
   * `mutate` is reentrant for the SAME board. A batch opens one frame and then calls the very
   * service methods the single tools call (`create`/`update`/`note`/`close`/`cancel`); each of
   * those would otherwise take the lock, read the board again and append its own journal event.
   * A nested call runs against the open frame's board and marks the frame dirty; only the
   * outermost frame appends one event and writes the files. The gates are NOT re-implemented
   * here: the nested calls are the same functions the single tools run, so a batch refuses
   * exactly what a single call refuses (2026-11-27).
   */
  let openFrame = null
  const mutate = (cwd, operation) => {
    const path = pathFor(cwd)
    if (openFrame !== null && openFrame.path === path) {
      const nested = operation(openFrame.tracker.view)
      if (nested?.changed === true) openFrame.changed = true
      return nested?.value ?? nested
    }
    return withBoardLock(path, () => {
      const store = storeFor(path)
      // An old workspace: the export becomes the snapshot and one genesis event, and the export
      // file itself is not rewritten (lib/store.mjs migrate()).
      store.migrate()
      const board = readBoard(path)
      // THE LOADED BOARD IS PRIVATE FROM HERE. The cache serves reads; this operation changes the
      // board in place, and a write that throws after the change must not leave the changed board
      // cached for the next operation. adopt() re-caches on success.
      store.forget()
      const before = board.revision
      const tracker = trackBoard(board)
      const frame = { path, tracker, changed: false }
      openFrame = frame
      let result
      try {
        result = operation(tracker.view)
      } finally {
        openFrame = null
      }
      const changed = frame.changed || board.revision !== before || result?.changed === true
      if (changed) {
        board.revision = before + 1
        const delta = tracker.delta(board)
        // THE FIRST CHANGE OF A FRESH BOARD IS ITS GENESIS. Without it the journal alone cannot
        // rebuild the board: a genesis is what replayAll folds from, and a fresh board has no
        // export to migrate from. An OLD journal without a genesis is not a fresh board: it is
        // left as it is (read through its snapshot or its export), never rewritten with a genesis
        // that would claim the export's rows as confirmed.
        const fresh = !existsSync(store.paths.events) || statSync(store.paths.events).size === 0
        store.append({
          at: now(),
          op: fresh ? 'genesis' : 'update',
          ...(fresh ? { version: BOARD_VERSION } : {}),
          revision: board.revision,
          rows: delta.rows,
          removed: delta.removed,
          ...(delta.agents === undefined ? {} : { agents: delta.agents }),
          ...(delta.order === undefined ? {} : { order: delta.order }),
        })
        // THE DERIVED FILES ARE WRITTEN AFTER EVERY CONFIRMED RECORD. Skipping the export past a
        // size threshold (C1 F1) let a row be confirmed in the journal and absent from
        // `.dsh/taskboard.json`, which the case gate reads. The snapshot keeps its event
        // threshold (it is the journal's own base, not a reader's file); the export and the
        // panel projection are rebuilt here on every write.
        const due = store.tailLength() >= SNAPSHOT_EVERY
        // A lost journal starts a new one with this write; the old snapshot covered records that
        // no longer exist, so it must be replaced or the next cold load would find its offset
        // beyond the new journal.
        if (due || fresh || !store.hasSnapshot()) store.writeSnapshot(board)
        store.writeExport(board)
        store.adopt(board)
        // The panel's projection, synchronously: a kill after this write cannot leave a row the
        // journal holds outside the file the panel draws (C1 F2). A projection write that fails
        // is reported, never turned into a refused write the journal already accepted.
        try {
          writeRowsNow(path, board)
        } catch (error) {
          logger?.warn?.(`taskboard: could not write the panel projection beside ${path}: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
      return result?.value ?? result
    }, { waitMs: lockWaitMs, staleMs: lockStaleMs })
  }

  /**
   * Mirror the tasks a lifecycle action just changed. `create`/`update`/`linkChild` already
   * mirror their row; `close`, `cancel`, `pause`, `resume`, `childEnded` and `reconcile` are
   * separate write points and used to leave the register behind (measured: TASK-238/239 read
   * `review` while the board said `done`). A batch reads the changed ids back once.
   */
  const mirrorTasks = (cwd, tasks) => {
    for (const task of Array.isArray(tasks) ? tasks : []) {
      if (task === undefined || task === null) continue
      hooks.mirror?.(cwd, task)
    }
  }
  const mirrorByIds = (cwd, ids) => {
    if (!Array.isArray(ids) || ids.length === 0) return
    const board = readBoard(pathFor(cwd))
    mirrorTasks(cwd, ids.map((id) => board.tasks.find((task) => task.id === id)).filter((task) => task !== undefined))
  }

  /**
   * The chat a task belongs to: the root session recorded at creation, or - for a row
   * written before chats had boards - the session that created it. A row with neither
   * is workspace history that no chat owns.
   */
  const chatOf = (task) => {
    if (typeof task?.chatId === 'string' && task.chatId !== '') return task.chatId
    return typeof task?.parentSessionId === 'string' && task.parentSessionId !== '' ? task.parentSessionId : null
  }

  /**
   * Whether a caller may write a task. An empty chatId is the unscoped path (a child
   * settling, a link the orchestrator makes without a session), the human owns the whole
   * board including rows no chat claims, and an agent owns exactly the chat it works in.
   *
   * `scope: 'workspace'` is the deliberate exception: a ROOT agent may write a task another
   * chat created, because there is ONE ledger per workspace and a chat board is a view of
   * it. Measured 2026-11-12: the orchestrator could READ an old canvas task from another
   * chat and every write on it was refused with `other_chat`, so the directive that task
   * needed could not be attached to the task that owns it. The scope is never inferred from
   * the task - the caller asks for it, the tool layer refuses it for a child session, and
   * the timeline records which chat the write came from.
   */
  const writable = (task, chatId, actor, scope) => {
    if (chatId === '' || actor === 'human') return true
    if (scope === 'workspace') return true
    const owner = chatOf(task)
    return owner !== null && owner === chatId
  }
  const otherChat = (task) => ({ value: { ok: false, code: 'other_chat', chatId: chatOf(task) } })

  /**
   * The task a child session currently serves.
   *
   * THE LEASE IS ON THE ROLE ROW, not on the task lists, because one child session can be
   * handed to a second task while the first still names it. Measured 2026-11-12: a role's
   * session was reused for a second brief (delegate_task returned `reused: true`), both
   * tasks listed the same child, and closing the FIRST task stopped the child that was by
   * then working the second one. `linkChild` now transfers the lease and rewrites both
   * lists; this lookup is the authority for the interrupt path, with a newest-link fallback
   * for rows written before the lease existed.
   */
  const leaseOf = (board, childId) => {
    const agent = (board.agents ?? []).find((entry) => entry.sessionId === childId)
    const taskId = typeof agent?.currentTaskId === 'string' ? agent.currentTaskId : ''
    if (taskId !== '') return taskId
    const owners = (board.tasks ?? []).filter((entry) => Array.isArray(entry.childSessionIds) && entry.childSessionIds.includes(childId))
    if (owners.length === 0) return ''
    return owners.reduce((newest, entry) => (String(entry.updatedAt ?? '') >= String(newest.updatedAt ?? '') ? entry : newest)).id
  }

  /**
   * Interrupt the linked children this task actually OWNS and report per-child outcomes.
   *
   * The hook is the only path to the subagent runtime; it throws when the child cannot be
   * stopped, and the caller fails closed (the task keeps its previous status). Nothing is
   * mutated here: a batch that writes other rows must not persist a half-stopped task. A
   * child whose lease belongs to another task is SKIPPED and reported, never stopped: the
   * stop exists to end work on THIS task, and killing a child that has since been handed
   * another one is the 2026-11-12 defect that aborted a frame-deletion child when an
   * unrelated schema task was closed.
   *
   * LIVENESS COMES FROM THE RUNTIME, NOT FROM `subagent/end`. The end event exists only in
   * the process that saw the child settle: a child that died with its process, or whose Host
   * was restarted, leaves the ledger saying `active` and sends nothing. Asking the runtime
   * for the child (`hooks.childLiveness`) is the only honest answer, and it changes the
   * outcome: a child the runtime still runs is interrupted as before, while a child it no
   * longer holds is SETTLED - reported in `gone`, never attempted. Attempting it is what
   * broke acceptance: the runtime dereferences the target it no longer has and throws
   * (measured: `Cannot read properties of undefined (reading 'id')` on a task with a linked
   * child), so every such close returned `interrupt_failed` and the only way out was to
   * cancel the task and lose its acceptance. An `idle` child has no running turn to stop, so
   * it is settled too. When the runtime cannot answer (no roster to prove absence from, or an
   * error), the old fail-closed interrupt runs unchanged: an unproven child is never silently
   * declared dead.
   */
  const interruptChildren = (task, requestedParent, board) => {
    const parentSessionId = typeof task.parentSessionId === 'string' && task.parentSessionId !== ''
      ? task.parentSessionId
      : (typeof requestedParent === 'string' ? requestedParent : '')
    const interrupted = []
    const errors = []
    const skipped = []
    const gone = []
    const liveness = typeof hooks.childLiveness === 'function' ? hooks.childLiveness : () => undefined
    for (const childId of Array.isArray(task.childSessionIds) ? task.childSessionIds : []) {
      const lease = leaseOf(board, childId)
      if (lease !== '' && lease !== task.id) {
        skipped.push({ childId, taskId: lease })
        continue
      }
      // THE ROW ALREADY RECORDS THE RUNTIME'S END. childEnded marks the child sleeping with an
      // endedAt when subagent/end arrives; that child has no running turn, so a close without the
      // subagent service (a restarted Host, a proof, a second process) must not be refused as
      // interrupt_failed. linkChild resets the row to active, so a re-linked child is interrupted
      // as before.
      const known = (Array.isArray(task.children) ? task.children : []).find((entry) => entry?.sessionId === childId)
      const settled = known !== undefined && known.status !== 'active' && known.status !== 'paused' && (known.endedAt !== undefined && known.endedAt !== null)
      if (settled) {
        gone.push({ childId, state: 'settled' })
        continue
      }
      let live
      try {
        live = liveness(childId)
      } catch {
        live = undefined
      }
      if (live === 'gone' || live === 'idle') {
        gone.push({ childId, state: live })
        continue
      }
      if (typeof hooks.interrupt !== 'function') {
        errors.push(childId + ': subagent service is unavailable')
        continue
      }
      try {
        hooks.interrupt(childId, parentSessionId)
        interrupted.push(childId)
      } catch (error) {
        errors.push(childId + ': ' + (error instanceof Error ? error.message : String(error)))
      }
    }
    return { parentSessionId, interrupted, errors, skipped, gone }
  }

  /** Record a committed stop on the task's child rows and the workspace role rows. */
  const markChildren = (board, task, childStatus, agentStatus) => {
    const children = Array.isArray(task.children) ? task.children : []
    for (const childId of Array.isArray(task.childSessionIds) ? task.childSessionIds : []) {
      const child = children.find((entry) => entry.sessionId === childId)
      if (child !== undefined) child.status = childStatus
      const agent = (board.agents ?? []).find((entry) => entry.sessionId === childId)
      if (agent !== undefined) {
        agent.status = agentStatus
        // A stopped child owns no task. Leaving currentTaskId behind would keep the role
        // "busy" forever and force a fresh session on every later delegation.
        agent.currentTaskId = null
        agent.updatedAt = now()
      }
    }
    task.children = children
  }

  /** The batch ids a close/cancel tool was given, deduplicated and bounded. */
  const batchIds = (input) => {
    const raw = Array.isArray(input?.ids) ? input.ids : (typeof input?.id === 'string' && input.id !== '' ? [input.id] : [])
    const ids = []
    for (const value of raw) {
      if (typeof value !== 'string' || value.trim() === '') continue
      const id = value.trim()
      if (!ids.includes(id)) ids.push(id)
    }
    return ids
  }

  /** Per-task result entries, keyed by task id. */
  const perTaskResults = (input) => {
    const map = new Map()
    if (!Array.isArray(input?.results)) return map
    for (const entry of input.results) {
      if (entry !== null && typeof entry === 'object' && typeof entry.id === 'string' && entry.id !== '') map.set(entry.id, entry)
    }
    return map
  }

  /**
   * Cancel one task after its children stop. Returns a plain outcome so the single tool and a
   * batch share one rule: a refused interrupt cancels nothing, and a task already cancelled is
   * an accepted no-op.
   */
  const cancelOne = (board, task, input, reason) => {
    const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
    if (!writable(task, chatId, input?.actor, input?.scope)) return { ok: false, code: 'other_chat', chatId: chatOf(task) }
    const from = displayStatus(task.status)
    if (from === 'cancelled') return { ok: true, task, interrupted: [], errors: [], note: 'already cancelled' }
    if (from === 'done') return { ok: false, code: 'terminal', task }
    // FORCE IS FOR ARTIFACT CLEANUP: a row whose linked sessions belong to a process that no
    // longer exists cannot be interrupted, and a fail-closed cancel would leave it in review
    // forever. The owner asserts the work is dropped; children are marked settled, not stopped.
    const forced = input?.force === true
    const { interrupted, errors, skipped, gone } = forced
      ? { interrupted: [], errors: [], skipped: [], gone: [] }
      : interruptChildren(task, input?.parentSessionId, board)
    if (errors.length > 0) return { ok: false, code: 'interrupt_failed', task, interrupted, errors }
    markChildren(board, task, 'sleeping', 'sleeping')
    task.status = 'cancelled'
    const note = reason === '' ? 'Cancelled with no reason given' : 'Cancelled: ' + reason
    const result = resultOf({ decisions: [note] }, task.result)
    if (result !== undefined) task.result = result
    task.revision += 1
    task.updatedAt = now()
    timeline(task, 'cancelled', input?.actor === 'human' ? 'human' : 'orchestrator', note, { sessionIds: interrupted }, timelineLimit)
    return { ok: true, task, interrupted, errors, skipped, gone, note, changed: true }
  }

  /**
   * Accept one task after checking its result. The result supplied at acceptance fills only
   * missing fields; a summary already recorded is never rewritten. No board mutation happens
   * until the result gate and the child stop both pass, so a batch can persist other rows
   * without persisting a half-accepted one.
   */
  const closeOne = (cwd, board, task, input, incoming) => {
    const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
    const from = displayStatus(task.status)
    if (from === 'done') return { ok: true, task, interrupted: [], errors: [], note: 'already done' }
    // THE CORRECTIONS THE CALLER BRINGS: a close may state its own row's class, criteria and
    // level, and every gate below is measured on the corrected row.
    const corrected = closeCorrections(task, input, incoming)
    const row = corrected.row
    const findings = [...corrected.findings]
    // EVERY GATE ANSWERS INTO ONE LIST. A missing criterion, a class the diff actually needs and
    // a run the close lacks are three different fixes; discovering them one call at a time is
    // what this list removes. The first finding still decides the refusal's code.
    if (!writable(task, chatId, input?.actor, input?.scope)) {
      findings.push(closeFinding('other_chat', 'task "' + task.id + '" belongs to another chat', 'pass scope: "workspace" from a root session', { chatId: chatOf(task) }))
    }
    if (from === 'cancelled') {
      findings.push(closeFinding('cancelled', 'task "' + task.id + '" is cancelled and cannot be closed as done', 'open a new task for the work'))
    }
    // THE CASE GATE, WHEN THE TEST-CASES ROW IS MOUNTED. It judges the row AS IT WILL BE WRITTEN,
    // so the criteria supplied with this close are the ones the independent level counts.
    const gate = typeof hooks.beforeClose === 'function' ? hooks.beforeClose(cwd, task.id, row) : undefined
    if (gate !== undefined && gate !== null && gate.ok === false) findings.push(caseGateFinding(gate))
    // THE DECLARED CLASS IS RECHECKED AGAINST THE ACTUAL DIFF (ARCH-LANE-1 / B20): a declared
    // class lighter than the classifier's answer would hide a contract/data change behind L0/L1.
    const declaredClass = CHANGE_CLASSES.includes(row.changeClass) ? row.changeClass : ''
    if (declaredClass !== '') {
      const measured = typeof hooks.classifyChange === 'function' ? hooks.classifyChange(row, cwd) : undefined
      // A MEASUREMENT THAT REFUSES TO GUESS IS A REFUSAL, NOT A CLASS. An empty scope names
      // itself here instead of being turned into a heavier class read off the whole tree.
      if (measured?.refusal !== undefined) {
        findings.push({ ...measured.refusal, declared: declaredClass, actual: measured.class, source: measured.source, baseCommit: measured.baseCommit ?? null, files: measured.files ?? [], action: 'declare the task scope with task_update scope, then close' })
      } else {
        const actualClass = measured?.class
        const rank = (value) => CHANGE_CLASSES.indexOf(value)
        if (CHANGE_CLASSES.includes(actualClass) && rank(actualClass) > rank(declaredClass)) {
          findings.push(closeFinding('class_mismatch', 'task "' + task.id + '" declared changeClass ' + declaredClass + ' but the actual diff is ' + actualClass + ' (measured by ' + measured.source + '); declare the heavier class before closing', 'pass changeClass: "' + actualClass + '" with this close, or record it with task_update changeClass', { declared: declaredClass, actual: actualClass, source: measured.source, baseCommit: measured.baseCommit ?? null, files: measured.files ?? [] }))
        }
      }
    }
    const next = fillResult(task.result, incoming)
    const refusal = closeRefusal({ status: from, result: next })
    if (refusal === 'needs_review') findings.push(closeFinding(refusal, 'task "' + task.id + '" is ' + from + '; only a task in review can be accepted', 'move the task to review with task_update status first'))
    else if (refusal === 'needs_result') findings.push(closeFinding(refusal, 'task "' + task.id + '" has no result summary to accept', 'pass resultSummary with this close'))
    else if (refusal === 'needs_evidence') findings.push(closeFinding(refusal, 'task "' + task.id + '" has no result evidence to accept', 'pass resultEvidence with this close'))
    // A TASK THAT COVERS A REQUIREMENT CLOSES ONLY WITH A RUN (PR-2). The summary and the
    // evidence list are the closer's word; the requirement's proof is the measured run the
    // Analysis Record admits. The refusal comes before any write, so the row and the trace are
    // left exactly as they were.
    const runs = Array.isArray(next.runs) ? next.runs : []
    const requirements = (Array.isArray(task.reqIds) ? task.reqIds : [])
      .filter((id) => typeof id === 'string' && id.trim() !== '')
    if (requirements.length > 0 && runs.length === 0) {
      findings.push(closeFinding('needs_run', 'task "' + task.id + '" covers ' + requirements.join(', ') + ': a close needs the accepted run that proves it - pass resultRuns [{caseId, runId, coveredCriterionIds}] from the case library; a result summary and evidence text are not a run', 'pass resultRuns with the measured run of each criterion with this close', { requirements }))
    }
    // THE EVIDENCE IS THE RUNS, NOT THE TEXT. The analysis record owns the trace write; the
    // board only carries the references and asks first whether they would be refused, so a
    // refused close changes neither the record nor the row.
    const analysis = typeof hooks.recordEvidence === 'function' ? hooks.recordEvidence : undefined
    // THE IMPLEMENTER TRAVELS WITH THE RUNS (CT-INDEPENDENCE): the record needs to know which
    // preset did the work, and the row is the only place that fact is recorded.
    const implementerPreset = implementerPresetOf(task)
    if (analysis !== undefined && runs.length > 0) {
      const admission = analysis(cwd, { taskId: task.id, runs, implementerPreset, dryRun: true })
      if (admission !== undefined && admission.ok === false) {
        findings.push({ ...admission, action: 'pass resultRuns naming a run the Analysis Record admits: its message says what it could not accept' })
      }
    }
    if (findings.length > 0) return closeBlocked(findings, task)
    const { interrupted, errors, skipped, gone } = interruptChildren(task, input?.parentSessionId, board)
    if (errors.length > 0) return { ok: false, code: 'interrupt_failed', task, interrupted, errors }
    // WRITE THE TRACE BEFORE THE ROW SAYS DONE. A crash between the two leaves the task open
    // with its evidence already recorded, and the retry applies the same closure (idempotent by
    // requirement, task, caseId and runId) instead of losing the proof.
    let evidence
    if (analysis !== undefined && runs.length > 0) {
      evidence = analysis(cwd, { taskId: task.id, runs, implementerPreset })
      if (evidence !== undefined && evidence.ok === false) return { ...evidence, task }
    }
    // THE CORRECTIONS ARE WRITTEN WITH THE CLOSE, never before it: every refusal above (including
    // a child that would not stop and a trace the record would not accept) left the row as it was.
    for (const key of Object.keys(corrected.fields)) task[key] = corrected.fields[key]
    const recorded = JSON.stringify(next) !== JSON.stringify(task.result ?? {})
    task.result = Object.keys(next).length > 0 ? next : undefined
    // THE OWNER'S RESOLUTION IS PART OF THIS ROW'S RECORD (B6-FIX): it names the area owner, the
    // reason and the files it covers, and it is written to the row's journal event with the
    // close. Another row's violation is not touched: nothing global is marked resolved.
    if (input?.shellResolution !== undefined && input.shellResolution !== null) {
      task.shellResolution = {
        reason: String(input.shellResolution.reason).trim(),
        by: String(input.shellResolution.by).trim().toLowerCase(),
        files: Array.isArray(input.shellResolution.files) ? input.shellResolution.files.slice() : [],
        at: input.shellResolution.at ?? now(),
      }
      timeline(task, 'shell_resolution', task.shellResolution.by, 'Shell violation resolved: ' + task.shellResolution.reason, { files: task.shellResolution.files }, timelineLimit)
    }
    markChildren(board, task, 'sleeping', 'sleeping')
    task.status = 'done'
    task.revision += 1
    task.updatedAt = now()
    // A CLOSE THAT RAN WITH A DISAPPEARED CHILD SAYS SO in the timeline: the owner reads the
    // same record the tool returned, and "the child was gone" is the fact that made the close
    // possible without a force flag.
    const settledNote = gone.length > 0 ? `; child ${gone.map((entry) => entry.childId).join(', ')} had disappeared (${gone[0].state})` : ''
    // A CORRECTION THAT CLOSED THE ROW IS ON ITS RECORD: the owner reads what was declared at
    // the close, not only the fields the row happens to carry afterwards.
    const correctedNote = Object.keys(corrected.fields).length > 0 ? '; declared at close: ' + Object.keys(corrected.fields).join(', ') : ''
    timeline(task, 'closed', input?.actor === 'human' ? 'human' : 'orchestrator', 'Closed as done' + (recorded ? '; result recorded at acceptance' : '') + correctedNote + settledNote, { sessionIds: interrupted }, timelineLimit)
    return { ok: true, task, interrupted, errors, skipped, gone, changed: true, resultRecorded: recorded, ...(evidence === undefined ? {} : { evidence }) }
  }

  /**
   * The LIVE state of a task's children. The ledger's `children[].status` is written at link
   * and settle time, so a child that is still linked reads `active` even when its turn ended
   * between those writes; only the runtime knows who is working NOW. `running: true` comes
   * from the agents service, `running: false` from a known-idle session, and an unresolved id
   * keeps the field absent rather than claiming either.
   */
  const liveSession = typeof hooks.liveSession === 'function' ? hooks.liveSession : () => undefined
  /**
   * WHEN THE SESSION ITSELF WAS CREATED, when the runtime still holds it. startedAt is when the
   * session was LINKED to this task, and a role session is reused: its own start says how old
   * the session is, the link says how long THIS run has been going (OV-4 follow-up,
   * 2026-12-10). A session the runtime no longer holds answers nothing and the board keeps the
   * value it captured when the link wrote the child row.
   */
  const sessionStartedAtOf = (childId) => {
    try {
      const value = typeof hooks.sessionStartedAt === 'function' ? hooks.sessionStartedAt(childId) : undefined
      return typeof value === 'string' && value !== '' ? value : undefined
    } catch {
      return undefined
    }
  }
  const withLiveChildren = (task) => {
    // A CLOSED TASK CANNOT BE WORKING: its session may be running for a DIFFERENT task (a
    // role session is reused), so liveness is reported only on `active` rows. A review/done
    // child is history, never "1 running" on the finished card.
    const liveAllowed = displayStatus(task?.status) === 'active'
    const children = (Array.isArray(task?.children) ? task.children : []).map((child) => {
      if (child === null || typeof child !== 'object' || typeof child.sessionId !== 'string') return child
      let running
      try {
        running = liveAllowed ? liveSession(child.sessionId) : false
      } catch {
        running = undefined
      }
      return running === true || running === false ? { ...child, running } : child
    })
    const runningChildSessionIds = children
      .filter((child) => child !== null && typeof child === 'object' && child.running === true && typeof child.sessionId === 'string')
      .map((child) => child.sessionId)
    return { ...task, children, runningChildSessionIds }
  }

  /** Compact list row; the board UI uses the full task document. */
  const summary = (task) => {
    const assignment = assignmentOf(task)
    const live = withLiveChildren(task)
    const route = routeOf(task.route)
    return {
      id: task.id,
      chatId: chatOf(task),
      title: task.title,
      // The projection, never the stored value: a reader of a pre-merge row sees the
      // state the board means, and the file keeps the bytes it had.
      status: displayStatus(task.status),
      role: assignment.role,
      preset: assignment.preset,
      inline: assignment.inline,
      priority: task.priority,
      class: classOf(task.class),
      ...(CHANGE_CLASSES.includes(task.changeClass) ? { changeClass: task.changeClass } : {}),
      ...(typeof task.baseCommit === 'string' && task.baseCommit !== '' ? { baseCommit: task.baseCommit } : {}),
      ...(task.severity === undefined ? {} : { severity: task.severity }),
      ...(task.classBy === undefined ? {} : { classBy: task.classBy }),
      ...(task.checkpoint === undefined ? {} : { checkpoint: task.checkpoint }),
      ...(task.break === undefined ? {} : { break: task.break }),
      // The route last measured from the child's request header; absent on a row that never
      // had one, which the panel draws as "not measured" rather than as a guess.
      ...(route === null ? {} : { route }),
      owner: task.owner?.label ?? null,
      reason: typeof task.reason === 'string' && task.reason !== '' ? task.reason : null,
      childSessionIds: task.childSessionIds ?? [],
      children: live.children,
      runningChildSessionIds: live.runningChildSessionIds,
      revision: task.revision,
      updatedAt: task.updatedAt,
    }
  }

  /**
   * Does the RUNTIME prove it holds no such child?
   *
   * `false` means "not proven", never "alive": a composition without the liveness hook keeps
   * the old fail-closed rules, and a runtime that cannot answer is not asked twice.
   */
  const runtimeGone = (childId) => {
    if (typeof hooks.childLiveness !== 'function') return false
    try {
      return hooks.childLiveness(childId) === 'gone'
    } catch {
      return false
    }
  }

  /** Settle `active` rows whose children have finished or disappeared, and mirror what it changed. */
  const reconcileBoard = (cwd) => {
    const out = mutate(cwd, (board) => {
      const result = reconcileTasks(board, timelineLimit, { gone: runtimeGone })
      // THE ROLE ROW IS THE LEASE, NOT A HISTORY NOTE. `reconcileTasks` settles the TASK; the
      // row that leased the dead child keeps `currentTaskId` and reads as a busy socket to the
      // next delegation, so the same load releases it with the same runtime proof.
      const released = releaseGoneAgents(board, runtimeGone)
      return { changed: result.fixed > 0 || released.length > 0, value: { ok: true, ...result, released } }
    })
    if (out?.ok === true && Array.isArray(out.ids) && out.ids.length > 0) mirrorByIds(cwd, out.ids)
    return out
  }

  /**
   * THE JOURNAL RESTORE. The journal is durable and the board is its view, so a TASK the journal
   * still holds open while the board has no row is brought back on the load pass (CT-RESTORE in
   * docs/ARCHITECTURE.md). `hooks.journalTasks` lists the journal's TASK summaries and
   * `hooks.journalTask` reads the fields of one; the board WRITES nothing back to the journal.
   *
   * ONLY MISSING ROWS ARE ADDED, in ONE mutate under the board lock: a row the board already has
   * is neither overwritten nor resurrected when the journal later says done/cancelled, a TASK
   * with no `boardId` never had a board row, and done/cancelled TASKs are closed by their own
   * status. The full record of each missing row is read BEFORE the lock (the journal read is
   * async and the board lock must not be held across it); inside the lock the presence check is
   * repeated, so two processes restoring the same workspace add the row once.
   *
   * NOTHING TO RESTORE WRITES NOTHING: an empty board stays absent and a second load over a
   * restored board takes no lock at all.
   */
  const restoredPaths = new Map()
  const restoreOnLoad = (cwd) => {
    let path
    try {
      path = pathFor(cwd)
    } catch {
      return undefined
    }
    const pending = restoredPaths.get(path)
    if (pending !== undefined) return pending
    const run = async () => {
      let rows = []
      try {
        const listed = await hooks.journalTasks?.(cwd)
        rows = Array.isArray(listed) ? listed : []
      } catch (error) {
        logger?.warn?.(`taskboard: could not read the project journal for ${path}: ${error instanceof Error ? error.message : String(error)}`)
        return { restored: 0 }
      }
      const candidates = rows.filter((row) => typeof row?.boardId === 'string' && row.boardId !== '' && RESTORABLE_STATUSES.includes(row.status))
      if (candidates.length === 0) return { restored: 0 }
      const present = new Set(readBoard(path).tasks.map((task) => task?.id))
      const missing = candidates.filter((row) => !present.has(row.boardId))
      if (missing.length === 0) return { restored: 0 }
      const records = []
      for (const row of missing) {
        const record = await hooks.journalTask?.(cwd, row.id)
        // A record read after the board key moved is not the row that was listed.
        if (record === null || record === undefined || record.frontmatter?.boardId !== row.boardId) continue
        records.push(record)
      }
      if (records.length === 0) return { restored: 0 }
      const result = mutate(cwd, (board) => {
        const known = new Set(board.tasks.map((task) => task?.id))
        let added = 0
        for (const record of records) {
          const task = restoredTask(record)
          if (task.id === '' || known.has(task.id)) continue
          known.add(task.id)
          board.tasks.push(task)
          added += 1
        }
        return { changed: added > 0, value: { restored: added } }
      })
      const restored = Number.isSafeInteger(result?.restored) ? result.restored : 0
      if (restored > 0) logger?.info?.(`taskboard: restored ${restored} open task row(s) from the project journal into ${path}`)
      return { restored }
    }
    const promise = run().catch((error) => {
      logger?.warn?.(`taskboard: the journal restore of ${path} failed: ${error instanceof Error ? error.message : String(error)}`)
      return { restored: 0 }
    })
    restoredPaths.set(path, promise)
    return promise
  }

  /**
   * THE LOAD-TIME SWEEP. A board is swept once per process: the first read of a workspace
   * settles the `active` rows a restart left behind (the child's `subagent/end` never arrived
   * in THIS process), so the panel and the orchestrator see "review, waiting for acceptance"
   * instead of "in flight" forever. Once per process and path, because a read that writes on
   * every call would turn the panel's polling into a write loop; a refusal is logged and the
   * board is left exactly as it was.
   */
  const swept = new Set()
  const sweepOnLoad = (cwd) => {
    let path
    try {
      path = pathFor(cwd)
    } catch {
      return
    }
    if (swept.has(path)) return
    swept.add(path)
    // THE DERIVED FILES ARE REBUILT FROM THE JOURNAL ON LOAD (C1 F1/F2). A process killed in the
    // old timer window, or an export skipped past the size threshold, leaves the export and the
    // panel projection behind the journal; the next reader must not inherit that. The rebuild
    // runs under the board lock, and a damaged/unchained journal is left alone so the last
    // readable board is never overwritten by a short one.
    try {
      withBoardLock(path, () => {
        const store = storeFor(path)
        const state = store.load()
        if (state.board === null || state.source === 'empty' || state.damaged || state.chainOk === false) return
        store.writeExport(state.board)
        writeRowsNow(path, state.board)
      }, { waitMs: lockWaitMs, staleMs: lockStaleMs })
    } catch (error) {
      logger?.warn?.('taskboard: the load-time rebuild of the derived files for ' + path + ' failed: ' + (error instanceof Error ? error.message : String(error)))
    }
    try {
      reconcileBoard(cwd)
      // The restore and the register check ride the same once-per-process load: together they
      // heal a board that lost rows and a TASK whose last write never reached the journal.
      restoreOnLoad(cwd)
      hooks.onLoad?.(cwd)
    } catch (error) {
      logger?.warn?.(`taskboard: the load-time sweep of ${path} failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  return {
    file,
    pathFor,
    /** The close rule over a task-shaped row, without writing; see `closeRefusal`. */
    closeRefusal: (task) => closeRefusal(task),
    /** One chat's board, or the whole workspace with `all`. */
    /**
     * THE CURRENT RUN OF EVERY LINKED CHILD, keyed by session id (OV-4, 2026-12-09).
     *
     * The panel used to have no run to show: it drew the TASK's own updatedAt, which says when
     * the row last changed - the owner read it as "6 hours" of work that had just started. A
     * child's `startedAt` is written when the session LINKED to this task, so a reused role
     * session carries the start of THIS run; `sessionStartedAt` carries when the session itself
     * was created (OV-4 follow-up, 2026-12-10), because those are two different ages.
     *
     * `working` is a child the runtime reports running now; `waiting` is a child that ended on a
     * task in review, the owner's «ждёт приёмки». Only those two states are reported: a task
     * whose child is idle and that is not in review has no run to draw, and the panel falls back
     * to its updated time.
     */
    runs(cwd) {
      const runs = {}
      for (const task of readBoard(pathFor(cwd)).tasks) {
        const live = withLiveChildren(task)
        const review = displayStatus(task.status) === 'review'
        for (const child of Array.isArray(live.children) ? live.children : []) {
          if (child === null || typeof child !== 'object' || typeof child.sessionId !== 'string' || child.sessionId === '') continue
          const startedAt = typeof child.startedAt === 'string' && child.startedAt !== '' ? child.startedAt : ''
          // BOTH MARKS, AND THEY ARE DIFFERENT FACTS: startedAt is this run on the task (the
          // link), sessionStartedAt is when the session was created. A reused role session
          // makes the two diverge, and a row that showed only the first read as younger than
          // the session the orchestrator reports on (OV-4 follow-up, 2026-12-10). The child row
          // keeps the capture, so the mark survives the runtime dropping the session; the hook
          // refreshes it for a row linked before the capture existed.
          const sessionStartedAt = typeof child.sessionStartedAt === 'string' && child.sessionStartedAt !== ''
            ? child.sessionStartedAt
            : sessionStartedAtOf(child.sessionId)
          const marks = {
            ...(startedAt === '' ? {} : { startedAt }),
            ...(sessionStartedAt === undefined ? {} : { sessionStartedAt }),
          }
          if (child.running === true) {
            runs[child.sessionId] = { state: 'working', task: task.id, ...marks }
            continue
          }
          const endedAt = typeof child.endedAt === 'string' && child.endedAt !== '' ? child.endedAt : ''
          if (review && endedAt !== '') runs[child.sessionId] = { state: 'waiting', task: task.id, ...marks, endedAt }
        }
      }
      return { ok: true, runs }
    },
    list(cwd, options = {}) {
      sweepOnLoad(cwd)
      const chatId = typeof options?.chatId === 'string' ? options.chatId : ''
      const all = options?.all === true
      return readBoard(pathFor(cwd)).tasks
        .filter((task) => all || chatId === '' || chatOf(task) === chatId)
        .map(summary)
    },
    /**
     * Wait for the load-time restore of this workspace, starting the load pass if this process
     * has not loaded the board yet. The panel's first action after a lost board must find the
     * row the journal still holds instead of `not_found`, so the `/taskboard` command awaits
     * this before it applies its operation; a read-only caller may keep the synchronous read
     * and see the restored rows on its next poll.
     */
    async whenRestored(cwd) {
      try {
        sweepOnLoad(cwd)
        const pending = restoredPaths.get(pathFor(cwd))
        if (pending !== undefined) await pending
      } catch (error) {
        logger?.warn?.(`taskboard: waiting for the journal restore failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    },
    /** Persistent specialists for one workspace, with stale/orphan flags. */
    /**
     * The roster, optionally for one chat.
     *
     * A specialist session belongs to the chat that started it (`chatSessionId`), so a caller
     * that is about to continue a role must read only its own chat's rows: another chat's
     * sleeping child is unreachable (the subagent runtime delivers to direct children only).
     * Omitting `chatId` keeps the whole-board read the panel and the catalog use.
     */
    agents(cwd, chatId) {
      sweepOnLoad(cwd)
      const rows = annotateAgents(readBoard(pathFor(cwd)), staleAfterMs)
      if (typeof chatId !== 'string' || chatId === '') return rows
      return rows.filter((agent) => (typeof agent.chatSessionId === 'string' ? agent.chatSessionId : '') === chatId)
    },
    /**
     * Find one persistent specialist by role (case-insensitive), scoped to a chat when given.
     *
     * With a `chatId`, only a row that records THAT chat matches: a workspace-global lookup
     * used to hand a new chat another chat's sleeping child as a reuse target, and the row's
     * preset then refused the new chat's own composition.
     */
    findAgent(cwd, role, chatId) {
      const wanted = typeof role === 'string' ? role.trim().toLowerCase() : ''
      if (wanted === '') return undefined
      // THE DELEGATION IS A LOAD TOO. A delegation can be the first read of a board in a fresh
      // process, and the row it reads decides reuse: without the sweep a dead child's row still
      // reads busy and the delegator is told to wait for a session that will never speak again.
      // The sweep is once per process and path, so this costs one write at most.
      sweepOnLoad(cwd)
      const rows = annotateAgents(readBoard(pathFor(cwd)), staleAfterMs)
      const scoped = typeof chatId === 'string' && chatId !== ''
      return rows.find((agent) => agent.role.trim().toLowerCase() === wanted
        && (!scoped || (typeof agent.chatSessionId === 'string' ? agent.chatSessionId : '') === chatId))
    },
    /** Create or update a persistent specialist role and its child session. */
    registerAgent(cwd, input) {
      const role = typeof input?.role === 'string' ? input.role.trim().slice(0, 80) : ''
      const sessionId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      if (role === '' || sessionId === '') return { ok: false, code: 'invalid_agent' }
      const label = typeof input?.label === 'string' && input.label !== '' ? input.label.slice(0, 200) : role
      const chatSessionId = typeof input?.chatSessionId === 'string' && input.chatSessionId !== '' ? input.chatSessionId : ''
      // The preset the child was actually started with. Reuse is only safe against the same
      // tool set, so the row records it; a row from before presets has no value and is
      // treated as a mismatch by the delegator rather than assumed compatible.
      const preset = typeof input?.preset === 'string' && input.preset !== '' ? input.preset.slice(0, 80) : ''
      const force = input?.force === true
      return mutate(cwd, (board) => {
        const agents = Array.isArray(board.agents) ? board.agents : []
        // ONE ROW PER (NAME, CHAT). A specialist session is a direct child of the chat that
        // started it, so the chat is part of a role's identity, not a property of it: the same
        // name in chat B is a DIFFERENT specialist with its own session, its own preset and its
        // own history. Matching by label alone made the second chat collide with the first -
        // `preset_conflict` for a composition the first chat had chosen, or a repointed row
        // that made the first chat's child unreachable. A caller that passes no chat (older
        // tooling) keeps the old whole-board match.
        const sameChat = (agent) => (typeof agent.chatSessionId === 'string' ? agent.chatSessionId : '') === chatSessionId
        const existing = chatSessionId === ''
          ? agents.find((agent) => normalizeAgentRole(agent.role) === normalizeAgentRole(role))
          : agents.find((agent) => normalizeAgentRole(agent.role) === normalizeAgentRole(role) && sameChat(agent))
        const time = now()
        // A ROLE LABEL OWNS ONE TOOL SET - WITHIN ONE CHAT. Reusing the label with another
        // preset used to overwrite the recorded composition in place, so `AUDIT [reviewer]`
        // became `AUDIT [critic]` between two delegations and the catalog showed one role where
        // two specialties had been used - measured in ~/tasks/autolabel_pipeline (2026-11-11,
        // revision 1906): a reviewer row and a critic row collapsed into `AUDIT [critic]`.
        // The ledger keeps ONE row per label per chat and refuses the switch inside it;
        // splitting the label (REVIEWER / CRITIC, or a genuinely new name) is the caller's
        // decision, and `force` is the recorded exception for correcting a row that was wrong.
        // Another chat's row for the same label never blocks this chat: that row is history
        // here, and its preset is that chat's choice.
        const recorded = typeof existing?.preset === 'string' ? existing.preset.trim() : ''
        if (existing !== undefined && recorded !== '' && preset !== '' && recorded !== preset && !force) {
          return { value: { ok: false, code: 'preset_conflict', role: existing.role, recorded, requested: preset } }
        }
        if (existing === undefined) {
          agents.push({
            role,
            label,
            sessionId,
            status: 'active',
            taskCount: 1,
            lastTaskId: input?.taskId ?? null,
            currentTaskId: input?.taskId ?? null,
            generation: 1,
            history: [],
            ...(preset === '' ? {} : { preset }),
            ...(chatSessionId === '' ? {} : { chatSessionId }),
            createdAt: time,
            updatedAt: time,
          })
        } else {
          // A role is durable, the agent behind it is not: a fresh child (another chat, or the
          // same chat after a busy session) is a NEW session, and this row - the row of ITS
          // chat - is repointed. Keeping the superseded ids in the history array is what makes
          // that visible; silently overwriting the field is how the ledger used to claim a
          // persistence the subagent runtime refuses.
          if (existing.sessionId !== sessionId) {
            const history = Array.isArray(existing.history) ? existing.history : []
            existing.history = [
              ...history,
              {
                sessionId: existing.sessionId,
                chatSessionId: typeof existing.chatSessionId === 'string' ? existing.chatSessionId : null,
                replacedAt: time,
              },
            ].slice(-8)
            existing.generation = (Number.isSafeInteger(existing.generation) ? existing.generation : 1) + 1
          }
          existing.label = label
          existing.sessionId = sessionId
          if (preset !== '') {
            // A row from before presets has no composition to switch away from: adopting one
            // the caller passed explicitly is the upgrade, and it is written down so a reader
            // can tell an adopted role from one that was born with its tool set.
            if (recorded === '') {
              const history = Array.isArray(existing.history) ? existing.history : []
              existing.history = [...history, { preset, adoptedAt: time, from: null }].slice(-8)
            } else if (recorded !== preset && force) {
              const history = Array.isArray(existing.history) ? existing.history : []
              existing.history = [...history, { preset, replacedPreset: recorded, replacedAt: time, forced: true }].slice(-8)
            }
            existing.preset = preset
          }
          if (chatSessionId !== '') existing.chatSessionId = chatSessionId
          existing.status = 'active'
          existing.updatedAt = time
          if (typeof input?.taskId === 'string' && input.taskId !== '' && input.taskId !== existing.lastTaskId) {
            existing.lastTaskId = input.taskId
            existing.taskCount = Number.isSafeInteger(existing.taskCount) ? existing.taskCount + 1 : 1
          }
        }
        board.agents = agents
        return { changed: true, value: { ok: true, agent: agents.find((agent) => normalizeAgentRole(agent.role) === normalizeAgentRole(role)) } }
      })
    },
    /** Update one specialist by session id. */
    touchAgent(cwd, input) {
      const sessionId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      if (sessionId === '') return { ok: false, code: 'invalid_agent' }
      return mutate(cwd, (board) => {
        const agent = (board.agents ?? []).find((entry) => entry.sessionId === sessionId)
        if (agent === undefined) return { value: { ok: false, code: 'not_found' } }
        if (typeof input.status === 'string') agent.status = input.status
        if (typeof input?.taskId === 'string' && input.taskId !== '' && input.taskId !== agent.lastTaskId) {
          agent.lastTaskId = input.taskId
          agent.taskCount = Number.isSafeInteger(agent.taskCount) ? agent.taskCount + 1 : 1
        }
        agent.updatedAt = now()
        return { changed: true, value: { ok: true, agent } }
      })
    },
    /** One full task, or undefined. */
    get(cwd, id) {
      sweepOnLoad(cwd)
      const task = readBoard(pathFor(cwd)).tasks.find((entry) => entry.id === id)
      return task === undefined ? undefined : withLiveChildren(task)
    },
    /** Create a task; returns the full record, or a named refusal. */
    create(cwd, input, actor = 'orchestrator') {
      const title = typeof input?.title === 'string' ? input.title.trim() : ''
      if (title === '') throw new Error('taskboard: a task needs a non-empty title')
      // P2.1: a review batch names 2-8 tasks that must exist on this board.
      const batch = reviewedTaskIdsOf(input?.reviewedTaskIds)
      const batchProblem = batchRefusal(batch)
      if (batchProblem !== null) return { ok: false, code: batchProblem }
      if (batch !== null && batch.length > 0) {
        const known = new Map((readBoard(pathFor(cwd)).tasks ?? []).map((entry) => [entry.id, entry]))
        const missing = batch.filter((id) => !known.has(id))
        if (missing.length > 0) return { ok: false, code: 'review_batch_unknown', missing }
      }
      // NO ROLE-LESS TASK. A task belongs to a specialist role (which carries the preset
      // its child runs with) or it is explicitly inline work the owner does itself. The
      // refusal is here rather than in the panel because `delegate_task`, `task_create`
      // and the UI all reach this one function.
      const role = typeof input?.role === 'string' ? input.role.trim().slice(0, 80) : ''
      const inline = role === '' && input?.inline === true
      if (role === '' && !inline) return { ok: false, code: 'needs_role_or_inline' }
      // THE REQUIREMENT GATE (FR10). A task implements a REQ or is an explicitly justified
      // chore; with a project-state core mounted there is no third option. A composition
      // without the core keeps the old behaviour (proof scripts exercise that path directly).
      const reqId = typeof input?.reqId === 'string' ? input.reqId.trim() : ''
      // FR15: a task is the unit of acceptance and may cover SEVERAL requirements; `reqIds`
      // is the batch, `reqId` the first one for the single-requirement callers and the mirror.
      const reqIds = [...new Set([...(Array.isArray(input?.reqIds) ? input.reqIds.map((id) => String(id).trim()) : []), ...(reqId === '' ? [] : [reqId])])].filter((id) => id !== '').slice(0, 10)
      const steps = strings(input?.steps).slice(0, 20)
      const chore = input?.chore === true
      const choreReason = typeof input?.choreReason === 'string' ? input.choreReason.trim() : ''
      if (typeof hooks.mirrorActive === 'function' && hooks.mirrorActive() && reqIds.length === 0 && !(chore && choreReason !== '')) {
        if (input?.waiver === undefined) return { ok: false, code: 'req_required', message: 'a task needs reqIds (the REQs it covers) or reqId (one REQ); or chore:true with a non-empty choreReason (side work); or a new requirement with capability and newRequirementWhy through analysis_upsert. Three exits: attach to an existing requirement, record side work with a reason, or justify the new requirement. An explicit waiver {reason, by: "human"} is the last resort.' }
        const waived = waiverRefusal('req_required', input.waiver)
        if (waived !== null) return waived
        if (validWaiver(input?.waiver) && typeof hooks.waive === 'function') hooks.waive(cwd, 'req_required', input.waiver, { title })
      }
      // A TASK IS BORN OPEN. `done` means accepted and `cancelled` means abandoned: neither can
      // be a starting point, and `paused`/`active`/`review` each claim something that has not
      // happened yet. Only `blocked` is a real starting state, and only with its reason.
      const initial = input?.status === undefined ? 'open' : displayStatus(input.status)
      if (!INITIAL_STATUSES.includes(initial)) return { ok: false, code: 'initial_status', status: initial, allowed: INITIAL_STATUSES }
      // The caller may pass the resolved chat, or only the session that asked; the hook
      // walks that session to its root so a child's Task lands on the parent's board.
      const chatId = typeof input?.chatId === 'string' && input.chatId !== ''
        ? input.chatId
        : (typeof input?.parentSessionId === 'string' && input.parentSessionId !== '' && typeof hooks.rootOf === 'function' ? hooks.rootOf(input.parentSessionId) : '')
      const created = mutate(cwd, (board) => {
        const time = now()
        // THE CAP IS ON WORK IN FLIGHT, NOT ON HISTORY. A board that finished 190 tasks and
        // has 5 open ones is not full; it is healthy. Two separate limits, two codes:
        //   board_full      - too much work is open, paused, waiting for review or blocked
        //   board_rows_full - the ledger file is at a row limit the WORKSPACE asked for;
        //                     nothing is ever deleted or rewritten to make room.
        //   maxTasks: 0 is UNLIMITED, so the work-in-flight check is skipped entirely rather
        //   than compared against Infinity: a ledger with 400 actionable rows must accept a
        //   401st. maxRows has NO default: the row guard below fires only when the workspace
        //   named a positive limit, because the shipped 1000-row default refused new work the
        //   owner had asked for.
        // INCIDENTS ARE NOT WORK IN FLIGHT (ARCH-INCIDENT-1): the reserved lane bypasses the
        // work-in-flight cap, but the lane itself is capped below.
        const active = board.tasks.filter((task) => ACTIVE_STATUSES.includes(displayStatus(task?.status)) && classOf(task?.class, 'committed') !== 'incident').length
        if (Number.isFinite(maxTasks) && active >= maxTasks && input?.class !== 'incident') {
          return { value: { ok: false, code: 'board_full', active, cap: maxTasks, message: `${active} of ${maxTasks} tasks can still be acted on; close or cancel what is finished, or raise maxTasks` } }
        }
        if (Number.isFinite(maxRows) && board.tasks.length >= maxRows) {
          return { value: { ok: false, code: 'board_rows_full', rows: board.tasks.length, cap: maxRows, message: `the ledger holds ${board.tasks.length} rows (limit ${maxRows}); the file, not the work, is full - nothing is deleted automatically, so raise maxRows or remove it` } }
        }
        const className = classOf(input?.class)
        const severity = severityOf(input?.severity)
        const classBy = classByOf(input?.classBy)
        const lane = incidentRefusal(board, { className, severity, classBy })
        if (lane !== null) return { value: lane }
        const task = {
          id: taskId(),
          revision: 1,
          title: title.slice(0, 200),
          ...(input?.human === undefined ? {} : { human: input.human }),
          class: className,
          ...(severity === undefined ? {} : { severity }),
          ...(classBy === null ? {} : { classBy }),
          objective: typeof input?.objective === 'string' ? input.objective.slice(0, 4000) : '',
          scope: strings(input?.scope),
          nonScope: strings(input?.nonScope),
          acceptance: acceptance(input?.acceptance),
          status: initial,
          priority: priorityOf(input?.priority),
          ...(role === '' ? {} : { role }),
          // The role IS the owner until a specialist session links: it says who the work
          // belongs to, which is what open -> active requires.
          ...(role === '' ? {} : { owner: { kind: 'agent', label: role } }),
          ...(inline ? { inline: true } : {}),
          ...(role !== '' && typeof input.preset === 'string' && input.preset.trim() !== '' ? { preset: input.preset.trim().slice(0, 80) } : {}),
          // A NEW task always states its links, even when it has none: an absent field is the
          // legacy shape ("scan the library"), and a fresh task must not inherit that ambiguity.
          caseIds: caseIdsOf(input?.caseIds),
          // P2: the contract the task is accepted against. A level with no criteria is a claim
          // nobody can check, and the close refuses it by name (see beforeClose).
          ...(verificationOf(input?.verification) === '' ? {} : { verification: verificationOf(input?.verification) }),
          ...(CHANGE_CLASSES.includes(input?.changeClass) ? { changeClass: input.changeClass } : {}),
          criteria: criteriaOf(input?.criteria),
          ...(batch !== null && batch.length > 0 ? { reviewedTaskIds: batch } : {}),
          ...(strings(input?.constraints).length === 0 ? {} : { constraints: strings(input?.constraints) }),
          ...(typeof input?.reason === 'string' && input.reason.trim() !== '' ? { reason: input.reason.trim().slice(0, 1000) } : {}),
          ...(reqId === '' ? {} : { reqId: reqId.slice(0, 80) }),
          ...(reqIds.length === 0 ? {} : { reqIds: reqIds.map((id) => id.slice(0, 80)) }),
          ...(steps.length === 0 ? {} : { steps }),
          ...(steps.length > 0 && Number.isSafeInteger(input?.stepsDone) ? { stepsDone: Math.max(0, Math.min(steps.length, input.stepsDone)) } : {}),
          ...(chore ? { chore: true } : {}),
          ...(choreReason === '' ? {} : { choreReason: choreReason.slice(0, 1000) }),
          ...(validWaiver(input?.waiver) ? { waiver: { reason: String(input.waiver.reason).slice(0, 1000), by: 'human' } } : {}),
          // THE BASE OF THE CLOSE DIFF. Recorded when the row is created: HEAD at that moment,
          // so later commits (including another agent's) are not attributed to this task.
          ...startBase(cwd),
          ...(chatId === '' ? {} : { chatId }),
          ...(typeof input?.parentSessionId === 'string' && input.parentSessionId !== '' ? { parentSessionId: input.parentSessionId } : {}),
          ...(typeof input?.parentId === 'string' && input.parentId !== '' ? { parentId: input.parentId } : {}),
          dependsOn: strings(input?.dependsOn),
          childSessionIds: [],
          children: [],
          ...(resultOf(input?.result) === undefined ? {} : { result: resultOf(input?.result) }),
          timeline: [],
          createdAt: time,
          updatedAt: time,
        }
        // A row may be created straight into blocked only with the reason it is blocked on.
        if (displayStatus(task.status) === 'blocked' && task.reason === undefined) return { value: { ok: false, code: 'needs_reason' } }
        timeline(task, 'created', actor, `Created: ${task.title}`, {}, timelineLimit)
        board.tasks.push(task)
        return { changed: true, value: task }
      })
      if (created !== undefined && created?.ok !== false) {
        // The create's own record carries the row's verification hash (lib/store.mjs checkOf):
        // no second journal is written for a new change.
        hooks.mirror?.(cwd, created)
      }
      return created
    },
    /** Compare-and-set update; a stale revision returns the current task untouched. */
    update(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const expected = Number.isSafeInteger(input?.expectedRevision) ? input.expectedRevision : null
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const updated = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        if (expected !== null && task.revision !== expected) {
          return { value: { ok: false, code: 'stale', task } }
        }
        const patch = input?.patch !== null && typeof input?.patch === 'object' ? input.patch : input
        if (patch.human !== undefined) task.human = patch.human
        const refusal = transitionRefusal(task, patch, board)
        if (refusal !== null) {
          // dependency_open NAMES THE TASK IT WAITS FOR. A code alone sends the caller
          // hunting the board for a row it was never told about.
          const dependency = refusal === 'dependency_open' ? dependencyRefusal(task, board) : null
          return { value: { ok: false, code: refusal, task, ...(dependency === null ? {} : { waitingOn: dependency.waitingOn, message: dependency.message }) } }
        }
        if (validWaiver(patch.waiver) && typeof hooks.waive === 'function') hooks.waive(cwd, 'steps_incomplete', patch.waiver, { id })
        if (typeof patch.title === 'string' && patch.title.trim() === '') return { value: { ok: false, code: 'empty_title', task } }
        // The status a legacy row MEANS. A patch that names it is not a transition, so the
        // row's bytes are left alone rather than normalized by an unrelated save.
        const current = displayStatus(task.status)
        const target = patch.status === undefined ? undefined : statusOf(patch.status, current)
        const before = JSON.stringify(task)
        if (typeof patch.title === 'string' && patch.title.trim() !== '') task.title = patch.title.trim().slice(0, 200)
        if (typeof patch.objective === 'string') task.objective = patch.objective.slice(0, 4000)
        if (Array.isArray(patch.scope)) task.scope = strings(patch.scope)
        if (Array.isArray(patch.nonScope)) task.nonScope = strings(patch.nonScope)
        if (Array.isArray(patch.acceptance)) task.acceptance = acceptance(patch.acceptance, task.acceptance)
        if (target !== undefined && target !== current) task.status = target
        if (patch.priority !== undefined) task.priority = priorityOf(patch.priority)
        // THE INCIDENT LANE IS THE OWNER'S (ARCH-INCIDENT-1). Only the owner, or an agent
        // carrying the owner's verbatim words, may set class incident or severity; the lane
        // stays at two unclosed incidents and one blocker.
        if (patch.class !== undefined || patch.severity !== undefined || patch.classBy !== undefined) {
          const nextClass = patch.class !== undefined ? classOf(patch.class) : classOf(task.class)
          const nextSeverity = patch.severity !== undefined ? severityOf(patch.severity) : severityOf(task.severity)
          const nextClassBy = patch.classBy !== undefined ? classByOf(patch.classBy) : (classByOf(task.classBy) ?? null)
          const lane = incidentRefusal(board, { className: nextClass, severity: nextSeverity, classBy: nextClassBy }, task.id)
          if (lane !== null) return { value: { ...lane, task } }
          task.class = nextClass
          if (nextSeverity === undefined) delete task.severity
          else task.severity = nextSeverity
          if (nextClassBy === null) delete task.classBy
          else task.classBy = nextClassBy
          if (nextClass !== 'incident') delete task.severity
        }
        // Attaching a delegation to an existing task sets its role: the task was created
        // inline (or without one), and the specialist that takes it defines the specialty.
        // A task carries a role OR is inline, never both.
        if (typeof patch.role === 'string' && patch.role.trim() !== '') {
          task.role = patch.role.trim().slice(0, 80)
          delete task.inline
        }
        // The assignment the human makes in the panel: inline work (no specialist) or a role.
        // A task carries a role OR is inline, never both.
        if (patch.inline === true) {
          task.inline = true
          delete task.role
          delete task.preset
        } else if (patch.inline === false) {
          delete task.inline
        }
        if (typeof patch.preset === 'string' && patch.preset.trim() !== '') task.preset = patch.preset.trim().slice(0, 80)
        // THE ROUTE IS WRITTEN BY THE SESSION FEED, NOT BY A FORM. The caller must SAY it
        // measured (`measured: true`, passed by the orchestrator's `request/header` listener):
        // `task_update` does not copy the key, and the command/batch path forces the flag off,
        // so a model or a hand-built command cannot claim a route the machine never ran. A value
        // that is not a route clears the row back to "not measured" instead of half a route.
        if (patch.route !== undefined && input?.measured === true) {
          const route = routeOf(patch.route)
          if (route === null) delete task.route
          else task.route = route
        }
        // The link between a row and its cases. An empty list is a real value: it says the task
        // owes no case, which is different from a row written before the field existed.
        if (patch.caseIds !== undefined) task.caseIds = caseIdsOf(patch.caseIds)
      if (patch.verification !== undefined) {
        const level = verificationOf(patch.verification)
        if (level === '') delete task.verification
        else task.verification = level
      }
      if (patch.criteria !== undefined) task.criteria = criteriaOf(patch.criteria)
      // THE DECLARED CLASS IS EDITABLE. The close recomputes it; a row that declared the wrong
      // class needs the ordinary update path to repair the declaration, not a new row.
      if (patch.changeClass !== undefined) {
        const next = String(patch.changeClass ?? '').trim()
        if (!CHANGE_CLASSES.includes(next)) return { value: { ok: false, code: 'change_class_invalid', task } }
        task.changeClass = next
      }
      if (patch.reviewedTaskIds !== undefined) {
        const ids = reviewedTaskIdsOf(patch.reviewedTaskIds)
        const problem = batchRefusal(ids, task.id)
        if (problem !== null) return { value: { ok: false, code: problem, task } }
        const missing = ids.filter((entry) => !board.tasks.some((other) => other.id === entry))
        if (missing.length > 0) return { value: { ok: false, code: 'review_batch_unknown', missing, task } }
        if (ids.length === 0) delete task.reviewedTaskIds
        else task.reviewedTaskIds = ids
      }
      // P2.1: the verdict per reviewed task. Every id exactly once; the close of the reviewed rows
      // is the orchestrator's, so this is a REPORT on the review row, not an action.
      if (patch.reviewResults !== undefined) {
        const list = Array.isArray(patch.reviewResults) ? patch.reviewResults : []
        const wanted = Array.isArray(task.reviewedTaskIds) ? task.reviewedTaskIds : []
        const got = list.map((entry) => (entry !== null && typeof entry === 'object' && typeof entry.taskId === 'string' ? entry.taskId.trim() : ''))
        const verdicts = list.map((entry) => (entry !== null && typeof entry === 'object' && (entry.verdict === 'pass' || entry.verdict === 'fail') ? entry.verdict : ''))
        const missing = wanted.filter((id) => !got.includes(id))
        const unknown = got.filter((id) => !wanted.includes(id))
        if (verdicts.includes('') || missing.length > 0 || unknown.length > 0 || got.length !== wanted.length) {
          return { value: { ok: false, code: 'review_results_incomplete', missing, unknown, task } }
        }
        task.reviewResults = list.map((entry) => ({
          taskId: entry.taskId.trim(),
          verdict: entry.verdict,
          findings: strings(entry.findings),
          evidence: strings(entry.evidence),
        }))
      }
      if (patch.constraints !== undefined) {
        const constraints = strings(patch.constraints)
        if (constraints.length === 0) delete task.constraints
        else task.constraints = constraints
      }
        if (typeof patch.reason === 'string') {
          if (patch.reason.trim() === '') delete task.reason
          else task.reason = patch.reason.trim().slice(0, 1000)
        }
        // The requirement reference can be set or cleared after creation; the gate itself is
        // enforced on create, where a task gets its identity.
        if (typeof patch.reqId === 'string') {
          if (patch.reqId.trim() === '') delete task.reqId
          else task.reqId = patch.reqId.trim().slice(0, 80)
        }
        if (Array.isArray(patch.reqIds)) {
          const ids = [...new Set(patch.reqIds.map((id) => String(id).trim()))].filter((id) => id !== '').slice(0, 10)
          if (ids.length === 0) delete task.reqIds
          else task.reqIds = ids
        }
        if (Array.isArray(patch.steps)) {
          const list = strings(patch.steps).slice(0, 20)
          if (list.length === 0) { delete task.steps; delete task.stepsDone }
          else { task.steps = list; if (Number.isSafeInteger(patch.stepsDone)) task.stepsDone = Math.max(0, Math.min(list.length, patch.stepsDone)) }
        } else if (Number.isSafeInteger(patch.stepsDone) && Array.isArray(task.steps)) {
          task.stepsDone = Math.max(0, Math.min(task.steps.length, patch.stepsDone))
        }
        if (patch.chore === true) task.chore = true
        if (patch.choreReason !== undefined) {
          if (String(patch.choreReason).trim() === '') delete task.choreReason
          else task.choreReason = String(patch.choreReason).trim().slice(0, 1000)
        }
        // The reason describes why the task is blocked; leaving blocked clears it, and the
        // timeline keeps what it said.
        if (target !== undefined && target !== 'blocked' && current === 'blocked') delete task.reason
        if (patch.owner === null) delete task.owner
        else if (patch.owner !== undefined && typeof patch.owner === 'object') {
          task.owner = {
            kind: patch.owner.kind === 'human' ? 'human' : 'agent',
            label: typeof patch.owner.label === 'string' && patch.owner.label !== '' ? patch.owner.label.slice(0, 200) : 'agent',
            ...(typeof patch.owner.sessionId === 'string' ? { sessionId: patch.owner.sessionId } : {}),
          }
        }
        if (patch.result !== undefined) {
          const result = resultOf(patch.result, task.result)
          if (result === undefined) delete task.result
          else task.result = result
        }
        if (Array.isArray(patch.dependsOn)) task.dependsOn = strings(patch.dependsOn)
        if (JSON.stringify(task) === before) return { value: { ok: true, task } }
        task.revision += 1
        task.updatedAt = now()
        const editedOrigin = input?.scope === 'workspace' && chatId !== '' && chatOf(task) !== chatId ? ` (from chat ${chatId})` : ''
        timeline(task, 'edited', input?.actor === 'human' ? 'human' : 'orchestrator', 'Task edited' + editedOrigin, {}, timelineLimit)
        return { changed: true, value: { ok: true, task } }
      })
      if (updated !== undefined && updated?.ok !== false) {
        hooks.mirror?.(cwd, updated.task)
      }
      return updated
    },
    /** Append a note without changing the structured fields. */
    note(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const text = typeof input?.text === 'string' ? input.text.trim() : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      if (text === '') return { ok: false, code: 'empty' }
      return mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        task.revision += 1
        task.updatedAt = now()
        const origin = input?.scope === 'workspace' && chatId !== '' && chatOf(task) !== chatId ? `[from chat ${chatId}] ` : ''
        timeline(task, 'note', input?.actor === 'human' ? 'human' : 'orchestrator', (origin + text).slice(0, 1000), {}, timelineLimit)
        // A NOTE CONFIRMS ITSELF, NOT THE WHOLE ROW. The full task (history, baseline, every field)
        // is what task_get is for; answering with it made one note cost 1.8 MB on a long row.
        return {
          changed: true,
          value: { ok: true, id: task.id, revision: task.revision, status: task.status, updatedAt: task.updatedAt, note: text },
        }
      })
    },
    /** Link one child session and move the task active. */
    linkChild(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const childId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      if (childId === '') return { ok: false, code: 'empty' }
      const linked = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        // ONE CHILD SERVES ONE TASK. Linking a session that another task still lists would
        // leave the old task able to interrupt work it no longer owns - the 2026-11-12
        // frame-deletion abort. The link is therefore a LEASE TRANSFER: every other task
        // loses the id, its child row is closed as `moved`, and the move is on its timeline
        // so the old task does not read as "still delegated" with no visible reason.
        // THE OTHER DOOR INTO active. delegate_task creates the row open and starts the child,
        // so a dependency rule that lived only in the status patch would let a delegated task
        // run beside the step it consumes. Refused BEFORE the child id is recorded: a refused
        // link leaves no session on the row.
        const dependency = dependencyRefusal(task, board)
        if (dependency !== null && !['done', 'cancelled', 'paused'].includes(displayStatus(task.status))) {
          return { value: { ok: false, code: dependency.code, task, waitingOn: dependency.waitingOn, message: dependency.message } }
        }
        const movedFrom = []
        for (const other of board.tasks) {
          if (other.id === task.id) continue
          if (!Array.isArray(other.childSessionIds) || !other.childSessionIds.includes(childId)) continue
          other.childSessionIds = other.childSessionIds.filter((value) => value !== childId)
          // The donor no longer owns the child, so it must not keep naming it as the owner
          // either; the label stays, the session address goes.
          if (other.owner !== null && typeof other.owner === 'object' && other.owner.sessionId === childId) {
            const { sessionId: _moved, ...owner } = other.owner
            other.owner = owner
          }
          const otherChildren = Array.isArray(other.children) ? other.children : []
          const moved = otherChildren.find((child) => child.sessionId === childId)
          if (moved !== undefined) Object.assign(moved, { status: 'moved', endedAt: now() })
          other.children = otherChildren
          other.revision += 1
          other.updatedAt = now()
          timeline(other, 'note', 'orchestrator', `Child session ${childId} was handed to task ${task.id}; this task no longer owns it and cannot stop it`, { sessionId: childId }, timelineLimit)
          movedFrom.push(other.id)
        }
        // A ROUTE DESCRIBES ONE CHILD SESSION. A task that now runs a different child has
        // measured nothing about the new one yet; keeping the old model on the row would claim
        // a route nobody ran. Re-linking the SAME session keeps it: that route is still its own.
        if (!task.childSessionIds.includes(childId) && task.route !== undefined) delete task.route
        if (!task.childSessionIds.includes(childId)) task.childSessionIds.push(childId)
        const agent = (board.agents ?? []).find((entry) => entry.sessionId === childId)
        if (agent !== undefined) {
          agent.currentTaskId = task.id
          agent.status = 'active'
          agent.updatedAt = now()
        }
        const label = typeof input?.label === 'string' && input.label !== '' ? input.label.slice(0, 200) : (agent?.label ?? 'child')
        const role = typeof input?.role === 'string' && input.role !== '' ? input.role.slice(0, 200) : (agent?.role ?? label)
        // A linked child IS the assignment. A task created inline stops being inline when a
        // specialist takes it: a task carries a role or is inline, never both.
        if (task.inline === true) delete task.inline
        if (typeof task.role !== 'string' || task.role === '') task.role = role.slice(0, 80)
        if (typeof task.preset !== 'string' && typeof agent?.preset === 'string' && agent.preset !== '') task.preset = agent.preset
        const children = Array.isArray(task.children) ? task.children : []
        const existing = children.find((child) => child.sessionId === childId)
        // THE SESSION'S OWN START IS CAPTURED AT THE LINK, from the runtime header: after the
        // process that held the session is gone the header is no longer reachable here, and the
        // board would lose the only fact that tells a reused session from a fresh one.
        const sessionStartedAt = sessionStartedAtOf(childId)
        if (existing === undefined) children.push({ sessionId: childId, label, role, status: 'active', startedAt: now(), endedAt: null, ...(sessionStartedAt === undefined ? {} : { sessionStartedAt }) })
        // A LINK IS THE START OF A RUN, AND A ROLE SESSION IS REUSED. Keeping the first link's
        // `startedAt` on the second link made the row report the age of the session's FIRST run
        // (the owner read "6 hours" on work that had just begun); the run this row shows starts
        // now (OV-4, 2026-12-09).
        else Object.assign(existing, { label, role, status: 'active', startedAt: now(), endedAt: null, ...(sessionStartedAt === undefined ? {} : { sessionStartedAt }) })
        task.children = children
        task.owner = { kind: 'agent', label, sessionId: childId }
        if (!['done', 'cancelled', 'paused'].includes(displayStatus(task.status))) task.status = 'active'
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'child_started', 'child', `Delegated to ${label}`, { sessionId: childId }, timelineLimit)
        const links = childLinks.get(childId) ?? []
        if (!links.some((entry) => entry.cwd === cwd && entry.id === id)) links.push({ cwd, id })
        childLinks.set(childId, links)
        writeLinks(childLinks)
        const movedFromTasks = movedFrom.map((otherId) => board.tasks.find((entry) => entry.id === otherId)).filter((entry) => entry !== undefined)
        return { changed: true, value: { ok: true, task, movedFrom, movedFromTasks } }
      })
      // THE LINK IS THE FACT THE STATE PANEL NEEDS: without mirroring here, a delegated task
      // reaches the register one update too late and its card cannot open the child session.
      // THE DONOR TASKS ARE MIRRORED TOO: the lease moved the child away from them, and a
      // stale donor row kept offering a session another task owns.
      if (linked !== undefined && linked?.ok === true && linked.task !== undefined) {
        hooks.mirror?.(cwd, linked.task)
        mirrorTasks(cwd, linked.movedFromTasks)
      }
      return linked
    },
    /** A linked child settled: move to review, never straight to done. */
    childEnded(childId, info) {
      const links = childLinks.get(childId) ?? []
      if (links.length === 0) return undefined
      childLinks.delete(childId)
      writeLinks(childLinks)
      let last
      for (const link of links) {
        const result = mutate(link.cwd, (board) => {
          const task = board.tasks.find((entry) => entry.id === link.id)
          if (task === undefined) return { value: undefined }
          const children = Array.isArray(task.children) ? task.children : []
          const child = children.find((entry) => entry.sessionId === childId)
          const sessionStartedAt = sessionStartedAtOf(childId)
          if (child === undefined) children.push({ sessionId: childId, label: task.owner?.label ?? 'child', role: task.owner?.label ?? 'child', status: 'sleeping', startedAt: now(), endedAt: now(), stopReason: info?.stopReason ?? null, ...(sessionStartedAt === undefined ? {} : { sessionStartedAt }) })
          else Object.assign(child, { status: 'sleeping', endedAt: now(), stopReason: info?.stopReason ?? null, ...(child.sessionStartedAt === undefined && sessionStartedAt !== undefined ? { sessionStartedAt } : {}) })
          task.children = children
          const stillRunning = children.some((entry) => entry.status === 'active' || entry.status === 'paused')
          // A child settling is the runtime reporting work finished, not the human claiming
          // acceptance: the task waits in review for the orchestrator (done is close-only).
          // A child that ended in ERROR did not finish its work, so review would be a lie that
          // the orchestrator reads as "ready to accept" - measured in ~/tasks/autolabel_pipeline
          // (2026-11-11): RESEARCH child d864c24f stopped with `error` at 32 s and the task was
          // reported finished. Failure parks the task in `blocked`, which is the state that
          // says somebody must decide, and the stop reason is the reason on the row.
          const nowStatus = displayStatus(task.status)
          const failed = FAILED_STOP_REASONS.includes(String(info?.stopReason ?? '').toLowerCase())
          task.status = ['cancelled', 'paused', 'done'].includes(nowStatus)
            ? task.status
            : stillRunning
              ? 'active'
              : failed
                ? 'blocked'
                : 'review'
          if (!stillRunning && failed && nowStatus !== 'blocked') {
            task.reason = `child ${childId} ended with ${String(info?.stopReason ?? 'error')}`
          }
          const agent = (board.agents ?? []).find((entry) => entry.sessionId === childId)
          if (agent !== undefined) {
            agent.status = 'sleeping'
            // The child is free again. The lease is what the delegator reads to decide
            // "reuse this role session or start a fresh one", so a settled child that kept
            // a lease would force a new session on every later delegation.
            agent.currentTaskId = null
            agent.updatedAt = now()
          }
          task.revision += 1
          task.updatedAt = now()
          const output = Array.isArray(info?.lastAssistantMessage)
            ? info.lastAssistantMessage.filter((block) => block?.type === 'text').map((block) => block.text).join(' ').slice(0, 800)
            : ''
          timeline(task, failed && !stillRunning ? 'child_failed' : 'child_finished', 'child', `${failed && !stillRunning ? 'Child failed' : 'Child settled'} (${info?.stopReason ?? 'unknown'})${output === '' ? '' : `: ${output}`}`, { sessionId: childId }, timelineLimit)
          return { changed: true, value: { ok: true, task } }
        })
        if (result !== undefined) {
          last = result
          if (result?.ok === true) mirrorTasks(link.cwd, [result.task])
        }
      }
      return last
    },
    /**
     * Settle `active` rows the ledger can prove have no running child.
     *
     * Board-level by design: it is not a transition of one task, so it takes no revision and
     * never writes a task whose children are still running (see reconcileTasks). `changed`
     * comes from the result, because the helper bumps the per-task revision, not the board's.
     * A child the runtime proves it no longer holds counts as settled, exactly as the
     * load-time sweep does.
     */
    reconcile(cwd) {
      return reconcileBoard(cwd)
    },
    /** Pause a task and interrupt its linked children; fail closed on interrupt errors. */
    /**
     * A STRUCTURED BREAK (EX-3 / REQ-013). The executor stopped instead of choosing for the
     * owner: the row carries the question, the options and its recommendation, and the status
     * becomes blocked so the projection and the panel read "waits for a decision".
     */
    break(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const planned = breakOf(input)
      if (planned === null) return { ok: false, code: 'break_incomplete', message: 'a break needs a question, at least one option and the executor\'s recommendation' }
      const result = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        if (['done', 'cancelled'].includes(displayStatus(task.status))) return { value: { ok: false, code: 'closed', task } }
        task.break = { ...planned, at: now(), sessionId: typeof input?.parentSessionId === 'string' ? input.parentSessionId : null }
        task.status = 'blocked'
        task.reason = planned.question
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'break', 'executor', 'Waits for the owner: ' + planned.question, { options: planned.options, recommendation: planned.recommendation }, timelineLimit)
        return { changed: true, value: { ok: true, task } }
      })
      if (result?.ok === true) mirrorTasks(cwd, [result.task])
      return result
    },
    pause(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const requestedParent = typeof input?.parentSessionId === 'string' && input.parentSessionId !== '' ? input.parentSessionId : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const paused = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        if (['done', 'cancelled'].includes(displayStatus(task.status))) return { value: { ok: false, code: 'closed', task } }
        const { interrupted, errors, skipped, gone } = interruptChildren(task, requestedParent, board)
        if (errors.length > 0) return { value: { ok: false, code: 'interrupt_failed', task, interrupted, errors } }
        task.checkpoint = checkpointOf(task)
        markChildren(board, task, 'paused', 'paused')
        task.status = 'paused'
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'paused', input?.actor === 'human' ? 'human' : 'orchestrator', `Paused${interrupted.length === 0 ? '' : `; interrupted ${interrupted.length} child session(s)`}; checkpoint at step ${task.checkpoint.step}/${task.checkpoint.total}`, { sessionIds: interrupted }, timelineLimit)
        return { changed: true, value: { ok: true, task, interrupted, errors, skipped, gone } }
      })
      if (paused?.ok === true) mirrorTasks(cwd, [paused.task])
      return paused
    },
    /** Resume tracking a paused task. Child sessions are not auto-prompted. */
    resume(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const resumed = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        if (displayStatus(task.status) !== 'paused') return { value: { ok: false, code: 'not_paused', task } }
        task.status = 'active'
        const children = Array.isArray(task.children) ? task.children : []
        for (const child of children) if (child.status === 'paused') child.status = 'sleeping'
        for (const agent of board.agents ?? []) if (agent.status === 'paused') agent.status = 'sleeping'
        task.children = children
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'resumed', input?.actor === 'human' ? 'human' : 'orchestrator', 'Resumed; linked children must be reopened to continue their turn', {}, timelineLimit)
        return { changed: true, value: { ok: true, task } }
      })
      if (resumed?.ok === true) mirrorTasks(cwd, [resumed.task])
      return resumed
    },
    /**
     * Cancel a task and interrupt its linked children; fail closed.
     *
     * WHY THIS IS A LIFECYCLE ACTION AND NOT A TRANSITION. `update` refuses a move out of
     * `paused` (use_resume) and a cancel of a task that still has children (use_close), so
     * before this method existed a paused task and a child-bearing task could never be
     * abandoned - the table had no door for them. Cancelling MEANS interrupting the children,
     * exactly as pausing does, so the interrupt lives here and the transition table keeps
     * refusing a bare edit into `cancelled`.
     *
     * @returns `{ok, task, interrupted, errors, note}`; a refused interrupt cancels nothing.
     */
    cancel(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const reason = typeof input?.reason === 'string' ? input.reason.trim().slice(0, 1000) : ''
      const cancelled = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        const outcome = cancelOne(board, task, input, reason)
        if (outcome.ok === false) return { value: outcome }
        return {
          changed: outcome.changed === true,
          value: { ok: true, task: outcome.task, interrupted: outcome.interrupted, errors: outcome.errors, ...(Array.isArray(outcome.skipped) && outcome.skipped.length === 0 ? {} : { skipped: outcome.skipped }), note: outcome.note },
        }
      })
      if (cancelled?.ok === true) mirrorTasks(cwd, [cancelled.task])
      return cancelled
    },
    /**
     * Cancel a batch of tasks in one ledger write, interrupting every linked child first.
     *
     * The batch is partial by design: one task that refuses (wrong chat, terminal, a child that
     * will not stop) is reported in its own row and leaves the other rows' cancellations in
     * place. The caller reads the per-task results; a whole batch is never reported as done
     * when one row was refused.
     */
    cancelMany(cwd, input) {
      const ids = batchIds(input)
      if (ids.length === 0) return { ok: false, code: 'invalid', message: 'pass id or ids' }
      if (ids.length > MAX_BATCH) return { ok: false, code: 'batch_too_large', max: MAX_BATCH }
      const reason = typeof input?.reason === 'string' ? input.reason.trim().slice(0, 1000) : ''
      const batch = mutate(cwd, (board) => {
        const items = []
        let changed = false
        for (const id of ids) {
          const task = board.tasks.find((entry) => entry.id === id)
          if (task === undefined) { items.push({ id, ok: false, code: 'not_found' }); continue }
          const outcome = cancelOne(board, task, input, reason)
          if (outcome.ok === false) {
            items.push({ id, ok: false, code: outcome.code, status: outcome.task?.status, revision: outcome.task?.revision, interrupted: outcome.interrupted, errors: outcome.errors })
            continue
          }
          if (outcome.changed === true) changed = true
          items.push({ id, ok: true, status: outcome.task.status, revision: outcome.task.revision, interrupted: outcome.interrupted, errors: outcome.errors, note: outcome.note })
        }
        const failed = items.filter((entry) => entry.ok === false).length
        return { changed, value: { ok: failed === 0, requested: ids.length, cancelled: items.length - failed, failed, results: items } }
      })
      if (batch?.ok === true) mirrorByIds(cwd, batch.results.filter((entry) => entry.ok === true).map((entry) => entry.id))
      return batch
    },
    /** Close a task as done and interrupt its linked children; fail closed. */
    close(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      // P2.1: THE REVIEWER REPORTS, THE ORCHESTRATOR CLOSES. A child that runs one batch review
      // names several tasks; none of them is its to close, or "reviewed" would mean "accepted by
      // the reviewer" and the orchestrator's per-task acceptance would be a formality.
      const child = typeof input?.parentSessionId === 'string' ? input.parentSessionId : ''
      // SHELL AUDIT (P1 residual): a scoped role's shell is NOT sandboxed; when the audit recorded a
      // product change for a session that worked THIS row, the row is not accepted on its own word.
      // The sessions are the row's own: every child it linked, plus the closing session when it is
      // the row's parent. Checking only the closing session let a row closed by the orchestrator
      // walk past a violation its CHILD recorded.
      // ONE READ OF THE BOARD FOR THE WHOLE CLOSE. The shell audit, the batch-review owner and the
      // journal row check ask the same question of the same document, and each used to parse the
      // whole ledger: three reads of a 12.7 MB board (137 ms each) per close. Nothing writes
      // between them - the close's own write is the `mutate` below, which re-reads under the file
      // lock and still checks the revision (CAS), so this snapshot decides only the REFUSALS.
      const boardSnapshot = readBoard(pathFor(cwd))
      // THE SHELL-AUDIT GATE, hashed: it refuses while the file still carries the content the
      // command left, and stops refusing once the file is back (proof-guard-resolution AC-1).
      const shellRow = boardSnapshot.tasks.find((entry) => entry.id === id)
      const shell = shellViolationRefusal(cwd, shellRow, child)
      let shellResolution
      if (shell !== null) {
        if (input?.shellResolution !== undefined && input.shellResolution !== null) {
          const callerSessionId = typeof input?.parentSessionId === 'string' ? input.parentSessionId : ''
          const rowParentSessionId = typeof shellRow?.parentSessionId === 'string' ? shellRow.parentSessionId : ''
          const problem = shellResolutionRefusal(shell.files, input.shellResolution, input.actorPreset, input.actor, callerSessionId, rowParentSessionId)
          if (problem !== null) return problem
          shellResolution = { reason: String(input.shellResolution.reason).trim(), by: String(input.shellResolution.by).trim().toLowerCase(), files: shell.files, at: now() }
        } else {
          return {
            ok: false,
            code: 'product_shell_violation',
            message: `the shell driven by session ${shell.entry.sessionId} left product file(s) that this role may not edit (${shell.files.slice(0, 5).join(', ')}) and the content is still there; revert it to HEAD, or the owner of the area (DOCS for docs/, BACKEND for plugins/) resolves the record with a reason - the row cannot be accepted on the tester's word`,
            files: shell.files,
          }
        }
      }
      if (child !== '' && id !== '') {
        const board = boardSnapshot
        const owner = (board.tasks ?? []).find((task) => Array.isArray(task.reviewedTaskIds)
          && task.reviewedTaskIds.includes(id)
          && Array.isArray(task.childSessionIds)
          && task.childSessionIds.includes(child)
          && task.status !== 'done'
          && task.status !== 'cancelled')
        if (owner !== undefined) {
          return {
            ok: false,
            code: 'reviewed_task_close',
            message: `task ${id} is reviewed in batch ${owner.id}; a reviewer reports a verdict per task, and the orchestrator closes each reviewed task itself`,
          }
        }
      }
      // THE CASE GATE. An optional consumer: a workspace without the test-cases row keeps the
      // legacy close. A linked AUTOMATED case that is not verified stops the acceptance, and the
      // refusal names it, so a red case cannot be closed away.
      // THE JOURNAL, WHEN THE BOARD HAS ONE. A row the journal has seen must still be the row it
      // saw. The verification record is the change event itself (lib/store.mjs): every legitimate
      // write - child completion, link, note, pause, owner status - carries its row's hash and the
      // chain, so a row a child completion changed is not mistaken for a hand edit. A row with no
      // record in the change journal falls back to the legacy row journal, and a row with neither
      // is legacy and closes normally. A damaged complete record or a broken chain refuses.
      // INSIDE AN OPEN FRAME the journal on disk is one batch behind by design: the row this frame
      // changed gets its record when the outermost frame closes, so it is accepted on that pending
      // record while every other row is still compared with the journal (observed 2026-11-27:
      // update then close in one batch was refused while the same two calls one by one succeeded).
      const boardPath = pathFor(cwd)
      const journalStore = storeFor(boardPath)
      const journalState = journalStore.load()
      const insideFrame = openFrame !== null && openFrame.path === boardPath
      let journalRow
      if (insideFrame) {
        journalRow = openFrame.tracker.view.tasks.find((entry) => entry.id === id)
      } else {
        journalRow = boardSnapshot.tasks.find((entry) => entry.id === id)
      }
      if (journalRow !== undefined) {
        const frameOwnsRow = insideFrame && openFrame.tracker.changedIds().has(id)
        const refusal = closeRowRefusal(cwd, boardPath, journalRow, frameOwnsRow)
        if (refusal !== null) return { ok: false, code: 'TASK_JOURNAL_MISMATCH', message: refusal }
      }
      // THE CASE GATE IS closeOne's, NOT THIS DOOR'S: it is one of several findings the close
      // returns together, and a gate answered here would hide the class and the run behind it.
      const closed = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        // A batch review closes with a verdict for EVERY task it names: a review of three tasks
        // that reports two verdicts is not a review, it is a partial pass dressed as one.
        if (Array.isArray(task.reviewedTaskIds) && task.reviewedTaskIds.length > 0) {
          const reported = Array.isArray(task.reviewResults) ? task.reviewResults.map((entry) => entry?.taskId) : []
          const missing = task.reviewedTaskIds.filter((id) => !reported.includes(id))
          if (missing.length > 0) {
            return { value: { ok: false, code: 'review_results_missing', missing, task } }
          }
        }
        const outcome = closeOne(cwd, board, task, shellResolution === undefined ? input : { ...input, shellResolution }, input?.result)
        if (outcome.ok === false) return { value: outcome }
        return {
          changed: outcome.changed === true,
          value: {
            ok: true,
            task: outcome.task,
            interrupted: outcome.interrupted,
            errors: outcome.errors,
            ...(Array.isArray(outcome.skipped) && outcome.skipped.length === 0 ? {} : { skipped: outcome.skipped }),
            ...(Array.isArray(outcome.gone) && outcome.gone.length === 0 ? {} : { gone: outcome.gone }),
            ...(outcome.note === undefined ? {} : { note: outcome.note }),
            ...(outcome.resultRecorded === true ? { resultRecorded: true } : {}),
          },
        }
      })
      if (closed?.ok === true) {
        // THE RECORD IS REMOVED WITH THE ROW, NOT BEFORE IT. A refused close leaves the guard
        // record open; only the accepted close marks it resolved, with the reason the caller gave.
        // ONLY `root` REMOVES THE RECORD. The area owner's resolution signs off THIS row and
        // leaves the record for the row's other rows (the existing row-scoped rule); the parent
        // session is the one saying the record itself is false or stale, so it is the one that
        // marks it resolved, with its reason, and the other rows of that session stop refusing.
        if (shellResolution !== undefined && shell !== null && shellResolution.by === 'root') {
          resolveShellRecord(cwd, { sessionId: shell.entry.sessionId, files: shell.files, by: shellResolution.by, reason: shellResolution.reason })
        }
        mirrorTasks(cwd, [closed.task])
      }
      return closed
    },
    /**
     * THE OWNER'S OWN STATUS CHANGE (`/taskboard` op `owner-status`).
     *
     * The lifecycle above is a rule for the AGENT, and the owner asked to be able to overrule it
     * from the Project state panel. So this door takes any status and skips `transitionRefusal`
     * entirely: `open -> done` and `open -> review` are allowed here and refused to a tool call.
     * It is reachable only from a command (a human submit or the panel), never from a model tool,
     * and every write leaves two trails:
     *   - the task's own timeline: kind `status`, actor `human`, `open -> done` and the reason;
     *   - the state journal: a `waiver` event with code `owner_status_override`, the statuses
     *     before/after, the reason, the board id and the TASK id (the mirror runs first so the
     *     TASK id exists when the event is written).
     * A terminal or held target (`done`, `cancelled`, `paused`) stops the linked children through
     * the same lease-aware interrupt as close/cancel; a child that will not stop fails the whole
     * change, so history cannot land above running work. The compare-and-set is the command
     * path's, not this method's: `applyOp` refuses without `expectedRevision` and reports `stale`.
     *
     * @param cwd - workspace root.
     * @param input - `{ id, status, reason?, chatId?, parentSessionId?, actor? }`.
     * @returns `{ ok, task, from, to, interrupted?, errors?, unchanged? }` or a named refusal.
     */
    async setStatusOwner(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const wanted = typeof input?.status === 'string' ? input.status.trim() : ''
      if (id === '') return { ok: false, code: 'invalid', message: 'owner-status needs the board task id' }
      if (!STATUSES.includes(wanted)) return { ok: false, code: 'status_invalid', message: `status "${wanted}" is not one of ${STATUSES.join(', ')}` }
      const reason = typeof input?.reason === 'string' ? input.reason.trim().slice(0, 1000) : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const outcome = mutate(cwd, (board) => {
        const task = board.tasks.find((entry) => entry.id === id)
        if (task === undefined) return { value: { ok: false, code: 'not_found' } }
        if (!writable(task, chatId, input?.actor, input?.scope)) return otherChat(task)
        const from = displayStatus(task.status)
        if (from === wanted) return { value: { ok: true, unchanged: true, task, from, to: wanted, interrupted: [], errors: [] } }
        // No work may outlive a status that says "nothing is running here".
        const held = wanted === 'done' || wanted === 'cancelled' || wanted === 'paused'
        const stop = held ? interruptChildren(task, input?.parentSessionId, board) : { interrupted: [], errors: [], skipped: [], gone: [] }
        if (stop.errors.length > 0) return { value: { ok: false, code: 'interrupt_failed', task, interrupted: stop.interrupted, errors: stop.errors } }
        if (held) markChildren(board, task, 'sleeping', 'sleeping')
        task.status = wanted
        // The blocked reason belongs to blocked: leaving it behind would let a done row read as
        // waiting on something, and a non-blocked row has nothing to explain.
        if (wanted === 'blocked') task.reason = reason
        else delete task.reason
        task.revision += 1
        task.updatedAt = now()
        timeline(task, 'status', 'human', `Owner set the status ${from} -> ${wanted}${reason === '' ? '' : `: ${reason}`}`, { from, to: wanted, ...(reason === '' ? {} : { reason }) }, timelineLimit)
        return { changed: true, value: { ok: true, task, from, to: wanted, interrupted: stop.interrupted, errors: stop.errors, ...(Array.isArray(stop.skipped) && stop.skipped.length === 0 ? {} : { skipped: stop.skipped }), ...(Array.isArray(stop.gone) && stop.gone.length === 0 ? {} : { gone: stop.gone }) } }
      })
      if (outcome === undefined || outcome.ok === false) return outcome ?? { ok: false, code: 'write_failed', message: 'the board write did not report a result' }
      if (outcome.unchanged === true) return outcome
      // MIRROR FIRST: the journal event names the TASK id, and the projections must agree with
      // the board before the command reports success.
      let mirrored
      try {
        const pending = hooks.mirror?.(cwd, outcome.task)
        mirrored = pending !== undefined && typeof pending.then === 'function' ? await pending : pending
      } catch (error) {
        logger?.warn?.(`taskboard: owner status mirrored nothing: ${error instanceof Error ? error.message : String(error)}`)
      }
      if (typeof hooks.recordOwnerStatus === 'function') {
        try {
          await hooks.recordOwnerStatus(cwd, {
            from: outcome.from,
            to: outcome.to,
            reason,
            boardId: outcome.task.id,
            ...(typeof mirrored?.taskId === 'string' ? { taskId: mirrored.taskId } : {}),
          })
        } catch (error) {
          logger?.warn?.(`taskboard: owner status journal failed: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
      return outcome
    },
    /**
     * Accept a batch of review tasks in one ledger write, filling missing results from the
     * supplied shared or per-task result.
     *
     * The batch is partial by design: a row still missing a summary/evidence, a row that is not
     * in review, or a row whose child will not stop is reported in its own entry and leaves the
     * other rows' acceptances in place. It is never reported as a whole-batch success when one
     * row was refused.
     */
    closeMany(cwd, input) {
      const ids = batchIds(input)
      if (ids.length === 0) return { ok: false, code: 'invalid', message: 'pass id or ids' }
      if (ids.length > MAX_BATCH) return { ok: false, code: 'batch_too_large', max: MAX_BATCH }
      const perTask = perTaskResults(input)
      // The guard records to mark resolved AFTER the accepted rows are written: a refused row
      // must not lose its record, and the record write must not run inside the board lock.
      const shellResolutions = []
      const batch = mutate(cwd, (board) => {
        const items = []
        let changed = false
        for (const id of ids) {
          const task = board.tasks.find((entry) => entry.id === id)
          if (task === undefined) { items.push({ id, ok: false, code: 'not_found' }); continue }
          // THE JOURNAL GATE IS NOT close()'s ALONE. This batch closes through closeOne inside one
          // frame; without this check a hand-edited row (or a damaged record) was closed here while
          // the single close refused it.
          const frameOwnsRow = openFrame !== null && openFrame.path === pathFor(cwd) && openFrame.tracker.changedIds().has(id)
          const refusal = closeRowRefusal(cwd, pathFor(cwd), task, frameOwnsRow)
          if (refusal !== null) { items.push({ id, ok: false, code: 'TASK_JOURNAL_MISMATCH', message: refusal }); continue }
          // THE SHELL-AUDIT GATE IS NOT close()'s ALONE: this batch closes through closeOne inside
          // one frame, so a surviving product edit must refuse here too.
          const shell = shellViolationRefusal(cwd, task, typeof input?.parentSessionId === 'string' ? input.parentSessionId : '')
          let rowShellResolution
          if (shell !== null) {
            if (input?.shellResolution !== undefined && input.shellResolution !== null) {
              const callerSessionId = typeof input?.parentSessionId === 'string' ? input.parentSessionId : ''
              const rowParentSessionId = typeof task?.parentSessionId === 'string' ? task.parentSessionId : ''
              const problem = shellResolutionRefusal(shell.files, input.shellResolution, input.actorPreset, input.actor, callerSessionId, rowParentSessionId)
              if (problem !== null) {
                items.push({ id, ok: false, code: problem.code, message: problem.message, files: shell.files })
                continue
              }
              rowShellResolution = { reason: String(input.shellResolution.reason).trim(), by: String(input.shellResolution.by).trim().toLowerCase(), files: shell.files, at: now() }
            } else {
              items.push({ id, ok: false, code: 'product_shell_violation', files: shell.files, message: `the shell driven by session ${shell.entry.sessionId} left product file(s) that this role may not edit (${shell.files.slice(0, 5).join(', ')}) and the content is still there` })
              continue
            }
          }
          // THE CASE GATE IS closeOne's HERE TOO: the row's gate is one finding among the class,
          // the run and the result, and all of them come back in the row's own answer.
          const outcome = closeOne(cwd, board, task, rowShellResolution === undefined ? input : { ...input, shellResolution: rowShellResolution }, perTask.has(id) ? perTask.get(id) : input?.result)
          if (outcome.ok === false) {
            const { task: refused, ...refusal } = outcome
            items.push({ id, ...refusal, status: refused?.status, revision: refused?.revision })
            continue
          }
          if (rowShellResolution !== undefined && rowShellResolution.by === 'root' && shell !== null) shellResolutions.push({ sessionId: shell.entry.sessionId, files: shell.files, by: rowShellResolution.by, reason: rowShellResolution.reason })
          if (outcome.changed === true) changed = true
          items.push({
            id,
            ok: true,
            status: outcome.task.status,
            revision: outcome.task.revision,
            interrupted: outcome.interrupted,
            errors: outcome.errors,
            ...(outcome.note === undefined ? {} : { note: outcome.note }),
            ...(outcome.resultRecorded === true ? { resultRecorded: true } : {}),
          })
        }
        const failed = items.filter((entry) => entry.ok === false).length
        return { changed, value: { ok: failed === 0, requested: ids.length, closed: items.length - failed, failed, results: items } }
      })
      for (const record of shellResolutions) resolveShellRecord(cwd, record)
      if (batch?.ok === true) mirrorByIds(cwd, batch.results.filter((entry) => entry.ok === true).map((entry) => entry.id))
      return batch
    },
    /**
     * RESOLVE A FALSE SHELL-AUDIT RECORD.
     *
     * The shell audit sees the COMMAND WINDOW, not the author: a file another process wrote while
     * a role's shell ran is recorded against the role's session, even though the role never wrote
     * it (measured: the orchestrator's edit of docs/adr/BOARD-JOURNAL-AND-SNAPSHOT.md landed in
     * the tester's record). Nothing removed such a record, so the row could never be closed again.
     *
     * The owner of the file's area removes it: DOCS for docs/, BACKEND for plugins/. The reason
     * and who resolved it are written into the record itself, which is the violation ledger
     * (.dsh/proof-guard-violations.json), and a resolved record never refuses. A file that still
     * carries the recorded edit is NOT resolved by this call: it keeps refusing until it is
     * reverted to HEAD (the record's hash no longer matches, proof-guard-resolution AC-1), or the
     * owner decides the edit belongs to another role - which is exactly this call, with a reason.
     *
     * @returns `{ok, resolved, files}` or a refusal code: reason_required, invalid, area_not_owned,
     *   not_found.
     */
    resolveShellViolation(cwd, input) {
      const sessionId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      const reason = typeof input?.reason === 'string' ? input.reason.trim() : ''
      const role = typeof input?.role === 'string' ? input.role.trim().toUpperCase() : ''
      const files = Array.isArray(input?.files) ? input.files.filter((file) => typeof file === 'string' && file !== '') : []
      const ownerOf = (file) => (file.startsWith('docs/') ? 'DOCS' : file.startsWith('plugins/') ? 'BACKEND' : '')
      if (reason === '') return { ok: false, code: 'reason_required', message: 'resolving a shell-audit record needs a reason' }
      if (sessionId === '' || files.length === 0) return { ok: false, code: 'invalid', message: 'pass sessionId and the files to resolve' }
      const foreign = files.filter((file) => ownerOf(file) !== role)
      if (foreign.length > 0 || (role !== 'DOCS' && role !== 'BACKEND')) {
        return {
          ok: false,
          code: 'area_not_owned',
          files: foreign,
          message: 'a shell-audit record is resolved by the owner of the file area: DOCS for docs/, BACKEND for plugins/',
        }
      }
      const path = join(cwd, '.dsh', 'proof-guard-violations.json')
      let records
      try {
        records = JSON.parse(readFileSync(path, 'utf8'))
      } catch {
        return { ok: false, code: 'not_found', message: 'no shell-audit record file' }
      }
      if (!Array.isArray(records)) return { ok: false, code: 'not_found', message: 'the shell-audit record file is not a list' }
      const at = now()
      let resolved = 0
      for (const entry of records) {
        if (entry === null || typeof entry !== 'object' || entry.sessionId !== sessionId) continue
        if (entry.resolved !== undefined && entry.resolved !== null) continue
        const overlap = (Array.isArray(entry.files) ? entry.files : []).filter((file) => files.includes(file))
        if (overlap.length === 0) continue
        entry.resolved = { at, by: role, reason: reason.slice(0, 500), files: overlap }
        resolved += 1
      }
      if (resolved === 0) return { ok: false, code: 'not_found', message: 'no open record for that session names those files' }
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, JSON.stringify(records, null, 2) + '\n')
      return { ok: true, resolved, files }
    },

    /**
     * Force-stop linked children without changing a task's lifecycle.
     *
     * This is the explicit stop primitive the orchestrator and the human panel both use: it
     * takes a task id (all its linked children) or one session id, interrupts each through the
     * subagent runtime, records why on every task that links one of them, and leaves the task
     * status to the runtime's settle event. A child that has already settled is an accepted
     * no-op at the runtime; a child the caller does not own is reported in errors.
     */
    stop(cwd, input) {
      const taskId = typeof input?.id === 'string' ? input.id : ''
      const sessionId = typeof input?.sessionId === 'string' ? input.sessionId : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const reason = typeof input?.reason === 'string' ? input.reason.trim().slice(0, 1000) : ''
      if (taskId === '' && sessionId === '') return { ok: false, code: 'invalid', message: 'pass id or sessionId' }
      const board = readBoard(pathFor(cwd))
      const tasks = []
      const targets = []
      const addTarget = (id) => {
        if (typeof id === 'string' && id !== '' && !targets.includes(id)) targets.push(id)
      }
      if (taskId !== '') {
        const task = board.tasks.find((entry) => entry.id === taskId)
        if (task === undefined) return { ok: false, code: 'not_found' }
        if (!writable(task, chatId, input?.actor, input?.scope)) return { ok: false, code: 'other_chat', chatId: chatOf(task) }
        tasks.push(task)
        for (const childId of Array.isArray(task.childSessionIds) ? task.childSessionIds : []) addTarget(childId)
      }
      if (sessionId !== '') {
        addTarget(sessionId)
        for (const task of board.tasks) {
          // A sessionId-only stop still must not write another chat's timeline. The runtime's
          // ancestor check is the authority for the stop itself; the ledger write is scoped.
          if (!writable(task, chatId, input?.actor, input?.scope)) continue
          if (Array.isArray(task.childSessionIds) && task.childSessionIds.includes(sessionId) && !tasks.includes(task)) tasks.push(task)
        }
      }
      if (targets.length === 0) return { ok: false, code: 'no_child', task: tasks[0] }
      const parentFor = new Map()
      for (const task of tasks) {
        const parent = typeof task.parentSessionId === 'string' && task.parentSessionId !== ''
          ? task.parentSessionId
          : (typeof input?.parentSessionId === 'string' ? input.parentSessionId : '')
        for (const childId of Array.isArray(task.childSessionIds) ? task.childSessionIds : []) {
          if (targets.includes(childId) && !parentFor.has(childId)) parentFor.set(childId, parent)
        }
      }
      const stopped = []
      const errors = []
      for (const childId of targets) {
        const parent = parentFor.get(childId) || (typeof input?.parentSessionId === 'string' ? input.parentSessionId : '')
        if (typeof hooks.interrupt !== 'function') { errors.push(childId + ': subagent service is unavailable'); continue }
        try {
          hooks.interrupt(childId, parent)
          stopped.push(childId)
        } catch (error) {
          errors.push(childId + ': ' + (error instanceof Error ? error.message : String(error)))
        }
      }
      if (tasks.length > 0) {
        mutate(cwd, (current) => {
          let changed = false
          for (const task of tasks) {
            const row = current.tasks.find((entry) => entry.id === task.id)
            if (row === undefined) continue
            row.revision += 1
            row.updatedAt = now()
            const text = 'Stop requested for ' + (stopped.length > 0 ? stopped.join(', ') : 'no live child')
              + (reason === '' ? '' : ': ' + reason)
              + (errors.length === 0 ? '' : '; errors: ' + errors.join('; '))
            timeline(row, 'stop_requested', input?.actor === 'human' ? 'human' : 'orchestrator', text, { sessionIds: stopped }, timelineLimit)
            changed = true
          }
          return { changed, value: { ok: true } }
        })
      }
      return { ok: errors.length === 0, stopped, errors, ...(errors.length === 0 ? {} : { code: 'interrupt_failed' }) }
    },
    /**
     * Remove a task from the ledger; linked child sessions keep running.
     *
     * THE JOURNAL ROW IS CLOSED FIRST. The board is a view of the journal, and the journal has no
     * deletion - a status is its only vocabulary for the end of a task. Removing only the board
     * row would make the next load restore the row as if the work were still open. So the TASK
     * that mirrors this row is written to a terminal status before the row leaves the board: the
     * row's own `done` when it was accepted, `cancelled` when it is dropped. A TASK that is
     * already terminal is not rewritten, and a TASK with no open row is nothing to close. A
     * refused mirror refuses the removal, because removing anyway would resurrect the row.
     */
    async remove(cwd, input) {
      const id = typeof input?.id === 'string' ? input.id : ''
      const chatId = typeof input?.chatId === 'string' ? input.chatId : ''
      const current = readBoard(pathFor(cwd)).tasks.find((entry) => entry?.id === id)
      if (current === undefined) return { ok: false, code: 'not_found' }
      if (!writable(current, chatId, input?.actor, input?.scope)) return { ok: false, code: 'other_chat', chatId: chatOf(current) }
      if (typeof hooks.journalTasks === 'function' && typeof hooks.mirror === 'function') {
        let open = []
        try {
          open = await hooks.journalTasks(cwd)
        } catch (error) {
          // The journal decides whether a TASK is still open; when it cannot be read the removal
          // cannot prove the row is closed, so the failure is reported rather than hidden.
          logger?.warn?.(`taskboard: could not read the project journal before removing ${id}: ${error instanceof Error ? error.message : String(error)}`)
          open = []
        }
        const register = (Array.isArray(open) ? open : []).find((row) => row?.boardId === id)
        if (register !== undefined) {
          const closed = { ...current, status: displayStatus(current.status) === 'done' ? 'done' : 'cancelled' }
          const mirrored = await hooks.mirror(cwd, closed)
          if (mirrored !== undefined && mirrored !== null && mirrored.ok === false) {
            return {
              ok: false,
              code: mirrored.code ?? 'mirror_failed',
              message: `the TASK ${String(register.id ?? '')} could not be closed in the project journal; the task is not removed`,
              task: current,
            }
          }
        }
      }
      return mutate(cwd, (board) => {
        const index = board.tasks.findIndex((entry) => entry.id === id)
        if (index === -1) return { value: { ok: false, code: 'not_found' } }
        if (!writable(board.tasks[index], chatId, input?.actor, input?.scope)) return otherChat(board.tasks[index])
        const [task] = board.tasks.splice(index, 1)
        for (const childId of task.childSessionIds ?? []) {
          const links = (childLinks.get(childId) ?? []).filter((entry) => !(entry.cwd === cwd && entry.id === id))
          if (links.length === 0) childLinks.delete(childId)
          else childLinks.set(childId, links)
        }
        writeLinks(childLinks)
        // A delegation that registered its role but never linked the task leaves an agent
        // row reachable only through lastTaskId - measured 2026-10-30: such a row stayed
        // `active` for four days after its chat died and counted as a running subagent.
        for (const agent of board.agents ?? []) {
          if (agent.lastTaskId !== id) continue
          agent.status = 'sleeping'
          agent.lastTaskId = null
          agent.updatedAt = now()
        }
        return { changed: true, value: { ok: true, removed: true, id, task } }
      })
    },
    /**
     * The one operation shape the UI command uses. `actorSessionId` is the chat the
     * command ran in; it is resolved to the chat id here so every write from the panel
     * is attributed and guarded the same way a tool call is.
     */
    applyOp(cwd, op, actor = 'human', actorSessionId = '') {
      if (op === null || typeof op !== 'object') return { ok: false, code: 'invalid' }
      const kind = op.op
      const chatId = typeof hooks.rootOf === 'function' ? hooks.rootOf(actorSessionId) : actorSessionId
      if (kind === 'create') {
        const created = this.create(cwd, { ...(op.task ?? op), parentSessionId: actorSessionId, chatId }, actor)
        return created?.ok === false ? created : { ok: true, task: created }
      }
      // EVERY COMMAND-PATH WRITE IS A COMPARE-AND-SET. The panel reads a task, edits it and
      // writes it back; without the revision it read, a concurrent edit (another panel, a
      // child settling, the orchestrator) is silently overwritten. A model tool has the
      // revision in its schema; the command has only what the client sends, so the check is
      // here - once, for every mutation - since this is the human/client path.
      if (MUTATING_OPS.includes(kind)) {
        if (!Number.isSafeInteger(op.expectedRevision)) return { ok: false, code: 'needs_revision' }
        const current = this.get(cwd, op.id)
        if (current === undefined) return { ok: false, code: 'not_found' }
        if (current.revision !== op.expectedRevision) return { ok: false, code: 'stale', task: current }
      }
      // THE ROUTE IS A MEASUREMENT, NOT AN OP FIELD. A batch/command op is caller-authored JSON,
      // so the flag that unlocks a route write is forced off here: only the orchestrator's
      // session listener (a direct service call) may claim one.
      if (kind === 'update') return this.update(cwd, { ...op, chatId, actor, measured: false })
      if (kind === 'note') return this.note(cwd, { ...op, chatId, actor })
      if (kind === 'link') return this.linkChild(cwd, { ...op, chatId, actor })
      if (kind === 'pause') return this.pause(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      if (kind === 'resume') return this.resume(cwd, { ...op, chatId, actor })
      if (kind === 'close') return this.close(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      if (kind === 'cancel') return this.cancel(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      // THE OWNER'S DOOR: any status, no lifecycle gate, and a journal event. Reachable from
      // the command only (the Project state panel's status control), never from a model tool.
      if (kind === 'owner-status') return this.setStatusOwner(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      // A forced stop is a timeline action, not a status transition: it takes no revision
      // (it changes no task field) and leaves the status to the runtime's settle event.
      if (kind === 'stop') return this.stop(cwd, { ...op, chatId, parentSessionId: actorSessionId, actor })
      if (kind === 'remove') return this.remove(cwd, { ...op, chatId, actor })
      // A GET FOR AN ABSENT ROW IS A REFUSAL, NOT A SUCCESS WITH NO PAYLOAD. It used to answer
      // `{ok:true}` with the task key dropped by JSON, and every caller then read the missing
      // field as its own problem: the Project state panel blamed a row with "no revision" for a
      // row that is not on the board at all (2026-11-28). The CAS path above already answers
      // `not_found` for the same fact; `get` says the same thing in the same shape.
      if (kind === 'get') {
        const task = this.get(cwd, op.id)
        if (task === undefined) return { ok: false, code: 'not_found', message: `no board row ${String(op.id ?? '')}` }
        return { ok: true, task }
      }
      if (kind === 'list') return { ok: true, tasks: this.list(cwd, { chatId, all: op.all === true }) }
      // The panel's run column: one small read of the children that are working or waiting,
      // instead of the whole board list on every open (OV-4).
      if (kind === 'runs') return this.runs(cwd)
      if (kind === 'agents') return { ok: true, agents: this.agents(cwd) }
      // Board-level, so it takes no revision: it acts only on rows whose own children are all
      // settled, and it is idempotent (a reconciled row is no longer `active`).
      if (kind === 'reconcile') return this.reconcile(cwd)
      return { ok: false, code: 'unknown_op' }
    },
    /**
     * Apply a batch of task operations in the order given, with ONE board read and ONE board
     * write.
     *
     * WHY: one tool call is one agent step, and a step of a long session costs ~400 k prompt
     * tokens and 8-13 s of model time (measured 2026-11-27). Closing five tasks with a note each
     * used to be ten steps. Every operation runs through the same service method the single
     * tool runs (`create`, `update`, `note`, `close`, `cancel`), so the requirement basis, the
     * `dependsOn` order, the refusal reason and the proof-at-close gate are the ones the single
     * tools enforce - not a second copy of them.
     *
     * PARTIAL BY DESIGN: a refused operation is reported in its own row with its code and the
     * operations before it stay applied; nothing is rolled back silently.
     *
     * @returns {{ok: boolean, requested: number, applied: number, failed: number, results: object[]}}
     */
    applyMany(cwd, ops, actor = 'orchestrator', actorSessionId = '') {
      const list = Array.isArray(ops) ? ops : []
      if (list.length === 0) return { ok: false, code: 'invalid', message: 'pass operations: [{op: "close", id: "TASK-1"}, ...]' }
      if (list.length > MAX_BATCH) return { ok: false, code: 'batch_too_large', max: MAX_BATCH, requested: list.length }
      const context = {
        chatId: typeof hooks.rootOf === 'function' && typeof actorSessionId === 'string' && actorSessionId !== ''
          ? hooks.rootOf(actorSessionId)
          : actorSessionId,
        parentSessionId: actorSessionId,
        actor,
      }
      /**
       * The result fields as the SINGLE tools take them: task_close and task_update both fold
       * `resultSummary`/`resultEvidence`/`resultArtifacts`/`resultDecisions`/`resultRisks` into
       * `result`. A batch that passed them flat was refused with `needs_result` on a close and
       * on an update to review, although the single tool accepted the same call.
       */
      const resultFields = (op) => {
        const result = {}
        for (const key of ['summary', 'evidence', 'artifacts', 'decisions', 'risks', 'runs']) {
          const source = 'result' + key.slice(0, 1).toUpperCase() + key.slice(1)
          if (op[source] !== undefined) result[key] = op[source]
        }
        return Object.keys(result).length === 0 ? null : result
      }
      /** One compact row per operation: its outcome, status and revision - never the whole task. */
      const compact = (row, value) => {
        if (value === undefined || value === null) { row.ok = false; row.code = 'failed'; return row }
        if (value.ok === false) {
          row.ok = false
          if (typeof value.code === 'string') row.code = value.code
          if (typeof value.message === 'string' && value.message !== '') row.message = value.message
        } else row.ok = true
        const status = value.status ?? value.task?.status
        if (typeof status === 'string' && status !== '') row.status = status
        const revision = value.revision ?? value.task?.revision
        if (Number.isSafeInteger(revision)) row.revision = revision
        if (value.ok === true && typeof value.id === 'string' && value.id !== '') row.id = value.id
        return row
      }
      const report = mutate(cwd, () => {
        const rows = []
        for (const [index, op] of list.entries()) {
          const kind = typeof op?.op === 'string' ? op.op : ''
          const row = { index, op: kind === '' ? 'unknown' : kind }
          if (typeof op?.id === 'string' && op.id !== '') row.id = op.id
          if (kind === 'create') {
            const created = this.create(cwd, { ...op, ...context }, actor)
            rows.push(compact(row, created))
            if (created !== undefined && created?.ok !== false && typeof created.id === 'string') row.id = created.id
            continue
          }
          if (kind === 'update') {
            // task_update takes the result flat and folds it into `patch.result`; the batch
            // must fold it the same way, or an update to `review` is refused with needs_result.
            const extra = resultFields(op)
            const patch = extra === null ? op.patch : { ...(op.patch ?? {}), result: { ...(op.patch?.result ?? {}), ...extra } }
            rows.push(compact(row, this.update(cwd, { ...op, patch, ...context })))
            continue
          }
          if (kind === 'note') {
            rows.push(compact(row, this.note(cwd, { ...op, ...context })))
            continue
          }
          if (kind === 'close') {
            // The result travels the way the single tool sends it: task_close folds the flat
            // result fields into `result`, and closeOne reads `input.result`.
            const result = resultFields(op)
            const input = result === null ? op : { ...op, result }
            rows.push(compact(row, this.close(cwd, { ...input, ...context })))
            continue
          }
          if (kind === 'cancel') {
            rows.push(compact(row, this.cancel(cwd, { ...op, ...context })))
            continue
          }
          row.ok = false
          row.code = 'unknown_op'
          rows.push(row)
        }
        const failed = rows.filter((row) => row.ok === false).length
        return { value: { ok: failed === 0, requested: list.length, applied: rows.length - failed, failed, results: rows } }
      })
      return report
    },
    /** Register a child without a task (used by the command path). */
    trackChild(childId, cwd, id) {
      const links = childLinks.get(childId) ?? []
      if (!links.some((entry) => entry.cwd === cwd && entry.id === id)) links.push({ cwd, id })
      childLinks.set(childId, links)
      writeLinks(childLinks)
    },
  }
}

/**
 * Register the service, tools and command.
 *
 * @param ctx - Cordis context.
 * @param config - Raw plugin config.
 */
/**
 * PURPOSE
 *   Register the taskboard service and its tools; the board file is the one owner of task rows.
 * INPUTS
 *   ctx - Cordis context; config - file, linksFile, lockWaitMs.
 * OUTPUTS
 *   None; provides the taskboard service.
 * KEYWORDS
 *   taskboard, tasks, rows, service, registration
 */
export function apply(ctx, config = {}) {
  /**
   * The chat a session belongs to: walk `parentSession` up the live agent tree, so a
   * child's tasks land on the parent chat's board - the board the human is reading.
   * The walk stops at the deepest session it can prove: a historical or unloaded parent
   * never invents a root, and depth is bounded by the harness (default 1) anyway.
   */
  const rootOf = (sessionId) => {
    if (typeof sessionId !== 'string' || sessionId === '') return ''
    let id = sessionId
    for (let hop = 0; hop < 8; hop += 1) {
      const parent = ctx.get('agents')?.get(id)?.session?.header?.parentSession
      if (typeof parent !== 'string' || parent === '') break
      id = parent
    }
    return id
  }
  // THE PROJECT STATE CORE IS OPTIONAL. When `ccProjectState` is mounted, every created or
  // updated task is mirrored into `state/task/` (found again by `boardId`), the requirement
  // gate is enforced, and the projections are regenerated. Without the core the taskboard
  // keeps its old behaviour (the proof scripts exercise that path).
  /**
   * VIEW REBUILDS COALESCE.
   *
   * A rebuild regenerates every projection under `state/views/` and hashes each one: 513 ms on
   * the 941-file state of ~/tasks/autolabel_pipeline (2026-11-27), and the plugin ran one after
   * EVERY mirrored task, so ten closes paid ten rebuilds for the same bytes. A task write now
   * marks the workspace dirty and at most ONE rebuild is scheduled per `VIEW_REBUILD_MS`; the
   * timer is unref'd, so it never keeps the process alive. `flushMirror(cwd, {views: true})`
   * (the default, and what the plugin tests drain with) still rebuilds immediately, so a caller
   * that asks for fresh projections gets them; the model tools pass `views: false` because a
   * few seconds of staleness is what the panel's 5 s poll already tolerates.
   */
  const VIEW_REBUILD_MS = 3000
  const viewRebuilds = new Map()
  const rebuildNow = async (core, cwd) => {
    const entry = viewRebuilds.get(cwd)
    if (entry !== undefined) {
      entry.dirty = false
      entry.lastAt = Date.now()
      if (entry.timer !== null) {
        clearTimeout(entry.timer)
        entry.timer = null
      }
    }
    try {
      const state = typeof core.open === 'function' ? core.open(cwd) : core
      if (state !== null && state !== undefined && typeof state.regenerateViews === 'function') await state.regenerateViews()
    } catch (error) {
      ctx.logger?.warn?.(`taskboard: could not regenerate views: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  /**
   * Mark the projections stale; at most one rebuild per window, trailing.
   *
   * @param core - The state core.
   * @param cwd - Workspace root.
   * @param id - The task whose mirror asked for it, for the log line only.
   */
  const scheduleViews = (core, cwd, id) => {
    let entry = viewRebuilds.get(cwd)
    if (entry === undefined) {
      entry = { dirty: false, lastAt: 0, timer: null }
      viewRebuilds.set(cwd, entry)
    }
    entry.dirty = true
    if (entry.timer !== null) return entry.timer
    const wait = Math.max(0, entry.lastAt + VIEW_REBUILD_MS - Date.now())
    if (wait === 0) {
      const run = rebuildNow(core, cwd)
      entry.timer = null
      return run
    }
    entry.timer = setTimeout(() => {
      entry.timer = null
      rebuildNow(core, cwd).catch(() => {})
    }, wait)
    if (typeof entry.timer.unref === 'function') entry.timer.unref()
    ctx.logger?.info?.(`taskboard: views of ${id} rebuild after ${wait} ms`)
    return undefined
  }
  /** Rebuild the projections of one workspace now if a task write left them stale. */
  const flushViews = async (cwd) => {
    const entry = viewRebuilds.get(cwd)
    const core = coreOf()
    if (entry === undefined || entry.dirty !== true || core === undefined || core === null) return
    await rebuildNow(core, cwd)
  }

  const mirrorQueue = new Map()
  const mirrorResults = new Map()
  const coreOf = () => {
    try {
      return ctx.get?.('ccProjectState')
    } catch {
      return undefined
    }
  }
  /**
   * A MIRROR FAILURE IS RETRIED. The register write can fail for a reason that goes away on
   * its own - the state file is being replaced, another process holds its CAS revision, the
   * view regeneration was mid-flight - and the old code answered with one `warn` line, so the
   * board and the register diverged until someone noticed (§4.7 of the review: "the panel
   * shows an old status"). Each attempt waits longer than the last; the failure is reported
   * only after the last one, and `flushMirror` still resolves when the queue drains.
   */
  const MIRROR_ATTEMPTS = 4
  const MIRROR_BACKOFF_MS = 250
  /** Refusals the register makes on PURPOSE: every retry gets the same answer. */
  const PERMANENT_MIRROR_REFUSALS = new Set(['req_required'])
  const delay = (ms) => new Promise((done) => {
    const timer = setTimeout(done, ms)
    if (typeof timer.unref === 'function') timer.unref()
  })
  const mirrorOnce = async (core, cwd, task) => {
    try {
      return await mirrorTask(core, { cwd, task })
    } catch (error) {
      return { ok: false, code: 'mirror_failed', message: error instanceof Error ? error.message : String(error) }
    }
  }
  const scheduleMirror = (cwd, task) => {
    const core = coreOf()
    if (core === undefined || core === null || task === undefined || task === null) return undefined
    const run = async () => {
      let result
      for (let attempt = 1; attempt <= MIRROR_ATTEMPTS; attempt += 1) {
        result = await mirrorOnce(core, cwd, task)
        if (result?.ok !== false) break
        if (PERMANENT_MIRROR_REFUSALS.has(result.code)) break
        if (attempt < MIRROR_ATTEMPTS) await delay(MIRROR_BACKOFF_MS * 2 ** (attempt - 1))
      }
      mirrorResults.set(cwd, result)
      if (result?.ok === false) {
        ctx.logger?.warn?.(`taskboard: TASK mirror for ${task.id} failed after ${MIRROR_ATTEMPTS} attempt(s): ${result.code ?? 'unknown'} ${result.message ?? ''}`.trim())
        return result
      }
      // NOT awaited: the mirror is done, and the projections of a burst of writes rebuild once.
      scheduleViews(core, cwd, task.id)
      return result
    }
    const previous = mirrorQueue.get(cwd) ?? Promise.resolve()
    mirrorQueue.set(cwd, previous.then(run, run))
    return mirrorQueue.get(cwd)
  }

  /**
   * THE STARTUP CHECK OF THE REGISTER. The retry above heals a write that failed; this heals
   * a row that failed while the process was not running (a crash between the board write and
   * the mirror, or a mirror that ran in a process that then died). It compares the board's
   * status with its TASK row by `boardId` and re-mirrors only the rows that disagree, once
   * per process and workspace, on the first board read.
   *
   * @returns `{checked, repaired}`, or `{checked: 0, repaired: 0, skipped}` when the core or
   *   its task listing is unavailable.
   */
  const mirrorCheck = async (cwd) => {
    const core = coreOf()
    if (core === undefined || core === null) return { checked: 0, repaired: 0, skipped: 'no-core' }
    const state = typeof core.open === 'function' ? core.open(cwd) : core
    if (state === null || state === undefined || typeof state.list !== 'function') return { checked: 0, repaired: 0, skipped: 'no-state' }
    let rows = []
    try {
      const listed = await state.list('task')
      rows = Array.isArray(listed?.rows) ? listed.rows : []
    } catch (error) {
      return { checked: 0, repaired: 0, skipped: 'unreadable' }
    }
    const byBoard = new Map()
    for (const row of rows) {
      if (typeof row?.boardId === 'string' && row.boardId !== '') byBoard.set(row.boardId, row)
    }
    let checked = 0
    let repaired = 0
    for (const row of service.list(cwd, { all: true })) {
      const register = byBoard.get(row.id)
      if (register === undefined) continue
      checked += 1
      if (register.status === registerStatus(row.status)) continue
      const task = service.get(cwd, row.id)
      if (task === undefined) continue
      await scheduleMirror(cwd, task)
      repaired += 1
    }
    if (repaired > 0) ctx.logger?.info?.(`taskboard: the startup register check re-mirrored ${repaired} of ${checked} task row(s)`)
    return { checked, repaired }
  }
  /**
   * THE JOURNAL AS A READ-ONLY SOURCE FOR THE BOARD'S LOAD PASS (CT-RESTORE). The board is a view
   * of the journal; when its own file lost the row, the load pass brings the open TASK back.
   * `journalTasks` lists one summary row per TASK - enough to pick the open ones and to skip the
   * closed - and `journalTask` reads the fields the board row needs (the objective body, scope,
   * acceptance, steps, result). A TASK with no `boardId` was never on a board, and a done or
   * cancelled one is closed by its own status: neither is restorable. Nothing here writes.
   */
  const stateOf = (cwd) => {
    const core = coreOf()
    if (core === undefined || core === null) return undefined
    const state = typeof core.open === 'function' ? core.open(cwd) : core
    return state === null || state === undefined ? undefined : state
  }
  const journalTasks = async (cwd) => {
    const state = stateOf(cwd)
    if (state === undefined || typeof state.list !== 'function') return []
    const listed = await state.list('task')
    return Array.isArray(listed?.rows) ? listed.rows : []
  }
  const journalTask = async (cwd, id) => {
    const state = stateOf(cwd)
    if (state === undefined || typeof state.get !== 'function') return null
    try {
      const record = await state.get(id)
      if (record === null || record === undefined || record.ok === false) return null
      const frontmatter = record.frontmatter
      if (frontmatter === null || typeof frontmatter !== 'object') return null
      return { frontmatter, body: typeof record.body === 'string' ? record.body : '' }
    } catch {
      return null
    }
  }
  const service = createService(config, ctx.logger, {
    rootOf,
    /**
     * FR8: the waiver trail. A gate that accepted an explicit waiver writes the code, the
     * reason and the human into the state journal; without a core the waive is a no-op.
     */
    waive(cwd, code, waiver, meta = {}) {
      const core = coreOf()
      if (core === undefined || core === null) return
      const state = typeof core.open === 'function' ? core.open(cwd) : core
      if (state === null || state === undefined || typeof state.journal !== 'function') return
      Promise.resolve(state.journal({ code, reason: String(waiver?.reason ?? ''), by: 'human', ...meta })).catch(() => {})
    },
    /**
     * THE OWNER'S TRAIL. `owner-status` is the one write the lifecycle does not gate, so it is
     * the one write that always leaves a journal record: code, from, to, reason, board id and
     * the TASK id. Awaitable on purpose - the command reports success only after the record is
     * on disk. Without a state core this is a no-op (the board still has its own timeline).
     */
    recordOwnerStatus(cwd, event) {
      const core = coreOf()
      if (core === undefined || core === null) return undefined
      const state = typeof core.open === 'function' ? core.open(cwd) : core
      if (state === null || state === undefined || typeof state.journal !== 'function') return undefined
      return state.journal({ code: 'owner_status_override', by: 'human', ...event })
    },
    /**
     * THE CLASS AT CLOSE comes from the same classifier the delegation used; the optional
     * service keeps the board free of a second list of contract/data paths.
     *
     * WHAT IS MEASURED IS THIS ROW'S WORK, NOT THE WORKTREE. The diff against `baseCommit` is
     * narrowed to files inside the declared scope; when the row recorded a baseline, the files
     * whose bytes differ from it are the only ones the row changed, so an out-of-scope edit of
     * this row still raises the class while a file that was already dirty when the row started
     * (another task's work) is ignored. Without a baseline - a very dirty tree drops it past the
     * cap - only the scope can attribute a file: in-scope changes set the class, anything outside
     * cannot raise it, and the row still cannot claim L0 after changing something. An empty scope
     * is a NAMED outcome (`scope_required`), never a silent L2 read off the whole tree.
     */
    classifyChange(task, cwd) {
      try {
        const provider = ctx.get('changeClass')
        if (provider === undefined || provider === null || typeof provider.classify !== 'function') return undefined
        const base = typeof task?.baseCommit === 'string' ? task.baseCommit : ''
        // No recorded base, or git cannot answer: the claimed scope is the fallback and its
        // source is reported, so the refusal says how it was measured.
        const fromScope = () => ({ class: provider.classify({ scope: task?.scope, files: task?.scope }), source: 'scope', baseCommit: base || null, files: Array.isArray(task?.scope) ? task.scope : [] })
        if (base === '') return fromScope()
        const paths = worktreePaths(cwd, base)
        if (paths === null) return fromScope()
        const baseline = task?.baseline !== null && typeof task?.baseline === 'object' ? task.baseline : null
        // THE FILES THIS ROW CHANGED. With a baseline that is every file whose bytes moved since
        // the row started; without one no file can be attributed beyond the declared scope.
        const changed = baseline === null
          ? null
          : paths.filter((path) => !Object.prototype.hasOwnProperty.call(baseline, path) || hashOfFile(cwd, path) !== baseline[path])
        const own = taskScopePaths(task?.scope)
        if (own.length === 0) {
          // AN EMPTY SCOPE IS A NAMED RESULT, NEVER A WHOLE-TREE L2. A baseline attributes the
          // work, so those files are measured and the missing scope is named; with no baseline
          // nothing can be attributed, and a dirty tree is refused by name instead of being read
          // as if every changed file were this row's (the false L2 this task exists to remove).
          if (changed !== null) {
            return {
              class: changed.length > 0 ? provider.classify({ files: changed }) : 'L0',
              source: 'scope-empty',
              baseCommit: base,
              files: changed,
              ignored: paths.length - changed.length,
            }
          }
          if (paths.length === 0) {
            return { class: 'L0', source: 'scope-empty', baseCommit: base, files: [], ignored: 0 }
          }
          return {
            class: 'L1',
            source: 'scope-empty',
            baseCommit: base,
            files: [],
            ignored: paths.length,
            refusal: {
              ok: false,
              code: 'scope_required',
              message: `task "${task.id}" names no path in its scope and the worktree differs from ${base.slice(0, 12)}; the board will not guess which changed files are the task's. Declare the scope (task_update scope) so the class is measured over the task's own files.`,
            },
          }
        }
        if (changed === null) {
          // ONLY THE SCOPE CAN ATTRIBUTE FILES. The baseline was dropped (the dirty tree was
          // past its cap), so files outside the scope are foreign: they cannot turn this row
          // into L2, but a row that changed anything cannot claim L0 either.
          const scoped = paths.filter((path) => own.some((entry) => pathInScope(path, entry)))
          const measured = scoped.length > 0 ? provider.classify({ files: scoped }) : 'L0'
          const actual = measured === 'L0' && paths.length > scoped.length ? 'L1' : measured
          return { class: actual, source: 'git-base', baseCommit: base, files: scoped, ignored: paths.length - scoped.length }
        }
        // THE BASELINE ATTRIBUTES. In-scope files set the class; a file this row changed OUTSIDE
        // its scope still raises it - writing outside the declared scope is not a lighter change
        // - while files that were already dirty stay out of the measure.
        const scoped = changed.filter((path) => own.some((entry) => pathInScope(path, entry)))
        const outside = changed.filter((path) => !own.some((entry) => pathInScope(path, entry)))
        const scopedClass = scoped.length > 0 ? provider.classify({ files: scoped }) : 'L0'
        const outsideClass = outside.length > 0 ? provider.classify({ files: outside }) : 'L0'
        const rank = (value) => CHANGE_CLASSES.indexOf(value)
        const actual = rank(outsideClass) > rank(scopedClass) ? outsideClass : scopedClass
        return { class: actual, source: 'git-baseline', baseCommit: base, files: changed, ignored: paths.length - changed.length, outside: outside.length }
      } catch {
        return undefined
      }
    },
    mirror: scheduleMirror,
    mirrorActive: () => coreOf() !== undefined,
    // The register check rides the board's own load path, once per workspace and process.
    onLoad: (cwd) => {
      mirrorCheck(cwd).catch((error) => {
        ctx.logger?.warn?.(`taskboard: the startup register check failed: ${error instanceof Error ? error.message : String(error)}`)
      })
    },
    // The load-time restore reads the journal through these; the board never writes it.
    journalTasks,
    journalTask,
    /**
     * WHAT THE RUNTIME HOLDS, per linked child: `'running'`, `'idle'`, `'gone'`, or `undefined`
     * when it cannot answer.
     *
     * `agents.get` is the loaded-session registry of THIS process and `agents.list()` is its
     * roster; a child in neither is not working here - it died with its process or the Host
     * restarted, and no `subagent/end` will ever arrive for it. Without a roster the absence
     * proves nothing (a minimal or fake registry answers only for the ids it holds), so the
     * answer is `undefined` and the caller stays fail-closed.
     */
    childLiveness(childId) {
      if (typeof childId !== 'string' || childId === '') return undefined
      try {
        const agents = ctx.get('agents')
        if (agents === undefined || agents === null || typeof agents.get !== 'function') return undefined
        const agent = agents.get(childId)
        if (agent !== undefined && agent !== null) return agent.status === 'running' ? 'running' : 'idle'
        if (typeof agents.list !== 'function') return undefined
        const roster = agents.list()
        if (!Array.isArray(roster)) return undefined
        return roster.some((entry) => entry?.id === childId) ? 'idle' : 'gone'
      } catch {
        return undefined
      }
    },
    // The task list says who is working NOW; a task can stay `active` long after its child
    // stopped, so the status alone cannot answer it. `agents.list()`/`get()` is the runtime's
    // live view; an absent service leaves the fields out instead of guessing.
    liveSession(childId) {
      try {
        const agent = ctx.get('agents')?.get(childId)
        return agent === undefined ? false : agent.status === 'running'
      } catch {
        return undefined
      }
    },
    // WHEN THE SESSION WAS CREATED, from the runtime's own header (createdAt, epoch ms). A
    // role session outlives one task, so this is not the run's start: the link-time startedAt
    // is. A session the runtime no longer holds answers undefined and the board keeps what the
    // link captured.
    sessionStartedAt(childId) {
      try {
        const createdAt = ctx.get('agents')?.get(childId)?.session?.header?.createdAt
        return Number.isSafeInteger(createdAt) && createdAt >= 0 ? new Date(createdAt).toISOString() : undefined
      } catch {
        return undefined
      }
    },
    interrupt(childId, parentSessionId) {
      const subagents = ctx.get('subagents')
      if (subagents === undefined || typeof subagents.interrupt !== 'function') throw new Error('subagent service is unavailable')
      if (typeof parentSessionId !== 'string' || parentSessionId === '') throw new Error('no parent session to authorize the interrupt')
      const agents = ctx.get('agents')
      let parent = agents?.get(parentSessionId)
      // A legacy task may not know its parent, and the human panel can act from another chat.
      // The child's live session knows its direct creator, so use that exact agent when the
      // recorded address does not resolve. This is still an agent in the child's ancestry; the
      // chat check above already decided whether this caller may act on the task.
      if (parent === undefined) {
        const actualParentId = agents?.get(childId)?.session?.header?.parentSession
        if (typeof actualParentId === 'string' && actualParentId !== '') parent = agents?.get(actualParentId)
      }
      // THE RUNTIME'S AUTHORITY IS A TAGGED UNION, NOT AN AGENT OBJECT. DSH 0.2.1-rc.2
      // admits {kind:'ancestor', agent} for a live agent in the target's ancestry and
      // {kind:'user', parentSessionId} for the human/client path. Passing the Agent itself
      // made every live child UNAUTHORIZED, so cancel/pause/close always returned
      // interrupt_failed - measured by scripts/taskboard-close-stop-proof.mjs.
      subagents.interrupt(childId, parent === undefined
        ? { kind: 'user', parentSessionId }
        : { kind: 'ancestor', agent: parent })
    },
    /**
     * The case gate, when the test-cases plugin is mounted.
     *
     * The service is looked up on every close instead of injected: a profile without the row
     * keeps the legacy behaviour, and a case library that cannot be read fails CLOSED (a gate
     * that cannot see its evidence must not answer "green").
     *
     * THE IMPLEMENTER'S PRESET TRAVELS WITH THE QUESTION. Independence is a comparison: the
     * author of the acceptance case and the session that ran it must not be the preset that did
     * the work. That preset is a property of THIS row (`preset`, or the orchestrator for an
     * inline task), so the taskboard reads it and hands it over instead of letting the case
     * library guess from the closing session. A row with a role and no recorded preset leaves it
     * unknown, and the case gate then refuses: an unknown implementer is not an independent one.
     */
    beforeClose(cwd, id, closing) {
      let cases
      try {
        cases = ctx.get('cases')
      } catch {
        cases = undefined
      }
      if (cases === undefined || cases === null || typeof cases.gateForTask !== 'function') return undefined
      let implementerPreset
      let caseIds
      let caseAuthorOnly = false
      let verification = ''
      let criteria = []
      try {
        // THE ROW AS IT WILL BE WRITTEN, when the caller hands it over: a close may carry its own
        // corrections (criteria, level), and the gate must count the corrected row, not the one
        // still on disk.
        const task = closing !== undefined && closing !== null ? closing : service.get(cwd, id)
        // A task that does not exist is not this gate's refusal to make: the close reports
        // `not_found` itself, with the board as the evidence.
        if (task === undefined || task === null) return undefined
        // P2: the level decides whether a case is evidence at all. `proof` and `case` close on
        // the owner's own proof, and no case is owed; `independent` counts criteria coverage.
        // A row without a level keeps the pre-P2 behaviour (the case gate decides), so an old
        // board and an old library read exactly as they did.
        verification = verificationOf(task.verification)
        criteria = Array.isArray(task.criteria) ? task.criteria : []
        if (verification === 'proof' || verification === 'case') return undefined
        implementerPreset = implementerPresetOf(task) || undefined
        // THE ROW OWNS THE LINK. An array (even an empty one) is passed as the truth about which
        // cases this task owes; an absent field is a row written before the link existed, and the
        // case library falls back to its scan by linkedTaskId.
        if (Array.isArray(task.caseIds)) caseIds = task.caseIds
        // The narrow case-author exception: every scope path is a case-library path. A product
        // file anywhere keeps the ordinary independence rule.
        const scopePaths = taskScopePaths(task.scope)
        caseAuthorOnly = scopePaths.length > 0 && scopePaths.every((path) => path === 'docs/cases' || path.startsWith('docs/cases/'))
      } catch {
        implementerPreset = undefined
        caseIds = undefined
      }
      let gate
      try {
        gate = cases.gateForTask(cwd, id, {
          implementerPreset,
          ...(caseIds === undefined ? {} : { caseIds }),
          ...(verification === '' ? {} : { verification }),
          ...(criteria.length === 0 ? {} : { criteria }),
          ...(caseAuthorOnly ? { caseAuthorOnly: true } : {}),
        })
      } catch (error) {
        return { ok: false, code: 'cases_unreadable', message: `the case library could not be read: ${error?.message ?? error}` }
      }
      if (gate === undefined || gate === null || gate.ok !== false) return undefined
      // AN UNREADABLE FILE IS REFUSED BY NAME. The case library reports it instead of dropping it
      // (a deleted requirement must not look like a satisfied one), and the close says which file
      // and why, because "cases not green" over a file nobody can read is not actionable.
      const broken = Array.isArray(gate.errors) ? gate.errors : []
      if (broken.length > 0) {
        const files = broken.map((entry) => `${entry.id} (${entry.code})`)
        return {
          ok: false,
          code: 'cases_unreadable',
          message: `the case library holds case file(s) that cannot be read: ${files.join(', ')}; a file that cannot be read cannot be judged, so the task cannot be accepted`,
          blockers: Array.isArray(gate.blockers) ? gate.blockers : [],
          errors: broken,
          evidence: Array.isArray(gate.evidence) ? gate.evidence : [],
        }
      }
      // P2: a level that demands criteria coverage is refused as a CONTRACT problem, not as a
      // case problem: the message names the criterion and the file the owner must record or fix.
      if (gate.code === 'CRITERIA_UNCOVERED' || gate.code === 'CRITERIA_REQUIRED') {
        return {
          ok: false,
          code: gate.code,
          message: gate.message,
          ...(Array.isArray(gate.coverage) ? { coverage: gate.coverage } : {}),
          blockers: Array.isArray(gate.blockers) ? gate.blockers : [],
          evidence: Array.isArray(gate.evidence) ? gate.evidence : [],
        }
      }
      const names = Array.isArray(gate.blockers) ? gate.blockers.map(describeBlocker) : []
      return {
        ok: false,
        code: 'cases_not_green',
        message: `linked automated acceptance case(s) are not acceptable evidence: ${names.join('; ') || 'unknown'}; a case closes a task only when the run measured it, another preset wrote and ran it, and its test file still matches`,
        blockers: gate.blockers,
        evidence: Array.isArray(gate.evidence) ? gate.evidence : [],
      }
    },
    /**
     * The accepted run references travel to the Analysis Record, the ONE writer of
     * `trace[].tasks[].evidence` (ARCH-EVIDENCE-1). The board never writes that field itself
     * and never turns text into evidence. Without the analysis row this is a no-op, so a
     * composition that keeps board-only tasks behaves exactly as before.
     */
    recordEvidence(cwd, { taskId, runs, dryRun, implementerPreset } = {}) {
      let analysis
      try {
        analysis = ctx.get('analysis')
      } catch {
        analysis = undefined
      }
      if (analysis === undefined || analysis === null || typeof analysis.recordEvidence !== 'function') return undefined
      try {
        return analysis.recordEvidence(cwd, { taskId, runs, ...(typeof implementerPreset === 'string' && implementerPreset !== '' ? { implementerPreset } : {}), ...(dryRun === true ? { dryRun: true } : {}) })
      } catch (error) {
        return { ok: false, code: 'evidence_unreadable', message: `the Analysis Record could not be read: ${error instanceof Error ? error.message : String(error)}` }
      }
    },
  })
  /**
   * The analysis side of the same drain: a close that PROVED a requirement schedules the REQ
   * mirror (state/req + views) right after the trace write. Awaiting it here is what lets the
   * close tool answer only when the register row matches the record.
   */
  const flushAnalysis = async (cwd) => {
    let analysis
    try {
      analysis = ctx.get('analysis')
    } catch {
      analysis = undefined
    }
    if (analysis === undefined || analysis === null || typeof analysis.whenMirrored !== 'function') return undefined
    return analysis.whenMirrored(cwd)
  }
  service.flushMirror = async (cwd, options = {}) => {
    await (mirrorQueue.get(cwd) ?? Promise.resolve())
    // THE REGISTER ROW IS PART OF THE CLOSE. The analysis mirror runs after the trace write;
    // draining it here means a caller that awaits flushMirror sees the REQ status the record
    // just proved, not the one from before the close.
    try {
      await flushAnalysis(cwd)
    } catch (error) {
      ctx.logger?.warn?.(`taskboard: the analysis mirror drain failed: ${error instanceof Error ? error.message : String(error)}`)
    }
    // The default keeps the old contract: a caller that drained the mirror sees the projections
    // of its own write. The model tools pass `views: false` and let the coalescer decide.
    if (options.views !== false) await flushViews(cwd)
    return mirrorResults.get(cwd) ?? null
  }
  const board = ctx.provide('taskboard', service)
  ctx.effect(() => board)

  ctx.on('subagent/end', (info) => {
    try {
      service.childEnded(info?.id, info)
    } catch (error) {
      ctx.logger.warn(`taskboard: could not settle child ${info?.id}: ${error.message}`)
    }
  })

  const out = (value) => ({
    schema: { type: 'json' },
    render: (_args, result) => [{ type: 'text', text: JSON.stringify(result) }],
  })

  /**
   * The `scope` a write tool may honour. Only a ROOT session may widen a write to another
   * chat's task: the workspace ledger is shared, but a child must never edit outside the
   * chat it works in. The refusal is a named code so the model can correct itself.
   */
  const workspaceScope = (args, exec) => {
    if (args?.scope !== 'workspace') return {}
    const id = typeof exec?.agent?.id === 'string' ? exec.agent.id : ''
    const root = typeof rootOf === 'function' && id !== '' ? rootOf(id) : id
    if (id !== '' && root !== '' && root !== id) {
      return { refused: { ok: false, code: 'workspace_scope_child', message: 'a child session cannot write outside its own chat; ask the orchestrator to record this' } }
    }
    return { scope: 'workspace' }
  }

  ctx.tools.register(defineTool({
    name: 'task_create',
    description: 'Create one workspace task with an objective, scope, non-scope and acceptance. The taskboard is the workspace ledger for work in flight: open a task for EVERY change you make, whether you do it inline or delegate it, and keep it moving through open/active/review/done. Delegation is one way to run a task, not the reason to create one. Every task carries a specialist role (with its preset) or is inline: pass role, or inline: true when you do the work yourself; a task with neither is refused with needs_role_or_inline. Returns the full task, including its id and revision.',
    parameters: {
      title: { type: 'string', required: true, description: 'Short task title.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer required on a new task or a change of a task that has it: {what, why, status, fromYou}; at most 500 characters together; linted against the generated language rules.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
      objective: { type: 'string', description: 'The outcome in one paragraph.' },
      scope: { type: 'array', items: { type: 'string' }, description: 'What the work may touch.' },
      nonScope: { type: 'array', items: { type: 'string' }, description: 'What the work must not touch, with the reason.' },
      acceptance: { type: 'array', items: { type: 'string' }, description: 'How the orchestrator will judge the result.' },
      role: { type: 'string', description: 'Specialist role that owns the task (e.g. BACKEND, REVIEWER). Required unless inline is true.' },
      preset: { type: 'string', description: 'The role preset id the child will run with, when it is already known.' },
      inline: { type: 'boolean', description: 'true when the caller does this work itself, with no specialist role. Required unless role is given.' },
      parentId: { type: 'string', description: 'Optional parent task id.' },
      priority: { type: 'string', enum: PRIORITIES, description: 'low | normal | high.' },
      class: { type: 'string', enum: TASK_CLASSES, description: 'incident | committed | improvement | invariant. incident bypasses board_limit and holds the reserved lane; only the owner (classBy.by owner) or an agent with the owner\'s verbatim quote may set it.' },
      severity: { type: 'string', enum: TASK_SEVERITIES, description: 'blocker | major | minor; only with class incident, and only one unclosed blocker may hold the lane.' },
      classBy: { type: 'object', additionalProperties: false, description: 'Who set the class: {by: "owner"} or {by: "agent", quote: <the owner\'s verbatim words>}.', properties: { by: { type: 'string', enum: ['owner', 'agent'] }, quote: { type: 'string' } } },
      reqId: { type: 'string', description: 'The REQ this task implements (REQ-001). Required with the project-state core, unless reqIds or chore+choreReason is given.' },
      reqIds: { type: 'array', items: { type: 'string' }, description: 'Several REQs this one task covers (a batch). The requirement gate accepts a non-empty reqIds.' },
      waiver: { type: 'object', additionalProperties: false, description: 'Explicit waiver of a lifecycle gate: {reason, by: "human"}. Both fields are required; the waiver is written to the state journal.', properties: { reason: { type: 'string' }, by: { type: 'string' } } },
      steps: { type: 'array', items: { type: 'string' }, description: 'The steps of the batch, in order; the board shows how many are done.' },
      stepsDone: { type: 'integer', description: 'How many of steps are done (0..steps.length).' },
      verification: { type: 'string', enum: ['proof', 'case', 'independent'], description: 'P2 verification level. proof: run the product and quote it (L0 local edit, no case, no tester). case: proof plus one case when the behaviour is worth pinning (L1). independent: another preset writes and runs the acceptance case against a wrong-product red, and EVERY criterion must be covered by a case (L2, or a risk trigger: contract, data, architecture, security, money, migration, concurrency). Omit it only for a row that predates P2.' },
      changeClass: { type: 'string', enum: CHANGE_CLASSES, description: 'The declared change class L0/L1/L2. The close recomputes it from the task scope and refuses class_mismatch when the declared class is lighter than the actual one.' },
      criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string', description: 'Stable id, for example AC-1 or REQ-12-C01.' }, text: { type: 'string', description: 'One checkable sentence.' } }, additionalProperties: false, description: 'Acceptance criteria with stable ids. A bare string gets AC-n. A case names one by criterionId, and an independent task closes only when every criterion has an acceptable case.' } },
      constraints: { type: 'array', items: { type: 'string' }, description: 'Standing rules the work must obey (no new dependency, no schema change, keep the public CLI).' },
      reviewedTaskIds: { type: 'array', items: { type: 'string' }, description: 'Batch review: the 2-8 task ids ONE review task covers. The reviewer returns a verdict per id and closes none of them; the orchestrator closes each one itself.' },
      dependsOn: { type: 'array', items: { type: 'string' }, description: 'The task ids whose OUTPUT this work consumes: it cannot become active until every one of them is done (refused with dependency_open, which names them). Use it instead of remembering an order: deploy, then measure the deployed build.' },
      caseIds: { type: 'array', items: { type: 'string' }, description: 'The cases this task owes for acceptance (their ids). case_record attaches them automatically; set them here to attach or repair by hand. An empty list means the task owes no case.' },
      chore: { type: 'boolean', description: 'true when the work is justified housekeeping rather than a requirement; needs a non-empty choreReason.' },
      choreReason: { type: 'string', description: 'Why this chore is needed; required with chore:true.' },
    },
    output: out(),
    async execute(args, exec) {
      const cwd = workingDir(exec.agent)
      const human = humanFieldProblem(args.human, cwd)
      if (!human.ok) return human
      const task = service.create(cwd, { ...args, parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id) }, 'orchestrator')
      if (task !== undefined && task?.ok !== false) {
        const taskMirror = await service.flushMirror(cwd, { views: false })
        return { ...task, ...(taskMirror === null ? {} : { taskMirror }) }
      }
      return task
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_get',
    description: 'Read one task in full: objective, scope, non-scope, acceptance, status, result and timeline. Its linked child sessions carry `running` (true/false from the runtime, absent when unknown) and `runningChildSessionIds` names who is working NOW; a task can be active with an idle child, so read these fields rather than inferring activity from the status.',
    parameters: { id: { type: 'string', required: true, description: 'Task id.' } },
    output: out(),
    execute(args, exec) {
      const task = service.get(workingDir(exec.agent), args.id)
      return Promise.resolve(task ?? { ok: false, code: 'not_found' })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_list',
    description: 'List tasks in compact form, one page at a time. The default scope is THIS CHAT only: every chat starts with its own empty board. Pass scope "workspace" to read the workspace history, including other chats and rows from before boards were per-chat - use it when the user asks what has been done before, or before reusing a role name. A workspace list is PAGED because the whole history is tens of thousands of characters: page one carries counts by status, the first `limit` rows and a `next` cursor; ask for the next page with limit/offset instead of reading everything into the step. Each task carries its linked child sessions; children[].running and runningChildSessionIds say which subagents are working NOW (from the runtime), which is NOT the same as the task being active: a task stays active until it is accepted, while its child may be idle or gone.',
    parameters: {
      scope: { type: 'string', enum: ['chat', 'workspace'], description: 'chat (default) lists this chat only; workspace lists the whole workspace history, one page at a time.' },
      status: { type: 'string', description: 'Optional status filter: open | active | review | blocked | paused | done | cancelled.' },
      limit: { type: 'integer', description: 'Rows per page. Default 25 (workspace) or 50 (chat); capped at 200.' },
      offset: { type: 'integer', description: 'Rows to skip; use the next.offset of the previous page.' },
    },
    output: out(),
    execute(args, exec) {
      const all = args.scope === 'workspace'
      const tasks = service.list(workingDir(exec.agent), {
        chatId: rootOf(exec.agent?.id),
        all,
      })
      const status = typeof args.status === 'string' && args.status !== '' ? args.status : ''
      const filtered = status === '' ? tasks : tasks.filter((task) => task.status === status)
      const limit = Math.min(200, Math.max(1, Number.isSafeInteger(args.limit) && args.limit > 0 ? args.limit : (all ? 25 : 50)))
      const offset = Number.isSafeInteger(args.offset) && args.offset > 0 ? args.offset : 0
      const counts = {}
      for (const task of tasks) counts[task.status] = (counts[task.status] ?? 0) + 1
      const page = filtered.slice(offset, offset + limit)
      const nextOffset = offset + page.length
      return Promise.resolve({
        ok: true,
        scope: all ? 'workspace' : 'chat',
        ...(status === '' ? {} : { status }),
        total: filtered.length,
        counts,
        tasks: page,
        ...(nextOffset < filtered.length ? { next: { limit, offset: nextOffset } } : {}),
        ...(nextOffset < filtered.length ? { hint: 'More rows exist; call task_list again with next.limit and next.offset instead of reading everything.' } : {}),
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_update',
    description: 'Compare-and-set one task. Pass the revision you read; a stale revision is rejected with the current task. This is how a human or the orchestrator changes status, scope, non-scope, acceptance or the result summary. With the project-state core mounted the updated task is mirrored into state/task/ and the projections are regenerated.',
    parameters: {
      id: { type: 'string', required: true, description: 'Task id.' },
      expectedRevision: { type: 'integer', required: true, description: 'Task revision you read.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer required when the task already has one: {what, why, status, fromYou}; at most 500 characters; linted against the generated language rules.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
      status: { type: 'string', enum: EDITABLE_STATUSES, description: 'New status: open | active | review | blocked | cancelled | needs-rebrief. Use task_pause/task_resume/task_close for paused/done. open->active needs a role+owner or an inline task; ->review needs a result summary and evidence; blocked needs a reason; needs-rebrief parks OPEN work until a new brief; done and cancelled are terminal.' },
      reason: { type: 'string', description: 'Why the task is blocked. Required when moving it to blocked, and a BLANK reason on a blocked task is refused (needs_reason) - omit the field to keep the current one.' },
      title: { type: 'string', description: 'New title.' },
      objective: { type: 'string', description: 'New objective.' },
      // ONE KEY, TWO SHAPES, AND THE KEY IS NAMED ONCE. The list is the column; the string
      // 'workspace' is the root's widening route to another chat's task (the same word
      // task_note/task_cancel/task_close take). Declared as oneOf so the two meanings share
      // one declaration instead of two keys where the later one silently shadowed the array.
      scope: {
        oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'string', enum: ['workspace'] }],
        description: 'New scope list. The string "workspace" instead lets a ROOT agent write a task another chat created (the ledger is one per workspace); refused for child sessions.',
      },
      nonScope: { type: 'array', items: { type: 'string' }, description: 'New non-scope list.' },
      acceptance: { type: 'array', items: { type: 'string' }, description: 'New acceptance list.' },
      resultSummary: { type: 'string', description: 'Result summary.' },
      resultEvidence: { type: 'array', items: { type: 'string' }, description: 'Commands, outputs and files that prove the result.' },
      resultArtifacts: { type: 'array', items: { type: 'string' }, description: 'Handoff or artifact paths.' },
      resultDecisions: { type: 'array', items: { type: 'string' }, description: 'Decisions worth carrying forward.' },
      resultRisks: { type: 'array', items: { type: 'string' }, description: 'Known risks or unknowns.' },
      priority: { type: 'string', enum: PRIORITIES, description: 'low | normal | high.' },
      class: { type: 'string', enum: TASK_CLASSES, description: 'incident | committed | improvement | invariant. Changing class is an owner decision; class incident needs the owner or an agent quoting the owner.' },
      severity: { type: 'string', enum: TASK_SEVERITIES, description: 'blocker | major | minor; only with class incident.' },
      classBy: { type: 'object', additionalProperties: false, description: 'Who set the class: {by: "owner"} or {by: "agent", quote: <the owner\'s verbatim words>}.', properties: { by: { type: 'string', enum: ['owner', 'agent'] }, quote: { type: 'string' } } },
      reqIds: { type: 'array', items: { type: 'string' }, description: 'Several REQs this task covers; a batch edits the list in place instead of creating another task.' },
      waiver: { type: 'object', additionalProperties: false, description: 'Explicit waiver: {reason, by: "human"} for a lifecycle refusal (steps_incomplete, req_required).', properties: { reason: { type: 'string' }, by: { type: 'string' } } },
      steps: { type: 'array', items: { type: 'string' }, description: 'The steps of the batch, in order.' },
      stepsDone: { type: 'integer', description: 'How many steps are done (0..steps.length); the board shows the progress.' },
      verification: { type: 'string', enum: ['proof', 'case', 'independent'], description: 'P2 verification level. proof: run the product and quote it. case: proof plus one case when worthwhile. independent: every criterion needs another preset to write and run the acceptance case against a wrong-product red. Change it before work starts; the close reads it.' },
      changeClass: { type: 'string', enum: CHANGE_CLASSES, description: 'The declared change class L0/L1/L2. The close recomputes it from the task scope and refuses class_mismatch when the declared class is lighter than the actual one.' },
      criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, text: { type: 'string' } }, additionalProperties: false, description: 'Acceptance criteria with stable ids; a bare string gets AC-n. An independent task closes only when every criterion is covered by an acceptable case.' } },
      constraints: { type: 'array', items: { type: 'string' }, description: 'Standing rules the work must obey.' },
      reviewedTaskIds: { type: 'array', items: { type: 'string' }, description: 'Batch review: the 2-8 task ids this ONE review task covers.' },
      dependsOn: { type: 'array', items: { type: 'string' }, description: 'Replace the task ids whose OUTPUT this work consumes. The task cannot become active while any of them is not done (dependency_open names them); an empty list removes the chain.' },
      reviewResults: { type: 'array', items: { type: 'object', properties: { taskId: { type: 'string' }, verdict: { type: 'string', enum: ['pass', 'fail'] }, findings: { type: 'array', items: { type: 'string' } }, evidence: { type: 'array', items: { type: 'string' } } }, additionalProperties: false, description: 'The per-task verdict of a batch review: one entry for every reviewedTaskIds entry. The review task closes only when every reviewed task has a verdict.' } },
      caseIds: { type: 'array', items: { type: 'string' }, description: 'The case ids this task owes for acceptance. Use it to attach a case that case_record could not link (no taskboard mounted at write time) or to detach one. An empty list means the task owes no case.' },
      chore: { type: 'boolean' }, choreReason: { type: 'string' },
    },
    output: out(),
    async execute(args, exec) {
      const widened = workspaceScope(args, exec)
      if (widened.refused !== undefined) return Promise.resolve(widened.refused)
      const patch = {}
      for (const key of TASK_UPDATE_FIELDS) {
        // `scope` is the list (a column) or the widening string (a permission). Only the array
        // is a column value; the string travelled to workspaceScope above.
        if (key === 'scope' && args[key] !== undefined && !Array.isArray(args[key])) continue
        if (args[key] !== undefined) patch[key] = args[key]
      }
      if (args.resultSummary !== undefined || args.resultEvidence !== undefined || args.resultArtifacts !== undefined || args.resultDecisions !== undefined || args.resultRisks !== undefined) {
        patch.result = {
          summary: args.resultSummary,
          evidence: args.resultEvidence,
          artifacts: args.resultArtifacts,
          decisions: args.resultDecisions,
          risks: args.resultRisks,
        }
      }
      const cwd = workingDir(exec.agent)
      const human = humanFieldProblem(args.human, cwd)
      if (!human.ok) return human
      const result = service.update(cwd, { id: args.id, expectedRevision: args.expectedRevision, patch, scope: widened.scope, chatId: rootOf(exec.agent?.id) })
      if (result !== undefined && result?.ok !== false) {
        const taskMirror = await service.flushMirror(cwd, { views: false })
        return { ...result, ...(taskMirror === null ? {} : { taskMirror }) }
      }
      return result
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_note',
    description: 'Append one note to a task timeline without changing its structured fields. Answers with a compact confirmation (id, revision, status, updatedAt, the note), not the whole task: read the full row with task_get when you need it.',
    parameters: {
      id: { type: 'string', required: true, description: 'Task id.' },
      text: { type: 'string', required: true, description: 'The note.' },
      scope: { type: 'string', enum: ['workspace'], description: "'workspace' lets a ROOT agent note on a task another chat created (the ledger is one per workspace). Refused for child sessions." },
    },
    output: out(),
    execute(args, exec) {
      const widened = workspaceScope(args, exec)
      if (widened.refused !== undefined) return Promise.resolve(widened.refused)
      return Promise.resolve(service.note(workingDir(exec.agent), { ...args, scope: widened.scope, chatId: rootOf(exec.agent?.id) }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_batch',
    description: 'Run several task operations in ONE step and ONE board write: create, update, note, close, cancel, applied in the order given. Use it instead of ten separate calls when a set of tasks moves together (close five tasks, each with a note). Every operation runs the same function and the same gates as its single tool - the requirement basis, the dependsOn order, the cancel reason and the proof at close are NOT bypassed. A refused operation is named in its own row and the operations before it stay applied; the report never claims a whole-batch success when one row failed. Returns one compact row per operation (index, op, id, ok, status, revision, code), never the whole task.',
    parameters: {
      operations: {
        type: 'array',
        required: true,
        description: 'The operations, in the order they must apply. One row each in the report.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            op: { type: 'string', required: true, enum: ['create', 'update', 'note', 'close', 'cancel'], description: 'Which single tool this operation stands for.' },
            id: { type: 'string', description: 'Task id (update, note, close, cancel).' },
            expectedRevision: { type: 'integer', description: 'For update: the revision you read (compare-and-set, same rule as task_update).' },
            patch: { type: 'object', additionalProperties: true, description: 'For update: the fields to change, the same fields task_update takes (status, reason, title, objective, scope, nonScope, acceptance, priority, reqIds, steps, stepsDone, dependsOn, resultSummary, resultEvidence, ...).' },
            title: { type: 'string', description: 'For create: short task title.' },
            objective: { type: 'string', description: 'For create: the outcome in one paragraph.' },
            scope: { type: 'array', items: { type: 'string' }, description: 'For create: what the work may touch.' },
            nonScope: { type: 'array', items: { type: 'string' }, description: 'For create: what it must not touch.' },
            acceptance: { type: 'array', items: { type: 'string' }, description: 'For create: how the result will be judged.' },
            role: { type: 'string', description: 'For create: the specialist role, unless inline is true.' },
            preset: { type: 'string', description: 'For create: the role preset id, when known.' },
            inline: { type: 'boolean', description: 'For create: true when the caller does the work itself.' },
            parentId: { type: 'string', description: 'For create: optional parent task id.' },
            priority: { type: 'string', enum: PRIORITIES, description: 'For create/update: low | normal | high.' },
            reqId: { type: 'string', description: 'For create: the REQ this task implements.' },
            reqIds: { type: 'array', items: { type: 'string' }, description: 'For create: several REQs this task covers.' },
            dependsOn: { type: 'array', items: { type: 'string' }, description: 'For create: task ids whose output this work consumes.' },
            chore: { type: 'boolean', description: 'For create: justified housekeeping instead of a requirement.' },
            choreReason: { type: 'string', description: 'For create: why the chore is needed (required with chore:true).' },
            text: { type: 'string', description: 'For note: the note text.' },
            reason: { type: 'string', description: 'For cancel: why the task is abandoned.' },
            resultSummary: { type: 'string', description: 'For close: what was achieved.' },
            resultEvidence: { type: 'array', items: { type: 'string' }, description: 'For close: at least one command, output or file proving it.' },
            resultArtifacts: { type: 'array', items: { type: 'string' }, description: 'For close: artifact paths.' },
            resultDecisions: { type: 'array', items: { type: 'string' }, description: 'For close: decisions worth carrying forward.' },
            resultRisks: { type: 'array', items: { type: 'string' }, description: 'For close: known risks or unknowns.' },
          },
        },
      },
    },
    output: out(),
    async execute(args, exec) {
      const cwd = workingDir(exec.agent)
      const result = service.applyMany(cwd, args.operations, 'orchestrator', exec.agent?.id)
      // The state mirror runs ONCE for the whole batch, and only when something was written:
      // a batch that refused every row must not touch state/task/.
      if (result !== undefined && result?.ok !== false && Number(result?.applied ?? 0) > 0) {
        const taskMirror = await service.flushMirror(cwd, { views: false })
        return { ...result, ...(taskMirror === null ? {} : { taskMirror }) }
      }
      return result
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_link',
    description: 'Link one child session to a task and move the task active. Use it when a delegation was started outside delegate_task.',
    parameters: {
      id: { type: 'string', required: true, description: 'Task id.' },
      sessionId: { type: 'string', required: true, description: 'Child session id.' },
      label: { type: 'string', description: 'Child label.' },
      role: { type: 'string', description: 'Short human-readable role for the child.' },
    },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.linkChild(workingDir(exec.agent), { ...args, chatId: rootOf(exec.agent?.id) }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_break',
    description: 'Stop on an ambiguity and put a structured break on the row instead of choosing for the owner: a question, at least one option and the executor recommendation. The task becomes blocked and the break (question/options/recommendation/rationale) is visible in the task row and projection.',
    parameters: {
      id: { type: 'string', required: true, description: 'Task id.' },
      question: { type: 'string', required: true, description: 'The ambiguity the owner must decide.' },
      options: { type: 'array', items: { type: 'string' }, required: true, description: 'The choices, at least one.' },
      recommendation: { type: 'string', required: true, description: 'The option the executor recommends.' },
      rationale: { type: 'string', description: 'Why that option.' },
    },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.break(workingDir(exec.agent), { ...args, parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator' }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_pause',
    description: 'Pause a task and interrupt its linked child sessions. The task moves to paused; the return lists the interrupted children and any errors. A child that has already settled is an accepted no-op.',
    parameters: { id: { type: 'string', required: true, description: 'Task id.' } },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.pause(workingDir(exec.agent), { id: args.id, parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator' }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_resume',
    description: 'Move a paused task back to active. It does not auto-prompt the child; open the child session to continue the interrupted turn.',
    parameters: { id: { type: 'string', required: true, description: 'Task id.' } },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.resume(workingDir(exec.agent), { id: args.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator' }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_cancel',
    description: 'Cancel one task or a batch (ids) and interrupt every linked child first. Use it for work that will not be finished: a paused task and a task that still has children can ONLY be abandoned this way (an ordinary update is refused). The reason is recorded as a decision on every result and as a timeline entry. A refused child stop cancels nothing and returns interrupt_failed; a batch reports each row separately and never claims a whole-batch success when one row was refused. done is terminal: an accepted task stays accepted. force:true skips the child interrupt for artifact cleanup when the linked sessions belong to a process that no longer exists.',
    parameters: {
      id: { type: 'string', description: 'Task id for a single cancel.' },
      ids: { type: 'array', items: { type: 'string' }, description: 'Task ids for a batch cancel: one ledger write, per-task results, partial by design.' },
      reason: { type: 'string', description: 'Why the work is being dropped, in one line. Shared by a batch and kept on every result and timeline.' },
      force: { type: 'boolean', description: 'Skip the child interrupt and mark linked children settled; only for a row whose sessions no longer exist (artifact cleanup). The owner asserts the work is dropped.' },
      scope: { type: 'string', enum: ['workspace'], description: "'workspace' lets a ROOT agent cancel a task another chat created (the ledger is one per workspace). Refused for child sessions." },
    },
    output: out(),
    execute(args, exec) {
      const widened = workspaceScope(args, exec)
      if (widened.refused !== undefined) return Promise.resolve(widened.refused)
      const base = { parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator', ...(widened.scope === undefined ? {} : { scope: widened.scope }) }
      if (Array.isArray(args.ids)) {
        return Promise.resolve(service.cancelMany(workingDir(exec.agent), { ...base, ids: args.ids, reason: args.reason }))
      }
      if (typeof args.id !== 'string' || args.id === '') return Promise.resolve({ ok: false, code: 'invalid', message: 'pass id or ids' })
      return Promise.resolve(service.cancel(workingDir(exec.agent), { ...base, id: args.id, reason: args.reason }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_close',
    description: 'Close one task or a batch (ids) as done. The result can arrive in the same call: resultSummary and at least one resultEvidence fill only fields that are missing, so a summary already recorded is never rewritten. The corrections can arrive too: changeClass, criteria and a verification level are recorded with the close, so a wrong class or a missing criteria list is one call instead of task_update plus a second close. EVERY blocker comes back in one refusal: findings lists the criteria, the class the diff needs, the case and the run, each with the action that clears it, and the first one keeps its own code. A task that is not in review is refused (needs_review); a close with no summary or evidence is refused (needs_result/needs_evidence); a batch returns per-task results and never claims a whole-batch success when one row was refused.',
    parameters: {
      id: { type: 'string', description: 'Task id for a single close.' },
      ids: { type: 'array', items: { type: 'string' }, description: 'Task ids for a batch close: one ledger write, per-task results, partial by design.' },
      resultSummary: { type: 'string', description: 'What was achieved. Used only where the task has no summary yet; an existing summary is never rewritten.' },
      resultEvidence: { type: 'array', items: { type: 'string' }, description: 'At least one command, output, file or observation proving the result. Used only where the task has no evidence yet.' },
      resultRuns: {
        type: 'array',
        description: 'The accepted case runs this close hands to the Analysis Record, as references (not text): each names the case, the run the case library measured, and the requirement criteria that run covered. The Analysis Record writes trace[].tasks[].evidence from them; a run it cannot admit is not written and proves nothing.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            caseId: { type: 'string', required: true, description: 'The case the run belongs to.' },
            runId: { type: 'string', required: true, description: 'The measured run in that case.' },
            coveredCriterionIds: { type: 'array', items: { type: 'string' }, description: 'The requirement criterion ids the run covered.' },
          },
        },
      },
      resultArtifacts: { type: 'array', items: { type: 'string' }, description: 'Handoff or artifact paths.' },
      resultDecisions: { type: 'array', items: { type: 'string' }, description: 'Decisions worth carrying forward.' },
      resultRisks: { type: 'array', items: { type: 'string' }, description: 'Known risks or unknowns.' },
      results: {
        type: 'array',
        description: 'Per-task results for a batch. Each entry overrides the shared result fields for that task id.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            id: { type: 'string', required: true, description: 'Task id this result belongs to.' },
            summary: { type: 'string', description: 'What was achieved for this task.' },
            evidence: { type: 'array', items: { type: 'string' }, description: 'Evidence for this task.' },
            artifacts: { type: 'array', items: { type: 'string' }, description: 'Artifact paths for this task.' },
            decisions: { type: 'array', items: { type: 'string' }, description: 'Decisions for this task.' },
            risks: { type: 'array', items: { type: 'string' }, description: 'Risks for this task.' },
            runs: {
              type: 'array',
              description: 'The accepted case runs for this task, as {caseId, runId, coveredCriterionIds} references.',
              items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  caseId: { type: 'string', required: true },
                  runId: { type: 'string', required: true },
                  coveredCriterionIds: { type: 'array', items: { type: 'string' } },
                },
              },
            },
            changeClass: { type: 'string', enum: CHANGE_CLASSES, description: 'The declared change class recorded for THIS row with the close; a class still lighter than the row\'s measured diff is refused in the same answer.' },
            criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string', description: 'Stable id, for example AC-1 or REQ-12-C01.' }, text: { type: 'string', description: 'One checkable sentence.' } }, additionalProperties: false }, description: 'Acceptance criteria recorded with this close (the fix for CRITERIA_REQUIRED): an independent close counts these criteria in the same call. A bare string gets AC-n.' },
            verification: { type: 'string', enum: VERIFICATION_LEVELS, description: 'The verification level recorded for THIS row with the close. It may be raised, never lowered: the level decides whether a case is owed.' },
          },
        },
      },
      changeClass: { type: 'string', enum: CHANGE_CLASSES, description: 'The declared change class recorded with this close when the actual diff is heavier; the class gate is measured again on the corrected row, and a class still lighter than the diff is refused.' },
      criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string', description: 'Stable id, for example AC-1 or REQ-12-C01.' }, text: { type: 'string', description: 'One checkable sentence.' } }, additionalProperties: false }, description: 'Acceptance criteria recorded with this close (the fix for CRITERIA_REQUIRED): an independent close counts these criteria in the same call. A bare string gets AC-n.' },
      verification: { type: 'string', enum: VERIFICATION_LEVELS, description: 'The verification level recorded with this close. It may be raised, never lowered: a close that lowered it would drop the check the row is accepted against.' },
      scope: { type: 'string', enum: ['workspace'], description: "'workspace' lets a ROOT agent close a task another chat created (the ledger is one per workspace). Refused for child sessions." },
      shellResolution: {
        type: 'object',
        additionalProperties: false,
        description: 'The owner of the changed area resolving a product_shell_violation on THIS row: {reason, by}. by is backend for plugins/ and docs for docs/, and the session preset must match. by "root" is the row\'s PARENT session (the orchestrator) removing a false or stale guard record: the call must come from that parent session, the area rule is not replaced, and the reason is required. Without it the shell gate refuses as before.',
        properties: {
          reason: { type: 'string', description: 'What the area owner (or the parent session, for by "root") decided about the changed file(s); required and non-empty.' },
          by: { type: 'string', enum: ['backend', 'docs', 'root'], description: 'backend (plugins/), docs (docs/), or root: the row\'s parent session removing a false or stale guard record.' },
        },
      },
    },
    output: out(),
    execute(args, exec) {
      const widened = workspaceScope(args, exec)
      if (widened.refused !== undefined) return Promise.resolve(widened.refused)
      const result = {}
      for (const key of ['summary', 'evidence', 'artifacts', 'decisions', 'risks', 'runs']) {
        const source = 'result' + key.slice(0, 1).toUpperCase() + key.slice(1)
        if (args[source] !== undefined) result[key] = args[source]
      }
      const input = {
        parentSessionId: exec.agent?.id,
        chatId: rootOf(exec.agent?.id),
        actor: 'orchestrator',
        ...(widened.scope === undefined ? {} : { scope: widened.scope }),
        ...(Object.keys(result).length === 0 ? {} : { result }),
        ...(Array.isArray(args.results) ? { results: args.results } : {}),
        ...(args.changeClass === undefined ? {} : { changeClass: args.changeClass }),
        ...(args.criteria === undefined ? {} : { criteria: args.criteria }),
        ...(args.verification === undefined ? {} : { verification: args.verification }),
        ...(args.shellResolution === undefined ? {} : { shellResolution: args.shellResolution }),
        actorPreset: executorPreset(ctx, exec.agent),
      }
      const cwd = workingDir(exec.agent)
      if (Array.isArray(args.ids)) {
        return Promise.resolve(service.closeMany(cwd, { ...input, ids: args.ids })).then(async (outcome) => {
          if (outcome?.ok !== true) return outcome
          const taskMirror = await service.flushMirror(cwd, { views: false })
          return { ...outcome, ...(taskMirror === null ? {} : { taskMirror }) }
        })
      }
      if (typeof args.id !== 'string' || args.id === '') return Promise.resolve({ ok: false, code: 'invalid', message: 'pass id or ids' })
      const single = Array.isArray(args.results) ? args.results.find((entry) => entry?.id === args.id) : undefined
      const singleResult = single === undefined ? (Object.keys(result).length === 0 ? undefined : result) : single
      // THE ANSWER WAITS FOR THE REGISTER. The trace write is synchronous; the REQ row it proves
      // is a projection written right after. Draining it here means a close that returns an
      // accepted result already has the matching state/req row, without a second analysis_upsert.
      return Promise.resolve(service.close(cwd, { ...input, id: args.id, ...(singleResult === undefined ? {} : { result: singleResult }) })).then(async (outcome) => {
        if (outcome?.ok !== true) return outcome
        const taskMirror = await service.flushMirror(cwd, { views: false })
        return { ...outcome, ...(taskMirror === null ? {} : { taskMirror }) }
      })
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_stop',
    description: 'Force-stop a linked child session without changing the task status: pass id for every child linked to a task, or sessionId for one child. The child is interrupted through the subagent runtime (the same service the human panel uses); the reason goes on the timeline, and the task status is left to the runtime settle event. Use task_cancel/task_pause/task_close when the task itself should change state.',
    parameters: {
      id: { type: 'string', description: 'Task id whose linked children should stop.' },
      sessionId: { type: 'string', description: 'One child session id to stop.' },
      reason: { type: 'string', description: 'Why the stop is requested; recorded on every task that links the child.' },
    },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.stop(workingDir(exec.agent), { ...args, parentSessionId: exec.agent?.id, chatId: rootOf(exec.agent?.id), actor: 'orchestrator' }))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'task_remove',
    description: 'Remove a task from the workspace ledger. The task and its timeline are deleted; linked child sessions are deliberately left running, so pause or close first if they should stop.',
    parameters: { id: { type: 'string', required: true, description: 'Task id.' } },
    output: out(),
    execute(args, exec) {
      return Promise.resolve(service.remove(workingDir(exec.agent), { id: args.id, chatId: rootOf(exec.agent?.id) }))
    },
  }))

  ctx.commands.register({
    name: 'taskboard',
    description: 'Apply one JSON operation to the workspace task ledger (used by the Tasks panel and the Project state panel).',
    recordInput: false,
    handler: async (invocation) => {
      let op
      try {
        op = JSON.parse(invocation.rawInput)
      } catch {
        return { kind: 'error', text: 'taskboard: expected a JSON operation' }
      }
      const cwd = workingDir(invocation.agent)
      try {
        // THE FIRST ACTION AFTER A LOST BOARD FINDS ITS ROW: the load-time restore is awaited,
        // so `get`/`update` do not answer not_found for a row the journal still holds.
        await service.whenRestored(cwd)
        // `owner-status` mirrors the row and writes the state journal before it answers, so
        // this one op is awaited; the others keep their synchronous result.
        const result = await service.applyOp(cwd, op, 'human', invocation.agent?.id)
        // A CLOSE THAT PROVED A REQUIREMENT HAS A REGISTER ROW TO CATCH UP. The trace write is
        // synchronous and the REQ mirror is scheduled right after it; the panel reads
        // state/req/<REQ>.md for its card, so this door waits for the same drain the tool does.
        if (op?.op === 'close' || op?.op === 'batch') await service.flushMirror(cwd, { views: false })
        if (result?.ok === false) {
          const details = []
          if (result.code) details.push(result.code)
          // A refusal may carry one readable sentence for the human (the panel shows this
          // text verbatim); the code alone does not say what to do about a full board.
          if (typeof result.message === 'string' && result.message !== '') details.push(result.message)
          if (result.task?.revision !== undefined) details.push(`current rev ${result.task.revision}`)
          if (Array.isArray(result.errors)) details.push(...result.errors)
          return { kind: 'error', text: `taskboard: ${details.join('; ')}` }
        }
        return { kind: 'success', text: JSON.stringify(result) }
      } catch (error) {
        return { kind: 'error', text: `taskboard: ${error.message}` }
      }
    },
  })
}

export { createService, readBoard, writeBoard }
