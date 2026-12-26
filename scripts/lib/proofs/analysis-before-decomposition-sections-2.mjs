/**
 * Sections 15–34 of the analysis-before-decomposition proof.
 * Continues the proof with legacy attach, tracing, impacts, guards and semantic edits on the shared context.
 * Bodies moved verbatim from scripts/analysis-before-decomposition-proof.mjs by S14.
 */
import { readFileSync, writeFileSync } from 'node:fs'

export async function runAnalysisProofSectionsTwo(ctx) {
  const { dir, check, boardPath, writeDesign, proofRunFixture, harness, recordPath, readStored, readyRecord, a, root, child, call, delegate, settleProofBoard, read, codes, traced, impact, stale } = ctx
  // ── 15. A legacy taskId attach keeps working without a record ──────────────
  const legacyTask = a.taskboard.create(dir, {
    title: 'legacy task before the analysis contour', role: 'BACKEND', preset: 'backend', objective: 'continue the pre-existing work',
    status: 'open', parentSessionId: root.agent.id, chatId: root.agent.id,
  }, 'orchestrator')
  const legacyId = legacyTask?.id ?? legacyTask?.task?.id
  const legacyBoard = JSON.parse(readFileSync(boardPath, 'utf8'))
  const legacyRow = legacyBoard.tasks.find((entry) => entry.id === legacyId)
  if (legacyRow !== undefined) legacyRow.createdAt = '2020-01-01T00:00:00.000Z'
  writeFileSync(boardPath, `${JSON.stringify(legacyBoard, null, 2)}\n`)
  const legacyAttach = await delegate({ title: 'attach legacy', role: 'BACKEND', objective: 'continue', taskId: legacyId, legacyAttach: true, cwd: dir })
  check('a legacy taskId attach with no changeClass is exempt', legacyAttach?.ok !== false && legacyAttach?.childId !== undefined, { code: legacyAttach?.code, message: legacyAttach?.message })
  // ── 16. A traced task cannot be closed while its requirement is planned ────
  const closeInit = await call('analysis_upsert', { initiative: 'close-proof', patch: readyRecord({ status: 'ready', title: 'Close proof' }) })
  check('the close-guard fixture is ready', closeInit?.ok === true, { code: closeInit?.code })
  const closeDelegation = await delegate({
    title: 'close guard task', role: 'BACKEND', objective: 'implement REQ-1',
    changeClass: 'L1', analysisId: 'close-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('the close-guard task is traced', closeDelegation?.ok !== false && closeDelegation?.taskId !== undefined, { code: closeDelegation?.code })
  const closeTask = a.taskboard.get(dir, closeDelegation?.taskId)
  a.taskboard.update(dir, {
    id: closeTask.id, expectedRevision: closeTask.revision, chatId: root.agent.id,
    patch: { status: 'review', result: { summary: 'implemented', evidence: ['proof run'] } },
  })
  root.tools.set('task_close', {
    name: 'task_close',
    execute: (args) => (Array.isArray(args.ids)
      ? a.taskboard.closeMany(dir, {
        ids: args.ids,
        parentSessionId: root.agent.id,
        chatId: root.agent.id,
        result: { summary: args.resultSummary, evidence: args.resultEvidence },
      })
      : a.taskboard.close(dir, {
        id: args.id,
        parentSessionId: root.agent.id,
        chatId: root.agent.id,
        result: { summary: args.resultSummary, evidence: args.resultEvidence },
      })),
  })
  const deniedClose = await a.guarded(root.tools, root.guards, 'task_close', { id: closeTask.id, resultSummary: 'done', resultEvidence: ['proof run'] }, root.agent)
  check('task_close is refused while the traced requirement is planned', deniedClose?.ok === false && /analysis/i.test(deniedClose?.message ?? ''), { code: deniedClose?.code, message: deniedClose?.message })
  const closeRecord = await call('analysis_read', { initiative: 'close-proof' })
  const closeUpsert = await call('analysis_upsert', {
    initiative: 'close-proof', expectedRev: closeRecord.rev,
    proofRuns: [{ requirementId: 'REQ-1', ...proofRunFixture(dir, { caseId: 'CASE-CLOSE', runId: 'RUN-CLOSE', taskId: closeTask.id, criteria: ['AC-1'] }) }],
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'], status: 'proven' },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'] },
      ],
      trace: [
        { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'proven', tasks: [{ taskId: closeTask.id, role: 'BACKEND', evidence: ['proof run'] }] },
        { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
      ],
      status: 'ready',
    },
  })
  check('the traced requirement can be proven in the record', closeUpsert?.ok === true, { code: closeUpsert?.code, findings: closeUpsert?.findings })
  const allowedClose = await a.guarded(root.tools, root.guards, 'task_close', { id: closeTask.id, resultSummary: 'done', resultEvidence: ['proof run'] }, root.agent)
  check('task_close is allowed after the traced requirement is proven', allowedClose?.ok === true && allowedClose?.task?.status === 'done', { code: allowedClose?.code, message: allowedClose?.message, status: allowedClose?.task?.status })
  // ── 17. design-map v1 is retired: no map is read, no drift is raised ───────
  // P3 deleted the map manifest and its reader. A record that names a revision keeps it as
  // dead data; a drawing that changed no longer makes architecture work stale.
  const designInit = await call('analysis_upsert', { initiative: 'design-proof', patch: readyRecord({ status: 'ready', title: 'Design proof' }) })
  check('a ready record needs no design revision', designInit?.ok === true && designInit?.record?.designRef === null, { code: designInit?.code, designRef: designInit?.record?.designRef })
  writeDesign(8)
  const arch = await delegate({
    title: 'architecture change after a drawing changed', role: 'BACKEND', objective: 'change the architecture',
    changeClass: 'L2', analysisId: 'design-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('a changed drawing no longer makes architecture work stale', arch?.childId !== undefined && arch?.code !== 'analysis_stale', { result: arch ?? null })
  writeDesign(7)

  // ── 17b. A design revision supplied by a record is dead data ───────────────
  // v1 captured designRef from a manifest and reported design_drift. The field is still
  // accepted and validated, and no check or gate consults it.
  const retiredHarness = harness({ analysisConfig: { dir: 'docs/analysis' } })
  const retiredRoot = retiredHarness.agentFor('chat-retired-map')
  const retiredInit = await retiredHarness.call(retiredRoot.tools, 'analysis_upsert', { initiative: 'retired-map-proof', patch: readyRecord({ status: 'ready', title: 'Retired map proof', designRef: { mapRev: 30, at: '2026-11-17T00:00:00.000Z', source: 'retired-proof' } }) }, retiredRoot.agent)
  check('a record that names a retired design revision still reads', retiredInit?.ok === true && retiredInit?.record?.designRef?.mapRev === 30, { code: retiredInit?.code, designRef: retiredInit?.record?.designRef })
  const retiredCheck = await retiredHarness.call(retiredRoot.tools, 'analysis_check', { initiative: 'retired-map-proof' }, retiredRoot.agent)
  check('no check reports design drift and no design block is returned', retiredCheck?.ok === true && (retiredCheck?.findings ?? []).every((finding) => finding.code !== 'design_drift') && retiredCheck?.design === undefined, { codes: (retiredCheck?.findings ?? []).map((finding) => finding.code), design: retiredCheck?.design })

  // ── 18. Adding/removing requirements and architecture edits reopen the record ─
  const changeInit = await call('analysis_upsert', { initiative: 'change-proof', patch: readyRecord({ status: 'ready', title: 'Change proof' }) })
  check('the change-proof fixture is ready', changeInit?.ok === true, { code: changeInit?.code })
  const added = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: changeInit.rev,
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'] },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'] },
        { id: 'REQ-3', kind: 'BR', text: 'scope added after ready', acceptance: ['a3'], capability: 'The added scope is visible in the plan.', newRequirementWhy: 'REQ-1 gates a delegation; this is separate added scope.' },
      ],
      trace: [
        { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-3', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
      ],
    },
  })
  check('adding a requirement to a ready record records an impact', added?.ok === true && (added?.record?.pendingImpacts ?? []).length >= 1 && added?.record?.status === 'draft', { status: added?.record?.status, pending: added?.record?.pendingImpacts?.length, code: added?.code })
  const addedGate = await delegate({
    title: 'delegate an added requirement', role: 'BACKEND', objective: 'build the added scope',
    changeClass: 'L1', analysisId: 'change-proof', requirementIds: ['REQ-3'], cwd: dir,
  })
  check('an added requirement is refused analysis_stale before it is acknowledged', addedGate?.ok === false && addedGate?.code === 'analysis_stale', { code: addedGate?.code, message: addedGate?.message })
  const resolveAdded = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: added.rev, resolveImpacts: 'all', patch: { status: 'ready' },
  })
  check('the added requirement can be acknowledged and the record made ready', resolveAdded?.ok === true && resolveAdded?.record?.status === 'ready', { code: resolveAdded?.code, findings: resolveAdded?.findings })
  const removed = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: resolveAdded.rev,
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'] },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'] },
        { id: 'REQ-3', kind: 'BR', text: 'scope added after ready', acceptance: ['a3'], capability: 'The added scope is visible in the plan.', newRequirementWhy: 'REQ-1 gates a delegation; this is separate added scope.', status: 'rejected', reason: 'the added scope was withdrawn' },
      ],
      trace: [
        { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-3', processId: 'P-1', componentId: 'C-1', status: 'rejected', reason: 'the added scope was withdrawn', tasks: [] },
      ],
    },
  })
  check('retiring a requirement on a ready record records an impact', removed?.ok === true && (removed?.record?.pendingImpacts ?? []).length >= 1 && removed?.record?.status === 'draft', { status: removed?.record?.status, pending: removed?.record?.pendingImpacts?.length, code: removed?.code })
  const resolveRemoved = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: removed.rev, resolveImpacts: 'all', patch: { status: 'ready' },
  })
  check('the retired requirement can be acknowledged', resolveRemoved?.ok === true && resolveRemoved?.record?.status === 'ready', { code: resolveRemoved?.code, findings: resolveRemoved?.findings })
  const archChange = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: resolveRemoved.rev,
    mode: 'change',
    patch: {
      architecture: { contractImpact: 'breaking', components: [
        { id: 'C-1', name: 'analysis store', responsibility: 'Persist and validate the record', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
        { id: 'C-2', name: 'new contract surface', responsibility: 'new', owner: 'BACKEND', owns: [], dependsOn: ['C-1'] },
      ] },
      contracts: [{ id: 'CT-1', name: 'trace API', between: ['C-1', 'C-2'], change: 'breaking', description: 'breaks callers' }],
    },
  })
  check('a breaking architecture/contract edit records an impact', archChange?.ok === true && (archChange?.record?.pendingImpacts ?? []).length >= 1 && archChange?.record?.status === 'draft', { status: archChange?.record?.status, pending: archChange?.record?.pendingImpacts?.length, code: archChange?.code, findings: archChange?.findings })
  const resolveArch = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: archChange.rev, resolveImpacts: 'all', mode: 'change', patch: { status: 'ready' },
  })
  check('the architecture change can be acknowledged', resolveArch?.ok === true && resolveArch?.record?.status === 'ready', { code: resolveArch?.code, findings: resolveArch?.findings })
  const deferred = await call('analysis_upsert', {
    initiative: 'change-proof', expectedRev: resolveArch.rev, resolveImpacts: 'all', mode: 'change',
    patch: {
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'] },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'], status: 'deferred', reason: 'not in this build', expiresAt: '2026-12-31T00:00:00.000Z', ownerQuote: 'the owner parks this for a later build' },
      ],
      trace: [
        { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
        { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'deferred', reason: 'not in this build', tasks: [] },
      ],
      status: 'ready',
    },
  })
  check('a deferred requirement can be recorded ready', deferred?.ok === true, { code: deferred?.code, findings: deferred?.findings })
  const deferredGate = await delegate({
    title: 'delegate a deferred requirement', role: 'BACKEND', objective: 'build what was deferred',
    changeClass: 'L1', analysisId: 'change-proof', requirementIds: ['REQ-2'], cwd: dir,
  })
  check('a deferred requirement is refused analysis_required', deferredGate?.ok === false && deferredGate?.code === 'analysis_required', { code: deferredGate?.code, message: deferredGate?.message })

  // ── 19. A removed requirement with a traced task is refused ────────────────
  const traceInit = await call('analysis_upsert', { initiative: 'trace-proof', patch: readyRecord({ status: 'ready', title: 'Trace proof' }) })
  const traceDelegation = await delegate({
    title: 'traced task', role: 'BACKEND', objective: 'implement REQ-1',
    changeClass: 'L1', analysisId: 'trace-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  const traceRead = await call('analysis_read', { initiative: 'trace-proof' })
  // Requirements are retired by status, never by dropping the row; the delete is its own door,
  // and it refuses a requirement whose trace still carries a task (no board close adapter passed).
  const removeTraced = a.analysis.deleteRequirement(dir, {
    initiative: 'trace-proof', id: 'REQ-1', reason: 'the owner drops the traced requirement', expectedRev: traceRead.rev, by: 'human',
  })
  check('removing a requirement that still has a traced task is refused', traceInit?.ok === true && traceDelegation?.ok !== false && removeTraced?.ok === false && removeTraced?.code === 'board_door_required', { code: removeTraced?.code, message: removeTraced?.message })
  // ── 20. A designRef bump is dead data: it does not reopen the record ───────
  const designRefInit = await call('analysis_upsert', { initiative: 'designref-proof', patch: readyRecord({ status: 'ready', title: 'DesignRef proof' }) })
  const bareBump = await call('analysis_upsert', {
    initiative: 'designref-proof', expectedRev: designRefInit.rev,
    patch: { designRef: { mapRev: 8, at: '2026-11-17T00:00:00.000Z', source: 'retired-proof' }, status: 'ready' },
  })
  check('a designRef bump is accepted and records no pending impact', bareBump?.ok === true && (bareBump?.record?.pendingImpacts ?? []).length === 0 && bareBump?.record?.status === 'ready', { code: bareBump?.code, status: bareBump?.record?.status, pending: bareBump?.record?.pendingImpacts?.length })

  // ── 21. Goal completion is gated for a linked initiative ───────────────────
  root.tools.set('update_goal', { name: 'update_goal', execute: (args) => ({ ok: true, status: args.action }) })
  const goalInit = await call('analysis_upsert', { initiative: 'goal-proof', patch: { ...readyRecord({ status: 'ready', title: 'Goal proof' }), goalId: 'goal-1' } })
  const goalDenied = await a.guarded(root.tools, root.guards, 'update_goal', { goal_id: 'goal-1', revision: 1, action: 'complete' }, root.agent)
  check('goal completion is refused while the linked initiative is not completed', goalInit?.ok === true && goalDenied?.ok === false && /analysis/i.test(goalDenied?.message ?? ''), { code: goalDenied?.code, message: goalDenied?.message })
  // ── 22. Forged role / preset-only read-only exemption ──────────────────────
  const forgedHarness = harness()
  const forgedRoot = forgedHarness.agentFor('chat-forged')
  const forgedRole = await forgedHarness.call(forgedRoot.tools, 'delegate_task', { title: 'forged research', role: 'RESEARCH', preset: 'backend', objective: 'write with a read-only label', cwd: dir }, forgedRoot.agent)
  check('a read-only role with a write preset is gated', forgedRole?.ok === false && forgedRole?.code === 'analysis_required', { code: forgedRole?.code, message: forgedRole?.message })
  const presetHarness = harness()
  const presetRoot = presetHarness.agentFor('chat-preset')
  const presetResearch = await presetHarness.call(presetRoot.tools, 'delegate_task', { title: 'preset research', role: 'BACKEND', preset: 'research', objective: 'read-only work', cwd: dir }, presetRoot.agent)
  check('a read-only preset is exempt regardless of the role label', presetResearch?.ok !== false && presetResearch?.childId !== undefined, { code: presetResearch?.code, message: presetResearch?.message })
  const optInHarness = harness()
  const optInRoot = optInHarness.agentFor('chat-optin')
  const readOnlyOptIn = await optInHarness.call(optInRoot.tools, 'delegate_task', { title: 'read-only opt-in', role: 'RESEARCH', preset: 'research', objective: 'read only', changeClass: 'L1', analysisId: 'missing-initiative', requirementIds: ['REQ-1'], cwd: dir }, optInRoot.agent)
  check('an explicit class/record opts a read-only delegation back into the gate', readOnlyOptIn?.ok === false && readOnlyOptIn?.code === 'analysis_required', { code: readOnlyOptIn?.code, message: readOnlyOptIn?.message })

  // ── 23. Legacy attach only for a pre-existing task ─────────────────────────
  const freshTask = a.taskboard.create(dir, {
    title: 'fresh task after the contour', role: 'BACKEND', preset: 'backend', objective: 'new work',
    status: 'open', parentSessionId: root.agent.id, chatId: root.agent.id,
  }, 'orchestrator')
  const freshAttach = await delegate({ title: 'attach fresh', role: 'BACKEND', objective: 'new work', taskId: freshTask?.id ?? freshTask?.task?.id, cwd: dir })
  check('a fresh task attach with no class is refused analysis_required', freshAttach?.ok === false && freshAttach?.code === 'analysis_required', { code: freshAttach?.code, message: freshAttach?.message })
  const oldBoard = JSON.parse(readFileSync(boardPath, 'utf8'))
  const oldRow = oldBoard.tasks.find((entry) => entry.id === (freshTask?.id ?? freshTask?.task?.id))
  if (oldRow !== undefined) oldRow.createdAt = '2020-01-01T00:00:00.000Z'
  writeFileSync(boardPath, `${JSON.stringify(oldBoard, null, 2)}\n`)
  const oldAttach = await delegate({ title: 'attach old', role: 'BACKEND', objective: 'continue pre-existing work', taskId: freshTask?.id ?? freshTask?.task?.id, legacyAttach: true, cwd: dir })
  check('a pre-existing task attach is exempt', oldAttach?.ok !== false && oldAttach?.childId !== undefined, { code: oldAttach?.code, message: oldAttach?.message })
  // ── 24. Process changes are semantic impacts ───────────────────────────────
  const processInit = await call('analysis_upsert', { initiative: 'process-proof', patch: readyRecord({ status: 'ready', title: 'Process proof' }) })
  const processChange = await call('analysis_upsert', {
    initiative: 'process-proof', expectedRev: processInit.rev,
    patch: { process: { target: [{ id: 'P-1', name: 'changed process' }] } },
  })
  check('a process change on a ready record records an impact', processChange?.ok === true && (processChange?.record?.pendingImpacts ?? []).length >= 1 && processChange?.record?.status === 'draft', { status: processChange?.record?.status, pending: processChange?.record?.pendingImpacts?.length, code: processChange?.code })

  // ── 25. Malformed records fail closed for the completion guards ────────────
  const malformedInit = await call('analysis_upsert', { initiative: 'malformed-task', patch: readyRecord({ status: 'ready', title: 'Malformed task proof' }) })
  const malformedTask = await delegate({
    title: 'malformed traced task', role: 'BACKEND', objective: 'implement REQ-1',
    changeClass: 'L1', analysisId: 'malformed-task', requirementIds: ['REQ-1'], cwd: dir,
  })
  writeFileSync(recordPath('malformed-task'), `<<<<<<< HEAD\n${malformedTask?.taskId ?? 'task-x'}\n=======\n>>>>>>> branch\n`)
  const malformedRow = a.taskboard.get(dir, malformedTask?.taskId)
  if (malformedRow !== undefined) a.taskboard.update(dir, { id: malformedRow.id, expectedRevision: malformedRow.revision, chatId: root.agent.id, patch: { status: 'review', result: { summary: 'done', evidence: ['x'] } } })
  const malformedClose = await a.guarded(root.tools, root.guards, 'task_close', { id: malformedTask?.taskId, resultSummary: 'done', resultEvidence: ['x'] }, root.agent)
  check('task_close fails closed when the traced record is malformed', malformedInit?.ok === true && malformedClose?.ok === false && /analysis/i.test(malformedClose?.message ?? ''), { code: malformedClose?.code, message: malformedClose?.message })
  const malformedGoalInit = await call('analysis_upsert', { initiative: 'malformed-goal', patch: { ...readyRecord({ status: 'ready', title: 'Malformed goal proof' }), goalId: 'goal-malformed' } })
  writeFileSync(recordPath('malformed-goal'), `<<<<<<< HEAD\ngoal-malformed\n=======\n>>>>>>> branch\n`)
  const malformedGoal = await a.guarded(root.tools, root.guards, 'update_goal', { goal_id: 'goal-malformed', revision: 1, action: 'complete' }, root.agent)
  check('goal completion fails closed when the linked record is malformed', malformedGoalInit?.ok === true && malformedGoal?.ok === false && /analysis/i.test(malformedGoal?.message ?? ''), { code: malformedGoal?.code, message: malformedGoal?.message })
  // ── 26. Multi-task requirement: only the last outstanding close is blocked ─
  settleProofBoard([freshTask?.id ?? freshTask?.task?.id])
  const multiInit = await call('analysis_upsert', { initiative: 'multi-proof', patch: readyRecord({ status: 'ready', title: 'Multi task proof' }) })
  const multiOne = await delegate({ title: 'multi task one', role: 'BACKEND', objective: 'implement REQ-1', changeClass: 'L1', analysisId: 'multi-proof', requirementIds: ['REQ-1'], cwd: dir })
  const multiTwo = await delegate({ title: 'multi task two', role: 'BACKEND', objective: 'implement REQ-1 more', changeClass: 'L1', analysisId: 'multi-proof', requirementIds: ['REQ-1'], cwd: dir })
  const setReview = (id) => {
    const row = a.taskboard.get(dir, id)
    return a.taskboard.update(dir, { id, expectedRevision: row.revision, chatId: root.agent.id, patch: { status: 'review', result: { summary: 'done', evidence: ['x'] } } })
  }
  setReview(multiOne.taskId)
  setReview(multiTwo.taskId)
  const nonLastClose = await a.guarded(root.tools, root.guards, 'task_close', { id: multiOne.taskId, resultSummary: 'done', resultEvidence: ['x'] }, root.agent)
  check('closing a non-last task on a planned requirement is allowed', multiInit?.ok === true && nonLastClose?.ok === true, { code: nonLastClose?.code, message: nonLastClose?.message })
  const lastClose = await a.guarded(root.tools, root.guards, 'task_close', { id: multiTwo.taskId, resultSummary: 'done', resultEvidence: ['x'] }, root.agent)
  check('closing the last outstanding task on a planned requirement is refused', lastClose?.ok === false && /analysis/i.test(lastClose?.message ?? ''), { code: lastClose?.code, message: lastClose?.message })

  // ── 27. GoalId is a commitment: unlink is refused on a ready record ────────
  const goalLock = await call('analysis_upsert', { initiative: 'goal-lock', patch: { ...readyRecord({ status: 'ready', title: 'Goal lock' }), goalId: 'goal-lock' } })
  const unlink = await call('analysis_upsert', { initiative: 'goal-lock', expectedRev: goalLock.rev, patch: { goalId: '' } })
  check('unlinking goalId on a ready record is refused', goalLock?.ok === true && unlink?.ok === false && unlink?.code === 'goal_link_locked', { code: unlink?.code, message: unlink?.message })

  // ── 28. Hand edits need an explicit acknowledgement ────────────────────────
  const handInit = await call('analysis_upsert', { initiative: 'hand-proof', patch: readyRecord({ status: 'ready', title: 'Hand edit proof' }) })
  const handFile = recordPath('hand-proof')
  const handStored = readStored('hand-proof')
  handStored.requirements[0].text = 'HAND EDIT: different requirement'
  writeFileSync(handFile, `${JSON.stringify(handStored, null, 2)}\n`)
  const benign = await call('analysis_upsert', { initiative: 'hand-proof', expectedRev: handInit.rev, patch: { title: 'benign' } })
  check('a hand edit is refused until it is explicitly acknowledged', benign?.ok === false && benign?.code === 'fingerprint_mismatch', { code: benign?.code, message: benign?.message })
  const afterBenign = await call('analysis_read', { initiative: 'hand-proof' })
  const accepted = await call('analysis_upsert', { initiative: 'hand-proof', expectedRev: afterBenign?.rev, acceptHandEdit: true, patch: { title: 'benign' } })
  check('an explicitly acknowledged hand edit can be repaired', accepted?.ok === true, { code: accepted?.code, findings: accepted?.findings })

  // ── 29. linkTask honours expectedRev ──────────────────────────────────────
  const linkInit = await call('analysis_upsert', { initiative: 'link-proof', patch: readyRecord({ status: 'ready', title: 'Link CAS proof' }) })
  const staleLink = a.analysis.linkTask(dir, { initiative: 'link-proof', requirementIds: ['REQ-1'], taskId: 'task-cas', expectedRev: 0 })
  check('linkTask refuses a stale expectedRev', linkInit?.ok === true && staleLink?.ok === false && staleLink?.code === 'stale', { code: staleLink?.code, message: staleLink?.message })

  // ── 30. A trace-only upsert cannot remove a task link from a ready record ──
  settleProofBoard([freshTask?.id ?? freshTask?.task?.id])
  const unlinkInit = await call('analysis_upsert', { initiative: 'unlink-proof', patch: readyRecord({ status: 'ready', title: 'Trace unlink proof' }) })
  const unlinkTask = await delegate({ title: 'trace unlink task', role: 'BACKEND', objective: 'implement REQ-1', changeClass: 'L1', analysisId: 'unlink-proof', requirementIds: ['REQ-1'], cwd: dir })
  const unlinkRead = await call('analysis_read', { initiative: 'unlink-proof' })
  const traceRemoval = await call('analysis_upsert', {
    initiative: 'unlink-proof', expectedRev: unlinkRead.rev,
    patch: { trace: [
      { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
      { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
    ] },
  })
  check('removing a traced task from a ready record is refused', unlinkInit?.ok === true && unlinkTask?.ok !== false && traceRemoval?.ok === false && traceRemoval?.code === 'trace_task_removal', { code: traceRemoval?.code, message: traceRemoval?.message })



  // ── 35. Deferring/rejecting a requirement is a semantic change ─────────────
  const statusInit = await call('analysis_upsert', { initiative: 'status-proof', patch: readyRecord({ status: 'ready', title: 'Status proof' }) })
  const statusRead = await call('analysis_read', { initiative: 'status-proof' })
  const deferredChange = await call('analysis_upsert', {
    initiative: 'status-proof', expectedRev: statusRead.rev,
    patch: { requirements: [
      { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts'] },
      { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'], status: 'deferred', reason: 'not in this build', expiresAt: '2026-12-31T00:00:00.000Z', ownerQuote: 'the owner parks this for a later build' },
    ] },
  })
  check('deferring a requirement on a ready record records an impact', statusInit?.ok === true && deferredChange?.ok === true && (deferredChange?.record?.pendingImpacts ?? []).length >= 1 && deferredChange?.record?.status === 'draft', { status: deferredChange?.record?.status, pending: deferredChange?.record?.pendingImpacts?.length, code: deferredChange?.code })

  // ── 32. Trace MAPPING changes are semantic impacts; task links are still not ─
  const mappingInit = await call('analysis_upsert', {
    initiative: 'mapping-proof',
    patch: readyRecord({
      status: 'ready',
      title: 'Mapping proof',
      architecture: {
        contractImpact: 'none',
        components: [
          { id: 'C-1', name: 'analysis store', responsibility: 'persist', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
          { id: 'C-2', name: 'other store', responsibility: 'other', owner: 'BACKEND', owns: [], dependsOn: [] },
        ],
      },
      process: { target: [{ id: 'P-1', name: 'one' }, { id: 'P-2', name: 'two' }] },
      trace: [{ requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }, { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  const remapped = await call('analysis_upsert', {
    initiative: 'mapping-proof', expectedRev: mappingInit.rev,
    patch: { trace: [
      { requirementId: 'REQ-1', processId: 'P-2', componentId: 'C-2', status: 'planned', tasks: [] },
      { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
    ] },
  })
  check('a trace mapping change on a ready record records an impact', mappingInit?.ok === true && remapped?.ok === true && (remapped?.record?.pendingImpacts ?? []).length >= 1 && remapped?.record?.status === 'draft', { status: remapped?.record?.status, pending: remapped?.record?.pendingImpacts?.length, code: remapped?.code })
  const mappingRead = await call('analysis_read', { initiative: 'mapping-proof' })
  check('the mapping change is visible in the semantic fingerprint', mappingRead?.fingerprintMatches === true, { fingerprintMatches: mappingRead?.fingerprintMatches })

  // ── 33. Task links cannot be erased from a draft record either ─────────────
  settleProofBoard([freshTask?.id ?? freshTask?.task?.id])
  const draftUnlinkInit = await call('analysis_upsert', { initiative: 'draft-unlink', patch: readyRecord({ status: 'ready', title: 'Draft unlink proof' }) })
  const draftUnlinkTask = await delegate({ title: 'draft unlink task', role: 'BACKEND', objective: 'implement REQ-1', changeClass: 'L1', analysisId: 'draft-unlink', requirementIds: ['REQ-1'], cwd: dir })
  const draftUnlinkRead = await call('analysis_read', { initiative: 'draft-unlink' })
  const toDraft = await call('analysis_upsert', { initiative: 'draft-unlink', expectedRev: draftUnlinkRead.rev, patch: { status: 'draft' } })
  const draftRemoval = await call('analysis_upsert', {
    initiative: 'draft-unlink', expectedRev: toDraft.rev,
    patch: { trace: [
      { requirementId: 'REQ-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
      { requirementId: 'REQ-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] },
    ] },
  })
  check('removing a traced task from a draft record is also refused', draftUnlinkInit?.ok === true && draftUnlinkTask?.ok !== false && toDraft?.ok === true && draftRemoval?.ok === false && draftRemoval?.code === 'trace_task_removal', { code: draftRemoval?.code, message: draftRemoval?.message })

  // ── 34. legacyAttach is refused for a classed task; a pre-contour row keeps it ─
  settleProofBoard([freshTask?.id ?? freshTask?.task?.id])
  const classedTask = a.taskboard.create(dir, {
    title: 'classed task after the contour', role: 'BACKEND', preset: 'backend', objective: 'classed work',
    status: 'open', parentSessionId: root.agent.id, chatId: root.agent.id, changeClass: 'L1', reqIds: ['REQ-1'],
  }, 'orchestrator')
  const classedId = classedTask?.id ?? classedTask?.task?.id
  const classedLegacy = await delegate({ title: 'legacy classed', role: 'BACKEND', objective: 'classed work', taskId: classedId, legacyAttach: true, cwd: dir })
  check('legacyAttach is refused for a task whose row carries a class', classedLegacy?.ok === false && classedLegacy?.code === 'legacy_attach_refused' && /changeClass L1/.test(String(classedLegacy?.message)), { code: classedLegacy?.code, message: classedLegacy?.message })
  const preContourLegacy = await delegate({ title: 'legacy pre-contour', role: 'BACKEND', objective: 'pre-contour work', taskId: freshTask?.id ?? freshTask?.task?.id, legacyAttach: true, cwd: dir })
  check('legacyAttach still continues a row with no class and no reqIds', preContourLegacy?.ok !== false && preContourLegacy?.childId !== undefined, { code: preContourLegacy?.code, message: preContourLegacy?.message })

  Object.assign(ctx, { removed, setReview })
}
