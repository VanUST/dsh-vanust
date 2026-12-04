/*
PROOF: a decision must name the alternative it rejected, and the check says so without blocking
Behavior: an Analysis Record whose decision names no rejected alternative is still READY - the check
  reports a `decision_without_alternative` WARNING with the decision id, the missing field
  (`decisions[i].alternatives`) and the way to fix it - and nothing is refused. The same check on a
  decision that does name a rejected alternative (and why it lost) reports no such warning. A
  warning never turns readiness into a refusal: `ok` stays true and the status stays `ready`.
Fails when: a decision without an alternative is silently accepted (the pre-fix shape), the warning
  is an error that blocks the record, the warning is missing from the check report, or a decision
  WITH an alternative is still warned about.
Production path: plugins/analysis/store.mjs (checkRecord, through analysis_check and the readiness
  returned by analysis_upsert).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService } from '../../project-state/lib/core.mjs'
import { apply } from '../analysis.mjs'

const clock = () => '2026-01-07T00:00:00.000Z'
const control = process.env.CASE_NEGATIVE_CONTROL

/** A record complete enough to be ready: every checkable field is filled. */
const readyRecord = (overrides = {}) => ({
  title: 'Decision form',
  requestedSolution: 'Warn when a decision names no rejected alternative.',
  businessOutcome: {
    problem: 'A decision and a requirement have the same shape, so a reader cannot tell a choice from an obligation.',
    outcome: 'A decision names the path it rejected and why the chosen one is better.',
    successMetrics: ['a decision without an alternative is a warning, not a refusal'],
  },
  process: {
    current: [{ id: 'P-0', name: 'write a decision as a requirement', actors: ['root'] }],
    target: [{ id: 'P-1', name: 'write the rejected alternative beside the decision', actors: ['root'] }],
  },
  requirements: [
    { id: 'FR-1', kind: 'FR', text: 'The check warns about a decision without a rejected alternative.', acceptance: ['the record stays ready'], capability: 'The owner can see a decision that names no rejected alternative without blocking the record.' },
  ],
  architecture: {
    contractImpact: 'none',
    components: [{ id: 'C-1', name: 'analysis store', responsibility: 'Persist and check the record', owner: 'BACKEND', owns: ['D-1'], dependsOn: [] }],
  },
  data: [{ id: 'D-1', name: 'docs/analysis/<initiative>.json', owner: 'BACKEND', description: 'one repo-tracked record per initiative' }],
  contracts: [],
  invariants: [{ id: 'I-1', text: 'A warning never blocks the record.' }],
  decisions: [{ id: 'DEC-1', decision: 'The rule lives in checkRecord.', rationale: 'One owner of the rule.' }],
  openQuestions: [],
  trace: [{ requirementId: 'FR-1', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
  sizing: { class: 'L1', reasons: ['one component, no external contract'] },
  ...overrides,
})

async function harness() {
  const cwd = await mkdtemp(join(tmpdir(), 'analysis-decision-form-'))
  const core = createStateService({ cwd, now: clock })
  const tools = new Map()
  const handlers = []
  const ctx = {
    logger: { warn() {}, info() {} },
    effect(fn) { fn(); return () => {} },
    provide() { return () => {} },
    get(name) { return name === 'ccProjectState' ? core : undefined },
    on(event, handler) { if (event === 'agent/created') handlers.push(handler) },
  }
  ctx.root = ctx
  apply(ctx)
  const agent = {
    session: { id: 'session-1', header: { cwd, delegationDepth: 0 } },
    ctx: { tools: { register: (tool) => tools.set(tool.name, tool), guard() {} }, systemPrompt: { section() {} } },
  }
  for (const handler of handlers) handler({ agent })
  const call = (name, args) => tools.get(name).execute(args, { agent })
  return { cwd, call }
}

const decisionWarnings = (report) => (Array.isArray(report?.findings) ? report.findings : [])
  .filter((finding) => finding.code === 'decision_without_alternative')

test('a decision without a rejected alternative is a warning, and the record stays ready', async () => {
  const { call } = await harness()
  const created = await call('analysis_upsert', { human: { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }, human: { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }, initiative: 'decision-form', patch: readyRecord({ status: 'ready' }) })
  assert.equal(created.ok, true, JSON.stringify(created))

  // The warning is part of the CHECK REPORT, not a console line.
  const before = await call('analysis_check', { initiative: 'decision-form' })
  assert.equal(before.ok, true, 'a warning must not make the check fail')
  assert.equal(before.status, 'ready', 'the record stays ready')
  const warnings = decisionWarnings(before)
  if (control !== undefined) {
    // The pre-fix shape this change removes: no warning at all.
    assert.equal(warnings.length, 0, `negative control "${control}": a decision without an alternative must carry no warning`)
    return
  }
  assert.equal(warnings.length, 1, JSON.stringify(before.findings))
  assert.equal(warnings[0].severity, 'warning')
  assert.equal(warnings[0].path, 'decisions[0].alternatives')
  assert.match(warnings[0].message, /DEC-1/)
  assert.match(warnings[0].message, /alternatives/)
  assert.equal(before.readiness.warnings >= 1, true)
  assert.equal(before.readiness.ok, true)

  // The upsert that wrote the record carries the same warning in its readiness: the report is
  // where the decision was written, not only on a later check.
  assert.equal(decisionWarnings(created.readiness).length, 1, JSON.stringify(created.readiness?.findings))

  // ── a decision that names the rejected alternative is not warned about ─────────────────────
  const named = await call('analysis_upsert', { human: { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }, human: { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' },
    initiative: 'decision-form-named',
    patch: readyRecord({
      status: 'ready',
      title: 'Decision form, alternative named',
      // A different requirement: the REQ register refuses a near-duplicate of the first record's
      // FR-1 before the record is written, and that refusal is not what this test measures.
      requirements: [{ id: 'FR-2', kind: 'FR', text: 'A decision with a named alternative is left alone by the check.', acceptance: ['no decision warning'], capability: 'The owner can keep a decision that names its rejected alternative without a warning.' }],
      trace: [{ requirementId: 'FR-2', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] }],
      decisions: [{
        id: 'DEC-1',
        decision: 'The rule lives in checkRecord.',
        rationale: 'One owner of the rule.',
        alternatives: ['A blocking rule in analysis_upsert - rejected because it would refuse old records and hide the choice behind a refusal.'],
      }],
    }),
  })
  assert.equal(named.ok, true, JSON.stringify(named))
  const after = await call('analysis_check', { initiative: 'decision-form-named' })
  assert.equal(after.ok, true, JSON.stringify(after.findings))
  assert.equal(after.status, 'ready')
  assert.equal(decisionWarnings(after).length, 0, JSON.stringify(after.findings))
  assert.equal(decisionWarnings(named.readiness).length, 0, JSON.stringify(named.readiness?.findings))
})
