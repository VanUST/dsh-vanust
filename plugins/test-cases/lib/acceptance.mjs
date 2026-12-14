/**
 * PURPOSE
 *   The one rule that says whether an automated case stands as acceptance evidence for a task,
 *   and what provenance backs it either way. It lives outside the tool module so the host
 *   `case_gate`, the taskboard's close gate and the CLI (`plugins/test-cases/bin/cases.mjs`) all
 *   read the same rule: three copies of it is how a gate starts disagreeing with itself.
 *
 *   THE RULE DOES NOT TRUST THE RECORD'S FIELDS. A verified-looking case can be typed by hand:
 *   `status: verified`, `lastVerified.source: runner` and a `runBy` are three strings. So the claim
 *   is only counted when the run it names EXISTS: the run id must be in `record.runs` as a green
 *   passing run, and `<library>/runs/<case>/<runId>/run.json` must be there and agree on the
 *   command hash, the runner, the exit code and the outcome. A record with no runs blocks
 *   (`RUN_ARTIFACT_MISSING`); a record whose artifact disagrees blocks (`RUN_MISMATCH`).
 *
 * INPUTS / OUTPUTS
 *   purposeOf(value) -> 'acceptance' | 'implementation' (anything but 'implementation' is
 *   acceptance, so a case written before the field existed stays an acceptance case).
 *   isAcceptanceCase(record) -> true for an automated case whose purpose is acceptance, AND for a
 *   case that was automated and was DEGRADED when its test file disappeared (dropping the second
 *   kind out of the rule is how deleting a test file would close a task).
 *   acceptanceOf(record, { workspace, dir, implementerPreset, knownPresets, hash }) -> the
 *   evidence: { id, status, purpose, authorPreset, runBy, source, at, runId, testHashOk, drift,
 *   reasons, blocked }. `reasons` is empty exactly when the case is acceptable, and the FIRST
 *   reason is the most specific fact (see REASON_ORDER). An absent implementerPreset is read from
 *   the journal row state/task/<id>.md: a closed task that left the board still names its
 *   implementer, and no row anywhere stays IMPLEMENTER_UNKNOWN.
 *
 *   A case is acceptable only when ALL of these hold:
 *     - it was not degraded, and it is automated;
 *     - it says who wrote it and who ran it, both KNOWN presets, and neither is the implementer's;
 *     - its status is `verified` and the last verification came from the runner;
 *     - that run's artifact exists and agrees with the record;
 *     - the test file still hashes to the stored value, and the surface list is not empty;
 *     - no surface file drifted since the verification.
 *   Anything the rule cannot establish is a refusal. It never answers "probably fine".
 *
 * KEYWORDS
 *   acceptance, provenance, independence, self-verification, run artifact, test hash, degraded,
 *   legacy, fail closed
 */

import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { driftFor, testHashState } from './schema.mjs'
import { CLOSED } from './store.mjs'

/**
 * The presets that may author or run a case. A session without one is recorded as `agent`, and
 * `human` is what a nameless human invocation looks like: neither is a preset anybody can compare
 * against the implementer, so neither counts as an independent author or run. The list is checked
 * against `DEFAULT_ROLE_TOOLS` by test/independent-verification.test.mjs, so adding a preset to the
 * tool policy without adding it here fails the suite instead of silently blocking its cases.
 */
export const KNOWN_PRESETS = ['orchestrator', 'backend', 'reviewer', 'critic', 'ux', 'research', 'docs', 'gatherer', 'tester', 'devops']

/** The default purpose: a case written before purposes existed still guards a task. */
export function purposeOf(value) {
  return value === 'implementation' ? 'implementation' : 'acceptance'
}

/**
 * A retired case: superseded or deprecated. It stays in the library and keeps its requirement,
 * but it owes no answer to a task and is not evidence for one - the same retirement the store
 * writes (`CLOSED`), read here so the gate and the writer cannot disagree about what closed means.
 */
function isClosed(record) {
  return record !== null && typeof record === 'object' && CLOSED.has(record.status)
}

/**
 * An acceptance case: automated, or automated-and-degraded with a task to answer to.
 *
 * WHY THE DEGRADED CASE COUNTS. `case_drift` turns a case whose test file disappeared into
 * `automated:false`, `degraded:true`, `stale`. If that removed the case from the acceptance rule,
 * deleting the test file would be a way to close the task with no evidence at all.
 */
export function isAcceptanceCase(record) {
  if (record === null || typeof record !== 'object') return false
  if (purposeOf(record.purpose) !== 'acceptance') return false
  if (record.automated === true) return true
  return record.degraded === true && typeof record.linkedTaskId === 'string' && record.linkedTaskId !== ''
}

/** A non-empty string, or null. */
function text(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

/** The YAML frontmatter block of one journal record, or null. */
function frontmatterOf(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source)
  return match === null ? null : match[1]
}

/** One scalar frontmatter value, unquoted; null when absent. */
function scalarOf(block, name) {
  const line = new RegExp('^' + name + ':\\s*(.*)$', 'm').exec(block)
  return line === null ? null : text(line[1].trim().replace(/^["']|["']$/g, ''))
}

/**
 * The preset recorded in the journal row of a task: `state/task/<id>.md`, or the record whose
 * frontmatter carries this `boardId`.
 *
 * A CLOSED TASK CAN LEAVE THE BOARD and keep its journal row; the board is a projection of that
 * journal, so its row is the second source for the same fact. Only the implementer preset is read
 * here, and an absent or unreadable row is null: the gate stays fail closed.
 */
function journalTaskPreset(workspace, taskId) {
  const id = text(taskId)
  if (id === null) return null
  const dir = join(workspace, 'state', 'task')
  const sourceOf = (path) => {
    try {
      return readFileSync(path, 'utf8')
    } catch {
      return null
    }
  }
  const direct = sourceOf(join(dir, id + '.md'))
  if (direct !== null) {
    const block = frontmatterOf(direct)
    if (block !== null) {
      const preset = scalarOf(block, 'preset')
      if (preset !== null) return preset
    }
  }
  // The board id is the frontmatter field; the file is named after the journal id (TASK-883).
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return null
  }
  for (const name of names) {
    if (!name.endsWith('.md')) continue
    const source = sourceOf(join(dir, name))
    if (source === null) continue
    const block = frontmatterOf(source)
    if (block === null || scalarOf(block, 'boardId') !== id) continue
    return scalarOf(block, 'preset')
  }
  return null
}

/**
 * Why an acceptance case is refused, in the order it is reported.
 *
 * The FIRST reason is the specific fact; a generic "not verified" is last, because a closer who
 * reads "its status is not verified" about a case whose surface moved learns nothing.
 */
export const REASON_ORDER = [
  'DEGRADED',
  'RUN_ARTIFACT_MISSING',
  'RUN_MISMATCH',
  'TEST_CHANGED',
  'STALE',
  'NOT_WRONG_PRODUCT_RED',
  'REALISM_MISSING',
  'REALISM_UNSIGNED',
  'SELF_AUTHORED',
  'SELF_RUN',
  'NOT_MEASURED',
  'UNKNOWN_PRESET',
  'IMPLEMENTER_UNKNOWN',
  'LEGACY_NO_AUTHOR',
  'LEGACY_NO_RUN_BY',
  'SURFACE_FILES_MISSING',
  'TEST_HASH_MISSING',
  'NOT_VERIFIED',
]

/** The wording for each reason, for a human or a CLI line. */
export const REASONS = {
  DEGRADED: 'its test file is gone, so the case was degraded to documented-only',
  RUN_ARTIFACT_MISSING: 'the run it names left no artifact (docs/cases/runs/<case>/<runId>/run.json)',
  RUN_MISMATCH: 'the run artifact does not match the recorded run',
  TEST_CHANGED: 'its test file changed after the verification',
  STALE: 'a surface file changed after the verification',
  REALISM_UNSIGNED: 'nobody independent confirmed that its scenario is real (no realism sign-off)',
  SELF_AUTHORED: 'the case was authored by the implementer',
  SELF_RUN: 'the case was run by the implementer',
  NOT_MEASURED: 'the last confirmation was reported manually, not measured by a run',
  UNKNOWN_PRESET: 'its author or its run is not a known preset, so independence cannot be established',
  IMPLEMENTER_UNKNOWN: 'the implementer preset is unknown, so independence cannot be established',
  LEGACY_NO_AUTHOR: 'the case records no author',
  LEGACY_NO_RUN_BY: 'the case records no preset for the run that verified it',
  SURFACE_FILES_MISSING: 'it names no surface files, so a changed surface cannot be noticed',
  CASE_MISSING: 'the task links to a case that is not in the library',
  CASE_FOREIGN: 'it belongs to another task, so its evidence is about other work',
  CASE_UNLINKED: 'it names no task, so the task row cannot claim it',
  CASE_NOT_ACCEPTANCE: 'it is not an automated acceptance case, so it cannot close the task',
  TEST_HASH_MISSING: 'the case records no hash of its test file',
  NOT_VERIFIED: 'its status is not verified',
}

/** The sha256 of the stored command, the same value the runner writes into run.json. */
function commandHashOf(command) {
  return createHash('sha256').update(String(command ?? '')).digest('hex')
}

/**
 * Does the run the case claims to have been verified by exist on disk, and does it agree?
 *
 * @returns `null` when there is nothing to check (no runner verification claimed), otherwise
 *   `{ code, detail }` with code RUN_ARTIFACT_MISSING or RUN_MISMATCH.
 */
function artifactMismatch(record, dir, lastVerified, expectedTaskId = null) {
  const runId = text(lastVerified?.runId)
  const runs = Array.isArray(record.runs) ? record.runs : []
  const run = runId === null
    ? undefined
    : runs.find((entry) => entry !== null && typeof entry === 'object' && entry.runId === runId)
  if (runId === null || run === undefined || run.mode !== 'green' || run.passed !== true) {
    return { code: 'RUN_ARTIFACT_MISSING', detail: runId === null ? 'the verification names no run' : `run ${runId} is not in the record as a passing green run` }
  }
  const path = join(dir, 'runs', record.id, runId, 'run.json')
  if (!existsSync(path)) return { code: 'RUN_ARTIFACT_MISSING', detail: `no artifact at ${path}` }
  let artifact
  try {
    artifact = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    return { code: 'RUN_ARTIFACT_MISSING', detail: `the artifact is not readable JSON: ${error.message}` }
  }
  const runBy = lastVerified?.runBy !== null && typeof lastVerified?.runBy === 'object' ? lastVerified.runBy : null
  const mismatches = []
  if (artifact?.commandSha256 !== commandHashOf(record.runCommand)) mismatches.push('commandSha256')
  // The run must answer to the TASK BEING ASKED ABOUT: a run recorded for another task (or for
  // none) is evidence about a different row, however green it is. The question task is the one the
  // close asks about; the case's own link is the fallback when the caller asked about no task.
  if (expectedTaskId !== null && (artifact?.runBy?.taskId ?? null) !== expectedTaskId) {
    mismatches.push(`runBy.taskId (task ${expectedTaskId}, artifact ${String(artifact?.runBy?.taskId)})`)
  }
  if (artifact?.exitCode !== 0) mismatches.push(`exitCode ${String(artifact?.exitCode)}`)
  if (artifact?.passed !== true) mismatches.push('passed')
  if ((artifact?.runBy?.preset ?? null) !== (runBy?.preset ?? null)) mismatches.push('runBy.preset')
  if ((artifact?.runBy?.sessionId ?? null) !== (runBy?.sessionId ?? null)) mismatches.push('runBy.sessionId')
  if (artifact?.runId !== runId) mismatches.push('runId')
  if (mismatches.length === 0) return null
  return { code: 'RUN_MISMATCH', detail: `${path} disagrees on ${mismatches.join(', ')}` }
}

/**
 * The acceptance verdict for one case, with its provenance.
 *
 * @param record - A stored case record (any status).
 * @param options - `{ workspace, dir, implementerPreset, knownPresets, hash }`; `dir` is the
 *   absolute case library root (default `<workspace>/docs/cases`), `knownPresets` defaults to
 *   {@link KNOWN_PRESETS}, `hash` overrides the file hasher.
 * @returns The evidence object; `blocked` is true when `reasons` is not empty.
 */
export function acceptanceOf(record, options = {}) {
  const workspace = text(options.workspace) ?? process.cwd()
  const dir = text(options.dir) ?? join(workspace, 'docs', 'cases')
  const hashOptions = typeof options.hash === 'function' ? { hash: options.hash } : {}
  const ownTask = typeof record.linkedTaskId === 'string' && record.linkedTaskId !== '' ? record.linkedTaskId : null
  const expectedTaskId = text(options?.taskId) ?? ownTask
  // THE BOARD ROW FIRST, THE JOURNAL ROW SECOND. A caller that names the preset wins; otherwise a
  // task that left the board still names its implementer in state/task/<id>.md. No row anywhere is
  // still IMPLEMENTER_UNKNOWN (fail closed).
  const implementerPreset = text(options?.implementerPreset) ?? journalTaskPreset(workspace, expectedTaskId)
  const known = new Set((Array.isArray(options?.knownPresets) ? options.knownPresets : KNOWN_PRESETS).map((value) => String(value)))
  const lastVerified = record.lastVerified !== null && typeof record.lastVerified === 'object' ? record.lastVerified : null
  const runBy = lastVerified?.runBy !== null && typeof lastVerified?.runBy === 'object' ? lastVerified.runBy : null
  const authorPreset = text(record.authorPreset) ?? text(record.createdBy)
  const runPreset = text(runBy?.preset)
  const hashes = testHashState(record, workspace, hashOptions)
  const drift = driftFor(record, workspace, hashOptions)
  const claimedRunner = lastVerified !== null && lastVerified.source === 'runner'
  const artifact = claimedRunner ? artifactMismatch(record, dir, lastVerified, expectedTaskId) : null
  const surfaceCount = Array.isArray(record.surfaceFiles) ? record.surfaceFiles.filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.path === 'string' && entry.path !== '').length : 0
  const found = new Set()
  if (record.automated !== true || record.degraded === true) found.add('DEGRADED')
  if (artifact?.code === 'RUN_ARTIFACT_MISSING') found.add('RUN_ARTIFACT_MISSING')
  // A case-author task's run is the measurement OF THE CASE; it need not name the task it is
  // later used for. Product tasks keep RUN_MISMATCH: a run of another task is not their evidence.
  if (artifact?.code === 'RUN_MISMATCH' && options.caseAuthorOnly !== true) found.add('RUN_MISMATCH')
  if (hashes.recorded !== null && !hashes.ok) found.add('TEST_CHANGED')
  if (record.status === 'stale' || drift.status === 'stale') found.add('STALE')
  // FR6: THE RED THAT COUNTS. A negative-control red proves the CHECK can fail; only a failure
  // against another version proves the check is about THIS product. The driver self-check alone is
  // not acceptance evidence.
  if (lastVerified !== null || record.status === 'verified') {
    const red = record.redFirst !== null && typeof record.redFirst === 'object' ? record.redFirst : null
    const redTree = text(red?.cwd)
    const redHead = text(red?.head)
    // The green run's commit, so "the red was against another version" is a fact and not a hope.
    const greenRunId = text(lastVerified?.runId)
    const greenRun = greenRunId === null ? undefined : (Array.isArray(record.runs) ? record.runs : []).find((entry) => entry !== null && typeof entry === 'object' && entry.runId === greenRunId)
    const greenHead = text(greenRun?.head)
    const redIsReal = red !== null
      && red.source === 'wrong-product'
      && redTree !== null
      && resolve(redTree) !== resolve(workspace)
      && redHead !== null
      && (greenHead === null || greenHead !== redHead)
    if (!redIsReal) found.add('NOT_WRONG_PRODUCT_RED')
  }
  // FR5: the claim itself. A case that does not say what it catches, through which input, with
  // which oracle and from which real source cannot be audited by anyone.
  if (['failsWhen', 'trigger', 'oracle', 'realism'].some((field) => text(record[field]) === null)) found.add('REALISM_MISSING')
  // S4 is a HUMAN JUDGEMENT, and this is its mechanical shadow: an INDEPENDENT task counts only a
  // case whose realism somebody other than its author confirmed. The field is a sign-off, not a
  // guarantee - what it buys is that the question was asked by a named party.
  const signedBy = text(record.realismReviewedBy)
  const signedAt = text(record.realismReviewedAt)
  if (options.requireRealismSignoff === true && (signedBy === null || signedAt === null || (authorPreset !== null && signedBy.toLowerCase() === authorPreset.toLowerCase()))) found.add('REALISM_UNSIGNED')
  // A CASE-AUTHOR TASK is the one narrow exception: its whole product is docs/cases/, so its own
  // measured case is the work, not a self-signature over product code. The flag is set by the
  // taskboard ONLY when every scope path is under docs/cases/; product tasks keep the rule.
  if (authorPreset !== null && implementerPreset !== null && authorPreset === implementerPreset && options.caseAuthorOnly !== true) found.add('SELF_AUTHORED')
  if (runPreset !== null && implementerPreset !== null && runPreset === implementerPreset) found.add('SELF_RUN')
  if (lastVerified === null || lastVerified.source !== 'runner') found.add('NOT_MEASURED')
  if ((authorPreset !== null && !known.has(authorPreset)) || (runPreset !== null && !known.has(runPreset))) found.add('UNKNOWN_PRESET')
  if (implementerPreset === null) found.add('IMPLEMENTER_UNKNOWN')
  if (authorPreset === null) found.add('LEGACY_NO_AUTHOR')
  if (runBy === null) found.add('LEGACY_NO_RUN_BY')
  if (surfaceCount === 0) found.add('SURFACE_FILES_MISSING')
  if (hashes.recorded === null) found.add('TEST_HASH_MISSING')
  if (record.status !== 'verified') found.add('NOT_VERIFIED')
  const reasons = REASON_ORDER.filter((code) => found.has(code))
  return {
    id: record.id,
    status: record.status,
    purpose: purposeOf(record.purpose),
    authorPreset,
    runBy: runBy === null ? null : { preset: runPreset, sessionId: text(runBy.sessionId), taskId: text(runBy.taskId) },
    source: text(lastVerified?.source),
    at: text(lastVerified?.at),
    runId: text(lastVerified?.runId),
    testHashOk: hashes.ok,
    surfaceFiles: surfaceCount,
    // The claim, returned with the evidence so a reviewer can judge the REALISM, not just the
    // fields (D-REALISM-HUMAN: presence is checkable here, plausibility is a person's judgement).
    realism: {
      failsWhen: text(record.failsWhen),
      trigger: text(record.trigger),
      oracle: text(record.oracle),
      realism: text(record.realism),
    },
    redSource: text(record.redFirst?.source),
    drift: drift.status,
    ...(artifact === null ? {} : { artifact: artifact.code, artifactDetail: artifact.detail }),
    ...(typeof drift.reason === 'string' && drift.reason !== '' ? { driftReason: drift.reason } : {}),
    reasons,
    blocked: reasons.length > 0,
  }
}


/**
 * CT-INDEPENDENCE: the provenance verdict for ONE exact run, read from the library record and the
 * run's own artifact.
 *
 * WHY IT IS NOT acceptanceOf WITH ANOTHER NAME. acceptanceOf answers "may this case close this
 * task"; the analysis record asks a narrower question - "is THIS run, for THIS task and case, the
 * independent measurement it claims to be". So the exact run must be the one the case verified
 * (`lastVerified.runId`): a green run that is not that one is `RUN_MISMATCH`, never substituted.
 * Everything else - author and runner against the implementer, the wrong-product control, the
 * artifact, the test hash, the surface drift - is the ONE rule in acceptanceOf, not a copy.
 *
 * @returns `{ok, independent, code, reasons, caseId, runId, taskId, implementerPreset, runBy}`;
 *   `independent: true` only when the case is acceptable AND it verified this exact run.
 */
export function runVerdictOf(cwd, options = {}) {
  const workspace = text(options.workspace) ?? text(cwd) ?? process.cwd()
  const library = text(options.dir) === null ? join(workspace, 'docs', 'cases') : resolve(workspace, options.dir)
  const caseId = text(options.caseId)
  const runId = text(options.runId)
  const taskId = text(options.taskId)
  const base = { ok: true, independent: false, caseId, runId, taskId, implementerPreset: text(options.implementerPreset), reasons: [] }
  if (caseId === null) return { ...base, code: 'CASE_MISSING', reasons: ['CASE_MISSING'] }
  let record
  try {
    record = JSON.parse(readFileSync(join(library, `${caseId}.json`), 'utf8'))
  } catch {
    return { ...base, code: 'CASE_MISSING', reasons: ['CASE_MISSING'] }
  }
  if (record === null || typeof record !== 'object' || record.id !== caseId) {
    return { ...base, code: 'CASE_MISSING', reasons: ['CASE_MISSING'] }
  }
  if (runId === null) return { ...base, code: 'RUN_ARTIFACT_MISSING', reasons: ['RUN_ARTIFACT_MISSING'] }
  const verdict = acceptanceOf(record, {
    workspace,
    dir: library,
    implementerPreset: options.implementerPreset,
    knownPresets: options.knownPresets,
    ...(taskId === null ? {} : { taskId }),
    ...(typeof options.hash === 'function' ? { hash: options.hash } : {}),
  })
  const verifiedRun = text(record.lastVerified?.runId)
  const exact = verifiedRun !== null && verifiedRun === runId
  const reasons = [...new Set([...(exact ? [] : ['RUN_MISMATCH']), ...verdict.reasons])]
  const independent = exact && verdict.blocked === false
  return {
    ...base,
    independent,
    code: independent ? undefined : (reasons[0] ?? 'NOT_MEASURED'),
    reasons,
    runBy: verdict.runBy,
    authorPreset: verdict.authorPreset,
    source: verdict.source,
    redSource: verdict.redSource,
  }
}

/**
 * The verdict for a task or a case, from the library rows.
 *
 * TWO WAYS TO KNOW WHICH CASES A TASK OWES, and the difference is deliberate:
 *   - `caseIds` (an ARRAY): the task row names its cases, and every open acceptance case that NAMES
 *     this task is added to them - the case record is the owner of the link, so a relink through
 *     case_update is visible here without a second list (the row's own list is kept because it is
 *     what makes a deleted case file `CASE_MISSING` instead of a task that owes nothing). A named
 *     id that is not in the library is `CASE_MISSING`; an unreadable named file blocks THAT task
 *     alone; an id that is not an automated acceptance case cannot close it (`CASE_NOT_ACCEPTANCE`).
 *     An EMPTY array with no case naming the task is a task that owes no case, and that is a
 *     legitimate green.
 *   - `caseIds` ABSENT (a row written before the link existed): fall back to the scan by
 *     `linkedTaskId`, where an unreadable file blocks every task question - its link is inside the
 *     file nobody can read. That fallback is why unrelated broken files can still block a legacy
 *     workspace, and why the row-level link is the fix.
 *
 * A RETIRED CASE (superseded or deprecated) is skipped in both: it keeps its requirement and its
 * history, but it owes no answer to a task and is not evidence for one.
 */
export function gateRows(rows, options = {}) {
  const workspace = text(options.workspace) ?? process.cwd()
  const dir = text(options.dir) ?? join(workspace, 'docs', 'cases')
  const taskId = text(options.taskId) ?? undefined
  const id = text(options.id) ?? undefined
  const rowsById = new Map()
  for (const row of rows) {
    const rowId = row.record === undefined ? row.id : row.record.id
    if (rowId !== undefined) rowsById.set(rowId, row)
  }
  // A case-only question names its task inside the case record; that id is the journal fallback
  // when the board no longer holds the row.
  const askedTaskId = taskId ?? (id === undefined ? undefined : rowsById.get(id)?.record?.linkedTaskId)
  const implementerPreset = text(options.implementerPreset) ?? journalTaskPreset(workspace, askedTaskId)
  const base = { workspace, dir, implementerPreset, knownPresets: options.knownPresets, caseAuthorOnly: options.caseAuthorOnly === true, ...(taskId === undefined ? {} : { taskId }), ...(options.requireRealismSignoff === true ? { requireRealismSignoff: true } : {}) }
  const blockers = []
  const evidence = []
  const errors = []
  const unreadableOf = (rowId, row) => ({ id: rowId, code: row.error, message: 'the case file could not be read, so its evidence cannot be judged' })
  const blockerOf = (record, verdict) => ({
    id: record.id,
    status: record.status,
    reason: verdict.reasons[0] ?? null,
    reasons: verdict.reasons,
    provenance: verdict.source,
    lastVerified: record.lastVerified ?? null,
    purpose: verdict.purpose,
    authorPreset: verdict.authorPreset,
    runBy: verdict.runBy,
    testHashOk: verdict.testHashOk,
    drift: verdict.drift,
    ...(verdict.artifact === undefined ? {} : { artifact: verdict.artifact }),
    ...(verdict.surfaceFiles === 0 ? { surfaceFiles: 0 } : {}),
  })
  if (Array.isArray(options.caseIds)) {
    const named = [...new Set(options.caseIds.filter((value) => typeof value === 'string' && value.trim() !== '').map((value) => value.trim()))]
    // THE REVERSE LINK IS READ FROM THE RECORDS (owner review F1). A case that names this task is
    // owed by it whether or not the row was told: case_update writes the link into the case, and
    // reading it back here keeps ONE owner for the fact instead of a second list to keep in step.
    // Only open acceptance cases are added this way: a linked implementation case is not something
    // the task owes, and a retired one owes nothing either.
    const derived = taskId === undefined ? [] : rows
      .filter((row) => row.record !== undefined && row.record !== null && text(row.record.linkedTaskId) === taskId && isAcceptanceCase(row.record) && !isClosed(row.record))
      .map((row) => row.record.id)
    const wanted = [...new Set([...named, ...derived])]
    for (const caseId of wanted) {
      const row = rowsById.get(caseId)
      if (row === undefined) {
        blockers.push({ id: caseId, status: 'missing', reason: 'CASE_MISSING', reasons: ['CASE_MISSING'], linkedTaskId: taskId ?? null })
        continue
      }
      if (row.record === undefined) {
        errors.push(unreadableOf(caseId, row))
        continue
      }
      const record = row.record
      // A RETIRED CASE OWES NOTHING (owner review F6). Deprecation and superseding are the library
      // owner's retirement; a closed case is neither a blocker nor evidence for the task, so it is
      // skipped here instead of being counted as a case that failed to verify.
      if (isClosed(record)) continue
      // A CASE NAMED BY THIS TASK MUST BELONG TO THIS TASK. Otherwise any row could borrow another
      // row's measured case by adding its id: the evidence would be real and about the wrong work.
      if (taskId !== undefined) {
        const own = typeof record.linkedTaskId === 'string' && record.linkedTaskId !== '' ? record.linkedTaskId : null
        if (own === null) {
          if (options.caseAuthorOnly === true) {
            // A case-author task may name its own case even when the library row has no task link:
            // the case is the deliverable, and the measured run + covered criteria still decide.
          } else {
            blockers.push({ id: caseId, status: record.status, reason: 'CASE_UNLINKED', reasons: ['CASE_UNLINKED'], linkedTaskId: null, questionTaskId: taskId })
            continue
          }
        }
        if (own !== null && own !== taskId) {
          blockers.push({ id: caseId, status: record.status, reason: 'CASE_FOREIGN', reasons: ['CASE_FOREIGN'], linkedTaskId: own, questionTaskId: taskId })
          continue
        }
      }
      if (!isAcceptanceCase(record)) {
        blockers.push({
          id: caseId,
          status: record.status,
          purpose: purposeOf(record.purpose),
          reason: 'CASE_NOT_ACCEPTANCE',
          reasons: ['CASE_NOT_ACCEPTANCE'],
          linkedTaskId: taskId ?? null,
        })
        continue
      }
      const verdict = acceptanceOf(record, base)
      evidence.push(verdict)
      if (verdict.blocked) blockers.push(blockerOf(record, verdict))
    }
    return { ok: blockers.length === 0 && errors.length === 0, blockers, evidence, errors, linked: wanted }
  }
  let asked = false
  for (const row of rows) {
    const rowId = row.record === undefined ? row.id : row.record.id
    if (id !== undefined && rowId !== id) continue
    if (id !== undefined) asked = true
    if (row.record === undefined) {
      errors.push(unreadableOf(rowId, row))
      continue
    }
    const record = row.record
    if (taskId !== undefined && record.linkedTaskId !== taskId) continue
    if (!isAcceptanceCase(record) || isClosed(record)) continue
    const verdict = acceptanceOf(record, base)
    evidence.push(verdict)
    if (verdict.blocked) blockers.push(blockerOf(record, verdict))
  }
  // A question about ONE case that is not in the library is a refusal, not a green: "no blocker
  // among the rows I found" answers a different question than "this case is acceptable".
  if (id !== undefined && !asked) {
    blockers.push({ id, status: 'missing', reason: 'CASE_MISSING', reasons: ['CASE_MISSING'], linkedTaskId: taskId ?? null })
  }
  return { ok: blockers.length === 0 && errors.length === 0, blockers, evidence, errors, ...(implementerPreset === null ? {} : { implementerPreset }) }
}

