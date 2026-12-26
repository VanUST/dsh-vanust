/*
PROOF: an agent may revise a decision forecast/falsification but not the rest of the decision
Behavior: analysis_upsert with by:"agent" stores a decision forecast and falsification change,
  and decisionChanges keeps before/after plus the reason; the same agent changing another
  decision field is refused and leaves the record bytes and revision unchanged; the owner can
  still change that decision text through the human-origin write.
Fails when: the agent forecast revision is refused, the owner-only decision fields become
  agent-writable, the decision history loses before/after or reason, or an owner edit is refused.
Production path: scripts/ledger/analysis/lib/analysis-mask.mjs (ownerAuthorshipMoved) and
  scripts/ledger/analysis/lib/analysis-service-write.mjs (decisionChanges).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../scripts/ledger/analysis/store.mjs'

const HUMAN = { what: 'проверка прогноза решения', why: 'нужен человеческий слой', status: 'в работе', fromYou: 'ничего' }
const INITIATIVE = 'decision-forecast'
const service = () => createService({}, { warn() {}, info() {} })

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-decision-forecast-'))
  const created = await service().upsert(cwd, { human: HUMAN, by: 'human', initiative: INITIATIVE, expectedRev: 0, patch: {
    title: 'Decision forecast', requestedSolution: 'revise the decision forecast after the fact', status: 'ready',
    businessOutcome: { problem: 'the forecast is stale', outcome: 'the forecast is revised with its reason', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'revise', actors: ['owner'], steps: ['revise'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'record', responsibility: 'store the analysis', owner: 'backend', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['one record'] },
    requirements: [{ id: 'R-1', kind: 'FR', text: 'Owner sees the forecast.', acceptance: ['AC-1: visible'], capability: 'owner sees the forecast', status: 'unverified', source: { by: 'owner', quote: 'owner said' } }],
    decisions: [{ id: 'DEC-1', decision: 'Use one record.', rationale: 'no second store', alternatives: ['second store - refused'], requirementIds: ['R-1'], forecast: 'old forecast', falsification: 'old falsification' }],
    trace: [{ requirementId: 'R-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
  } })
  assert.equal(created.ok, true, JSON.stringify(created))
  const readRecord = async () => JSON.parse(await readFile(join(cwd, 'docs', 'analysis', INITIATIVE + '.json'), 'utf8'))
  return { cwd, record: await readRecord(), readRecord }
}

test('an agent revises a decision forecast and falsification with before/after history and reason', async () => {
  const { cwd, record, readRecord } = await workspace()
  try {
    const row = record.decisions.find((entry) => entry.id === 'DEC-1')
    const revised = await service().upsert(cwd, { initiative: INITIATIVE, by: 'agent', expectedRev: record.rev, reason: 'fact showed the old forecast was wrong', patch: {
      decisions: [{ ...row, forecast: 'new forecast', falsification: 'new falsification' }],
    } })
    assert.equal(revised.ok, true, JSON.stringify(revised))
    const after = await readRecord()
    const decision = after.decisions.find((entry) => entry.id === 'DEC-1')
    assert.equal(decision.forecast, 'new forecast')
    assert.equal(decision.falsification, 'new falsification')
    const entry = after.history[after.history.length - 1]
    const change = entry.decisionChanges.find((item) => item.decisionId === 'DEC-1')
    assert.equal(change.before.forecast, 'old forecast')
    assert.equal(change.after.forecast, 'new forecast')
    assert.equal(change.reason, 'fact showed the old forecast was wrong')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('an agent cannot change another decision field; the owner still can', async () => {
  const { cwd, record } = await workspace()
  try {
    const path = join(cwd, 'docs', 'analysis', INITIATIVE + '.json')
    const bytes = await readFile(path)
    const row = record.decisions.find((entry) => entry.id === 'DEC-1')
    const refused = await service().upsert(cwd, { initiative: INITIATIVE, by: 'agent', expectedRev: record.rev, reason: 'agent tries to rewrite a decision', patch: {
      decisions: [{ ...row, forecast: 'new forecast', rationale: 'agent changed rationale' }],
    } })
    assert.equal(refused.ok, false, 'an agent changed an owner-authored decision field')
    assert.ok(['owner_only_field', 'owner_confirm_required'].includes(refused.code), JSON.stringify(refused))
    assert.deepEqual(await readFile(path), bytes, 'the refused agent write changed the record bytes')
    const owner = await service().upsert(cwd, { human: HUMAN, initiative: INITIATIVE, by: 'human', expectedRev: record.rev, patch: {
      decisions: [{ ...row, rationale: 'owner changed rationale' }],
    } })
    assert.equal(owner.ok, true, JSON.stringify(owner))
    const after = JSON.parse(await readFile(path, 'utf8'))
    assert.equal(after.decisions.find((entry) => entry.id === 'DEC-1').rationale, 'owner changed rationale')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
