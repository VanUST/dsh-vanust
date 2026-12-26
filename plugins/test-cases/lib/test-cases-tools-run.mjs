import { defineTool } from '@deepseek-ai/dsh-tools'
import { workingDir, workspaceRoot } from './test-cases-helpers.mjs'
import { isAbsolute, join, relative } from 'node:path'
import { KINDS, OUTPUT, STATUSES, SUMMARY_CONTRACT, callerIdentity, checkRevision, guarded, name, requireStrings, resolveCwd, summary } from './test-cases-rules.mjs'
import { CLOSED, Refusal, readCase, readCases, writeCase } from './store.mjs'
import { acceptanceFor, verificationPlan } from './test-cases-gate.mjs'
import { fileHash, testHashState, textHash } from './schema.mjs'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { gitState, preparationRecords, recordRun, retryAffected, runAttempts, runPreparations } from './runner.mjs'
import { redFailureKind } from './proof-rule.mjs'
import { collectVerdicts } from './verdicts.mjs'
export function createToolsRun(fields) {
  const { config, dirFor, env, executor, knownPresets, mirror, record } = fields
  const workspaceFor = (agent) => workspaceRoot(agent, config)
  const verify = defineTool({
    name: 'case_verify',
    description: 'Record a MANUAL observation of a case: what you ran and what you saw, stamped source "manual" so it is never presented as a measurement. On an AUTOMATED case a manual pass is an observation only: the case stays unverified and lastVerified stays null (a case already verified by the runner keeps that verification); a manual failure sets failing. On a documented-only case it records the observation command/output. Use case_run to execute the stored command and actually verify. Refuses to invent a pass.',
    parameters: {
      id: { type: 'string', required: true },
      expectedRevision: { type: 'number', required: true },
      passed: { type: 'boolean', required: true, description: 'True when the run/observation showed the expected outcome.' },
      evidence: { type: 'object', additionalProperties: false, description: '{ command, output, exitCode, at?, cwd? } of the green/observation run. cwd is absolute or workspace-relative; default the session workspace.', properties: { command: { type: 'string' }, output: { type: 'string' }, exitCode: { type: 'number' }, at: { type: 'string' }, cwd: { type: 'string' } } },
      redFirst: { type: 'object', additionalProperties: false, description: 'Automated only: { command, output, exitCode, at?, cwd? } of the observed failing run before the fix. exitCode must be non-zero.', properties: { command: { type: 'string' }, output: { type: 'string' }, exitCode: { type: 'number' }, at: { type: 'string' }, cwd: { type: 'string' } } },
      commit: { type: 'string', description: 'Optional git commit at verification time.' },
      notes: { type: 'string' },
      verdicts: { type: 'array', description: 'R-CLOSE per-requirement verdicts recorded on this observation next to its exact run: [{analysisRecord, requirementId, taskId, runId, checked?, failure?, untested?}]. Role and session are stamped by the harness; passed is the verdict outcome (false is an objection). One case may name several requirements; a neighbour does not count.', items: { type: 'object', additionalProperties: false, properties: { analysisRecord: { type: 'string', required: true }, requirementId: { type: 'string', required: true }, taskId: { type: 'string', required: true }, runId: { type: 'string', required: true }, checked: { type: 'string' }, failure: { type: 'string' }, untested: { type: 'string' } } } },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(() => {
      requireStrings(args, ['id'])
      const dir = dirFor(exec.agent)
      const workspace = workspaceFor(exec.agent)
      const { record } = readCase(dir, args.id)
      checkRevision(record, args.expectedRevision)
      const plan = verificationPlan(record, args, workspace)
      const verdicts = collectVerdicts(record, args, exec, env)
      if (verdicts.length > 0) record.verdicts = [...(Array.isArray(record.verdicts) ? record.verdicts : []), ...verdicts].slice(-200)
      record.evidence = plan.evidence
      record.status = plan.status
      record.lastVerified = plan.lastVerified
      // B4: a measured wrong-product red is the evidence the acceptance rule asks for; a manual
      // observation must not replace it with an unmeasured manual claim.
      const measuredWrongProduct = record.redFirst !== null && typeof record.redFirst === 'object'
        && record.redFirst.source === 'wrong-product' && record.redFirst.redSource === 'runner'
      if (plan.redFirst !== null && plan.redFirst !== undefined && !measuredWrongProduct) record.redFirst = plan.redFirst
      if (plan.status === 'verified') {
        record.surfaceFiles = (record.surfaceFiles ?? []).map((entry) => ({ path: entry.path, sha256: fileHash(join(workspace, entry.path)) ?? entry.sha256 }))
      }
      record.revision += 1
      record.updatedAt = new Date().toISOString()
      const action = plan.action ?? (plan.status === 'verified' ? 'verified-manual' : 'failed-manual')
      record.history = [...(record.history ?? []), {
        revision: record.revision - 1,
        at: record.updatedAt,
        editedBy: exec.actor === 'human' ? 'human' : 'agent',
        action,
        ...(plan.note === undefined ? {} : { reason: plan.note }),
        notes: args.notes ?? null,
      }]
      const path = writeCase(dir, record)
      return {
        ok: true,
        case: summary(record),
        evidence: record.evidence,
        ...(verdicts.length === 0 ? {} : { verdicts }),
        path: relative(workspace, path),
        ...(plan.note === undefined ? {} : { note: plan.note }),
      }
    }),
  })
  /**
   */
  const run = defineTool({
    name: 'case_run',
    description: 'Execute a case\'s STORED runCommand and record the measured result: exit code, duration, stdout/stderr under docs/cases/runs/, the driver\'s CASE_SUMMARY checks and its artifacts. ' + SUMMARY_CONTRACT + ' A green run with no recorded red is a measurement but NOT a verification (needsRed); mode "red" runs the negative control (CASE_NEGATIVE_CONTROL) and must FAIL. Only this measured evidence reaches status verified; case_verify is the manual report.',
    parameters: {
      id: { type: 'string', required: true },
      expectedRevision: { type: 'number', required: true, description: 'The revision you read. A mismatch is refused, so two runs cannot race a record.' },
      mode: { type: 'string', enum: ['green', 'red'], description: 'green (default) executes the case; red executes its negative control and must FAIL.' },
      runs: { type: 'number', description: 'Repeat the command 1-5 times. A mixed outcome is recorded as flaky; the metrics keep the series with median/p95. Default 1.' },
      timeoutMs: { type: 'number', description: 'Per-run timeout in ms (1000-600000, default 120000). A timeout is a failed run.' },
      control: { type: 'string', description: 'Red only, negative-control: the control name passed as CASE_NEGATIVE_CONTROL. The driver must break its own assertion when it sees it.' },
      redSource: { type: 'string', enum: ['negative-control', 'wrong-product'], description: 'Red only (default negative-control). negative-control runs the driver self-check; wrong-product runs the stored command in cwd - a copy of the previous version or a named wrong implementation - with NO control hooks, and expects it to FAIL. Only the wrong-product red makes an acceptance case acceptable.' },
      setBaseline: { type: 'boolean', description: 'Seed the ratchet from this passing run: every numeric metric\'s median becomes the baseline.' },
      cwd: { type: 'string', description: 'Directory the stored command runs in: absolute, or relative to the session workspace (default: the workspace). Recorded with the run, so a red and a green name the tree they were observed in. Use it for a red-first run in a COPY of the tree instead of pinning the command with \`cd /abs/path\`.' },
      commit: { type: 'string', description: 'Optional commit you attribute the run to; HEAD and dirty state are recorded automatically.' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(async () => {
      requireStrings(args, ['id'])
      const dir = dirFor(exec.agent)
      const workspace = workspaceFor(exec.agent)
      const { record } = readCase(dir, args.id)
      checkRevision(record, args.expectedRevision)
      if (record.automated !== true) throw new Refusal('NOT_AUTOMATED', `case "${record.id}" is documented-only; it has no command to run`)
      if (record.degraded === true) throw new Refusal('TEST_REQUIRED', 'this case was degraded because its test disappeared; restore the test first')
      if (typeof record.runCommand !== 'string' || record.runCommand.trim() === '') throw new Refusal('TEST_REQUIRED', 'automated case needs a runCommand')
      if (typeof record.testPath !== 'string' || record.testPath === '' || !existsSync(join(workspace, record.testPath))) {
        throw new Refusal('TEST_REQUIRED', `automated case needs its test file present: ${typeof record.testPath === 'string' && record.testPath !== '' ? record.testPath : '(no testPath)'}`)
      }
      // THE RUN IS BOUND TO THE BYTES. The case froze the test file's hash when it was registered
      // or re-pinned; a run whose file no longer hashes to it would measure code the case never
      // named, so it is refused by name instead of producing a green over an unknown check.
      const hashes = testHashState(record, workspace)
      if (hashes.recorded === null) {
        throw new Refusal('TEST_HASH_MISSING', `case "${record.id}" records no hash of ${record.testPath}; re-record it (case_record) or re-pin the test with case_update { testPath }, so the run is bound to the bytes it measures`)
      }
      if (!hashes.ok) {
        throw new Refusal('TEST_CHANGED', `${record.testPath} changed since the case recorded its hash (${hashes.recorded.slice(0, 12)}… -> ${hashes.actual === null ? 'missing' : `${hashes.actual.slice(0, 12)}…`}); review the change, then re-pin it with case_update { testPath } and run again`)
      }
      const mode = args.mode === 'red' ? 'red' : 'green'
      const rawRedSource = args.redSource === 'wrong-product' ? 'wrong-product' : 'negative-control'
      let redSource = rawRedSource
      // A WRONG-PRODUCT RED MUST RUN IN A REAL OTHER TREE. An empty directory, a path back to this
      // checkout, a tree without the test file, or a tree that cannot name its version all produce
      // a "red" that proves nothing: the command would fail for the wrong reason. Refused as a
      // tree problem, before a single byte is measured.
      let wrongTreeGit = null
      if (mode === 'red' && rawRedSource === 'wrong-product') {
        const other = resolveCwd(workspace, args.cwd)
        const inside = relative(workspace, other.cwd)
        const problems = []
        if (typeof args.cwd !== 'string' || args.cwd.trim() === '') problems.push('no cwd was given')
        // (a) OUTSIDE the workspace: a stub under docs/cases/ is inside it and would borrow the
        // workspace tree, its git HEAD and its dependencies. `relative` returns an ABSOLUTE path
        // when the two paths are on different drives (Windows), which is outside and not inside:
        // the check is `isAbsolute` first for that reason.
        else if (inside === '' || (!isAbsolute(inside) && !inside.startsWith('..'))) problems.push('cwd is inside the session workspace')
        if (problems.length === 0 && !existsSync(join(other.cwd, record.testPath))) problems.push(`the test file ${record.testPath} is not in that tree`)
        // (b) the SAME test bytes: the red must fail because the PRODUCT differs, not the test.
        if (problems.length === 0) {
          // D1: compare the LINES, not the bytes - a `core.autocrlf=true` clone is the same check
          // with CRLF line endings, and refusing it was a false refusal on Windows.
          const redTestHash = textHash(join(other.cwd, record.testPath))
          const liveTestHash = textHash(join(workspace, record.testPath))
          if (redTestHash === null) problems.push(`the test file ${record.testPath} is not readable in that tree`)
          else if (liveTestHash !== null && redTestHash !== liveTestHash) {
            throw new Refusal('WRONG_PRODUCT_TEST_MISMATCH', `the test file in ${other.cwd} is not the one in this workspace, so the red would measure a different check; copy the tree with the same test bytes`)
          }
        }
        // (c) the PRODUCT must be there: a tree with only the test proves the test fails against
        // nothing, not against another implementation.
        if (problems.length === 0) {
          const product = (record.surfaceFiles ?? [])
            .map((entry) => (typeof entry === 'string' ? entry : entry?.path))
            .filter((path) => typeof path === 'string' && path !== '' && path !== record.testPath && !path.replaceAll('\\', '/').startsWith('docs/cases/'))
          if (product.length === 0) problems.push('the case names no product surface file, so there is no wrong product to run against')
          const missing = product.filter((path) => !existsSync(join(other.cwd, path)))
          if (missing.length > 0) problems.push(`the product is missing from that tree: ${missing.join(', ')}`)
        }
        if (problems.length === 0) {
          // (d) an EARLIER version: the same HEAD as this checkout is the same code.
          wrongTreeGit = gitState(other.cwd)
          if (wrongTreeGit.head === null) problems.push('that tree is not a git checkout, so the version it is cannot be named')
          else {
            const mine = gitState(workspace)
            if (mine.head !== null && mine.head === wrongTreeGit.head) {
              throw new Refusal('WRONG_PRODUCT_HEAD_NOT_PREVIOUS', `${other.cwd} is at the same commit as this workspace (${mine.head.slice(0, 12)}), so it is not a previous version: check out the version before the change, or break it deliberately and say so`)
            }
          }
        }
        if (problems.length > 0) {
          throw new Refusal('WRONG_PRODUCT_TREE_INVALID', `a wrong-product red must run in a copy of the previous version (or a named wrong implementation): ${problems.join('; ')}. Copy the tree outside this workspace, keep the same test bytes and the product, and pass its path as cwd`)
        }
      }
      const control = typeof args.control === 'string' && args.control !== '' ? args.control : (typeof record.negativeControl === 'string' ? record.negativeControl : '')
      // A wrong-product red needs no control: nothing breaks on purpose, the OTHER TREE fails.
      if (mode === 'red' && redSource !== 'wrong-product' && control === '') {
        throw new Refusal('NEGATIVE_CONTROL_REQUIRED', 'a red run needs a control: pass control, or record negativeControl on the case (the driver breaks its own assertion when it receives CASE_NEGATIVE_CONTROL). For a wrong-product red pass redSource: "wrong-product" with cwd pointing at the other tree')
      }
      // WHERE the run happens is part of the evidence: a command relative to a copy of the tree is
      // what makes the recorded red real, and the record keeps the directory beside the command.
      const tree = resolveCwd(workspace, args.cwd)
      // WHO ran it comes from the session, not from the caller: the gate compares this preset with
      // the task's implementer, and a field the caller fills would be a field the caller forges.
      const runBy = {
        preset: callerIdentity(exec, env, {}).authorPreset,
        sessionId: exec?.agent?.session?.id ?? null,
        taskId: typeof record.linkedTaskId === 'string' && record.linkedTaskId !== '' ? record.linkedTaskId : null,
      }
      const attempt = await runAttempts({
        workspace,
        cwd: tree.cwd,
        dir,
        record,
        runId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        runs: args.runs,
        timeoutMs: args.timeoutMs,
        mode,
        control,
        redSource,
        runBy,
        exec: executor,
      })
      if (mode === 'red' && attempt.controlHeld !== true) {
        throw new Refusal(
          redSource === 'wrong-product' ? 'WRONG_PRODUCT_DID_NOT_FAIL' : 'NEGATIVE_CONTROL_DID_NOT_FAIL',
          redSource === 'wrong-product'
            ? `the case passed against the tree in ${tree.cwd}, so that tree is not the wrong product: a wrong-product red must FAIL there (previous version, or the named wrong implementation)`
            : 'the negative control exited 0 (or timed out); a red run must FAIL for the control to prove the check can fail',
        )
      }
      if (mode === 'red') {
        // R-H29: a red that failed on an import, launch or preparation is not a behavioural red.
        const nonBehaviour = (attempt.attempts ?? []).map((entry) => ({ kind: redFailureKind(entry.run), stderr: typeof entry.run?.stderr === 'string' ? entry.run.stderr : '' })).find((entry) => entry.kind !== 'behaviour')
        if (nonBehaviour !== undefined) {
          throw new Refusal('RED_NOT_BEHAVIOUR', `the red run failed as ${nonBehaviour.kind}, not on the behaviour being checked; fix the run so the failure is the checked behaviour: ${nonBehaviour.stderr.slice(0, 200)}`)
        }
      }
      const folded = recordRun(record, { workspace, attempt, mode, setBaseline: args.setBaseline === true, commit: typeof args.commit === 'string' ? args.commit : null, runBy })
      if (folded.record.lastVerified !== null && folded.record.lastVerified !== undefined) {
        folded.record.lastVerified = { ...folded.record.lastVerified, cwd: tree.cwd, cwdRelative: tree.cwdRelative }
      }
      folded.verdict = { ...folded.verdict, cwd: tree.cwd, cwdRelative: tree.cwdRelative }
      const path = writeCase(dir, folded.record)
      const testMirror = await mirror(exec.agent, folded.record)
      return { ok: true, case: summary(folded.record), verdict: folded.verdict, runBy, path: relative(workspace, path), ...(testMirror === null ? {} : { testMirror }) }
    }),
  })

  /**
   * Run every automated case that matches a filter, record each, and write the report a gate or a
   * CI job reads. The suite is a WRITER: it moves every case it ran to its measured status.
   */
  const retry = defineTool({
    name: 'case_retry',
    description: 'Retry the still-open affected measurements of one confirmed environment cause. Input is only causeId: open rows in the preparation records are matched by caseId/caseVersion/checkId; the dependency probe must pass; an old version is not run, a changed case is measured as the full new version; each attempt gets a new preparationId.',
    parameters: {
      causeId: { type: 'string', required: true, description: 'The causeId from the preparation record.' },
      runs: { type: 'number', description: 'Runs per case, 1-5. Default 1.' },
      timeoutMs: { type: 'number' },
      commit: { type: 'string' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(async () => {
      const workspace = workspaceFor(exec.agent)
      const dir = dirFor(exec.agent)
      const runBy = { preset: callerIdentity(exec, env, {}).authorPreset, sessionId: exec?.agent?.session?.id ?? null, taskId: null }
      return retryAffected({ workspace, dir, causeId: args.causeId, executor, timeoutMs: args.timeoutMs ?? 120000, runs: args.runs === undefined ? 1 : Number(args.runs), runBy, commit: typeof args.commit === 'string' ? args.commit : null })
    }),
  })
  const suite = defineTool({
    name: 'case_suite',
    description: 'Execute every automated case matching a filter (tag/kind/status), record each run, write docs/cases/runs/suites/<suiteId>.json and return the per-case verdicts. A case that is not verified makes the suite not green; the report is the artifact a gate or a CI job reads.',
    parameters: {
      tag: { type: 'string' }, kind: { type: 'string', enum: KINDS }, status: { type: 'string', enum: STATUSES },
      runs: { type: 'number', description: 'Runs per case, 1-5. Default 1.' },
      timeoutMs: { type: 'number' }, commit: { type: 'string' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(async () => {
      const dir = dirFor(exec.agent)
      const workspace = workspaceFor(exec.agent)
      const rows = readCases(dir)
      const candidates = rows.filter((row) => row.record !== undefined
        && row.record.automated === true
        && !CLOSED.has(row.record.status)
        && (args.tag === undefined || (row.record.tags ?? []).includes(args.tag))
        && (args.kind === undefined || row.record.kind === args.kind)
        && (args.status === undefined || row.record.status === args.status))
      if (candidates.length === 0) throw new Refusal('EMPTY_SUITE', 'no automated case matches this filter')
      const suiteId = `suite-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
      const runBy = { preset: callerIdentity(exec, env, {}).authorPreset, sessionId: exec?.agent?.session?.id ?? null, taskId: null }
      const prepared = await runPreparations({ workspace, dir, records: candidates.map((row) => row.record), suiteId, executor, timeoutMs: args.timeoutMs ?? 120000 })
      const preparations = prepared.entries
      const prepByCase = prepared.byCase
      const results = []
      for (const row of candidates) {
        const record = row.record
        const preparation = prepByCase.get(record.id)
        if (preparation !== undefined && preparation.ok !== true) {
          results.push({ id: record.id, status: record.status, skipped: 'PREPARATION_FAILED', causeId: preparation.causeId, preparationId: preparation.preparationId, passed: false, flaky: false, needsRed: false, checks: [] })
          continue
        }
        // A case whose test bytes are unknown or changed is not run: the suite reports it as not
        // green with the named reason, so one legacy case cannot be measured over the wrong code.
        const hashes = testHashState(record, workspace)
        if (hashes.recorded === null || !hashes.ok) {
          const skipped = hashes.recorded === null ? 'TEST_HASH_MISSING' : 'TEST_CHANGED'
          results.push({ id: record.id, status: record.status, skipped, passed: false, flaky: false, needsRed: false, checks: [] })
          continue
        }
        const attempt = await runAttempts({ workspace, dir, record, runId: `${suiteId}-${record.id}`, runs: args.runs, timeoutMs: args.timeoutMs, runBy, exec: executor })
        const folded = recordRun(record, { workspace, attempt, commit: typeof args.commit === 'string' ? args.commit : null, runBy })
        writeCase(dir, folded.record)
        results.push({ id: record.id, status: folded.verdict.status, runId: folded.verdict.runId, passed: folded.verdict.passed, flaky: folded.verdict.flaky, needsRed: folded.verdict.needsRed === true, checks: folded.verdict.checks })
      }
      // A skipped case is never green, whatever its recorded status says.
      const failed = results.filter((entry) => entry.status !== 'verified' || entry.skipped !== undefined)
      const reportDir = join(dir, 'runs', 'suites')
      const reportPath = join(reportDir, `${suiteId}.json`)
      mkdirSync(reportDir, { recursive: true })
      writeFileSync(reportPath, `${JSON.stringify({ suiteId, at: new Date().toISOString(), runBy, filter: { tag: args.tag ?? null, kind: args.kind ?? null, status: args.status ?? null }, preparations, checked: results.length, verified: results.length - failed.length, failed: failed.length, cases: results }, null, 2)}\n`, 'utf8')
      try {
        const reports = readdirSync(reportDir).filter((name) => name.endsWith('.json')).sort()
        for (const name of reports.slice(0, Math.max(0, reports.length - 50))) rmSync(join(reportDir, name), { force: true })
      } catch {
        // Derived reports; a failed prune is not a failed suite.
      }
      return { ok: true, suiteId, checked: results.length, verified: results.length - failed.length, failed: failed.length, green: failed.length === 0, cases: results, report: relative(workspace, reportPath) }
    }),
  })

  /**
   * The read-only verdict the taskboard also enforces on close: an AUTOMATED ACCEPTANCE case
   * linked to the task must be verified by a measured run, written and run by presets that are
   * not the implementer's, over the test bytes it recorded. Documented-only and implementation
   * cases never block.
   */
  const gate = defineTool({
    name: 'case_gate',
    description: 'Read-only acceptance verdict for a task or a case: every linked automated acceptance case with its provenance (status, author, who ran it, whether its test file still matches) and the reasons it is refused. The taskboard refuses task_close on the same rule. Independence is judged against the task\'s implementer preset: pass implementerPreset, or let the taskboard service supply it; with no preset the gate fails closed.',
    parameters: {
      taskId: { type: 'string', description: 'Check every automated acceptance case linked to this task id.' },
      id: { type: 'string', description: 'Check one case.' },
      implementerPreset: { type: 'string', description: 'The preset of the session that did the work. Default: read from the taskboard row of taskId (or of the case\'s linked task).' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(() => {
      if (typeof args.taskId !== 'string' && typeof args.id !== 'string') throw new Refusal('INVALID_CASE', 'pass taskId or id')
      const dir = dirFor(exec.agent)
      const workspace = workspaceFor(exec.agent)
      const rows = readCases(dir)
      const human = exec?.actor === 'human'
      const named = typeof args.implementerPreset === 'string' && args.implementerPreset.trim() !== '' ? args.implementerPreset.trim() : ''
      let taskId = args.taskId
      if (typeof args.id === 'string') {
        const row = rows.find((entry) => entry.record !== undefined && entry.record.id === args.id)
        if (taskId === undefined && row !== undefined && typeof row.record.linkedTaskId === 'string') taskId = row.record.linkedTaskId
      }
      // The task ROW is the authority for both facts: which preset did the work, and which cases
      // the row owns. Reading them from one place is what keeps this gate and task_close identical.
      const taskRow = typeof env.taskRowFor === 'function' ? env.taskRowFor(workspace, taskId) : undefined
      const fromTask = typeof taskRow?.preset === 'string' && taskRow.preset !== ''
        ? taskRow.preset
        : (typeof env.taskPresetFor === 'function' ? env.taskPresetFor(workspace, taskId) : undefined)
      const taskPreset = typeof fromTask === 'string' && fromTask !== '' ? fromTask : undefined
      const caseIds = Array.isArray(taskRow?.caseIds) && args.taskId !== undefined ? taskRow.caseIds : undefined
      // WHO DID THE WORK IS NOT THE CALLER'S WORD. An agent asking "would this pass if the
      // implementer were someone else?" is asking the gate to prove a counterfactual; the only
      // honest implementer is the one on the task row. A human (the panel) may name it, and so may
      // a caller outside an agent session (the CLI passes it directly to the same rule).
      const implementerPreset = human ? (named !== '' ? named : taskPreset) : taskPreset
      const presetSource = implementerPreset === undefined ? null : (human && named !== '' ? 'argument' : 'task')
      const verdict = acceptanceFor(rows, {
        taskId: args.taskId,
        id: args.id,
        workspace,
        dir,
        implementerPreset,
        knownPresets,
        ...(caseIds === undefined ? {} : { caseIds }),
      })
      return {
        ok: verdict.ok,
        taskId: args.taskId ?? null,
        caseId: args.id ?? null,
        implementerPreset: implementerPreset ?? null,
        presetSource,
        ...(human || named === '' || named === taskPreset ? {} : { warning: `implementerPreset "${named}" was ignored: it is read from the task row, not from the caller` }),
        checked: rows.length,
        ...verdict,
      }
    }),
  })

  return { gate, retry, run, suite, verify }
}
