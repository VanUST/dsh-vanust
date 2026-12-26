/**
 * PURPOSE
 *   Turn a test that a role actually performed into durable, reproducible knowledge in the
 *   repository - and EXECUTE it: one case per accepted behaviour, stored under `docs/cases/`,
 *   written only through this tool family so the schema and the evidence trail cannot drift.
 *
 *   The deployment rule used to be "no autotests". The honest rule is "no SPECULATIVE tests":
 *   explore with the role's own tools, reproduce the behaviour, and only then persist the case.
 *   A case is either AUTOMATED (a real test file plus the exact command that runs it) or
 *   DOCUMENTED-ONLY (steps, expected outcome and a named reason why it cannot be a test). An
 *   automated case is RUN by `case_run`, which records the MEASUREMENT (exit code, duration,
 *   the driver's CASE_SUMMARY metrics/hashes/artifacts, the declared checks), while `case_verify`
 *   is the manual report and is stamped `source: manual`. A green run with no recorded red is a
 *   measurement, not a verification; the measured red is a negative control. Every run keeps
 *   stdout/stderr and artifacts under `docs/cases/runs/` (gitignored, last 20 per case).
 *
 *   The business requirement survives either way; a missing test or a changed surface file makes
 *   the case STALE, never deleted.
 *
 *   WHOSE EVIDENCE IT IS. A case records WHO wrote it (`authorPreset`, `authorSessionId`, taken
 *   from the calling session - an agent cannot name another author) and WHO ran it (`runBy` on
 *   every measured run). It is either an ACCEPTANCE case (it can close a task) or an
 *   IMPLEMENTATION case (the implementer's own test, useful, never acceptance). Only a case that
 *   is automated, `verified` by the RUNNER, written by one preset and run by another, and whose
 *   test file still hashes to the recorded value can close a task; the taskboard asks the same
 *   rule through `gateForTask`. A manual observation of an automated case no longer verifies it:
 *   it records what was seen and leaves the case unverified (D-NO-NEW-STATUS).
 *
 * INPUTS
 *   Config (all optional):
 *     dir       - library root, relative to the session workspace. Default `docs/cases`.
 *     roles     - override the per-preset tool policy (see DEFAULT_ROLE_TOOLS).
 *     shownInPrompt - whether to contribute a short status section. Default true.
 *
 * OUTPUTS
 *   Twelve host tools (registered per agent according to the role policy):
 *     case_record, case_update, case_verify, case_run, case_suite, case_gate, case_list,
 *     case_get, case_supersede, case_deprecate, case_remove, case_drift.
 *   A `cases` service (ctx.provide) with `gateForTask`, consumed by the taskboard's close gate.
 *   One `/test-cases` command for the client panel, over the same tool objects.
 *   Every refusal is a value `{ ok:false, code, message }` with a stable code, never a throw;
 *   the model gets the same word the client panel shows.
 * KEYWORDS
 *   test cases, case library, case runner, typed checks, metrics, baseline, flaky, artifacts,
 *   red-first, negative control, drift, stale, compare-and-set, supersede, deprecate,
 *   requirement intake, docs/cases
 * BEHAVIOUR ON EDGE CASES
 *   - automated:true without testPath + runCommand -> `AUTOMATED_REQUIRES_TEST`.
 *   - automated:false without a reason -> `DOCUMENTED_REQUIRES_REASON`; checks on a
 *     documented-only case -> `CHECKS_REQUIRE_AUTOMATED`.
 *   - case_update/case_verify/case_run/case_supersede/case_deprecate without the current
 *     revision -> `REVISION_CONFLICT` carrying the current revision; the file is not touched.
 *   - automated manual verification without an observed red run -> `RED_FIRST_REQUIRED`;
 *     verification without a command/output/exit -> `EVIDENCE_REQUIRED`.
 *   - case_run on a documented-only/degraded/missing-test case -> `NOT_AUTOMATED` or
 *     `TEST_REQUIRED`; a red run without a control -> `NEGATIVE_CONTROL_REQUIRED`; a control
 *     that exits 0 -> `NEGATIVE_CONTROL_DID_NOT_FAIL`.
 *   - a declared check whose metric is absent from the summary FAILS (`metric_missing`), it does
 *     not pass; `runs>1` with a mixed outcome is recorded as `flaky`. The summary contract the
 *     driver must write (CASE_SUMMARY: metrics/hashes/artifacts/coveredCriterionIds/notes) is
 *     named in the case_record and case_run text, not only enforced after the run.
 *   - an agent's realism sign-off must name a preset other than the author: `"human"` is
 *     `REALISM_SIGNOFF_HUMAN_CLAIM`, other free text `REALISM_SIGNOFF_NOT_A_PRESET`; the owner's
 *     human review is written through the panel.
 *   - `case_verify` on an automated case records a MANUAL observation: a pass leaves the status
 *     unverified (a measured run is what verifies), a failure is `failing`. A documented-only
 *     case is unchanged: its observation is all the evidence it can have.
 *   - `case_update` is the AUTHOR's or a human's: an agent that is not the recorded author gets
 *     `AUTHOR_ONLY`, and no agent may change `authorPreset`/`authorRole` (`AUTHOR_IMMUTABLE`).
 *     A human-origin edit passes that check and is recorded as `action: "owner-edit"` with
 *     `overridesAuthor` naming the author it bypassed. A changed expected/steps/checks/surfaceFiles/automation drops the verification (`stale`);
 *     switching automation OFF or an acceptance case to `implementation` is refused to an agent
 *     (`AUTOMATED_IMMUTABLE`/`PURPOSE_IMMUTABLE`) and needs a human waiver otherwise. A call that
 *     writes nothing new answers the record as it stands: no revision and no human layer (the
 *     layer is owed by a CHANGED record). A re-pin of `testPath` to the SAME test bytes keeps the
 *     recorded red - a move or a copy names the same check - while changed bytes or a changed
 *     command drop it.
 *   - `case_run` and `case_suite` execute only the test file the case recorded: no `testHash` is
 *     `TEST_HASH_MISSING` (re-record the case), different bytes are `TEST_CHANGED`.
 *   - a superseded/deprecated case is CLOSED: edits, runs and verifications refuse `CASE_CLOSED`.
 *   - drift on a FLAGGABLE case (verified/failing/flaky) whose test file is gone degrades it to
 *     automated:false with a reason and status stale; an unverified case reports the change
 *     without claiming a regression, and the requirement stays.
 * ACCEPTS: R-CHAIN R-PROSE R-SEAT
 * PROOF: node scripts/chain-proof.mjs
 */


import { ALL_TOOLS, INTAKE_TOOLS, sectionText } from './lib/test-cases-rules.mjs'

export { ALL_TOOLS, DEFAULT_ROLE_TOOLS, INTAKE_TOOLS, SUMMARY_CONTRACT, inject, name, pinnedCommand, sectionText } from './lib/test-cases-rules.mjs'
export { createTools } from './lib/test-cases-tools.mjs'
export { apply } from './lib/test-cases-apply.mjs'
export { gateForTask, validWaiver, verificationPlan } from './lib/test-cases-gate.mjs'
export { driftFor, slugify } from './lib/schema.mjs'
export { auditPromise, readinessOf } from './lib/promise-audit.mjs'
export { redFailureKind, criterionGaps, continuousUiEvidence, returnToPlanned, evidenceScope, auditRuleCopies, postAcceptanceDefect } from './lib/proof-rule.mjs'
export { readCase, safeCaseId, writeCase } from './lib/store.mjs'

/** The full prompt section: the surface of a role that records, runs, edits and verifies. */
export const SECTION_FULL = sectionText(ALL_TOOLS)

/** The intake section: the orchestrator's surface (record, list, get, drift, gate). */
export const SECTION_INTAKE = sectionText(INTAKE_TOOLS)
