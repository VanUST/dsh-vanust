import { Refusal, libraryDir, readCases } from './store.mjs'
import { requireEvidence } from './test-cases-rules.mjs'
import { existsSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { gateRows } from './acceptance.mjs'
import { checkCase } from './journal.mjs'

export function verificationPlan(record, args, workspace) {
  if (typeof args.passed !== 'boolean') throw new Refusal('EVIDENCE_REQUIRED', 'passed must be true or false')
  const evidence = requireEvidence(args.evidence, 'verification', workspace)
  if (record.degraded === true) {
    throw new Refusal('TEST_REQUIRED', 'this case was degraded to documented-only because its test disappeared; restore the test and record it as automated before verifying again')
  }
  if (record.automated === true) {
    const testPath = typeof record.testPath === 'string' ? record.testPath : ''
    if (testPath === '' || !existsSync(join(workspace, testPath))) {
      throw new Refusal('TEST_REQUIRED', `automated case needs its test file present: ${testPath === '' ? '(no testPath)' : testPath}`)
    }
    const runCommand = typeof record.runCommand === 'string' ? record.runCommand.trim() : ''
    if (runCommand === '') throw new Refusal('TEST_REQUIRED', 'automated case needs a runCommand')
    if (evidence.command.trim() !== runCommand) {
      throw new Refusal('COMMAND_MISMATCH', `evidence.command must be the case's runCommand (${runCommand})`)
    }
    if (args.passed === true) {
      if (evidence.exitCode !== 0) throw new Refusal('EVIDENCE_NOT_GREEN', 'the observed pass must have exitCode 0')
      // The observed red is still worth keeping when the caller has one - it is evidence of the
      // failure that was fixed - but it is not what makes this case verified, and its absence is
      // no longer an error: the observation cannot verify anything either way.
      const red = args.redFirst === undefined || args.redFirst === null ? null : requireEvidence(args.redFirst, 'red-first', workspace)
      if (red !== null && red.command.trim() !== runCommand) {
        throw new Refusal('COMMAND_MISMATCH', `redFirst.command must be the case's runCommand (${runCommand})`)
      }
      if (red !== null && red.exitCode === 0) throw new Refusal('RED_FIRST_REQUIRED', 'red-first evidence must show the test FAILING (non-zero exit) before the fix')
      const measured = record.lastVerified !== null && typeof record.lastVerified === 'object' && record.lastVerified.source === 'runner'
      return {
        evidence: {
          observation: { ...evidence, passed: true, source: 'manual' },
          ...(red === null ? {} : { redFirst: { ...red, source: 'manual' } }),
          commit: args.commit ?? null,
          source: 'manual',
        },
        redFirst: red === null ? undefined : { ...red, source: 'manual' },
        status: measured ? record.status : 'unverified',
        lastVerified: measured ? record.lastVerified : null,
        action: 'observed-manual',
        note: measured
          ? 'observed manually; the case keeps its measured verification'
          : 'observed manually; a manual pass does not verify an automated case - run it with case_run',
      }
    }
    return {
      evidence: { run: { ...evidence, passed: false, source: 'manual' }, redFirst: null, commit: args.commit ?? null, source: 'manual' },
      redFirst: null,
      status: 'failing',
      lastVerified: null,
      action: 'failed-manual',
    }
  }
  if (args.passed === true && evidence.exitCode !== 0) {
    throw new Refusal('EVIDENCE_NOT_GREEN', 'a documented-only pass must be a green observation (exitCode 0)')
  }
  return {
    evidence: { observation: { ...evidence, passed: args.passed === true, source: 'manual' }, commit: args.commit ?? null, source: 'manual' },
    redFirst: null,
    status: args.passed ? 'verified' : 'failing',
    lastVerified: args.passed ? { at: evidence.at, command: evidence.command, exitCode: evidence.exitCode, source: 'manual', commit: args.commit ?? null } : null,
    action: args.passed ? 'verified-manual' : 'failed-manual',
  }
}

/**
 * The acceptance rule: every AUTOMATED ACCEPTANCE case linked to this task (or this case) must
 * pass `acceptanceOf`, and each one is returned with its provenance either way.
 *
 * WHAT REPLACED "status is verified". That single test accepted a case its own implementer had
 * just recorded and confirmed, a case verified before anyone recorded who ran it, and a case
 * whose test file had been rewritten after the run. The rule now lives in
 * `lib/acceptance.mjs` so the taskboard, `case_gate` and the CLI read one implementation.
 *
 * `implementerPreset` is the preset of the session that DOES the task. Without it the gate cannot
 * establish independence and refuses: an unknown implementer is not an independent one.
 */
export function acceptanceFor(rows, options = {}) {
  // One implementation, shared with the CLI: see lib/acceptance.mjs (gateRows) for the difference
  // between a task that NAMES its cases (caseIds) and a legacy row scanned by linkedTaskId.
  return gateRows(rows, options)
}

/**
 * The read-only gate the taskboard consumes (`ctx.provide('cases', …)`).
 *
 * `context.implementerPreset` is the preset of the session that does the task, read from the
 * taskboard row by the caller. It is optional so an older caller still compiles, and a missing
 * value FAILS CLOSED: every acceptance case blocks with `IMPLEMENTER_UNKNOWN` instead of passing
 * because nothing was compared.
 */
export function gateForTask(cwd, taskId, context = {}) {
  const dir = libraryDir(cwd, context)
  const rows = readCases(dir)
  // THE JOURNAL IS PART OF READING THE LIBRARY. A case file that changed without a recorded write
  // is reported as an error (which the taskboard turns into `cases_unreadable`, a refusal): a gate
  // that cannot trust the bytes must not answer green.
  const journalErrors = []
  // `dir` may be the relative library path from the config: the journal lives beside the files, so
  // the check resolves it once against the workspace instead of against the process cwd.
  const absDir = isAbsolute(dir) ? dir : resolve(cwd, dir)
  for (const row of rows) {
    if (row?.record === undefined || row.record === null) continue
    const status = checkCase(absDir, row.record.id, join(absDir, `${row.record.id}.json`))
    if (status.status === 'mismatch' || status.status === 'broken') journalErrors.push({ id: row.record.id, code: 'CASE_JOURNAL_MISMATCH', message: status.detail ?? 'the case does not match its journal' })
  }
  const { blockers, evidence, errors: gateErrors, ok: gateOk, linked } = acceptanceFor(rows, {
    taskId,
    workspace: cwd,
    dir,
    implementerPreset: context?.implementerPreset,
    knownPresets: context?.knownPresets,
    // THE ROW OWNS THE LINK. Without this, deleting a case file silently satisfies the task.
    ...(Array.isArray(context?.caseIds) ? { caseIds: context.caseIds } : {}),
    // P1 residual (S4): an INDEPENDENT task counts only a case whose realism an independent party
    // signed; a proof/case task does not ask for that judgement.
    ...(typeof context?.verification === 'string' && context.verification === 'independent' ? { requireRealismSignoff: true } : {}),
    ...(context?.caseAuthorOnly === true ? { caseAuthorOnly: true } : {}),
  })
  // A hand-edited case is refused as evidence for an INDEPENDENT task (the level whose acceptance
  // rests on the library) and reported for every other question: a proof task's close must not
  // fail because some unrelated file was edited by hand. `case_get` refuses the edit either way.
  const verification = typeof context?.verification === 'string' ? context.verification.trim() : ''
  const errors = [...gateErrors, ...(verification === 'independent' ? journalErrors : [])]
  const ok = gateOk && (verification !== 'independent' || journalErrors.length === 0)
  const base = {
    ok,
    blockers,
    evidence,
    errors,
    // Present only when the question came from a row that NAMES its cases: the caller can then
    // tell "this task owes no case" (an empty list) from "this row predates the link".
    ...(Array.isArray(linked) ? { linked } : {}),
    ...(journalErrors.length === 0 ? {} : { journal: journalErrors }),
    implementerPreset: typeof context?.implementerPreset === 'string' && context.implementerPreset !== '' ? context.implementerPreset : null,
  }

  // P2: CRITERIA COVERAGE, ONLY FOR A TASK WHOSE LEVEL ASKS FOR IT.
  //   `proof` and `case` close on the owner's own proof: the taskboard does not even call this gate
  //   for them. `independent` closes only when EVERY criterion has an ACCEPTABLE case that names
  //   it (`criterionId`), because "a case exists" and "the claim was checked" are different facts.
  //   A row with no level (written before P2) keeps the pre-P2 answer exactly.
  if (verification !== 'independent') return base
  // B2: a CASE-AUTHOR task's whole product is the case library; its own measured run closes it,
  // not a case covering its own acceptance criteria (CRITERIA_UNCOVERED was the extra gate).
  if (context?.caseAuthorOnly === true) return base
  const criteria = (Array.isArray(context?.criteria) ? context.criteria : [])
    .filter((criterion) => criterion !== null && typeof criterion === 'object' && typeof criterion.id === 'string' && criterion.id.trim() !== '')
    .map((criterion) => ({ id: criterion.id.trim(), text: typeof criterion.text === 'string' ? criterion.text : '' }))
  if (criteria.length === 0) {
    return {
      ...base,
      ok: false,
      code: 'CRITERIA_REQUIRED',
      coverage: [],
      message: `this task is level "independent" and states no acceptance criteria: with nothing to cover, "another preset checked it" cannot be judged. Add the criteria (task_update criteria) or lower the level to proof/case`,
    }
  }
  const caseById = new Map()
  for (const row of rows) {
    if (row !== null && typeof row === 'object' && row.record !== undefined && row.record !== null && typeof row.record.id === 'string') caseById.set(row.record.id, row.record)
  }
  const blockedIds = new Set(blockers.map((blocker) => blocker?.id).filter((id) => typeof id === 'string'))
  const acceptable = evidence.map((entry) => entry?.id).filter((id) => typeof id === 'string' && !blockedIds.has(id))
  const coverage = criteria.map((criterion) => {
    const covering = acceptable.find((caseId) => {
      const record = caseById.get(caseId)
      if (record === undefined || record === null) return false
      // THE CASE'S OWN DECLARATION, THE SAME ONE THE ANALYSIS RECORD READS: criterionId is the
      // primary criterion and coveredCriterionIds names the rest of a multi-criterion case.
      const declared = Array.isArray(record.coveredCriterionIds) ? record.coveredCriterionIds.map((id) => String(id)) : []
      return record.criterionId === criterion.id || declared.includes(criterion.id)
    })
    return { id: criterion.id, text: criterion.text, covered: covering !== undefined, caseId: covering ?? null }
  })
  const uncovered = coverage.filter((entry) => entry.covered !== true)
  if (uncovered.length === 0) return { ...base, verification, ok: base.ok, code: undefined, coverage }
  const described = uncovered.map((entry) => `${entry.id}${entry.text === '' ? '' : ` (${entry.text})`}`)
  return {
    ...base,
    ok: false,
    verification,
    code: 'CRITERIA_UNCOVERED',
    coverage,
    message: `not every acceptance criterion is covered by an acceptable case: ${described.join(', ')}; a case covers a criterion only when it names it (criterionId or coveredCriterionIds) and it is acceptable evidence (measured, independent, not stale). Record a case for each missing criterion`,
  }
}

/**
 * Build the twelve tools against one config.
 *
 * `env.shell` is the harness execution seam when the host mounted it; without it (tests, the
 * CLI) the runner falls back to its own `sh -c` executor. Either way the command comes from the
 * case, not from the caller.
 */
/** FR8: a waiver is complete only with a reason and the human. */
export function validWaiver(waiver) {
  return waiver !== null && typeof waiver === 'object' && typeof waiver.reason === 'string' && waiver.reason.trim() !== '' && waiver.by === 'human'
}

