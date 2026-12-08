/*
PROOF: the Requirements screen reads the analysis record, and the owner writes it through /analysis
Behavior: analysisRequirementRows turns docs/analysis/*.json into rows carrying the status, tier,
  source, criteria with ids, the evidence object and the deferral; the debt flag comes from
  index.debt.items, not a second count; requirementEditChanges builds the owner's text, criteria
  (with the unverified warning), tier, deferral, withdrawal and replacement changes; the Plan
  screen draws the groups state/views/plan.json carries and decides none of them itself
  (ARCH-PANEL-PLAN-1: the grouping rule lives in plugins/project-state/lib/views.mjs);
  driftWordOf/driftCountOf say "Not measured" and null when there is no measurement, never 0.
Fails when: the screen would read the REQ mirror again, a row loses status/tier/source/criteria/
  evidence, the owner edit writes a status only a run may write, a deferral without a date or
  quote is accepted, a second grouping rule reappears in the panel, or an unmeasured drift
  renders as zero.
Production path: plugins/project-state-panel/client.js (analysisRequirementRows,
  requirementEditChanges, editAnalysisRequirement, PlanMode, planRequirementRow, buildLineOf)
  with the /analysis command in plugins/analysis/analysis.mjs and the plan projection in
  plugins/project-state/lib/views.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const SOURCE = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')

function loadPanel() {
  const react = {
    createElement: () => null,
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: () => [null, () => {}],
    useEffect: () => {},
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', SOURCE)(
    window,
    { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null },
    { getItem: () => null, setItem: () => {} },
  )
  return exported
}

const api = loadPanel().__test

const record = {
  id: 'init-panel',
  rev: 7,
  requirements: [
    {
      id: 'P-1', kind: 'BR', text: 'The owner sees the status from the analysis record.', acceptance: ['row shows status', 'row shows tier'],
      status: 'proven', tier: 'must', capability: 'the owner manages requirements', source: { by: 'owner', quote: 'yes' },
      build: { kind: 'tree', hash: 'sha256:abc' }, provenAt: '2026-12-02T16:00:00.000Z',
    },
    {
      id: 'P-2', kind: 'FR', text: 'A deferred requirement stays visible.', acceptance: ['deferral has a date'],
      status: 'deferred', tier: 'normal', capability: 'nothing is lost', source: { by: 'owner', quote: 'later' },
      reason: 'waiting', expiresAt: '2026-12-20T09:00:00.000Z', ownerQuote: 'later',
    },
    {
      id: 'P-3', kind: 'FR', text: 'A backlog idea.', acceptance: ['idea'], status: 'unverified', tier: 'backlog',
      capability: 'future', source: { by: 'agent' },
    },
    {
      id: 'P-4', kind: 'FR', text: 'An unproven requirement.', acceptance: ['proof'], status: 'unverified', tier: 'normal',
      capability: 'must be proven', source: { by: 'agent' },
    },
  ],
  trace: [{
    requirementId: 'P-1', componentId: 'panel', status: 'proven',
    tasks: [{ taskId: 'TASK-1', evidence: [{ runId: 'run-1', build: { kind: 'tree', hash: 'sha256:abc' }, finishedAt: '2026-12-02T16:00:00.000Z', exitCode: 0, caseId: 'case-1', coveredCriterionIds: ['AC-1', 'AC-2'] }] }],
  }],
}

const data = {
  phase: 'ready',
  analysis: [record],
  index: {
    debt: { count: 2, threshold: 10, nextExpiry: '2026-12-20T09:00:00.000Z', items: [
      { initiative: 'init-panel', requirementId: 'P-2', text: 'deferred', createdAt: '2026-12-02T00:00:00.000Z', status: 'deferred', tier: 'normal' },
      { initiative: 'init-panel', requirementId: 'P-4', text: 'unproven', createdAt: '2026-12-02T00:00:00.000Z', status: 'unverified', tier: 'normal' },
    ] },
    tasks: [{ id: 'TASK-1', status: 'active', reqId: 'REQ-001' }],
  },
  entities: new Map([['REQ-001', { kind: 'req', id: 'REQ-001', frontmatter: { analysisRef: { initiative: 'init-panel', requirementId: 'P-1' } } }]]),
}

test('the requirement row carries what the analysis record owns, not the REQ mirror', () => {
  const rows = api.analysisRequirementRows(data)
  assert.deepEqual(rows.map((row) => row.id), ['P-1', 'P-2', 'P-3', 'P-4'])
  const proven = rows[0]
  assert.equal(proven.status, 'proven')
  assert.equal(proven.tier, 'must')
  assert.deepEqual(proven.source, { by: 'owner', quote: 'yes' })
  assert.deepEqual(proven.criteria.map((criterion) => criterion.id), ['AC-1', 'AC-2'])
  assert.equal(proven.evidence.runId, 'run-1')
  assert.deepEqual(proven.covered, ['AC-1', 'AC-2'])
  assert.equal(proven.reqId, 'REQ-001')
  assert.equal(rows[1].deferral.expiresAt, '2026-12-20T09:00:00.000Z')
  assert.deepEqual(rows.filter((row) => row.debt).map((row) => row.id), ['P-2', 'P-4'], 'the debt flag is the projection list, not a second count')
})

test('the owner edit builds only the fields the analysis service accepts', () => {
  const rows = api.analysisRequirementRows(data)
  const text = api.requirementEditChanges(rows[3], { kind: 'text', text: 'New text' })
  assert.equal(text.ok, true)
  assert.deepEqual(text.changes, { text: 'New text' })
  const criteria = api.requirementEditChanges(rows[0], { kind: 'criteria', criteria: ['new a', 'new b'] })
  assert.equal(criteria.ok, true)
  assert.match(criteria.warning, /returns this requirement to unverified/)
  assert.deepEqual(criteria.changes.acceptance, ['new a', 'new b'])
  const defer = api.requirementEditChanges(rows[1], { kind: 'defer', reason: 'r', expiresAt: '2026-12-30', quote: 'q' })
  assert.equal(defer.ok, true)
  assert.equal(defer.changes.status, 'deferred')
  assert.equal(defer.changes.expiresAt, '2026-12-30T23:59:59.000Z')
  assert.equal(defer.changes.source.by, 'owner')
  const noQuote = api.requirementEditChanges(rows[1], { kind: 'defer', reason: 'r', expiresAt: '2026-12-30', quote: '' })
  assert.equal(noQuote.ok, false)
  assert.equal(noQuote.code, 'deferral_owner_quote_required')
  const noDate = api.requirementEditChanges(rows[1], { kind: 'defer', reason: 'r', expiresAt: '', quote: 'q' })
  assert.equal(noDate.code, 'deferral_expires_required')
  const withdraw = api.requirementEditChanges(rows[1], { kind: 'withdraw', quote: 'stop it' })
  assert.equal(withdraw.changes.status, 'withdrawn')
  const supersede = api.requirementEditChanges(rows[1], { kind: 'supersede', replacement: 'P-1', quote: 'replaced' })
  assert.equal(supersede.changes.status, 'superseded')
  assert.equal(supersede.changes.by, 'P-1')
  const unknownReplacement = api.requirementEditChanges(rows[1], { kind: 'supersede', replacement: 'NOPE', quote: 'q' })
  assert.equal(unknownReplacement.code, 'supersession_owner_required')
})

test('the write is one /analysis upsert with the record revision and the full array', async () => {
  const calls = []
  const remote = { commands: { execute: async (sessionId, text) => { calls.push(text); return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, initiative: 'init-panel', rev: 8 }) } } } } } }
  const requirements = api.requirementsAfterEdit(record, 'P-1', { text: 'changed' })
  const saved = await api.editAnalysisRequirement(remote, 'session-1', { initiative: 'init-panel', expectedRev: 7, requirements })
  assert.equal(saved.ok, true)
  assert.equal(calls.length, 1)
  assert.match(calls[0], /^\/analysis /)
  const op = JSON.parse(calls[0].slice('/analysis '.length))
  assert.equal(op.op, 'upsert')
  assert.equal(op.expectedRev, 7)
  assert.equal(op.patch.requirements.length, 4)
  assert.equal(op.patch.requirements.find((row) => row.id === 'P-1').text, 'changed')
  assert.equal(op.patch.requirements.find((row) => row.id === 'P-2').text, record.requirements[1].text)
  assert.equal((await api.editAnalysisRequirement(remote, 's', { initiative: 'x', expectedRev: null, requirements: [] })).code, 'revision_required')
})

test('a refusal keeps its code and a success keeps its payload', () => {
  const refused = api.parseAnalysisReply({ ok: true, value: { result: { kind: 'error', text: 'analysis: owner_status_forbidden; proven is set by an accepted run' } } })
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'owner_status_forbidden')
  assert.match(refused.message, /accepted run/)
  const ok = api.parseAnalysisReply({ ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, rev: 9 }) } } })
  assert.equal(ok.ok, true)
  assert.equal(ok.payload.rev, 9)
})

test('the plan groups by the next action come from the projection, not from the panel', () => {
  // THE RULE MOVED TO THE CORE (ARCH-PANEL-PLAN-1). The panel may draw a group but may not decide
  // one: PLAN_GROUPS/planGroupsOf are gone from this file, and the labels the screen prints are
  // the strings state/views/plan.json carries (their rule and their duplicate-free placement are
  // proved in plugins/project-state/test/plan-json.test.mjs).
  assert.equal(/planGroupsOf|PLAN_GROUPS/.test(SOURCE), false, 'a second grouping rule came back into the panel')
  const planSource = SOURCE.slice(SOURCE.indexOf('function PlanMode'), SOURCE.indexOf('function EvidenceBlock'))
  assert.equal(/not started/i.test(planSource), false)
  assert.equal(/caseRows|parsePlanView|buildHierarchy|stageCount/.test(planSource), false, 'the plan must not compute its groups from case statuses')
  assert.match(planSource, /value\.initiatives/, 'the plan does not read the initiatives the core emitted')
  // THE PANEL MAPS THE SIX STABLE GROUP IDS to its own English words and falls back to the
  // file's label, so the projection keeps owning the grouping (owner, 2026-12-07).
  assert.match(planSource, /planGroupWord\(group\)/, 'the group label is not resolved through the panel mapping')
  // THE WORKING TASK IS THE PROJECTION'S TOO: the core names the open task it traced, and the
  // row draws it instead of searching index.json for a task that links the REQ.
  const line = api.planRequirementRow({ id: 'init-panel', title: 'init' }, {
    id: 'P-1', title: 'Подтверждено.', status: 'proven', tier: 'must', debt: false, criteria: 2,
    evidence: { state: 'standing', verified: ['case-1'], failed: [], coveredCriterionIds: ['AC-1', 'AC-2'] },
    workingTask: { id: 'TASK-1', title: 'Работа', status: 'active' },
  })
  assert.equal(line.key, 'init-panel#P-1')
  assert.equal(line.workingTask.id, 'TASK-1')
  assert.deepEqual(line.covered, ['AC-1', 'AC-2'])
  assert.equal(line.proofLabel, 'Evidence holds · cases: 1')
  assert.equal((SOURCE.match(/modeButton\('plan'/g) || []).length, 1, 'the Plan tab is drawn twice')
  assert.equal((SOURCE.match(/h\(PlanMode/g) || []).length, 1, 'the Plan view is rendered twice')
})

test('an unmeasured drift is unknown and null, and an in-sync drift is zero', () => {
  assert.equal(api.driftWordOf(null), 'Not measured')
  assert.equal(api.driftCountOf(null), null)
  assert.equal(api.driftCountOf({ status: 'unknown', count: null }), null)
  assert.equal(api.driftCountOf({ status: 'in-sync', count: 0 }), 0)
  assert.equal(api.driftCountOf({ status: 'behind', count: 3 }), 3)
  assert.equal(api.buildLineOf({ status: 'behind', count: 30 }), 'Build: behind (30)')
  assert.equal(SOURCE.includes("modeButton('drift'"), false, 'drift is a line in the left column, not a mode')
})

test('the analysis load does not depend on its own loading flag', () => {
  // The measured "requirements and plan do not load": setting analysisLoading inside the effect
  // and listing it in the dependency array aborted the read on the commit that started it.
  const effect = SOURCE.slice(SOURCE.indexOf('THE LOAD STATE IS NOT A DEPENDENCY'), SOURCE.indexOf('const analysisLinks'))
  assert.doesNotMatch(effect, /data\.analysisLoading/, 'the load effect still depends on its own loading flag')
  assert.doesNotMatch(effect, /analysisLoading:/, 'the load effect still sets its own loading flag')
  assert.match(effect, /loadAnalysis\(remote, sessionId, controller\.signal\)/, 'the effect does not start the read')
  assert.match(effect, /\[mode, sessionId, remote, data\.analysisLoaded\]/, 'the dependency array is not the external facts')
  // The record read starts WITH the projection read; listing data.phase would abort and restart it
  // on the commit that makes the projection ready (the measured bug above, one level up).
  assert.doesNotMatch(effect, /\[[^\]]*data\.phase[^\]]*\]/, 'the record read waits for the projection read again')
})


test('Requirements and Plan share the model, not the card', () => {
  const requirements = SOURCE.slice(SOURCE.indexOf('function RequirementsMode'), SOURCE.indexOf('/* ---------- the requirement card ---------- */'))
  const plan = SOURCE.slice(SOURCE.indexOf('function PlanMode'), SOURCE.indexOf('function buildLineOf'))
  assert.match(requirements, /RequirementRow/, 'the requirements screen draws no requirement row')
  assert.match(SOURCE, /className: 'ps-reqrow'/, 'the requirements screen lost the version-A row')
  assert.match(plan, /RequirementRow/, 'the plan does not draw the requirement rows')
  assert.equal(/PlanRow/.test(SOURCE), false, 'the old plan row came back')
  assert.match(plan, /ps-plansec/, 'the plan lost its group sections')
  assert.match(plan, /ps-navframe/, 'the plan lost the version-A two-pane frame')
  assert.match(plan, /ps-crumbs/, 'the plan lost the initiative breadcrumbs')
  assert.equal(/ps-reqtile|ps-reqgrid/.test(SOURCE), false, 'the prototype card grid came back')
})

test("a requirement status is the analysis record's, never the REQ mirror's", () => {
  assert.equal(api.analysisStatusOf(data, { initiative: 'init-panel', requirementId: 'P-1' }), 'proven')
  assert.equal(api.analysisStatusOf(data, { analysisRef: { initiative: 'init-panel', requirementId: 'P-2' } }), 'deferred')
  assert.equal(api.analysisStatusOf(data, { initiative: 'init-panel', requirementId: 'missing' }), null)
  assert.equal(api.analysisStatusOf({ analysis: [] }, { initiative: 'init-panel', requirementId: 'P-1' }), null)
  // The trace matrix and the drawer used to draw the register's proposed/done word.
  assert.equal(/h\(Status, \{ status: req\.status \}\)/.test(SOURCE), false, 'the trace matrix still shows the mirror status')
  // The trace matrix is gone (owner, 2026-12-07); the Tests table draws the TEST's own status
  // and the requirement chip is the link, so no screen falls back to the REQ mirror.
  assert.equal(SOURCE.includes('function TraceMatrix'), false, 'the trace matrix came back')
  assert.equal(/drawer\.kind === 'req' \? data\.index\.reqs\.find/.test(SOURCE), false, 'the drawer still reads the mirror status')
})

test('the REQ drawer no longer offers a mirror edit; the requirements screen reads the record', () => {
  assert.equal(/const editable = !isNode && \(drawer\.kind === 'task' \|\| drawer\.kind === 'test'\)/.test(SOURCE), true)
  assert.equal(/Requirement card/.test(SOURCE), true)
  assert.equal(/analysisRequirementRows\(data\)/.test(SOURCE), true)
  assert.equal(/function RequirementRow\(\{ req, data,/.test(SOURCE), false, 'the requirement row no longer takes the REQ mirror row')
})
