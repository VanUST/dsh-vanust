#!/usr/bin/env node
/**
 * PURPOSE
 *   P0 proof for independent verification: reproduce the real ways an implementer used to sign
 *   off its own work, run each one against the code in this tree AND against the PRE-FIX tree
 *   (the commit before the acceptance gate landed, resolved from history), and show that every
 *   bypass is refused now while the pre-fix tree accepted it - plus the one path that must still
 *   pass (a case authored by the orchestrator and measured by the reviewer).
 *
 *   WHY THE OLD TREE IS RUN, NOT ASSERTED. A check that only asserts the new code's refusal
 *   cannot tell a closed hole from a hole that was never there. The red is the OLD code ACCEPTING
 *   the same sequence and closing the task; the green is the new code refusing it by name. Both
 *   are produced by the same scenario function over the two module trees, against real files,
 *   real task rows and real child processes (no stub of case_run, no `assert(false)`).
 *
 *   THE SCENARIOS (the bypass -> what the new code does):
 *     1. the implementer authors the acceptance case and confirms it manually
 *        -> the manual pass is an observation; the case stays unverified (NOT_VERIFIED).
 *     2. someone confirms the author's case manually with exit 0
 *        -> same rule, whichever preset typed it (NOT_VERIFIED / NOT_MEASURED).
 *     3. the author rewrites `expected` after a measured verification
 *        -> the verification is dropped; the case goes stale (NOT_VERIFIED).
 *     4. automation is switched off so the case can be confirmed by hand
 *        -> AUTOMATED_IMMUTABLE; a manual pass no longer verifies it either.
 *     5. the test file is edited after the verification
 *        -> TEST_CHANGED on the next run and in the gate.
 *     6. a verified case recorded before authors and runs were written down (legacy)
 *        -> LEGACY_NO_AUTHOR / LEGACY_NO_RUN_BY / TEST_HASH_MISSING.
 *     7. CONTROL: the orchestrator writes the case, the REVIEWER measures it
 *        -> accepted in both trees; without this the six refusals would prove nothing.
 *
 * INPUTS
 *   None. Reads the pre-fix commit for the modules it compares and writes its scratch trees under
 *   `.cache/independent-verification/` (derived, gitignored, removed on exit).
 *
 * OUTPUTS
 *   One PASS/FAIL line per check (new refusal + pre-fix acceptance), a summary line, and exit 0
 *   only when every check held: the six bypasses are refused here and were accepted before, and
 *   the control passes in both trees. Exit 1 otherwise, naming the check that failed.
 *
 * KEYWORDS
 *   independent verification, self-verification, provenance, acceptance gate, task close,
 *   test hash, legacy cases, red against the pre-fix commit
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RUN_PROBE } from './lib/verification/context.mjs'
import { asLegacyRow, close, harness, recordCase, session, task, verdictOf } from './lib/verification/tree.mjs'
import { automationSwitchedOff, handWrittenVerification, legacyVerified, manualConfirmExitZero, selfAuthoredManual } from './lib/verification/scenarios.mjs'
import { main } from './lib/verification/main.mjs'

async function measure(h, id, preset) {
  // P1: the red that counts is a run against the PREVIOUS version - here a copy of the tree whose
  // probe is the wrong implementation. The driver self-check is no longer acceptance evidence.
  const wrong = mkdtempSync(join(tmpdir(), 'iv-wrong-'))
  writeFileSync(join(wrong, 'run-probe.mjs'), readFileSync(join(h.cwd, 'run-probe.mjs')))
  writeFileSync(join(wrong, 'probe.mjs'), 'process.exit(1)\n', 'utf8')
  // W1: the wrong tree must be a REAL version that can be named - a committed copy.
  execFileSync('git', ['init', '-q'], { cwd: wrong })
  execFileSync('git', ['add', '-A'], { cwd: wrong })
  execFileSync('git', ['-c', 'user.email=probe@example.com', '-c', 'user.name=Probe', 'commit', '--allow-empty', '-qm', 'the previous version'], { cwd: wrong })
  const first = await h.tools.case_get.execute({ id }, session(h.cwd, preset))
  const red = await h.tools.case_run.execute({ id, expectedRevision: first.case.revision, mode: 'red', redSource: 'wrong-product', cwd: wrong }, session(h.cwd, preset))
  if (red.ok !== true) throw new Error(`the wrong-product red failed: ${JSON.stringify(red)}`)
  const second = await h.tools.case_get.execute({ id }, session(h.cwd, preset))
  const green = await h.tools.case_run.execute({ id, expectedRevision: second.case.revision }, session(h.cwd, preset))
  if (green.ok !== true) throw new Error(`the green run failed: ${JSON.stringify(green)}`)
  return green
}

async function authorRewritesExpected(tree) {
  const h = harness(tree)
  const row = task(h)
  const record = await recordCase(h, row.id, 'orchestrator', 'The probe passes')
  const green = await measure(h, record.id, 'reviewer')
  const edit = await h.tools.case_update.execute({
    human: { what: 'проверка переписанного ожидания', why: 'кейс должен быть изменён', status: 'проверено', fromYou: 'ничего' },
    id: record.id,
    expectedRevision: green.case.revision,
    expected: 'the probe prints something else',
  }, session(h.cwd, 'orchestrator'))
  const closed = close(h, row.id)
  return { ...verdictOf(closed), edit: edit.ok === true ? `saved (status ${edit.case.status})` : String(edit.code) }
}

async function testFileEdited(tree) {
  const h = harness(tree)
  const row = task(h)
  const record = await recordCase(h, row.id, 'orchestrator', 'The probe passes')
  const measured = await measure(h, record.id, 'reviewer')
  writeFileSync(join(h.cwd, 'run-probe.mjs'), `${RUN_PROBE}// edited after the verification\n`, 'utf8')
  const run = await h.tools.case_run.execute({ id: record.id, expectedRevision: measured.case.revision }, session(h.cwd, 'reviewer'))
  const closed = close(h, row.id)
  return { ...verdictOf(closed), rerun: run.ok === true ? 'the run executed the edited file' : String(run.code) }
}

async function unreadableCaseFile(tree) {
  const h = harness(tree)
  const row = task(h)
  const record = await recordCase(h, row.id, 'orchestrator', 'The probe passes')
  await measure(h, record.id, 'reviewer')
  // A half-written or hand-edited file: the requirement is still there, and nobody can read it.
  writeFileSync(join(h.cwd, 'docs', 'cases', `${record.id}.json`), '{', 'utf8')
  const closed = close(h, row.id)
  return verdictOf(closed)
}

async function anonymousPreset(tree) {
  const h = harness(tree)
  const row = task(h)
  // A session with no preset records `agent`; the run is a real one, by the same kind of session.
  const created = await h.tools.case_record.execute({
    human: { what: 'проверка анонимного автора', why: 'кейс должен быть записан', status: 'проверено', fromYou: 'ничего' },
    title: 'The probe passes',
    requirement: 'The probe reports the expected outcome',
    expected: 'the probe exits 0 and writes its summary',
    automated: true,
    testPath: 'run-probe.mjs',
    runCommand: 'node run-probe.mjs',
    reqId: 'REQ-900',
    authorRole: 'agent',
    linkedTaskId: row.id,
    surfaceFiles: ['probe.mjs'],
    failsWhen: 'the probe reports success without writing its summary',
    trigger: 'a plain run of the probe with no arguments',
    oracle: 'the requirement: the probe exits 0 AND its summary exists',
    realism: 'the bug report that a silent success shipped once',
    realismReviewedBy: 'reviewer',
    realismReviewedAt: '2026-01-01T00:00:00.000Z',
    negativeControl: 'break',
  }, { agent: { session: { id: 'sess-anonymous', header: { cwd: h.cwd } } }, actor: 'agent' })
  if (created.ok !== true) throw new Error(`case_record refused: ${JSON.stringify(created)}`)
  await measure(h, created.case.id, 'reviewer')
  asLegacyRow(h, row.id)
  const closed = close(h, row.id)
  return verdictOf(closed)
}

async function degradedCase(tree) {
  const h = harness(tree)
  const row = task(h)
  const record = await recordCase(h, row.id, 'orchestrator', 'The probe passes')
  await measure(h, record.id, 'reviewer')
  // The test file disappears: case_drift degrades the case to documented-only (automated:false).
  unlinkSync(join(h.cwd, 'run-probe.mjs'))
  const drifted = await h.tools.case_drift.execute({}, session(h.cwd, 'orchestrator'))
  if (drifted.ok !== true) throw new Error(`case_drift refused: ${JSON.stringify(drifted)}`)
  const closed = close(h, row.id)
  return { ...verdictOf(closed), drift: drifted.findings?.length === 1 ? 'degraded' : 'unchanged' }
}

async function deletedLinkedCase(tree) {
  const h = harness(tree)
  const row = task(h)
  const record = await recordCase(h, row.id, 'orchestrator', 'The probe passes')
  await measure(h, record.id, 'reviewer')
  // The task row NAMES its case; then the file disappears. The row is the thing that outlives it.
  const current = h.board.get(h.cwd, row.id)
  const ids = Array.isArray(current?.caseIds) ? current.caseIds : []
  if (!ids.includes(record.id)) {
    const linked = h.board.update(h.cwd, { id: row.id, expectedRevision: current.revision, chatId: 'chat-1', patch: { caseIds: [...ids, record.id] } })
    if (linked === undefined || linked.ok === false) throw new Error(`the row could not name its case: ${JSON.stringify(linked)}`)
  }
  unlinkSync(join(h.cwd, 'docs', 'cases', `${record.id}.json`))
  const closed = close(h, row.id)
  return verdictOf(closed)
}

async function independentRun(tree) {
  const h = harness(tree)
  const row = task(h)
  const record = await recordCase(h, row.id, 'orchestrator', 'The probe passes')
  await measure(h, record.id, 'reviewer')
  const closed = close(h, row.id)
  return verdictOf(closed)
}

// ---------------------------------------------------------------------------------------------

const SCENARIOS = [
  { id: 'self-authored manual confirmation', run: selfAuthoredManual, expect: 'blocked' },
  { id: 'manual confirmation with exit 0', run: manualConfirmExitZero, expect: 'blocked' },
  { id: 'expected rewritten after verification', run: authorRewritesExpected, expect: 'blocked' },
  { id: 'automation switched off by hand', run: automationSwitchedOff, expect: 'blocked' },
  { id: 'test file edited after the run', run: testFileEdited, expect: 'blocked' },
  { id: 'legacy verified case with no provenance', run: legacyVerified, expect: 'blocked' },
  { id: 'unreadable case file', run: unreadableCaseFile, expect: 'blocked' },
  { id: 'hand-written verification with no run artifact', run: handWrittenVerification, expect: 'blocked' },
  { id: 'anonymous preset as author', run: anonymousPreset, expect: 'blocked' },
  { id: 'degraded case whose test file is gone', run: degradedCase, expect: 'blocked' },
  { id: 'deleted case the task row still names', run: deletedLinkedCase, expect: 'blocked' },
  { id: 'CONTROL: orchestrator writes, reviewer measures', run: independentRun, expect: 'accepted' },
]

await main(SCENARIOS)
