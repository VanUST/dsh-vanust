/*
PROOF: a named independent run proves its requirement in one revision; a refused run refuses aloud
Behavior: analysis_upsert with proofRuns [{requirementId, taskId, caseId, runId}] and NO 'proven'
  status in the patch admits an independent measured run and writes both the evidence and the
  proven status in one revision. A run the case library does not accept (the implementer's own run),
  a run on a task that is not traced, and an admitted run over a basis the record cannot act on are
  each refused with independent_evidence_required naming the reason, and the record file is not
  written. The close path is the same rule: a close whose covering run proves the requirement
  records the run without a false "(failed)" mark, and a close whose covering run cannot prove the
  requirement is refused by name instead of writing evidence and passing.
Fails when: a proofRun that proves nothing is answered ok, a refused run leaves the record changed,
  a green run is labelled "(failed)", or a recorded independent run cannot move an open requirement
  to proven. On the bytes before this change (the door acting only on a status the patch already
  carried, and the close writing evidence without checking the mark) all six tests fail.
Production path: plugins/analysis/analysis.mjs (analysis_upsert, proofRuns) and
  plugins/analysis/store.mjs (applyProofRuns, admitCloseRuns, recordEvidence).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runVerdictOf } from '../../test-cases/lib/acceptance.mjs'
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
  return { cwd, tool: tools.get('analysis_upsert'), exec: { agent } }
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

test('an admitted run proves the requirement and writes its evidence in one revision', async () => {
  const { cwd, tool, exec } = await harness()
  const rev = await record(cwd)
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'] })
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
  assert.deepEqual(evidence[0].coveredCriterionIds.sort(), ['AC-1', 'AC-2'])
})

test('a run the case library does not accept is refused with its reason and writes nothing', async () => {
  const { cwd, tool, exec } = await harness()
  const rev = await record(cwd)
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'] })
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
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'] })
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
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'] })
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
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'] })
  const store = createService({ independence: (cwd2, query) => runVerdictOf(cwd2, { ...query, implementerPreset: 'backend' }) }, { warn() {}, info() {} })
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

test('a close whose covering run cannot prove the requirement is refused by name and writes nothing', async () => {
  const { cwd } = await harness()
  await record(cwd, { basis: false })
  independentRun(cwd, { caseId: 'CASE-1', runId: 'RUN-1', taskId: 'TASK-1', criteria: ['AC-1', 'AC-2'] })
  const store = createService({ independence: (cwd2, query) => runVerdictOf(cwd2, { ...query, implementerPreset: 'backend' }) }, { warn() {}, info() {} })
  const path = join(cwd, 'docs', 'analysis', `${INITIATIVE}.json`)
  const before = await readFile(path, 'utf8')
  const out = store.recordEvidence(cwd, { taskId: 'TASK-1', runs: [{ caseId: 'CASE-1', runId: 'RUN-1' }] })
  assert.equal(out.ok, false, JSON.stringify(out))
  assert.equal(out.code, 'independent_evidence_required')
  assert.match(String(out.message), /authority/, JSON.stringify(out))
  assert.equal(await readFile(path, 'utf8'), before, 'a refused close must not write the record')
})
