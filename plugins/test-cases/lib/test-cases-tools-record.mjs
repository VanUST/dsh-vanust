import { DEFAULT_ROLE_TOOLS, KINDS, OUTPUT, SUMMARY_CONTRACT, callerIdentity, checkPinned, guarded, requireStrings, summary } from './test-cases-rules.mjs'
import { Refusal, libraryDir, writeCase } from './store.mjs'
import { shellExec, spawnExec } from './runner.mjs'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { assertKnownCriteria, humanFieldProblem, surfaceEntries, workingDir, workspaceRoot } from './test-cases-helpers.mjs'
import { join, relative } from 'node:path'
import { purposeOf } from './acceptance.mjs'
import { validWaiver } from './test-cases-gate.mjs'
import { caseVersionOf, slugify, testHashOf } from './schema.mjs'
import { normalizeChecks } from './checks.mjs'
import { canonicalSurfaces } from './surface.mjs'
import { existsSync } from 'node:fs'

export function createToolsRecord(fields) {
  const { config, env } = fields
  const knownPresets = Object.keys(config.roles !== null && typeof config.roles === 'object' ? config.roles : DEFAULT_ROLE_TOOLS)
  /** Mirror one written case into the project state, when the core is mounted. */
  const mirror = async (agent, record) => {
    if (typeof env.mirror !== 'function' || record === undefined || record === null) return null
    try {
      return await env.mirror(agent, record)
    } catch {
      return null
    }
  }
  const dirFor = (agent) => libraryDir(workspaceRoot(agent, config), config)
  const executor = env.shell !== undefined && env.shell !== null ? shellExec(env.shell) : spawnExec()

  const record = defineTool({
    name: 'case_record',
    description: 'Persist ONE observed test case in docs/cases/. Use after exploring and reproducing the behaviour, never to speculate. automated:true REQUIRES testPath + runCommand (a real test file and the exact command) and freezes the test file hash; automated:false REQUIRES a reason (why it cannot be a test) plus steps and expected. The AUTHOR is taken from the calling session (an agent cannot name another one). purpose:"acceptance" (default) can close a task; "implementation" is your own test and never closes one. source:human records a requirement stated by the human (status unverified, no verification claimed). ' + SUMMARY_CONTRACT,
    parameters: {
      title: { type: 'string', required: true, description: 'Short outcome-focused title; it becomes the case id.' },
      requirement: { type: 'string', required: true, description: 'The business requirement this case protects, in one or two sentences.' },
      kind: { type: 'string', enum: KINDS, description: 'regression (must keep working) | scenario (a flow a user walks).' },
      steps: { type: 'array', items: { type: 'string' }, description: 'How to reproduce, in order. For automated cases: what the test does.' },
      expected: { type: 'string', required: true, description: 'The observable expected outcome.' },
      automated: { type: 'boolean', description: 'true when a real test file exists and was run; false for documented-only.' },
      testPath: { type: 'string', description: 'Repository-relative path of the test that encodes this case (automated only).' },
      runCommand: { type: 'string', description: 'Exact command that runs that test (automated only). The driver must write the measurement to $CASE_SUMMARY (JSON: metrics, hashes, artifacts, coveredCriterionIds, notes?); a declared check reads metrics[metric] and a missing metric fails the run.' },
      reason: { type: 'string', description: 'Why this case cannot be automated (documented-only only).' },
      fixture: { type: 'string', description: 'Optional fixture/seed the case needs.' },
      preparation: { type: 'object', additionalProperties: true, description: 'Optional shared preparation conditions: {buildKind, buildHash, realCwd, mode, prepareCommand, inputHashes, environment, fixtureHash, initialState, isolation, probe}. The library derives preparationId from these conditions; compatible cases run the prepareCommand once.' },
      tags: { type: 'array', items: { type: 'string' }, description: 'Free tags for filtering.' },
      surfaceFiles: { type: 'array', items: { type: 'string' }, description: 'Repository-relative files whose change invalidates this verification.' },
      source: { type: 'string', enum: ['human', 'agent'], description: 'Who stated the requirement. Default agent.' },
      linkedTaskId: { type: 'string', description: 'Optional taskboard task that implements this requirement.' },
      reqId: { type: 'string', description: 'The REQ this test protects (REQ-001). Required: a test without a requirement proves nothing the register can close.' },
      authorRole: { type: 'string', description: 'The role that authored the test (orchestrator for acceptance tests, backend for implementation tests). Required: the author of an acceptance test must not be its implementer.' },
      authorPreset: { type: 'string', description: 'The preset that authors the case. An agent should OMIT it: the plugin takes the calling session\'s preset and refuses a different value (AUTHOR_IMMUTABLE). A human using the panel may name the author.' },
      purpose: { type: 'string', enum: ['acceptance', 'implementation'], description: 'acceptance (default) is evidence for closing a task; implementation is the implementer\'s own test and never closes one.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer required on a new case: {what, why, status, fromYou}; at most 500 characters together; linted against the generated language rules.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
      waiver: { type: 'object', additionalProperties: false, description: 'Explicit waiver of test_req_required: {reason, by: "human"}; written to the state journal.', properties: { reason: { type: 'string' }, by: { type: 'string' } } },
      checks: {
        type: 'array',
        description: 'Typed checks case_run evaluates from the driver\'s CASE_SUMMARY: {name?, metric, op?, threshold?|expected?|baseline?, band?, unit?}. A check with none of threshold/expected/baseline is refused. The check reads metrics[metric] from the CASE_SUMMARY JSON; a metric the summary does not carry fails the run (metric_missing).',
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
      negativeControl: { type: 'string', description: 'Driver control name for a measured red: the driver must break its own assertion when it receives CASE_NEGATIVE_CONTROL. This is the driver self-check; an acceptance case also needs a wrong-product red (case_run redSource:"wrong-product" in a copy of the previous version).' },
      // REALISM (FR5). A test can pass, fail on demand, and still prove nothing about the product:
      // the trigger may be unreachable, the oracle may restate the implementation. These four
      // fields make the tester state the claim, and the gate returns them with the evidence.
      failsWhen: { type: 'string', description: 'Required for an automated acceptance case: the defect this case must catch, in one sentence (what goes wrong, not where).' },
      trigger: { type: 'string', description: 'Required for an automated acceptance case: the public input or sequence a real user or producer sends that reaches the defect.' },
      oracle: { type: 'string', description: 'Required for an automated acceptance case: where the expected result comes from - the requirement, a contract, a domain invariant - never from reading the implementation.' },
      // P2: the criterion this case covers. The id is the task's own stable id; the close counts
      // criteria, so a case that names none covers none.
      // REALISM SIGN-OFF (P1 residual, S4). Presence of failsWhen/trigger/oracle/realism is
      // checkable; whether the scenario is REAL is a judgement. It is recorded as a sign-off by a
      // preset that did not write the case, and an independent task counts only signed cases.
      realismReviewedBy: { type: 'string', description: 'Which preset confirmed that the scenario is real: a preset id other than the author, never a free-text name. Required for an automated acceptance case; the author\'s own preset is refused (REALISM_SIGNOFF_SELF) and an agent cannot claim a human review (REALISM_SIGNOFF_HUMAN_CLAIM). A human review is recorded by the owner through the panel.' },
      realismReviewedAt: { type: 'string', description: 'ISO time of that confirmation, recorded with the case.' },
      criterionId: { type: 'string', description: 'The acceptance criterion this case covers (the id from the task, for example AC-1). An independent task closes only when every criterion has an acceptable case that names it.' },
      coveredCriterionIds: { type: 'array', items: { type: 'string' }, description: 'All criterion ids this case measures (CASE_SUMMARY.coveredCriterionIds). criterionId stays the first for old readers; a run refreshes this set from the driver summary.' },
      realism: { type: 'string', description: 'Required for an automated acceptance case: the source that makes the scenario real - a bug report, a user path, production-shaped data, a contract, a domain invariant.' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(async () => {
      requireStrings(args, ['title', 'requirement', 'expected'])
      const kind = KINDS.includes(args.kind) ? args.kind : 'regression'
      const automated = args.automated === true
      // WHO wrote this, and WHAT it is for. Both come from the invocation: the author from the
      // session, the purpose from the caller (default acceptance).
      const caller = callerIdentity(exec, env, args)
      const purpose = purposeOf(args.purpose)
      // FR11: a test belongs to a REQ and names its author. A case without either is refused
      // before the file is written (test_req_required).
      const reqId = typeof args.reqId === 'string' ? args.reqId.trim() : ''
      let authorRole = typeof args.authorRole === 'string' ? args.authorRole.trim() : ''
      if (!caller.human && authorRole !== '') {
        // THE ROLE LABEL IS THE AUTHOR'S TOO. An agent whose preset is backend that writes
        // "orchestrator" as authorRole forges the one field a reader uses to tell the writer from
        // the implementer, so the stored value is the session's preset, not the caller's word.
        if (authorRole.toLowerCase() !== caller.authorPreset.toLowerCase()) {
          throw new Refusal('AUTHOR_IMMUTABLE', `authorRole is the calling session's preset (${caller.authorPreset}); an agent cannot record a case under "${authorRole}"`)
        }
        authorRole = caller.authorPreset
      }
      if (reqId === '' || authorRole === '') {
        if (args.waiver === undefined) throw new Refusal('TEST_REQ_REQUIRED', 'a case needs reqId (the REQ it protects) and authorRole (who wrote it); pass both, or an explicit waiver {reason, by: "human"}')
        if (!validWaiver(args.waiver)) throw new Refusal('WAIVER_REQUIRED', 'a waiver needs {reason, by: "human"}; both fields are required')
        if (typeof env.waive === 'function') await env.waive(exec.agent, 'test_req_required', args.waiver, { caseId: slugify(args.title) })
      }
      if (automated) {
        requireStrings(args, ['testPath', 'runCommand'])
        checkPinned(args.runCommand, 'runCommand')
      } else if (typeof args.reason !== 'string' || args.reason.trim() === '') {
        throw new Refusal('DOCUMENTED_REQUIRES_REASON', 'automated:false needs a `reason` naming why this case cannot be a test')
      }
      const source = args.source === 'human' ? 'human' : 'agent'
      const checks = normalizeChecks(args.checks)
      if (automated !== true && checks.length > 0) {
        throw new Refusal('CHECKS_REQUIRE_AUTOMATED', 'checks are evaluated by case_run; a documented-only case has no command to run')
      }
      // R-H27: a user-visible scenario is proven continuously, with the substantive intermediate
      // states named and at least one content check measured from the driver summary. A screenshot
      // artifact alone, or a scenario that names only the final result, cannot close the case.
      if (automated && kind === 'scenario' && purpose === 'acceptance') {
        const scenarioSteps = (Array.isArray(args.steps) ? args.steps : []).filter((step) => typeof step === 'string' && step.trim() !== '')
        if (scenarioSteps.length < 2) {
          throw new Refusal('SCENARIO_INTERMEDIATE_REQUIRED', 'an automated scenario case must name its continuous scenario steps, including the substantive intermediate states, not only the final result')
        }
        if (checks.length === 0) {
          throw new Refusal('SCENARIO_CHECKS_REQUIRED', 'an automated scenario case must declare content checks (checks); screenshot artifacts without a measured content check do not prove the intermediate or final state')
        }
      }
      // AN AUTOMATED ACCEPTANCE CASE NAMES ITS SURFACE. The test hash pins the test file; the
      // surface list pins the product files the test exercises. A forgotten import is still
      // invisible here - this list is as good as the author's care - but an empty list makes every
      // product change invisible, so it is refused.
      const surfaces = (Array.isArray(args.surfaceFiles) ? args.surfaceFiles : []).filter((path) => typeof path === 'string' && path.trim() !== '')
      if (automated && purpose === 'acceptance' && surfaces.length === 0) {
        throw new Refusal('SURFACE_FILES_REQUIRED', 'an automated acceptance case must name the surface files its test exercises (surfaceFiles); without them a changed product file cannot invalidate the verification')
      }
      // FR5: an automated acceptance case states its claim - what defect it catches, through which
      // real input, with an oracle that does not come from the implementation, and the source that
      // makes the scenario realistic. A test that cannot answer these is a restatement of the code.
      const realism = {}
      for (const [field, code] of [['failsWhen', 'FAILS_WHEN_REQUIRED'], ['trigger', 'TRIGGER_REQUIRED'], ['oracle', 'ORACLE_REQUIRED'], ['realism', 'REALISM_REQUIRED']]) {
        const value = typeof args[field] === 'string' ? args[field].trim() : ''
        if (automated && purpose === 'acceptance' && value === '') {
          throw new Refusal(code, 'an automated acceptance case must state ' + field + ' - what it catches, how a real input reaches it, where the expected result comes from, and what makes the scenario real. The tester writes it; the gate returns it with the evidence')
        }
        if (value !== '') realism[field] = value
      }
      // A SIGN-OFF, NOT A BOOLEAN. The scenario is real when somebody who was not the author says
      // so; the record keeps who and when, so a reader can weigh it. An automated acceptance case
      // without one is refused, and the author cannot sign for itself.
      let reviewedBy = typeof args.realismReviewedBy === 'string' ? args.realismReviewedBy.trim() : ''
      const reviewedAt = typeof args.realismReviewedAt === 'string' ? args.realismReviewedAt.trim() : ''
      if (automated && purpose === 'acceptance') {
        if (reviewedBy === '' || reviewedAt === '') {
          throw new Refusal('REALISM_SIGNOFF_REQUIRED', 'an automated acceptance case needs a realism sign-off: pass realismReviewedBy (a preset that did not author this case) and realismReviewedAt (ISO time); presence of the four fields is checkable, whether the scenario is real is a judgement somebody must make')
        }
        // A SIGN-OFF NAMES A PRESET, NOT A CLAIM. "human" used to pass as a free string, so an
        // agent could write the owner's review itself; the owner's review is recorded through the
        // panel (exec.actor === "human"), never asserted by a tool call. The named preset is
        // normalised to the policy row's id and must differ from the author's.
        const signer = knownPresets.find((preset) => preset.toLowerCase() === reviewedBy.toLowerCase())
        const others = knownPresets.filter((preset) => preset.toLowerCase() !== caller.authorPreset.toLowerCase())
        if (!caller.human && reviewedBy.toLowerCase() === 'human') {
          throw new Refusal('REALISM_SIGNOFF_HUMAN_CLAIM', `realismReviewedBy cannot name "human" from a tool call: a human review is recorded by the owner through the panel, never asserted by an agent. Pass a preset that did not author this case (one of ${others.join(', ')})`)
        }
        if (reviewedBy.toLowerCase() !== 'human') {
          if (signer === undefined) {
            throw new Refusal('REALISM_SIGNOFF_NOT_A_PRESET', `realismReviewedBy takes a preset id, not free text: pass one of ${others.join(', ')} - never the author's own preset (${caller.authorPreset}); a human review is recorded by the owner through the panel`)
          }
          if (signer.toLowerCase() === caller.authorPreset.toLowerCase()) {
            throw new Refusal('REALISM_SIGNOFF_SELF', `realismReviewedBy cannot be the author's own preset (${caller.authorPreset}); name another preset (${others.join(', ')}) or have the owner record a human review through the panel`)
          }
          reviewedBy = signer
        }
        if (Number.isNaN(Date.parse(reviewedAt))) throw new Refusal('REALISM_SIGNOFF_INVALID', 'realismReviewedAt must be an ISO date')
      }
      if (Array.isArray(args.steps) && args.steps.filter((step) => typeof step === 'string' && step.trim() !== '').length === 0) {
        throw new Refusal('INVALID_CASE', '`steps` must not be empty; a case without reproduction steps cannot be rerun')
      }
      const dir = dirFor(exec.agent)
      const workspace = workingDir(exec.agent)
      // THE CRITERIA THE CASE CLAIMS MUST EXIST IN THE REQUIREMENT. Coverage is counted by the
      // requirement's acceptance ids; a case naming another id is measured and covers nothing, and
      // the tester learns it only after the run. The refusal names the ids the requirement has.
      assertKnownCriteria(workspace, reqId, [
        typeof args.criterionId === 'string' ? args.criterionId.trim() : '',
        ...(Array.isArray(args.coveredCriterionIds) ? args.coveredCriterionIds : []),
      ])
      const human = humanFieldProblem(args.human, workspace)
      if (!human.ok) throw new Refusal(human.code, human.message)
      // THE SURFACE IS PUBLIC OR THE CASE IS NOT WRITTEN (ARCH-CASE-1 / W-3). One resolver also
      // serves the library lint; an implementation file would test a refactor detail.
      // A COMPONENT NAMED BY ITS WORDS IS STORED BY ITS ID (2026-12-09). The refusal already ends
      // with the refused value, so it is not repeated in parentheses here.
      const publicSurface = canonicalSurfaces(surfaces, workspace)
      if (publicSurface.ok !== true) throw new Refusal(publicSurface.code, publicSurface.message)
      const testHash = automated ? testHashOf({ automated, testPath: args.testPath }, workspace) : null
      const id = slugify(args.title)
      if (existsSync(join(dir, `${id}.json`))) throw new Refusal('CASE_EXISTS', `case "${id}" already exists; update it with case_update or give a different title`)
      const now = new Date().toISOString()
      const record = {
        schemaVersion: 1,
        id,
        title: args.title.trim(),
        requirement: args.requirement.trim(),
        kind,
        status: 'unverified',
        source,
        automated,
        ...(automated ? { testPath: args.testPath, runCommand: args.runCommand } : { reason: args.reason }),
        human: human.value,
        steps: Array.isArray(args.steps) ? args.steps.filter((step) => typeof step === 'string' && step !== '') : [],
        expected: args.expected.trim(),
        ...(typeof args.fixture === 'string' && args.fixture !== '' ? { fixture: args.fixture } : {}),
        ...(args.preparation !== null && typeof args.preparation === 'object' && !Array.isArray(args.preparation) ? { preparation: args.preparation } : {}),
        tags: Array.isArray(args.tags) ? args.tags.filter((tag) => typeof tag === 'string' && tag !== '') : [],
        surfaceFiles: surfaceEntries(publicSurface.paths, workspace),
        ...(typeof args.linkedTaskId === 'string' && args.linkedTaskId !== '' ? { linkedTaskId: args.linkedTaskId } : {}),
        ...(typeof args.criterionId === 'string' && args.criterionId.trim() !== '' ? { criterionId: args.criterionId.trim().slice(0, 40) } : {}),
        ...(Array.isArray(args.coveredCriterionIds) && args.coveredCriterionIds.filter((id) => typeof id === 'string' && id.trim() !== '').length > 0 ? { coveredCriterionIds: [...new Set(args.coveredCriterionIds.filter((id) => typeof id === 'string' && id.trim() !== '').map((id) => id.trim().slice(0, 40)))] } : {}),
        reqId,
        authorRole,
        authorPreset: caller.authorPreset,
        ...(caller.authorSessionId === null ? {} : { authorSessionId: caller.authorSessionId }),
        purpose,
        // The bytes the run will execute, frozen now: a test file edited after this point makes
        // case_run refuse (TEST_CHANGED) instead of measuring code the case never named.
        ...(testHash === null ? {} : { testHash }),
        ...realism,
        ...(reviewedBy === '' ? {} : { realismReviewedBy: reviewedBy.slice(0, 80) }),
        ...(reviewedAt === '' ? {} : { realismReviewedAt: reviewedAt.slice(0, 40) }),
        ...(checks.length > 0 ? { checks } : {}),
        ...(typeof args.negativeControl === 'string' && args.negativeControl !== '' ? { negativeControl: args.negativeControl } : {}),
        revision: 1,
        createdAt: now,
        updatedAt: now,
        createdBy: caller.authorPreset,
        createdByKind: caller.human ? 'human' : 'agent',
        history: [],
        evidence: {},
      }
      record.caseVersion = caseVersionOf(record, workspace)
      const path = writeCase(dir, record)
      // THE TASK KNOWS ITS CASES. Without the link on the row, deleting this file would satisfy the
      // task (an unlinked library looks like a task that never owed a case); with it, the close
      // refuses CASE_MISSING. A missing or failing taskboard does not lose the case: it is written,
      // and the answer says it was not linked so the orchestrator can attach it by hand.
      let linked
      if (typeof record.linkedTaskId === 'string' && record.linkedTaskId !== '') {
        linked = typeof env.linkCase === 'function'
          ? await env.linkCase(exec.agent, record.linkedTaskId, record.id)
          : { ok: false, code: 'taskboard_missing' }
      }
      const testMirror = await mirror(exec.agent, record)
      return {
        ok: true,
        case: summary(record),
        path: relative(workspace, path),
        ...(linked === undefined ? {} : { linked: linked.ok === true }),
        ...(linked === undefined || linked.ok === true
          ? {}
          : { warning: `the case is recorded but the task row was not updated (${linked.code}); run task_update { caseIds: [...] } to attach it, or the close will not see it` }),
        ...(testMirror === null ? {} : { testMirror }),
      }
    }),
  })

  /**
   * The fields case_update may write, as ONE object.
   *
   * WHY IT IS ONE OBJECT. The tool declares its parameters and then copied named fields into the
   * record; the two lists drifted, so a field could be declared, accepted and silently dropped - or,
   * like status, never declared and dropped without a word. Parameters and the write set are now
   * the same keys, and anything else is refused by name (CASE_FIELD_UNKNOWN). status is deliberately
   * absent: a case becomes verified by a measured run (case_run) or a recorded observation
   * (case_verify), never by an edit.
   */
  return { dirFor, executor, knownPresets, mirror, record }
}
