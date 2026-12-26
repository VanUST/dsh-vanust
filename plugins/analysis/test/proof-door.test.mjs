/*
PROOF: a named independent run proves its requirement in one revision; a refused run refuses aloud
Behavior: analysis_upsert with proofRuns [{requirementId, taskId, caseId, runId}] and NO 'proven'
  status in the patch admits an independent measured run and writes both the evidence and the
  proven status in one revision. A run the case library does not accept (the implementer's own run),
  a run on a task that is not traced, and an admitted run over a basis the record cannot act on are
  each refused with independent_evidence_required naming the reason, and the record file is not
  written. The close path is the same rule: a close whose covering run proves the requirement
  records the run without a false "(failed)" mark, and a close whose covering run cannot prove the
  requirement writes the evidence and closes, keeping the requirement unverified and naming why.
Fails when: a proofRun that proves nothing is answered ok, a refused run leaves the record changed,
  a green run is labelled "(failed)", a recorded independent run cannot move an open requirement
  to proven, a refusal names only the first reason across requirements, or the orchestrator's
  analysis_intake prove does not accept or refuse runs through the same check.
Production path: plugins/analysis/analysis.mjs (analysis_upsert, analysis_intake, proofRuns) and
  plugins/analysis/store.mjs (applyProofRuns, admitCloseRuns, recordEvidence).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { requirementVerdictOf, runVerdictOf } from '../../test-cases/lib/acceptance.mjs'
import { apply } from '../analysis.mjs'
import { createService } from '../store.mjs'
import { independentRun, ownerDocument } from './proof-fixture.mjs'
const HUMAN = { what: 'запись подтверждает требование', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const INITIATIVE = 'proof-door'

/** The analysis_upsert tool with the case library's verdict, as the running composition wires it. */
async function harness() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-proof-door-'))
  const tools = new Map()
  const handlers = []
  const ctx = {
    logger: { warn() {}, info() {} },
    effect(fn) { fn(); return () => {} },
    provide() { return () => {} },
    get(name) {
      // CT-INDEPENDENCE: the case library answers on this exact run, and fills the implementer
      // preset the way the composition does - from the task row (test-cases.mjs `runVerdict`).
      // The fixture workspace has no board, so the row's preset is named here.
      if (name === 'cases') {
        return {
          runVerdict: (cwd2, query = {}) => runVerdictOf(cwd2, {
            ...query,
            implementerPreset: typeof query.implementerPreset === 'string' && query.implementerPreset !== ''
              ? query.implementerPreset
              : 'backend',
          }),
          requirementVerdict: (cwd2, query = {}) => requirementVerdictOf(cwd2, query),
        }
      }
      return undefined
    },
    on(event, handler) { if (event === 'agent/created') handlers.push(handler) },
  }
  ctx.root = ctx
  apply(ctx)
  const agent = {
    session: { id: 'session-1', header: { cwd, delegationDepth: 0 } },
    ctx: { tools: { register: (tool) => tools.set(tool.name, tool), guard() {} }, systemPrompt: { section() {} } },
  }
  for (const handler of handlers) handler({ agent })
  return { cwd, tool: tools.get('analysis_upsert'), tools, exec: { agent } }
}

/** One record with R-1 open over AC-1..AC-2, traced to TASK-1, and the basis the fixture approves. */
async function record(cwd, { basis = true } = {}) {
  const requirement = {
    id: 'R-1',
    kind: 'FR',
    text: 'The owner can interrupt a delegated wait.',
    acceptance: ['the wait returns at once', 'the child keeps working'],
    capability: 'The owner is not blocked by a hanging wait.',
    status: 'unverified',
    tier: 'normal',
    ...(basis ? { source: ownerDocument(cwd) } : { source: { by: 'owner', quote: 'owner said so' } }),
    criteria: [{ id: 'AC-1', text: 'the wait returns at once' }, { id: 'AC-2', text: 'the child keeps working' }],
  }
  const created = await createService({}, { warn() {}, info() {} }).upsert(cwd, {
    initiative: INITIATIVE,
    human: HUMAN,
    patch: {
      title: 'Interruptible wait',
      requestedSolution: 'interrupt the wait',
      businessOutcome: { problem: 'the wait hangs', outcome: 'the owner is not blocked', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'wait', actors: ['root'], steps: ['wait to timeout'] }], target: [] },
      architecture: {
        contractImpact: 'none',
        components: [{ id: 'C-1', name: 'wait', responsibility: 'guard the wait', owner: 'BACKEND', owns: [], dependsOn: [] }],
      },
      sizing: { class: 'L1', reasons: ['one tool call path'] },
      requirements: [requirement],
      trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-1', evidence: [] }] }],
      status: 'ready',
    },
  })
  assert.equal(created.ok, true, JSON.stringify(created))
  return created.rev
}

const PROOF = { requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1' }

/** Three open requirements, each traced to its own task, for cross-requirement refusal checks. */
async function multiRecord(cwd) {
  const rows = ['R-1', 'R-2', 'R-3'].map((id) => ({
    id,
    kind: 'FR',
    text: `The owner can see requirement ${id}.`,
    acceptance: ['the run proves it'],
    capability: 'the owner sees the requirement',
    status: 'unverified',
    tier: 'normal',
    source: ownerDocument(cwd),
    criteria: [{ id: 'AC-1', text: 'the run proves it' }],
  }))
  const created = await createService({}, { warn() {}, info() {} }).upsert(cwd, {
    initiative: INITIATIVE,
    human: HUMAN,
    patch: {
      title: 'All refusal reasons',
      requestedSolution: 'list every reason before writing',
      businessOutcome: { problem: 'the first refusal hides the rest', outcome: 'one answer lists them', successMetrics: [] },
      process: { current: [{ id: 'P-1', name: 'prove', actors: ['orchestrator'], steps: ['pass proofRuns'] }], target: [] },
      architecture: {
        contractImpact: 'none',
        components: [{ id: 'C-1', name: 'proof', responsibility: 'admit the runs', owner: 'BACKEND', owns: [], dependsOn: [] }],
      },
      sizing: { class: 'L1', reasons: ['one write path'] },
      requirements: rows,
      trace: rows.map((row, at) => ({
        requirementId: row.id,
        processId: 'P-1',
        componentId: 'C-1',
        status: 'planned',
        tasks: [{ taskId: `TASK-${at + 1}`, evidence: [] }],
      })),
      status: 'ready',
    },
  })
  assert.equal(created.ok, true, JSON.stringify(created))
  return created.rev
}

test('an admitted run proves the requirement and writes its evidence in one revision', async () => {
  const { cwd, tool, exec } = await harness()
  const rev = await record(cwd)
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'], analysisRecord: INITIATIVE, requirementId: 'R-1' })
  const result = await tool.execute({ initiative: INITIATIVE, expectedRev: rev, human: HUMAN, patch: {}, proofRuns: [PROOF] }, exec)
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.rev, rev + 1, 'one revision carries the evidence and the status')
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8'))
  const requirement = after.requirements.find((entry) => entry.id === 'R-1')
  assert.equal(requirement.status, 'proven')
  assert.equal(requirement.build.kind, 'tree')
  const evidence = after.trace.find((row) => row.requirementId === 'R-1').tasks.find((task) => task.taskId === 'TASK-1').evidence
  assert.equal(evidence.length, 1, JSON.stringify(evidence))
  assert.equal(evidence[0].caseId, 'CASE-1')
  assert.equal(evidence[0].runId, 'RUN-1')
  assert.deepEqual(evidence[0].coveredCriterionIds.sort(), ['R-1#AC-1', 'R-1#AC-2'])
})

test('a run the case library does not accept is refused with its reason and writes nothing', async () => {
  const { cwd, tool, exec } = await harness()
  const rev = await record(cwd)
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'], analysisRecord: INITIATIVE, requirementId: 'R-1' })
  // THE IMPLEMENTER'S OWN RUN: the case was written and run by the preset that did the work.
  const path = join(cwd, 'docs', 'cases', 'CASE-1.json')
  const caseRecord = JSON.parse(await readFile(path, 'utf8'))
  const self = { preset: 'backend', sessionId: 'session-backend', taskId: 'TASK-1' }
  caseRecord.lastVerified.runBy = self
  caseRecord.runs = caseRecord.runs.map((run) => ({ ...run, runBy: self }))
  await writeFile(path, `${JSON.stringify(caseRecord, null, 2)}\n`)
  const artifactPath = join(cwd, 'docs', 'cases', 'runs', 'CASE-1', 'RUN-1', 'run.json')
  const artifact = JSON.parse(await readFile(artifactPath, 'utf8'))
  artifact.runBy = self
  await writeFile(artifactPath, `${JSON.stringify(artifact, null, 2)}\n`)
  const before = await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8')
  const result = await tool.execute({ initiative: INITIATIVE, expectedRev: rev, human: HUMAN, patch: {}, proofRuns: [PROOF] }, exec)
  assert.equal(result.ok, false)
  assert.equal(result.code, 'independent_evidence_required')
  assert.match(String(result.message), /SELF_RUN/, JSON.stringify(result))
  const after = await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8')
  assert.equal(after, before, 'a refused proofRun must not touch the record')
})

test('a proofRun on a task that is not traced is refused and writes nothing', async () => {
  const { cwd, tool, exec } = await harness()
  const rev = await record(cwd)
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'], analysisRecord: INITIATIVE, requirementId: 'R-1' })
  const before = await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8')
  const result = await tool.execute({ initiative: INITIATIVE, expectedRev: rev, human: HUMAN, patch: {}, proofRuns: [{ ...PROOF, taskId: 'TASK-OTHER' }] }, exec)
  assert.equal(result.ok, false)
  assert.equal(result.code, 'independent_evidence_required')
  assert.match(String(result.message), /TASK-OTHER/, JSON.stringify(result))
  assert.equal(await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8'), before)
})

test('an admitted run over a basis the record cannot act on is refused by name and writes nothing', async () => {
  const { cwd, tool, exec } = await harness()
  const rev = await record(cwd, { basis: false })
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'], analysisRecord: INITIATIVE, requirementId: 'R-1' })
  const before = await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8')
  const result = await tool.execute({ initiative: INITIATIVE, expectedRev: rev, human: HUMAN, patch: {}, proofRuns: [PROOF] }, exec)
  assert.equal(result.ok, false)
  assert.equal(result.code, 'independent_evidence_required')
  assert.match(String(result.message), /authority/, JSON.stringify(result))
  assert.equal(await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8'), before)
})
test('a close that proves the requirement records the run without a false failure mark', async () => {
  const { cwd } = await harness()
  await record(cwd)
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'], analysisRecord: INITIATIVE, requirementId: 'R-1' })
  const store = createService({ independence: (cwd2, query) => runVerdictOf(cwd2, { ...query, implementerPreset: 'backend' }), verdict: (cwd2, query) => requirementVerdictOf(cwd2, query) }, { warn() {}, info() {} })
  const out = store.recordEvidence(cwd, { taskId: 'TASK-1', runs: [{ caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(out.ok, true, JSON.stringify(out))
  assert.deepEqual(out.proven, [`${INITIATIVE}/R-1`])
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8'))
  assert.equal(after.requirements[0].status, 'proven')
  const last = after.history[after.history.length - 1]
  assert.equal(last.action, 'evidence')
  assert.match(String(last.summary), /CASE-1\/RUN-1 -> R-1/)
  assert.doesNotMatch(String(last.summary), /\(failed\)/, 'a green run is not labelled failed')
})

test('a close whose covering run cannot prove the requirement writes the evidence and keeps the requirement unverified', async () => {
  // B3/F3: measurement is not admission. The run is evidence the close carries; the requirement
  // stays unverified and names why (its basis is not an approval), and the proven transition
  // still refuses authority_approval_required.
  const { cwd } = await harness()
  await record(cwd, { basis: false })
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'], analysisRecord: INITIATIVE, requirementId: 'R-1' })
  const store = createService({ independence: (cwd2, query) => runVerdictOf(cwd2, { ...query, implementerPreset: 'backend' }), verdict: (cwd2, query) => requirementVerdictOf(cwd2, query) }, { warn() {}, info() {} })
  const before = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8'))
  const out = store.recordEvidence(cwd, { taskId: 'TASK-1', runs: [{ caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(out.ok, true, JSON.stringify(out))
  assert.equal(out.written, 1, JSON.stringify(out))
  assert.deepEqual(out.proven, [], 'a proposal-basis requirement is not proven by the run')
  assert.match(String(out.unproven?.[0]?.code ?? ''), /authority/, JSON.stringify(out))
  assert.match(String(out.unproven?.[0]?.reason ?? ''), /stays unverified/, JSON.stringify(out))
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8'))
  const requirement = after.requirements.find((row) => row.id === 'R-1')
  assert.equal(requirement.status, before.requirements.find((row) => row.id === 'R-1').status, 'the requirement stays unverified')
  const traced = after.trace.find((row) => row.requirementId === 'R-1').tasks.find((task) => task.taskId === 'TASK-1')
  assert.equal(traced.evidence.some((entry) => entry.runId === 'RUN-1'), true, 'the close carries the run as evidence')
})

test('analysis_intake prove refuses with every reason across requirements and writes nothing', async () => {
  const { cwd, tools, exec } = await harness()
  const rev = await multiRecord(cwd)
  const intake = tools.get('analysis_intake')
  assert.ok(intake !== undefined, 'analysis_intake is mounted')
  const before = await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8')
  const result = await intake.execute({
    initiative: INITIATIVE,
    action: 'prove',
    expectedRev: rev,
    proofRuns: [
      { requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-MISSING', runId: 'RUN-1' },
      { requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-MISSING-2', runId: 'RUN-2' },
      { requirementId: 'R-2', taskId: 'TASK-OTHER', caseId: 'CASE-1', runId: 'RUN-1' },
      { requirementId: 'R-3', taskId: 'TASK-3', caseId: 'CASE-3', runId: 'RUN-3' },
      { requirementId: 'R-MISSING', taskId: 'TASK-1', caseId: 'CASE-1', runId: 'RUN-1' },
    ],
  }, exec)
  assert.equal(result.ok, false, JSON.stringify(result))
  assert.equal(result.code, 'independent_evidence_required')
  assert.ok(Array.isArray(result.reasons), JSON.stringify(result))
  const all = [String(result.message), ...result.reasons.map(String)].join('\n')
  for (const needle of ['CASE-MISSING', 'CASE-MISSING-2', 'TASK-OTHER', 'CASE-3', 'R-MISSING', 'R-1', 'R-2', 'R-3']) {
    assert.ok(all.includes(needle), `the refusal must name ${needle}: ${all}`)
  }
  assert.equal(await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8'), before, 'a refused prove must not touch the record')
})

test('a status without a run and a bad run in another requirement are refused in one answer', async () => {
  const { cwd, tool, exec } = await harness()
  const rev = await multiRecord(cwd)
  const before = await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8')
  const result = await tool.execute({
    initiative: INITIATIVE,
    expectedRev: rev,
    human: HUMAN,
    patch: { requirements: [{ id: 'R-1', status: 'proven' }, { id: 'R-2', status: 'proven' }] },
    proofRuns: [{ requirementId: 'R-1', taskId: 'TASK-1', caseId: 'CASE-MISSING', runId: 'RUN-1' }],
  }, exec)
  assert.equal(result.ok, false, JSON.stringify(result))
  assert.equal(result.code, 'independent_evidence_required')
  const all = [String(result.message), ...(Array.isArray(result.reasons) ? result.reasons.map(String) : [])].join('\n')
  assert.ok(all.includes('CASE-MISSING'), all)
  assert.ok(all.includes('R-2') && /pass proofRuns/.test(all), all)
  assert.equal(await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8'), before)
})

test('analysis_intake prove records an admissible run and marks the requirement proven', async () => {
  const { cwd, tools, exec } = await harness()
  const rev = await record(cwd)
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'], analysisRecord: INITIATIVE, requirementId: 'R-1' })
  const intake = tools.get('analysis_intake')
  assert.ok(intake !== undefined, 'analysis_intake is mounted')
  const result = await intake.execute({ initiative: INITIATIVE, action: 'prove', expectedRev: rev, proofRuns: [PROOF] }, exec)
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(result.rev, rev + 1, 'one revision carries the proof')
  const after = JSON.parse(await readFile(join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`), 'utf8'))
  assert.equal(after.requirements.find((row) => row.id === 'R-1').status, 'proven')
  const evidence = after.trace.find((row) => row.requirementId === 'R-1').tasks.find((task) => task.taskId === 'TASK-1').evidence
  assert.equal(evidence.some((entry) => entry.runId === 'RUN-1'), true, JSON.stringify(evidence))
})
