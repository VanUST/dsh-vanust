import { CLOSED, Refusal } from './store.mjs'
import { join, relative, resolve } from 'node:path'
import { statSync } from 'node:fs'
import { purposeOf } from './acceptance.mjs'

export const name = 'test-cases'
export const inject = ['tools', 'systemPrompt', 'commands']

/** Tools every tester role gets: the full library, including execution and evidence. */
export const ALL_TOOLS = ['case_record', 'case_update', 'case_repin', 'case_verify', 'case_run', 'case_suite', 'case_gate', 'case_list', 'case_get', 'case_supersede', 'case_deprecate', 'case_remove', 'case_drift', 'case_mutate']
/** The root set: read the library, check the gate, and repair the orchestrator's own records. */
export const INTAKE_TOOLS = ['case_update', 'case_list', 'case_get', 'case_drift', 'case_gate']

export const DEFAULT_ROLE_TOOLS = {
  orchestrator: INTAKE_TOOLS,
  // The implementer runs and reads; it does not author or edit the acceptance case (P2.2): a case
  // it wrote about its own change is a signature, not a measurement.
  backend: ['case_verify', 'case_run', 'case_suite', 'case_get', 'case_list', 'case_mutate'],
  reviewer: ['case_get', 'case_list', 'case_run', 'case_gate', 'case_verify'],
  critic: ['case_get', 'case_list', 'case_run'],
  // The independent acceptance tester: it authors and runs cases and never edits the case it
  // judged against its own implementation. The full set minus removal: a case is superseded, not
  // deleted, and the tester is not the one who forgets evidence.
  tester: ['case_record', 'case_update', 'case_repin', 'case_verify', 'case_run', 'case_suite', 'case_gate', 'case_list', 'case_get', 'case_supersede', 'case_deprecate', 'case_mutate'],
  ux: ['case_record', 'case_list'],
  research: ['case_get', 'case_list'],
  // The docs role reads the library and records no case: a case belongs to the role that
  // measured it.
  docs: ['case_get', 'case_list'],
  // The runtime lane: it runs an acceptance case the tester wrote against the live deployment,
  // and it never authors one - a deployment that writes its own oracle can make itself green.
  devops: ['case_get', 'case_list', 'case_run'],
  gatherer: [],
}

export const STATUSES = ['unverified', 'verified', 'failing', 'flaky', 'stale', 'superseded', 'deprecated']
export const KINDS = ['regression', 'scenario']

/**
 * THE DRIVER'S SUMMARY CONTRACT, NAMED WHERE THE TESTER READS IT BEFORE THE FIRST RUN. The runner
 * passes the file path in CASE_SUMMARY; a driver that writes nothing measured nothing, and a
 * declared check whose metric the summary does not carry fails the run (metric_missing).
 */
export const SUMMARY_CONTRACT = 'The driver writes its measurement as JSON to the path in $CASE_SUMMARY: {"metrics": {name: number}, "hashes": {name: "sha256:..."}, "artifacts": [file names], "coveredCriterionIds": [criterion ids], "notes"?: string}; a declared check reads metrics[metric], and a metric the summary does not carry fails the run (metric_missing).'

/**
 * Who is calling, taken from the INVOCATION and never from a caller-supplied field.
 *
 * WHY IT IS NOT A PARAMETER. `authorPreset` used to be part of the case text with nothing
 * checking it, so a case could be recorded under any author and then edited under any other: the
 * one field that makes an independent verification possible was a free-text field. The preset
 * comes from the session (the tool-families resolution when the host mounts it, the creation
 * header otherwise), the session id from the session; a human acting through the panel may name
 * the author, because the human is the only one who can know it.
 *
 * @returns `{ authorPreset, authorSessionId, human }`; `authorPreset` falls back to `agent` for
 *   a session with no preset, the value the record always used.
 */
export function callerIdentity(exec, env, args) {
  const human = exec !== null && typeof exec === 'object' && exec.actor === 'human'
  const session = exec?.agent?.session
  const header = session?.header ?? {}
  const sessionId = typeof session?.id === 'string' && session.id !== '' ? session.id : null
  let preset = ''
  try {
    const resolved = typeof env?.presetFor === 'function' ? env.presetFor(exec?.agent) : undefined
    if (typeof resolved === 'string') preset = resolved.trim()
  } catch {
    preset = ''
  }
  if (preset === '' && typeof header.agentPreset === 'string') preset = header.agentPreset.trim()
  const named = typeof args?.authorPreset === 'string' ? args.authorPreset.trim() : ''
  if (!human) {
    // An agent that names an author other than itself is forging provenance; one that names its
    // own preset gains nothing, so both go through the session value.
    if (named !== '' && preset !== '' && named !== preset) {
      throw new Refusal('AUTHOR_IMMUTABLE', `authorPreset comes from the calling session (${preset}); an agent cannot record or edit a case under a different author`)
    }
    return { authorPreset: preset === '' ? 'agent' : preset, authorSessionId: sessionId, human }
  }
  return { authorPreset: named !== '' ? named : (preset === '' ? 'human' : preset), authorSessionId: sessionId, human }
}

/**
 * The prompt section for ONE role's granted surface.
 *
 * WHY IT IS GENERATED, NOT FIXED. The section used to be chosen by one bit - "has case_run? the
 * full section : the intake section" - so the critic, which has three tools, was told to use
 * case_verify it cannot call, and the backend was told nothing about the case_update it now owns.
 * A prompt that names a verb the role does not have is an instruction a model can neither follow
 * nor report. The text is therefore built from the same policy row that registers the tools, and
 * `test/policy-docs.test.mjs` compares it with the row and with the README table.
 */
export function sectionText(granted = ALL_TOOLS) {
  const list = Array.isArray(granted) ? granted : []
  const has = (verb) => list.includes(verb)
  const lines = [
    has('case_run') || has('case_verify') ? 'TEST CASES (docs/cases/, host tool family):' : 'TEST CASES (docs/cases/, intake subset):',
    '  Explore with your own tools first and OBSERVE the behaviour, then persist the case. Never record a speculative test.',
    '  Record ONE case per accepted behaviour, not per requirement: one verified run may prove several requirements at once. The case keeps its primary reqId - the requirement it protects - and names the other REQs in its text; the schema does not grow a reqIds field.',
    `  Your surface is exactly: ${list.join(', ')}. A case verb outside that list is not registered for this role; do not describe a check you cannot run.`,
  ]
  if (has('case_record')) {
    lines.push('  case_record persists ONE observed case: source human for a requirement the human stated (status unverified), a named reason when it cannot be a test, a real testPath + runCommand when it can, and linkedTaskId of the task that implements it.')
  }
  if (has('case_record') || has('case_run')) {
    lines.push('  ' + SUMMARY_CONTRACT)
  }
  if (has('case_run')) {
    lines.push('  case_run EXECUTES an automated case\'s stored runCommand and records the MEASUREMENT (exit code, duration, checks, artifacts under docs/cases/runs/, and the directory it ran in - pass cwd for a red-first run in a COPY of the tree instead of pinning the command with `cd /abs/path`). Declare checks on the case - {metric, op, threshold} reads the driver\'s CASE_SUMMARY JSON, {baseline: true} ratchets against the recorded baseline, runs>1 gives median/p95 and records a mixed outcome as flaky.')
  }
  if (has('case_run') || has('case_verify')) {
    // The red-first rule is one rule, but the verb that satisfies it differs per row: case_run
    // records the measured control, case_verify the observed one. Naming both to a role that has
    // one of them is the same defect the generated section exists to prevent.
    const control = has('case_run') ? 'record the negative control with case_run mode:"red" (the driver breaks its own assertion on CASE_NEGATIVE_CONTROL)' : ''
    const manual = has('case_verify') ? 'case_verify is the MANUAL report, stamped source manual' : ''
    const observed = !has('case_run') && has('case_verify') ? ' and an automated pass needs the observed red-first run of the same command' : ''
    lines.push(`  A green run on a case with no recorded red is a measurement, not a verification: ${[control, manual].filter((part) => part !== '').join(', or ')}.${observed}`)
  }
  if (has('case_verify') && has('case_run')) {
    lines.push('  case_verify records what YOU observed - {command, output, exitCode, cwd} - with the directory included, so a red taken in a copy of the tree is not confused with a green taken here. A manual pass on an automated case does not verify it: it stays unverified until case_run measures it.')
  }
  if (has('case_update')) {
    lines.push('  case_update repairs the case itself: read it with case_get, pass expectedRevision, and know that a changed requirement, command or check returns the case to stale and drops the recorded red.')
  }
  if (has('case_suite')) lines.push('  case_suite runs a filtered set and writes a report.')
  if (has('case_gate')) lines.push('  case_gate reads the acceptance evidence of the automated cases linked to a task: status, author, who ran it, whether its test file still matches, and the reasons it is refused. A case closes a task only when a RUN measured it and neither its author nor its run was the preset that did the work; the taskboard refuses task_close on the same rule.')
  if (has('case_drift')) lines.push('  case_drift rehashes the recorded surface files and degrades a case whose test disappeared; only verified/failing/flaky can go stale.')
  if (!has('case_run') && !has('case_verify')) lines.push('  Recording is NOT verifying: a case you record stays unverified until the role that owns the work runs it in its own session, so never claim a case passed.')
  const read = has('case_get') ? 'read the case (case_get)' : 'read the case with case_list first'
  lines.push(has('case_supersede') || has('case_deprecate')
    ? `  The library is compare-and-set: ${read}, pass expectedRevision on every edit/run, and supersede/deprecate instead of deleting. A changed surface file or a missing test makes a case stale; it never erases the requirement.`
    : `  The library is compare-and-set: ${read} and pass expectedRevision on every run; a changed surface file or a missing test makes a case stale, and it never erases the requirement.`)
  return lines.join('\n')
}

/**
 * Resolve the directory a run or an observation executes in.
 *
 * WHY IT EXISTS. A red-first pair only means something when both runs happened in a tree that
 * contains the change under test. Without a recorded directory, the honest red - the one taken
 * in a COPY of the tree at the previous commit - had nowhere to be written, so the red and the
 * green of one case could have been observed in two different trees and the record could not
 * tell. `value` is absolute or relative to the session workspace; absent means the workspace,
 * which is what a run in this checkout is.
 */
export function resolveCwd(workspace, value) {
  if (value === undefined || value === null || value === '') return { cwd: workspace, cwdRelative: '.' }
  if (typeof value !== 'string') throw new Refusal('CWD_INVALID', 'cwd must be a string: an absolute path, or one relative to the session workspace')
  if (value.trim() === '') return { cwd: workspace, cwdRelative: '.' }
  const cwd = resolve(workspace, value)
  let stat
  try {
    stat = statSync(cwd)
  } catch {
    throw new Refusal('CWD_NOT_FOUND', `cwd does not exist: ${cwd}`)
  }
  if (!stat.isDirectory()) throw new Refusal('CWD_NOT_FOUND', `cwd is not a directory: ${cwd}`)
  return { cwd, cwdRelative: relative(workspace, cwd).split('\\').join('/') || '.' }
}

/**
 * Refuse a command pinned to one checkout by an absolute path.
 *
 * `cd /home/me/repo && node --test test/x.test.mjs` reads as reproducible and is not: run from a
 * copy of the tree it still executes the ORIGINAL one, so the case can never go red for a change
 * made in the copy - it is the one shape that makes an honest red impossible to record. The
 * command must be relative and the directory comes from the run itself (`cwd`), which the run
 * record stores next to the command.
 */
export function pinnedCommand(command) {
  const text = String(command ?? '')
  // Both shapes are refused: a leading `cd` into an absolute path (POSIX, drive letter or home),
  // and an absolute path anywhere in the command (`node --test /home/me/x.test.mjs`).
  const cdAbsolute = /^\s*(?:cd|pushd)\s+(?:"|')?(?:\/|[A-Za-z]:[\\/]|~)/.test(text)
  const absolute = /(?:^|[\s"'=(])(?:\/(?!\/)|[A-Za-z]:[\\/])/.test(text)
  if (!cdAbsolute && !absolute) return null
  return {
    code: 'PINNED_COMMAND',
    reason: cdAbsolute ? 'it starts with `cd` into an absolute path' : 'it contains an absolute path',
    hint: 'make the command RELATIVE and pass the directory as cwd - case_run { cwd: "<abs or workspace-relative path>" }; e.g. "node --test test/x.test.mjs" with cwd, instead of "cd /abs/tree && node --test test/x.test.mjs"',
  }
}

/** Throw when a command is pinned to one checkout. */
export function checkPinned(command, label) {
  const pinned = pinnedCommand(command)
  if (pinned !== null) {
    throw new Refusal(pinned.code, `${label} is pinned to one tree: ${pinned.reason}. ${pinned.hint}`)
  }
}

/** Validate the fields the library cannot work without. */
export function requireStrings(args, fields) {
  for (const field of fields) {
    if (typeof args?.[field] !== 'string' || args[field].trim() === '') {
      throw new Refusal('INVALID_CASE', `\`${field}\` must be a non-empty string`)
    }
  }
}

/** A recorded run: command, output excerpt, exit code and time. */
export function requireEvidence(evidence, label, workspace = process.cwd()) {
  if (evidence === null || typeof evidence !== 'object') throw new Refusal('EVIDENCE_REQUIRED', `${label} evidence is required: { command, output, exitCode, at?, cwd? }`)
  for (const field of ['command', 'output']) {
    if (typeof evidence[field] !== 'string' || evidence[field].trim() === '') throw new Refusal('EVIDENCE_REQUIRED', `${label} evidence needs \`${field}\``)
  }
  if (!Number.isInteger(evidence.exitCode)) throw new Refusal('EVIDENCE_REQUIRED', `${label} evidence needs an integer \`exitCode\``)
  // WHERE the observation was taken travels with it, exactly as it does for a measured run: an
  // observation taken in a copy of the tree and one taken in this checkout are not the same claim.
  const tree = resolveCwd(workspace, evidence.cwd)
  return {
    command: evidence.command,
    output: String(evidence.output).slice(0, 8000),
    exitCode: evidence.exitCode,
    at: typeof evidence.at === 'string' && evidence.at !== '' ? evidence.at : new Date().toISOString(),
    cwd: tree.cwd,
    cwdRelative: tree.cwdRelative,
  }
}

/** Require the caller's expected revision to match the file. */
export function checkRevision(record, expectedRevision) {
  if (!Number.isInteger(expectedRevision)) throw new Refusal('REVISION_REQUIRED', 'expectedRevision is required (read the case first; the library is compare-and-set)')
  if (record.revision !== expectedRevision) {
    throw new Refusal('REVISION_CONFLICT', `case "${record.id}" is at revision ${record.revision}, not ${expectedRevision}`, { currentRevision: record.revision })
  }
  if (CLOSED.has(record.status)) throw new Refusal('CASE_CLOSED', `case "${record.id}" is ${record.status}; record a new case instead`)
}

/** The normalised view a list returns. Light on purpose: the detail carries the runs. */
export function summary(record) {
  const runs = Array.isArray(record.runs) ? record.runs : []
  const last = runs.length > 0 ? runs[runs.length - 1] : null
  return {
    id: record.id, title: record.title, kind: record.kind, status: record.status,
    source: record.source, automated: record.automated, revision: record.revision,
    linkedTaskId: record.linkedTaskId ?? null,
    purpose: purposeOf(record.purpose),
    authorPreset: record.authorPreset ?? record.createdBy ?? null,
    tags: record.tags, lastVerified: record.lastVerified ?? null,
    provenance: record.lastVerified?.source ?? null,
    runs: runs.length,
    lastRun: last === null ? null : { runId: last.runId, at: last.at, exitCode: last.exitCode, passed: last.passed, mode: last.mode },
    baseline: record.baseline?.metrics ?? null,
    updatedAt: record.updatedAt, surfaceFiles: (record.surfaceFiles ?? []).map((entry) => entry.path),
  }
}

/** The shared execute wrapper: refusal -> value, anything else is a real bug and throws. */
export async function guarded(fn) {
  try {
    return await fn()
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, code: error.code, message: error.message, ...error.extra }
    throw error
  }
}

export const OUTPUT = {
  schema: { type: 'json' },
  render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
}

/**
 * Decide what a MANUAL observation is admissible as, and what the case becomes.
 *
 * This is the reported half of the evidence: a human or an agent typed what it observed, so the
 * result is stamped `source: 'manual'` and the tool surfaces say so. `case_run` is the measured
 * half: it executes the stored command and the plugin produces the numbers.
 *
 * ON AN AUTOMATED CASE A MANUAL PASS VERIFIES NOTHING (D-NO-NEW-STATUS). It is recorded as an
 * observation - command, output, exit code, directory and time - and the case stays unverified,
 * because "I saw it pass" is exactly the claim a self-verifying implementer can make without
 * running anything. A manual FAILURE is still a finding: it sets `failing`, and a case that only
 * ever fails is not one a gate can accept. A case already verified BY THE RUNNER keeps that
 * verification: a later observation cannot take away a measurement.
 */