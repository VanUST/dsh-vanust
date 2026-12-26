import { defineTool } from '@deepseek-ai/dsh-tools'
import { assertKnownCriteria, humanFieldProblem, surfaceEntries, workingDir, workspaceRoot } from './test-cases-helpers.mjs'
import { OUTPUT, callerIdentity, checkPinned, checkRevision, guarded, requireStrings, summary } from './test-cases-rules.mjs'
import { CLOSED, Refusal, readCase, readCases, writeCase } from './store.mjs'
import { join, relative } from 'node:path'
import { canonicalSurfaces } from './surface.mjs'
import { normalizeChecks } from './checks.mjs'
import { purposeOf } from './acceptance.mjs'
import { validWaiver } from './test-cases-gate.mjs'
import { caseVersionOf, testHashOf } from './schema.mjs'

export function createToolsUpdate(fields) {
  const { dirFor, env, mirror, record } = fields
  const CASE_UPDATE_PARAMS = {
      id: { type: 'string', required: true },
      expectedRevision: { type: 'number', required: true, description: 'The revision you read. A mismatch is refused.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer required when the case already has one: {what, why, status, fromYou}; at most 500 characters; linted against the generated language rules.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
      title: { type: 'string' }, requirement: { type: 'string' }, expected: { type: 'string' },
      steps: { type: 'array', items: { type: 'string' } },
      automated: { type: 'boolean' }, testPath: { type: 'string' }, runCommand: { type: 'string' }, reason: { type: 'string' },
      reqId: { type: 'string' }, authorRole: { type: 'string' },
      linkedTaskId: { type: 'string', description: 'The implementing task this case judges (pass an empty string to clear it). A change drops the verification: the recorded run named the previous task (RUN_MISMATCH), so the case must be measured again against the new one.' },
      authorPreset: { type: 'string', description: 'Humans only: name the author. An agent cannot change it (AUTHOR_IMMUTABLE).' },
      purpose: { type: 'string', enum: ['acceptance', 'implementation'], description: 'acceptance | implementation. An agent cannot turn an automated acceptance case into an implementation case (PURPOSE_IMMUTABLE).' },
      waiver: { type: 'object', additionalProperties: false, description: 'Human only, for switching automation off or downgrading an automated acceptance case: {reason, by: "human"}.', properties: { reason: { type: 'string' }, by: { type: 'string' } } },
      fixture: { type: 'string' }, preparation: { type: 'object', additionalProperties: true, description: 'Shared preparation conditions (replace the stored object; an empty object clears it).' }, tags: { type: 'array', items: { type: 'string' } },
      surfaceFiles: { type: 'array', items: { type: 'string' } },
      negativeControl: { type: 'string', description: 'Driver control name for a measured red (pass an empty string to clear it).' },
      criterionId: { type: 'string', description: 'The primary acceptance criterion id the case covers (AC-1), from the requirement acceptance. An id the requirement does not declare is refused (CRITERION_UNKNOWN).' },
      coveredCriterionIds: { type: 'array', items: { type: 'string' }, description: 'Every criterion id the case covers (an empty array clears them). An id the requirement does not declare is refused (CRITERION_UNKNOWN).' },
      failsWhen: { type: 'string', description: 'The defect the case must catch (automated acceptance). A change drops the verification.' },
      trigger: { type: 'string', description: 'The public input or sequence that reaches the defect. A change drops the verification.' },
      oracle: { type: 'string', description: 'Where the expected result comes from. A change drops the verification.' },
      realism: { type: 'string', description: 'The source that makes the scenario real. A change drops the verification.' },
      checks: {
        type: 'array',
        description: 'Replace the typed checks case_run evaluates (an empty array clears them).',
        items: {
          type: 'object', additionalProperties: false,
          properties: {
            name: { type: 'string' }, metric: { type: 'string' },
            op: { type: 'string', enum: ['<=', '>=', '<', '>', '==', '!='] },
            threshold: { type: 'number' }, expected: { type: 'string' },
            baseline: { type: 'boolean' }, band: { type: 'number' }, unit: { type: 'string' },
          },
        },
      },
    }
  const CASE_UPDATE_FIELDS = new Set(Object.keys(CASE_UPDATE_PARAMS))
  /**
   * The fields a case_update call may actually write, compared before the write to decide whether
   * the call changes anything. Derived fields (revision, updatedAt, history, status) are absent on
   * purpose; `testHash` is present, because a re-pin that lands on other bytes IS a change even
   * when the path and the command are the same.
   */
  const CASE_UPDATE_WRITTEN_FIELDS = ['title', 'requirement', 'expected', 'steps', 'tags', 'automated', 'testPath', 'runCommand', 'reason', 'fixture', 'surfaceFiles', 'checks', 'negativeControl', 'linkedTaskId', 'reqId', 'authorRole', 'criterionId', 'coveredCriterionIds', 'failsWhen', 'trigger', 'oracle', 'realism', 'testHash']

  const update = defineTool({
    name: 'case_update',
    description: 'Edit a case with compare-and-set on its revision. The recorded author or a human may edit (an agent cannot edit another author\'s case: AUTHOR_ONLY); a human through the panel also passes that check and the edit is recorded in history as action "owner-edit", naming the author it overrides. Every edit keeps the previous text in history and records editedBy, so a contradicting requirement is resolved without losing either version. Refuses on a stale revision (REVISION_CONFLICT) or a closed case.',
    parameters: CASE_UPDATE_PARAMS,
    output: OUTPUT,
    execute: (args, exec) => guarded(async () => {
      requireStrings(args, ['id'])
      // AN EDIT WRITES WHAT THE TOOL DECLARES, AND NOTHING ELSE. The field list and the write set
      // were two lists; a field outside the second was accepted and dropped without a word. Now
      // the parameters ARE the write set, and a key the tool does not declare is refused by name -
      // `status` most of all: a case becomes verified by a measured run or a recorded observation,
      // never by an edit.
      const unknownFields = Object.keys(args ?? {}).filter((key) => !CASE_UPDATE_FIELDS.has(key))
      if (unknownFields.length > 0) {
        const status = unknownFields.includes('status') ? ' status is not writable through case_update: use case_run (a measured run) or case_verify (a recorded observation).' : ''
        throw new Refusal('CASE_FIELD_UNKNOWN', 'case_update does not write ' + unknownFields.join(', ') + '; the fields it may change are ' + [...CASE_UPDATE_FIELDS].join(', ') + '.' + status)
      }
      const dir = dirFor(exec.agent)
      const workspace = workspaceRoot(exec.agent, fields.config)
      const { record: existing, path: existingPath } = readCase(dir, args.id)
      checkRevision(existing, args.expectedRevision)
      // THE ORACLE IS THE AUTHOR'S, OR A HUMAN'S. A case is a claim about a behaviour; whoever
      // carries out the work must not be able to rewrite the claim after seeing the result. An
      // agent that is not the recorded author is refused before anything is written, and no
      // agent may move authorship to another preset or role.
      const caller = callerIdentity(exec, env, args)
      const author = typeof existing.authorPreset === 'string' && existing.authorPreset !== ''
        ? existing.authorPreset
        : (typeof existing.createdBy === 'string' && existing.createdBy !== '' ? existing.createdBy : null)
      if (!caller.human && author !== caller.authorPreset) {
        throw new Refusal('AUTHOR_ONLY', `case "${existing.id}" was authored by ${author ?? '(nobody recorded)'}; only that author or a human may change it`)
      }
      if (!caller.human) {
        const named = typeof args.authorPreset === 'string' ? args.authorPreset.trim() : ''
        if (named !== '' && named !== author) {
          throw new Refusal('AUTHOR_IMMUTABLE', `case "${existing.id}" was authored by ${author ?? '(nobody recorded)'}; an agent cannot re-attribute it to ${named}`)
        }
        const role = typeof args.authorRole === 'string' ? args.authorRole.trim() : ''
        if (role !== '' && role.toLowerCase() !== String(existing.authorRole ?? '').trim().toLowerCase()) {
          throw new Refusal('AUTHOR_IMMUTABLE', `case "${existing.id}" names authorRole "${existing.authorRole ?? ''}"; an agent cannot re-attribute it to "${role}"`)
        }
      }
      const next = { ...existing }
      // THE HUMAN LAYER IS OWED BY A CHANGED RECORD, NOT BY EVERY CALL (owner review F3). The check
      // below is deferred until the write set is known: a call that passes only the id and the
      // revision reads a record, it does not change one.
      const human = humanFieldProblem(args.human, workingDir(exec.agent))
      if (human.ok) next.human = human.value
      for (const field of ['title', 'requirement', 'expected', 'testPath', 'runCommand', 'reason', 'fixture', 'failsWhen', 'trigger', 'oracle', 'realism']) {
        if (typeof args[field] === 'string') next[field] = args[field]
      }
      if (Array.isArray(args.steps)) {
        next.steps = args.steps.filter((step) => typeof step === 'string')
        if (next.steps.length === 0) throw new Refusal('INVALID_CASE', '`steps` must not be empty')
      }
      if (Array.isArray(args.tags)) next.tags = args.tags.filter((tag) => typeof tag === 'string')
      if (Array.isArray(args.coveredCriterionIds)) {
        const covered = [...new Set(args.coveredCriterionIds.filter((id) => typeof id === 'string' && id.trim() !== '').map((id) => id.trim().slice(0, 40)))]
        if (covered.length > 0) next.coveredCriterionIds = covered
        else delete next.coveredCriterionIds
      }
      if (typeof args.criterionId === 'string') {
        const criterionId = args.criterionId.trim().slice(0, 40)
        if (criterionId === '') delete next.criterionId
        else next.criterionId = criterionId
      }
      if (Array.isArray(args.surfaceFiles)) {
        const publicSurface = canonicalSurfaces(args.surfaceFiles.filter((path) => typeof path === 'string'), workspace)
        if (publicSurface.ok !== true) throw new Refusal(publicSurface.code, publicSurface.message)
        next.surfaceFiles = surfaceEntries(publicSurface.paths, workspace)
      }
      if (Array.isArray(args.checks)) next.checks = normalizeChecks(args.checks)
      if (typeof args.negativeControl === 'string') {
        if (args.negativeControl === '') delete next.negativeControl
        else next.negativeControl = args.negativeControl
      }
      if (typeof args.automated === 'boolean') next.automated = args.automated
      next.purpose = purposeOf(typeof args.purpose === 'string' ? args.purpose : existing.purpose)
      if (caller.human && typeof args.authorPreset === 'string' && args.authorPreset.trim() !== '') next.authorPreset = args.authorPreset.trim()
      if (typeof args.reqId === 'string' && args.reqId.trim() !== '') next.reqId = args.reqId.trim()
      if (typeof args.authorRole === 'string' && args.authorRole.trim() !== '') next.authorRole = args.authorRole.trim()
      // THE SAME RULE AS THE RECORD: an edited case may not name a criterion the requirement does
      // not have, and the refusal lists the ids it does have. Checked on the EDITED record, so a
      // change of reqId is judged against the requirement it now names.
      if (typeof args.reqId === 'string' || typeof args.criterionId === 'string' || Array.isArray(args.coveredCriterionIds)) {
        assertKnownCriteria(workspace, next.reqId, [next.criterionId, ...(Array.isArray(next.coveredCriterionIds) ? next.coveredCriterionIds : [])])
      }
      // THE IMPLEMENTING TASK IS PART OF THE CLAIM (2026-11-27). A case recorded by the verification
      // seat must name the task whose change it judges; before this field was writable the link was
      // fixed at record time, so a case recorded by TESTER could only point at the TESTER task and
      // the gate refused it SELF_AUTHORED although another seat implemented the change. Clearing it
      // is allowed for a human; an agent uses it to name the implementing row.
      if (typeof args.linkedTaskId === 'string') {
        const linked = args.linkedTaskId.trim()
        if (linked === '') delete next.linkedTaskId
        else next.linkedTaskId = linked
      }
      // SWITCHING THE EVIDENCE OFF IS NOT AN EDIT. `automated:false` turns a measured run into a
      // typed report, and `implementation` takes an acceptance case out of the acceptance rule:
      // either one is a way out of the gate rather than a repair of the case, so an agent cannot
      // take it and a human needs an explicit, recorded waiver.
      const automatedOff = existing.automated === true && next.automated !== true
      const acceptanceDowngrade = existing.automated === true && purposeOf(existing.purpose) === 'acceptance' && purposeOf(next.purpose) === 'implementation'
      if (automatedOff || acceptanceDowngrade) {
        const code = automatedOff ? 'AUTOMATED_IMMUTABLE' : 'PURPOSE_IMMUTABLE'
        const what = automatedOff
          ? 'switching automation off turns a measured run into a manual report'
          : 'moving an automated acceptance case to implementation removes it from the acceptance rule'
        if (!caller.human) throw new Refusal(code, `${what}; an agent cannot do it - record a new implementation case instead, or ask a human for a waiver {reason, by: "human"}`)
        if (!validWaiver(args.waiver)) throw new Refusal('WAIVER_REQUIRED', `${what}: it needs an explicit human waiver {reason, by: "human"}`)
        if (typeof env.waive === 'function') await env.waive(exec.agent, automatedOff ? 'automated_immutable' : 'purpose_immutable', args.waiver, { caseId: existing.id })
      }
      // The same surface requirement holds on the EDITED record, so a case cannot be saved without
      // the list the acceptance rule needs to notice a changed product file.
      if (next.automated === true && purposeOf(next.purpose) === 'acceptance') {
        const surfaces = (Array.isArray(next.surfaceFiles) ? next.surfaceFiles : []).filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.path === 'string' && entry.path !== '')
        if (surfaces.length === 0) throw new Refusal('SURFACE_FILES_REQUIRED', 'an automated acceptance case must name the surface files its test exercises; pass surfaceFiles with at least one product file')
      }
      if (next.automated === true && (typeof next.testPath !== 'string' || next.testPath.trim() === '' || typeof next.runCommand !== 'string' || next.runCommand.trim() === '')) {
        throw new Refusal('AUTOMATED_REQUIRES_TEST', 'automated:true needs testPath and runCommand')
      }
      if (next.automated === false && (typeof next.reason !== 'string' || next.reason === '')) {
        throw new Refusal('DOCUMENTED_REQUIRES_REASON', 'automated:false needs a reason')
      }
      // The pinned-command rule holds on the EDITED record, not only on the incoming field: a case
      // registered before the rule keeps its text (it stays readable), but no edit may save it
      // again until its command is relative.
      if (next.automated === true) checkPinned(next.runCommand, 'runCommand')
      if (next.automated !== true && Array.isArray(next.checks) && next.checks.length > 0) {
        throw new Refusal('CHECKS_REQUIRE_AUTOMATED', 'checks are evaluated by case_run; a documented-only case has no command to run')
      }
      // The run executes the BYTES of the test file, so an edit that changes the test binding
      // re-pins them: a new test path, automation coming back on, or an explicit testPath from the
      // author. If the bytes on disk differ from the recorded hash, that is a re-pin and it drops
      // the verification (see `hashChanged` below) - it is never a silent refresh.
      const repin = next.automated === true
        && (typeof args.testPath === 'string' || next.testPath !== existing.testPath || next.automated !== existing.automated)
      if (repin) {
        const hash = testHashOf(next, workspace)
        if (hash === null) delete next.testHash
        else next.testHash = hash
      } else if (next.automated !== true) {
        delete next.testHash
      }
      // AN EDIT THAT WRITES NOTHING NEW IS NOT AN EDIT (owner review F3). When every field this
      // call may write already holds the value it is given, the answer is the record itself: no
      // new revision, no history entry, and no human layer - a reader checking a record is not
      // asked to sign a change it did not make.
      const nothingWritten = CASE_UPDATE_WRITTEN_FIELDS.every((field) => JSON.stringify(next[field] ?? null) === JSON.stringify(existing[field] ?? null))
        && purposeOf(next.purpose) === purposeOf(existing.purpose)
        && (args.human === undefined || (human.ok && JSON.stringify(human.value) === JSON.stringify(existing.human ?? null)))
      if (nothingWritten) {
        return { ok: true, changed: false, case: summary(existing), path: relative(workspace, existingPath) }
      }
      if (!human.ok && (existing.human !== undefined || args.human !== undefined)) throw new Refusal(human.code, human.message)
      // Attribution comes from the INVOCATION, not from a caller-supplied field: a tool call is
      // an agent edit, the panel command passes actor 'human'. `source` records who stated the
      // requirement; it is not evidence that a human edited this revision.
      const editedBy = exec.actor === 'human' ? 'human' : 'agent'
      // AN OWNER EDIT IS NAMED, NOT JUST ATTRIBUTED. `editedBy` says who wrote the revision; the
      // action says it came through the owner's door, and `overridesAuthor` names the author whose
      // authorship the human bypassed. The agent branch above is unchanged and records a plain
      // `edit`.
      const overridesAuthor = caller.human && author !== null && author.toLowerCase() !== caller.authorPreset.toLowerCase() ? author : null
      next.revision = existing.revision + 1
      next.updatedAt = new Date().toISOString()
      next.history = [...(existing.history ?? []), { revision: existing.revision, at: existing.updatedAt, editedBy, action: caller.human ? 'owner-edit' : 'edit', ...(overridesAuthor === null ? {} : { overridesAuthor }), snapshot: { title: existing.title, requirement: existing.requirement, expected: existing.expected, steps: existing.steps, automated: existing.automated, testPath: existing.testPath, runCommand: existing.runCommand, reason: existing.reason, status: existing.status, checks: existing.checks ?? [], negativeControl: existing.negativeControl ?? null, linkedTaskId: existing.linkedTaskId ?? null } }]
      // ANY change to the ORACLE (requirement, expected outcome, steps, checks, surface) or to the
      // automation/test binding invalidates the previous verification: the evidence measured a
      // claim this case no longer makes. The case goes stale and its evidence is dropped, so a
      // later verification must be produced again - by a run, since only a run verifies.
      const hashChanged = (next.testHash ?? null) !== (existing.testHash ?? null)
      const bindingChanged = next.automated !== existing.automated
        || next.testPath !== existing.testPath
        || next.runCommand !== existing.runCommand
        || hashChanged
      // A surface file whose bytes moved since the record was written (re-hashed above when the
      // author passed the list) is drift, not a decision: dropping the verification here is what
      // stops an edit from laundering a quietly changed surface file.
      const surfaceDrifted = (next.surfaceFiles ?? []).some((entry) => {
        const before = (existing.surfaceFiles ?? []).find((old) => old.path === entry.path)
        return before !== undefined && before.sha256 !== entry.sha256
      })
      const pathsOf = (list) => (Array.isArray(list) ? list : []).map((entry) => (typeof entry === 'string' ? entry : entry?.path)).join('\n')
      const oracleChanged = next.expected !== existing.expected
        || JSON.stringify(next.steps ?? []) !== JSON.stringify(existing.steps ?? [])
        || JSON.stringify(next.checks ?? []) !== JSON.stringify(existing.checks ?? [])
        || pathsOf(next.surfaceFiles) !== pathsOf(existing.surfaceFiles)
        // FR5: the realism fields ARE the claim. Rewriting the defect a case catches, or the
        // input that reaches it, or its oracle, is a new claim and drops the old verification.
        || ['failsWhen', 'trigger', 'oracle', 'realism'].some((field) => (next[field] ?? '') !== (existing[field] ?? ''))
      // Re-pointing the case at another task is a change of the claim's subject: the recorded run
      // names the old task, so the verification (and its red) cannot be counted for the new one.
      // B2: a relink to the task the measured run already names needs no re-measurement; the
      // run artifact and provenance are checked against the new task id. A run of another task
      // still invalidates the verification as before.
      const runTaskId = existing.lastVerified?.runBy?.taskId ?? existing.runs?.at?.(-1)?.runBy?.taskId ?? ''
      const taskRelinked = (next.linkedTaskId ?? '') !== (existing.linkedTaskId ?? '') && (next.linkedTaskId ?? '') !== runTaskId
      if (next.requirement !== existing.requirement || oracleChanged || bindingChanged || surfaceDrifted || taskRelinked) {
        next.status = next.status === 'verified' || next.status === 'failing' || next.status === 'flaky' ? 'stale' : next.status
        next.lastVerified = null
        next.evidence = {}
        // A changed command or test invalidates the recorded red as well: it was observed against
        // bytes this case no longer names. A changed threshold does not (the driver still breaks
        // the same assertion), so the red survives a checks-only edit.
        //
        // THE RED IS KEYED ON THE BYTES, NOT ON THE SPELLING OF THE PATH (owner review F5). A re-pin
        // that lands on the same bytes names the same check - a file moved or copied, the path
        // written again after a reviewer looked at it - so the recorded red still stands and the
        // tester is not sent to repeat a run that is expected to fail. Changed bytes, a changed
        // command or automation switched off still drop it.
        if (hashChanged || next.automated !== existing.automated || next.runCommand !== existing.runCommand) {
          delete next.redFirst
          next.degraded = next.automated === true ? false : existing.degraded === true
        }
        // A RELINK KEEPS THE RED. The wrong-product red measured the same behaviour and the same
        // driver; only the green must be measured again, because the close asks the green artifact
        // about the task being closed (RUN_MISMATCH).
      }
      if (args.preparation !== undefined) {
        if (args.preparation === null || (typeof args.preparation === 'object' && !Array.isArray(args.preparation) && Object.keys(args.preparation).length === 0)) delete next.preparation
        else if (typeof args.preparation === 'object' && !Array.isArray(args.preparation)) next.preparation = args.preparation
      }
      next.caseVersion = caseVersionOf(next, workspace)
      const path = writeCase(dir, next)
      const testMirror = await mirror(exec.agent, next)
      return { ok: true, case: summary(next), path: relative(workspace, path), ...(testMirror === null ? {} : { testMirror }) }
    }),
  })

  /**
   * B4: re-pin the recorded test bytes for every case that uses one changed shared driver or test
   * file in ONE operation. The measured bytes changed, so the old verification and red are
   * dropped and the case goes stale; the record stays readable and the history keeps the reason.
   */
  const repin = defineTool({
    name: 'case_repin',
    description: 'Re-pin several cases after a shared driver or test file changed (TEST_CHANGED) in ONE operation. Selects automated cases whose testPath equals testPath, or the explicit ids. Changed bytes drop the verification and the wrong-product red (the measured bytes changed) and mark the case stale; history names the reason. Refuses a missing test file or a closed case; nothing is written for unchanged bytes.',
    parameters: {
      testPath: { type: 'string', description: 'The changed testPath shared by the cases to re-pin. Required unless ids is given.' },
      ids: { type: 'array', items: { type: 'string' }, description: 'Optional explicit case ids to re-pin.' },
      runCommand: { type: 'string', description: 'Optional new command for the same cases; a changed command also drops the red.' },
      reason: { type: 'string', required: true, description: 'Why the shared bytes changed and why re-pinning is safe.' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(async () => {
      requireStrings(args, ['reason'])
      const dir = dirFor(exec.agent)
      const workspace = workspaceRoot(exec.agent, fields.config)
      const ids = Array.isArray(args.ids) ? args.ids.filter((id) => typeof id === 'string' && id.trim() !== '') : null
      const testPath = typeof args.testPath === 'string' ? args.testPath.trim() : ''
      if (ids === null && testPath === '') throw new Refusal('REPIN_SELECTOR_REQUIRED', 'case_repin needs testPath (all automated cases using it) or ids (explicit case ids)')
      const rows = readCases(dir).filter((entry) => entry.record !== undefined)
      const candidates = rows.filter(({ record }) => ids !== null ? ids.includes(record.id) : record.automated === true && record.testPath === testPath)
      if (candidates.length === 0) throw new Refusal('NO_CASES', 'case_repin matched no case; nothing was written')
      const at = new Date().toISOString()
      const rowsOut = []
      for (const { record } of candidates) {
        if (CLOSED.has(record.status)) { rowsOut.push({ id: record.id, ok: false, code: 'CASE_CLOSED' }); continue }
        const next = { ...record }
        if (typeof args.runCommand === 'string' && args.runCommand.trim() !== '') next.runCommand = args.runCommand.trim()
        if (next.automated === true) checkPinned(next.runCommand, 'runCommand')
        const hash = next.automated === true ? testHashOf(next, workspace) : null
        if (next.automated === true && hash === null) { rowsOut.push({ id: record.id, ok: false, code: 'TEST_HASH_MISSING', message: `${record.testPath} is not readable in ${workspace}` }); continue }
        const hashChanged = (hash ?? null) !== (record.testHash ?? null)
        const commandChanged = next.runCommand !== record.runCommand
        if (!hashChanged && !commandChanged) { rowsOut.push({ id: record.id, ok: true, changed: false, revision: record.revision }); continue }
        if (next.automated === true) next.testHash = hash
        if (next.status === 'verified' || next.status === 'failing' || next.status === 'flaky') next.status = 'stale'
        next.lastVerified = null
        next.evidence = {}
        if (hashChanged || commandChanged) {
          delete next.redFirst
          next.degraded = next.automated === true ? false : record.degraded === true
        }
        next.caseVersion = caseVersionOf(next, workspace)
        next.revision = (Number.isInteger(record.revision) ? record.revision : 0) + 1
        next.updatedAt = at
        next.history = [...(Array.isArray(record.history) ? record.history : []), { revision: record.revision, at, editedBy: 'agent', action: 'repin', reason: args.reason, testPath: next.testPath }]
        const path = writeCase(dir, next)
        await mirror(exec.agent, next)
        rowsOut.push({ id: next.id, ok: true, changed: true, revision: next.revision, status: next.status, path: relative(workspace, path) })
      }
      const failed = rowsOut.filter((row) => row.ok === false).length
      return { ok: failed === 0, changed: rowsOut.filter((row) => row.changed === true).length, failed, results: rowsOut }
    }),
  })

  return { CASE_UPDATE_FIELDS, CASE_UPDATE_PARAMS, CASE_UPDATE_WRITTEN_FIELDS, repin, update }
}
