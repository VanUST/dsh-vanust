/**
 * Sections 0–14 of the analysis-before-decomposition proof.
 * Runs the fixture setup, schema checks, delegation gate and first impact checks against the shared context.
 * Bodies moved verbatim from scripts/analysis-before-decomposition-proof.mjs by S14.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

export async function runAnalysisProofSectionsOne(ctx) {
  const { dir, keep, check, writeDesign, analysisModule, analysisImportError, proofRunFixture, harness, rows, recordPath, readStored, readyRecord } = ctx
  // ── 0. The plugin exists, provides a root-only service and four tools ───────
  check(
    'the analysis plugin exists and imports',
    analysisModule !== undefined,
    analysisImportError,
  )
  check(
    'the analysis plugin exports a service factory and apply()',
    analysisModule !== undefined && typeof analysisModule.createService === 'function' && typeof analysisModule.apply === 'function',
  )

  const a = harness()
  const root = a.agentFor('chat-a')
  const child = a.agentFor('child-a', { delegationDepth: 1, parentSession: 'chat-a', agentPreset: 'backend' })
  const ANALYSIS_TOOLS = ['analysis_read', 'analysis_upsert', 'analysis_check', 'analysis_impact']
  check('a root agent receives all four analysis tools', ANALYSIS_TOOLS.every((name) => root.tools.has(name)), [...root.tools.keys()])
  check('a delegated child receives no analysis tool', ANALYSIS_TOOLS.every((name) => !child.tools.has(name)), [...child.tools.keys()])
  check('the delegated tool is still registered', root.tools.has('delegate_task'))
  check('the analysis service is provided as `analysis`', a.analysis !== undefined && typeof a.analysis.gate === 'function')

  const call = (name, args) => a.call(root.tools, name, args, root.agent)
  const delegate = (args) => a.delegate(root.tools, root.agent, args)

  /**
   * The board ceiling (BOARD_WIP_LIMIT, 10 unclosed tasks in one chat) is production
   * behaviour newer than this proof: the refusal fixtures stay open on purpose, and
   * section 26's first delegation is the eleventh. An orchestrator over the ceiling closes
   * the rows it no longer needs before starting new work; the proof does the same so each
   * block that creates tasks starts below the ceiling. `keep` names a row a later block
   * still attaches to.
   */
  const settleProofBoard = (keep = []) => {
    const keepIds = new Set(keep.filter((id) => typeof id === 'string' && id !== ''))
    for (const row of a.taskboard.list(dir, { chatId: root.agent.id })) {
      if (row.status === 'done' || row.status === 'cancelled' || keepIds.has(row.id)) continue
      a.taskboard.cancel(dir, { id: row.id, chatId: root.agent.id, reason: 'proof fixture settled before the next section' })
    }
  }

  // ── 36. Strict nested schema, aggregate findings, canonical ownership ───────
  const schemaInit = await call('analysis_upsert', { initiative: 'schema-proof', patch: readyRecord({ status: 'ready', title: 'Schema proof' }) })
  check('the schema fixture is ready', schemaInit?.ok === true, { code: schemaInit?.code, findings: schemaInit?.findings })
  const schemaBytesBefore = readFileSync(recordPath('schema-proof'), 'utf8')
  const schemaRevBefore = schemaInit?.rev
  const unknownNested = await call('analysis_upsert', {
    initiative: 'schema-proof', expectedRev: schemaRevBefore,
    patch: {
      decisions: [{ id: 'D-X', text: 'decision text' }],
      process: { target: [{ id: 'P-1', text: 'process text' }] },
    },
  })
  const unknownPaths = (unknownNested?.findings ?? []).map((finding) => finding.path)
  check('unknown nested keys are rejected with exact paths', unknownNested?.ok === false && unknownNested?.code === 'invalid_record' && unknownPaths.includes('decisions[0].text') && unknownPaths.includes('process.target[0].text'), { code: unknownNested?.code, findings: unknownNested?.findings })
  check('a rejected validation leaves the file byte-identical and the rev unchanged', readFileSync(recordPath('schema-proof'), 'utf8') === schemaBytesBefore && (await call('analysis_read', { initiative: 'schema-proof' }))?.rev === schemaRevBefore)

  const removedContract = await call('analysis_upsert', {
    initiative: 'schema-proof', expectedRev: schemaRevBefore,
    patch: { architecture: { contractImpact: 'breaking', components: [{ id: 'C-1', name: 'analysis store', responsibility: 'persist', owner: 'BACKEND', owns: [], dependsOn: [] }] }, contracts: [{ id: 'CT-1', name: 'removal', between: [], change: 'removed', description: 'remove it' }] },
  })
  check('change:removed is rejected with the breaking recommendation', removedContract?.ok === false && (removedContract?.findings ?? []).some((finding) => finding.path === 'contracts[0].change' && /breaking/i.test(finding.message) && /description/i.test(finding.message)), { code: removedContract?.code, findings: removedContract?.findings })

  const emptyDecision = await call('analysis_upsert', {
    initiative: 'schema-proof', expectedRev: schemaRevBefore,
    patch: { decisions: [{ id: 'D-EMPTY', decision: '', rationale: '' }] },
  })
  check('empty required decision/rationale is rejected', emptyDecision?.ok === false && (emptyDecision?.findings ?? []).some((finding) => finding.path === 'decisions[0].decision') && (emptyDecision?.findings ?? []).some((finding) => finding.path === 'decisions[0].rationale'), { code: emptyDecision?.code, findings: emptyDecision?.findings })

  const aggregate = await call('analysis_upsert', {
    initiative: 'schema-aggregate',
    patch: readyRecord({
      status: 'draft',
      title: 'Aggregate proof',
      decisions: [{ id: 'D-1', decision: '', rationale: '' }],
      contracts: [{ id: 'CT-1', name: 'bad', between: [], change: 'removed', description: 'bad' }],
      data: [{ id: 'D-1', name: 'record', owner: 'BACKEND', ownerComponentId: 'C-MISSING' }],
      trace: [{ requirementId: 'REQ-MISSING', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
    }),
  })
  const aggregatePaths = (aggregate?.findings ?? []).map((finding) => finding.path)
  check(
    'all independent validation errors are returned in one response',
    aggregate?.ok === false && aggregate?.code === 'invalid_record' &&
      aggregatePaths.includes('decisions[0].decision') &&
      aggregatePaths.includes('contracts[0].change') &&
      aggregatePaths.includes('data[0].ownerComponentId') &&
      aggregatePaths.includes('trace[0].requirementId'),
    { code: aggregate?.code, findings: aggregate?.findings },
  )
  check('an aggregate rejection creates no file', !existsSync(recordPath('schema-aggregate')))

  const canonical = await call('analysis_upsert', {
    initiative: 'ownership-canonical',
    patch: readyRecord({
      status: 'ready',
      title: 'Canonical ownership',
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'analysis store', responsibility: 'persist', owner: 'BACKEND', owns: [], dependsOn: [] }] },
      data: [{ id: 'D-1', name: 'record', owner: 'BACKEND', ownerComponentId: 'C-1' }],
    }),
  })
  const canonicalRead = await call('analysis_read', { initiative: 'ownership-canonical' })
  check('ownerComponentId is canonical and owns is derived', canonical?.ok === true && canonicalRead?.record?.data?.[0]?.ownerComponentId === 'C-1' && JSON.stringify(canonicalRead?.record?.architecture?.components?.[0]?.owns) === JSON.stringify(['D-1']), { code: canonical?.code, findings: canonical?.findings, data: canonicalRead?.record?.data, components: canonicalRead?.record?.architecture?.components })

  const legacyOwnership = await call('analysis_upsert', { initiative: 'ownership-legacy', patch: readyRecord({ status: 'ready', title: 'Legacy ownership' }) })
  const legacyOwnershipRead = await call('analysis_read', { initiative: 'ownership-legacy' })
  check('a unique legacy owns is projected to ownerComponentId', legacyOwnership?.ok === true && legacyOwnershipRead?.record?.data?.[0]?.ownerComponentId === 'C-1', { code: legacyOwnership?.code, data: legacyOwnershipRead?.record?.data })

  const ownershipConflict = await call('analysis_upsert', {
    initiative: 'ownership-conflict',
    patch: readyRecord({
      status: 'draft',
      title: 'Ownership conflict',
      architecture: { contractImpact: 'none', components: [
        { id: 'C-1', name: 'one', responsibility: 'one', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
        { id: 'C-2', name: 'two', responsibility: 'two', owner: 'BACKEND', owns: [], dependsOn: [] },
      ] },
      data: [{ id: 'D-1', name: 'record', owner: 'BACKEND', ownerComponentId: 'C-2' }],
    }),
  })
  check('conflicting canonical/legacy ownership is rejected', ownershipConflict?.ok === false && (ownershipConflict?.findings ?? []).some((finding) => finding.code === 'ownership_conflict'), { code: ownershipConflict?.code, findings: ownershipConflict?.findings })

  const ownershipAmbiguous = await call('analysis_upsert', {
    initiative: 'ownership-ambiguous',
    patch: readyRecord({
      status: 'draft',
      title: 'Ownership ambiguous',
      architecture: { contractImpact: 'none', components: [
        { id: 'C-1', name: 'one', responsibility: 'one', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
        { id: 'C-2', name: 'two', responsibility: 'two', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] },
      ] },
    }),
  })
  check('ambiguous legacy ownership is rejected', ownershipAmbiguous?.ok === false && (ownershipAmbiguous?.findings ?? []).some((finding) => finding.code === 'ownership_ambiguous'), { code: ownershipAmbiguous?.code, findings: ownershipAmbiguous?.findings })

  const schemaCheck = await call('analysis_check', { initiative: 'schema-proof' })
  const schemaRead = await call('analysis_read', { initiative: 'schema-proof' })
  check(
    'readiness and completion are explicit and distinct',
    schemaCheck?.readiness?.ok === true && schemaCheck?.completion?.state === 'in_progress' && schemaCheck?.completion?.counts?.planned === 2 && schemaCheck?.ok === true,
    { readiness: schemaCheck?.readiness, completion: schemaCheck?.completion, ok: schemaCheck?.ok },
  )
  check('a ready record no longer captures a designRef', schemaRead?.record?.designRef === null, { designRef: schemaRead?.record?.designRef })
  const badDesignAt = await call('analysis_upsert', {
    initiative: 'design-at-proof',
    patch: readyRecord({ status: 'ready', title: 'Design at proof', designRef: { mapRev: 7, at: 'not-a-date', source: 'design.excalidraw' } }),
  })
  check('an invalid designRef.at is rejected', badDesignAt?.ok === false && (badDesignAt?.findings ?? []).some((finding) => finding.path === 'designRef.at'), { code: badDesignAt?.code, findings: badDesignAt?.findings })

  // ── 1. A record keeps the business outcome apart from the requested solution ─
  const created = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    patch: readyRecord({ status: 'ready' }),
  })
  check('analysis_upsert creates a ready record', created?.ok === true, { code: created?.code, findings: created?.findings })
  const read = await call('analysis_read', { initiative: 'analysis-proof' })
  check(
    'the record keeps businessOutcome, requestedSolution and process apart',
    read?.record?.businessOutcome?.outcome?.includes('ready Analysis Record') === true &&
      read?.record?.requestedSolution === 'Implement analysis-before-decomposition.' &&
      read?.record?.process?.target?.[0]?.id === 'P-1',
    { businessOutcome: read?.record?.businessOutcome, requestedSolution: read?.record?.requestedSolution },
  )
  check('a ready record needs no design-map reference', read?.record?.designRef === null, read?.record?.designRef)
  check('a fresh ready record has no findings', read?.check?.ok === true && read?.record?.status === 'ready', { check: read?.check, status: read?.record?.status })

  // ── 2. analysis_check finds incompleteness, not only malformed JSON ─────────
  const incomplete = await call('analysis_upsert', {
    initiative: 'incomplete-proof',
    patch: {
      title: 'Incomplete', requestedSolution: 'do the thing',
      businessOutcome: { problem: 'p', outcome: 'o' },
      process: { target: [{ id: 'P-1', name: 'target' }] },
      requirements: [{ id: 'REQ-1', kind: 'FR', text: 'unaccepted', capability: 'The unfinished record is visible as a draft.', status: 'planned' }],
      architecture: { components: [{ id: 'C-1', name: 'component' }] },
      data: [{ id: 'D-1', name: 'data' }],
      trace: [],
    },
  })
  const incompleteCheck = await call('analysis_check', { initiative: 'incomplete-proof' })
  const codes = (incompleteCheck?.findings ?? []).map((finding) => finding.code)
  check('analysis_upsert creates a draft with incomplete fields', incomplete?.ok === true && incomplete?.record?.status === 'draft', incomplete?.code)
  check('analysis_check names the missing acceptance', codes.includes('missing_acceptance'), codes)
  check('analysis_check names the missing component ownership', codes.includes('missing_component_ownership'), codes)
  check('analysis_check names the missing data ownership', codes.includes('missing_data_ownership'), codes)
  check('analysis_check names the missing contract impact', codes.includes('missing_contract_impact'), codes)
  check('analysis_check names the unresolved trace', codes.includes('unresolved_trace'), codes)
  const forcedReady = await call('analysis_upsert', {
    initiative: 'incomplete-proof',
    expectedRev: incomplete?.rev,
    patch: { status: 'ready' },
  })
  check('an incomplete record cannot be marked ready', forcedReady?.ok === false && forcedReady?.code === 'analysis_incomplete', { code: forcedReady?.code, findings: forcedReady?.findings })

  // ── 3. L1 delegation without a ready record is refused, no row and no child ─
  const beforeRows = rows().length
  const startsBefore = a.calls.startActivation.length
  const required = await delegate({
    title: 'L1 without analysis', role: 'BACKEND', objective: 'implement without a record',
    changeClass: 'L1', analysisId: 'missing-initiative', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('L1 delegation without a ready analysis is refused analysis_required', required?.ok === false && required?.code === 'analysis_required', required)
  check('a refused delegation creates no task row', rows().length === beforeRows, { before: beforeRows, after: rows().length })
  check('a refused delegation starts no child', a.calls.startActivation.length === startsBefore)

  // ── 4. A ready record lets the delegation start and traces the task ─────────
  const first = await delegate({
    title: 'L1 with analysis', role: 'BACKEND', objective: 'implement against the ready record',
    changeClass: 'L1', analysisId: 'analysis-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('L1 delegation with a ready analysis starts a child', first?.ok !== false && first?.taskId !== undefined && first?.childId !== undefined, first)
  check('the delegation reports the analysis it used', first?.analysisId === 'analysis-proof' && Array.isArray(first?.requirementIds) && first.requirementIds.includes('REQ-1'), { analysisId: first?.analysisId, requirementIds: first?.requirementIds })
  const traced = await call('analysis_read', { initiative: 'analysis-proof' })
  const req1Trace = (traced?.record?.trace ?? []).find((row) => row.requirementId === 'REQ-1')
  check(
    'the delegated task is traced on its requirement in the Analysis Record',
    req1Trace?.tasks?.some((task) => task.taskId === first?.taskId && task.role === 'BACKEND') === true,
    req1Trace?.tasks,
  )

  // ── 5. A mid-work requirement change gets an impact and makes the record stale ─
  const impact = await call('analysis_impact', {
    initiative: 'analysis-proof',
    expectedRev: traced?.rev,
    requirementId: 'REQ-1',
    kind: 'requirement',
    change: 'acceptance tightened after the first delegation started',
  })
  check('analysis_impact reports the affected requirement and task', impact?.ok === true && impact?.code === 'analysis_stale' && impact?.affected?.requirementIds?.includes('REQ-1') && impact?.affected?.taskIds?.includes(first?.taskId), { code: impact?.code, affected: impact?.affected })
  const startsBeforeStale = a.calls.startActivation.length
  const stale = await delegate({
    title: 'L1 after change', role: 'BACKEND', objective: 'continue after a requirement change',
    changeClass: 'L1', analysisId: 'analysis-proof', requirementIds: ['REQ-1'], cwd: dir,
  })
  check('delegation for the affected requirement is refused analysis_stale', stale?.ok === false && stale?.code === 'analysis_stale', stale)
  check('the stale refusal starts no child', a.calls.startActivation.length === startsBeforeStale)

  // ── 6. Compare-and-set: a stale revision cannot overwrite the record ────────
  const afterImpact = await call('analysis_read', { initiative: 'analysis-proof' })
  const conflict = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: Math.max(0, (afterImpact?.rev ?? 0) - 1),
    patch: { title: 'a competing writer' },
  })
  check('an upsert with a stale revision is refused stale', conflict?.ok === false && conflict?.code === 'stale', { code: conflict?.code, currentRev: conflict?.currentRev })
  check('the refused upsert left the record unchanged', (await call('analysis_read', { initiative: 'analysis-proof' }))?.record?.title === 'Analysis proof initiative')

  // ── 7. Resolving the impact and re-checking opens the gate again ────────────
  const resolved = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: afterImpact?.rev,
    resolveImpacts: 'all',
    patch: {
      status: 'ready',
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts', 'analysis_stale after an affected change'] },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'] },
      ],
    },
  })
  check('a resolved and re-checked record becomes ready again', resolved?.ok === true && resolved?.record?.status === 'ready' && (resolved?.record?.pendingImpacts ?? []).length === 0, { code: resolved?.code, findings: resolved?.findings })
  const again = await delegate({
    title: 'L1 after resolution', role: 'BACKEND', objective: 'continue after the analysis is refreshed',
    changeClass: 'L1', analysisId: 'analysis-proof', requirementIds: ['REQ-1', 'REQ-2'], cwd: dir,
  })
  check('delegation is allowed again after the impact is resolved', again?.ok !== false && again?.childId !== undefined, { code: again?.code, message: again?.message })

  // ── 8. A new chat / restart reads the same record and trace from disk ──────
  const b = harness()
  const newChat = b.agentFor('chat-b')
  check('a new chat receives the analysis tools', ANALYSIS_TOOLS.every((name) => newChat.tools.has(name)), [...newChat.tools.keys()])
  const reloaded = await b.call(newChat.tools, 'analysis_read', { initiative: 'analysis-proof' }, newChat.agent)
  check(
    'a new chat reads the same record and traced task',
    reloaded?.exists === true && reloaded?.rev === (await call('analysis_read', { initiative: 'analysis-proof' }))?.rev &&
      (reloaded?.record?.trace ?? []).some((row) => (row.tasks ?? []).some((task) => task.taskId === first?.taskId)),
    { rev: reloaded?.rev, exists: reloaded?.exists },
  )

  // ── 9. L0 stays unblocked: no record, no gate ──────────────────────────────
  const startsBeforeL0 = a.calls.startActivation.length
  const l0 = await delegate({
    title: 'L0 local fix', role: 'BACKEND', objective: 'rename a local variable',
    changeClass: 'L0', cwd: dir,
  })
  check('an L0 delegation without any record is not blocked', l0?.ok !== false && l0?.childId !== undefined, { code: l0?.code, message: l0?.message })
  check('the L0 delegation created exactly one task and one child', rows().length > 0 && a.calls.startActivation.length === startsBeforeL0 + 1)

  // ── 10. Completion separates proven from explicitly deferred ───────────────
  const beforeComplete = await call('analysis_read', { initiative: 'analysis-proof' })
  const openCompletion = await call('analysis_check', { initiative: 'analysis-proof', forCompletion: true })
  check(
    'completion refuses while a requirement is still planned',
    openCompletion?.completion?.ok === false && openCompletion?.completion?.counts?.planned >= 1,
    openCompletion?.completion,
  )
  const completionTrace = (beforeComplete?.record?.trace ?? []).map((row) => {
    if (row.requirementId === 'REQ-1') {
      const tasks = (row.tasks ?? []).map((task, at) => (at === 0 ? { ...task, evidence: [...task.evidence, 'node scripts/analysis-before-decomposition-proof.mjs exit 0'] } : task))
      return { ...row, status: 'proven', tasks: tasks.length > 0 ? tasks : [{ taskId: first?.taskId, role: 'BACKEND', evidence: ['node scripts/analysis-before-decomposition-proof.mjs exit 0'] }] }
    }
    return { ...row, status: 'deferred', reason: 'explicitly deferred: the L0 case is proved by the harness run' }
  })
  const completedBlocked = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: beforeComplete?.rev,
    patch: { status: 'completed' },
  })
  check('marking an unresolved initiative completed is refused', completedBlocked?.ok === false && completedBlocked?.code === 'completion_blocked', { code: completedBlocked?.code, findings: completedBlocked?.findings })
  const provenDeferred = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: beforeComplete?.rev,
    resolveImpacts: 'all',
    proofRuns: [{ requirementId: 'REQ-1', ...proofRunFixture(dir, { caseId: 'CASE-COMPLETE', runId: 'RUN-COMPLETE', taskId: first?.taskId, criteria: ['AC-1', 'AC-2'] }) }],
    patch: {
      status: 'ready',
      requirements: [
        { id: 'REQ-1', kind: 'FR', text: 'A ready record gates L1/L2 delegation.', acceptance: ['analysis_required before a child starts', 'analysis_stale after an affected change'], status: 'proven' },
        { id: 'REQ-2', kind: 'NFR', text: 'An L0 local fix stays unblocked.', acceptance: ['no record needed for L0'], status: 'deferred', reason: 'L0 has no record to gate; covered by the delegation harness check.', expiresAt: '2026-12-31T00:00:00.000Z', ownerQuote: 'the owner parks the L0 case for a later build' },
      ],
      trace: completionTrace,
    },
  })
  check(
    'completion records one proven and one explicitly deferred requirement',
    provenDeferred?.ok === true && provenDeferred?.completion?.counts?.proven === 1 && provenDeferred?.completion?.counts?.deferred === 1,
    { code: provenDeferred?.code, completion: provenDeferred?.completion },
  )
  const finish = await call('analysis_upsert', {
    initiative: 'analysis-proof',
    expectedRev: provenDeferred?.rev,
    patch: { status: 'completed' },
  })
  check('a fully proven/deferred initiative can be completed', finish?.ok === true && finish?.record?.status === 'completed', { code: finish?.code, findings: finish?.findings })

  // ── 11. A record's design revision is dead data, not a gate ───────────────
  const designRead = await call('analysis_read', { initiative: 'analysis-proof' })
  writeDesign(8)
  check('a record that named a revision reports no drift and no design block', designRead?.design === undefined && designRead?.record?.designRef === null && designRead?.stale?.code !== 'design_drift', { design: designRead?.design, designRef: designRead?.record?.designRef, stale: designRead?.stale })
  writeDesign(7)

  // ── 12. A hand-edited file is caught by the semantic fingerprint ───────────
  const tamperInitiative = 'tamper-proof'
  const tamperCreate = await call('analysis_upsert', { initiative: tamperInitiative, patch: readyRecord({ status: 'ready' }) })
  const tamperFile = recordPath(tamperInitiative)
  check('the tamper fixture was written', tamperCreate?.ok === true && existsSync(tamperFile), { code: tamperCreate?.code })
  if (existsSync(tamperFile)) {
    const tampered = readStored(tamperInitiative)
    tampered.requirements[0].text = 'edited outside the tool'
    writeFileSync(tamperFile, `${JSON.stringify(tampered, null, 2)}\n`)
  }
  const tamperRead = await call('analysis_read', { initiative: tamperInitiative })
  check('analysis_read detects that the semantic fingerprint no longer matches', tamperRead?.fingerprintMatches === false && tamperRead?.stale?.code === 'fingerprint_mismatch', { fingerprintMatches: tamperRead?.fingerprintMatches, stale: tamperRead?.stale })
  const tamperGate = await delegate({
    title: 'delegate against a tampered record', role: 'BACKEND', objective: 'use a hand-edited analysis',
    changeClass: 'L1', analysisId: tamperInitiative, requirementIds: ['REQ-1'], cwd: dir,
  })
  check('a hand-edited record is refused analysis_stale at the gate', tamperGate?.ok === false && tamperGate?.code === 'analysis_stale', { code: tamperGate?.code, message: tamperGate?.message })

  // ── 13. An unknown requirement is not a ready analysis for this delegation ──
  const unknownFixture = await call('analysis_upsert', { initiative: 'unknown-proof', patch: readyRecord({ status: 'ready' }) })
  check('the unknown-requirement fixture is ready', unknownFixture?.ok === true, { code: unknownFixture?.code })
  const unknownReq = await delegate({
    title: 'unknown requirement', role: 'BACKEND', objective: 'delegate a requirement the record does not hold',
    changeClass: 'L1', analysisId: 'unknown-proof', requirementIds: ['REQ-404'], cwd: dir,
  })
  check('an unknown requirement id is refused analysis_required', unknownReq?.ok === false && unknownReq?.code === 'analysis_required', { code: unknownReq?.code, message: unknownReq?.message })
  // ── 14. Read-only presets are exempt from the analysis gate ────────────────
  for (const role of ['RESEARCH', 'REVIEWER']) {
    const readOnly = await delegate({ title: `${role} read-only`, role, objective: 'read the code and report', cwd: dir })
    check(`a ${role} delegation with no changeClass is exempt`, readOnly?.ok !== false && readOnly?.childId !== undefined, { code: readOnly?.code, message: readOnly?.message })
  }
  // R-SEAT: CRITIC merged into TESTER, the single acceptance seat. TESTER measures a product, so
  // it is not read-only; the gate asks for a record. The old CRITIC exemption is gone.
  const tester = await delegate({ title: 'TESTER acceptance work', role: 'TESTER', objective: 'measure the change', cwd: dir })
  check('a TESTER delegation with no changeClass is gated (CRITIC merged into TESTER)', tester?.ok === false && tester?.code === 'analysis_required', { code: tester?.code, message: tester?.message })

  Object.assign(ctx, { a, root, child, call, delegate, settleProofBoard, canonical, created, read, codes, first, traced, impact, stale, resolved, b })
}
