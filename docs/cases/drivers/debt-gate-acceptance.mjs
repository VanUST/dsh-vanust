#!/usr/bin/env node
/*
PROOF: the evidence-debt number has one owner and the delegation gate reads it; the projections
and the delta carry that same number.
Behavior: in a temp workspace whose Analysis Records hold 11 planned requirements (4 in the
  older initiative `alpha`, 7 in `beta`), the analysis service answers debt.count 11 with
  threshold 10 and the list oldest first starting alpha/FR1, alpha/FR2, alpha/FR3. delegate_task
  refuses a NEW L1 and a NEW L2 task with debt_limit naming those three oldest and the two exits
  (prove one, or defer with a reason) and creates no row and starts no child; TESTER, CRITIC and
  the read-only presets (research, reviewer, gatherer) and an attach to an open task pass. An
  owner debtWaiver {reason, by:"human"} removes the refusal and appends one waiver event
  (code debt_limit, reason, by human, count 11, threshold 10) to the state journal. The state
  projections and the state feed carry the same number: state/views/index.json debt.count 11 and
  threshold 10, the `- DEBT: 11` line of state/views/snapshot.md, and the `- DEBT: 11` line of the
  state-feed delta.
Fails when: the analysis service has no debt answer, the count differs from the planned rows,
  the delegation is not refused or the refusal does not name the three oldest, a checker or an
  attach is blocked, the waiver does not go through or leaves no journal event, or a projection
  (index.json, snapshot.md, feed delta) shows another number than debt.count.
Oracle: REQ-331 (FR1), REQ-332 (FR2) and the CT-DEBT contract / ARCH-DEBT-1 in
  docs/analysis/unproven-requirement-debt.json: the Analysis Record owns the number, the gate
  refuses L1/L2 over the threshold and names the three oldest, the owner waiver is journaled,
  and the projections carry the owner's answer. The expected values come from the requirement,
  not from the implementation; the readiness gate of the Analysis Record is passed by a stub so
  this case measures the debt gate, while the debt itself is the real service over real records.
Production path: plugins/orchestrator/orchestrator.mjs (delegate_task, debt_limit), over
  plugins/analysis/analysis.mjs (the `analysis` service, debt) and
  plugins/project-state/index.mjs (debtSource -> state/views) plus
  plugins/state-feed/lib/feed.mjs (readState/composeL2).
Usage: node docs/cases/drivers/debt-gate-acceptance.mjs   (CASE_NEGATIVE_CONTROL flips one
  expectation so the driver must fail: the self-check of the check).
*/
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply as applyAnalysis } from '../../../plugins/analysis/analysis.mjs'
import { apply as applyState } from '../../../plugins/project-state/index.mjs'
import { apply as applyOrchestrator } from '../../../plugins/orchestrator/orchestrator.mjs'
import { readState, composeL2 } from '../../../plugins/state-feed/lib/feed.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''

let failures = 0
const check = (ok, message) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + message)
  if (!ok) failures += 1
}

/**
 * One host over one workspace: the real analysis and state plugins, a stubbed taskboard and
 * subagent runtime, and the orchestrator's delegate_task captured from the agent registration.
 * The taskboard/subagents are host fakes: the debt refusal happens before any task row or child,
 * and the passing paths must not start real work in a test process.
 */
function host(cwd) {
  const services = new Map()
  const created = []
  const calls = { create: [], startActivation: [], journal: [] }
  const taskboard = {
    create: (workspace, input) => {
      calls.create.push(input)
      return { id: `task-new-${calls.create.length}`, revision: 1, title: input.title, role: input.role, preset: input.preset, status: 'open', scope: [], nonScope: [], acceptance: [] }
    },
    agents: () => [],
    findAgent: () => undefined,
    list: () => [],
    get: (workspace, id) => ({ id, revision: 1, title: 'attached row', role: 'BACKEND', preset: 'backend', status: 'open', scope: [], nonScope: [], acceptance: [] }),
    update: (workspace, input) => ({ ok: true, task: { id: input.id, revision: 2, title: 'attached row', role: 'BACKEND', preset: 'backend', status: 'active', scope: [], nonScope: [], acceptance: [] } }),
    note: () => ({ ok: true }),
    registerAgent: () => ({ ok: true }),
    linkChild: (workspace, input) => ({ ok: true, task: { id: input.id } }),
  }
  const ctx = {
    logger: { warn() {}, info() {}, error() {} },
    provide(name, service) { services.set(name, service); return () => {} },
    effect(fn) { fn(); return () => {} },
    on(event, handler) { if (event === 'agent/created') created.push(handler) },
    get(name) { return services.get(name) },
    inject() {},
    systemPrompt: { getSectionOrder: () => undefined, section() {} },
    tools: { register() {}, guard() {} },
    commands: { register() {} },
    subagents: {
      getProvider: () => ({ capabilities: { agentPreset: true, agentOptions: true } }),
      async startActivation(spec) { calls.startActivation.push(spec); return { childId: `child-${calls.startActivation.length}` } },
      async sendMessage() {},
      interrupt() {},
    },
  }
  applyAnalysis(ctx)
  applyState(ctx)
  // The analysis readiness gate is a DIFFERENT gate: pass it through so the debt gate is the one
  // under test. The debt method below stays the real service reading the real records.
  const real = services.get('analysis')
  services.set('analysis', { ...real, gate: () => ({ ok: true, class: 'L1', analysisRequired: false }) })
  services.set('taskboard', taskboard)
  applyOrchestrator(ctx, {})
  const tools = new Map()
  const agent = {
    id: 'root-debt-acceptance',
    session: { header: { id: 'root-debt-acceptance', cwd, agentPreset: 'orchestrator', delegationDepth: 0 } },
    ctx: {
      on() {},
      systemPrompt: { getSectionOrder: () => 100, section() {} },
      tools: { register: (definition) => tools.set(definition.name, definition), guard() {} },
    },
  }
  for (const handler of created) handler({ agent })
  const delegate = async (args) => {
    const tool = tools.get('delegate_task')
    if (tool === undefined) return { ok: false, code: 'no_tool', message: 'delegate_task is not registered' }
    try {
      const result = await tool.execute({ ...args }, { agent, signal: new AbortController().signal })
      return { ok: result?.ok !== false, result }
    } catch (error) {
      return { ok: false, code: error?.code, message: error instanceof Error ? error.message : String(error) }
    }
  }
  return { cwd, services, calls, delegate }
}

const base = (overrides = {}) => ({
  title: 'next change',
  role: 'BACKEND',
  objective: 'make the next change and prove it with the product',
  changeClass: 'L1',
  ...overrides,
})

/** The 11 planned requirements: 4 in the older `alpha`, 7 in `beta`. */
const PLANNED = {
  alpha: ['FR1', 'FR2', 'FR3', 'FR4'],
  beta: ['FR1', 'FR2', 'FR3', 'FR4', 'FR5', 'FR6', 'FR7'],
}

async function main() {
  const cwd = mkdtempSync(join(tmpdir(), 'debt-gate-acceptance-'))
  const fixture = host(cwd)
  const analysis = fixture.services.get('analysis')

  // ── Fixture: the Analysis Record holds 11 planned requirements ─────────────
  let created = 0
  for (const [initiative, ids] of Object.entries(PLANNED)) {
    const result = await analysis.upsert(cwd, { initiative, patch: {
      title: `Initiative ${initiative}`,
      requirements: ids.map((id, index) => ({ id, kind: 'FR', text: `${initiative} requirement ${index + 1}`, acceptance: [`${id} accepted`], status: 'planned' })),
    } })
    if (result?.ok === true) created += ids.length
  }
  check(created === 11, `the Analysis Record holds 11 planned requirements (${created})`)

  const debt = typeof analysis.debt === 'function' ? analysis.debt(cwd) : null
  check(debt !== null && debt.ok === true, 'the analysis service answers the evidence debt')
  check(debt?.count === 11, `the debt counts the 11 planned requirements (${String(debt?.count)})`)
  check(debt?.threshold === 10, `the debt carries the owner's threshold 10 (${String(debt?.threshold)})`)
  const oldest = (debt?.items ?? []).slice(0, 3).map((item) => `${item.initiative}/${item.requirementId}`)
  check(oldest.join(',') === 'alpha/FR1,alpha/FR2,alpha/FR3', `the list is oldest first from the older initiative (${oldest.join(',') || 'empty'})`)

  // ── The gate: L1 and L2 are refused, the three oldest are named ────────────
  const l1 = await host(cwd).delegate(base())
  const l1Message = String(l1.message ?? '')
  const l1Refused = l1.ok === false && /debt_limit/.test(l1Message)
  check(l1Refused, `a new L1 delegation is refused with debt_limit (${l1.ok === false ? String(l1.code ?? 'error') : 'delegation passed'})`)
  check(/11 requirements are still planned/.test(l1Message) && /threshold of 10/.test(l1Message), 'the refusal names the count 11 and the threshold 10')
  check(['alpha/FR1', 'alpha/FR2', 'alpha/FR3'].every((name) => l1Message.includes(name)), 'the refusal names the three oldest requirements')
  check(!l1Message.includes('alpha/FR4') && !l1Message.includes('beta/FR1'), 'the refusal names only the three oldest')
  check(/prove one with its evidence/.test(l1Message) && /defer it with a reason/.test(l1Message), 'the refusal names the two ways out (prove or defer)')
  const l1Host = host(cwd)
  const l1b = await l1Host.delegate(base())
  check(l1b.ok === false, 'the refusal answers before work starts')
  check(l1Host.calls.create.length === 0 && l1Host.calls.startActivation.length === 0, `a refused L1 creates no row and starts no child (${l1Host.calls.create.length}/${l1Host.calls.startActivation.length})`)

  const l2Host = host(cwd)
  const l2 = await l2Host.delegate(base({ changeClass: 'L2' }))
  check(l2.ok === false && /debt_limit/.test(String(l2.message ?? '')), `a new L2 delegation is refused with debt_limit (${l2.ok === false ? String(l2.code ?? 'error') : 'delegation passed'})`)
  check(l2Host.calls.create.length === 0, 'a refused L2 creates no row')

  // ── The exempt paths pass: TESTER, CRITIC, read-only presets, attach ───────
  let exemptPassed = 0
  for (const role of ['TESTER', 'CRITIC', 'RESEARCH', 'REVIEWER', 'GATHERER']) {
    const run = await host(cwd).delegate(base({ role }))
    if (run.ok !== false) exemptPassed += 1
    else check(false, `${role} passes the debt gate (${String(run.code ?? run.message)})`)
  }
  check(exemptPassed === 5, `TESTER, CRITIC and the read-only presets pass the debt gate (${exemptPassed}/5)`)

  const attachHost = host(cwd)
  const attach = await attachHost.delegate(base({ taskId: 'TASK-OPEN' }))
  check(attach.ok !== false, `an attach to an open task passes (${String(attach.code ?? 'passed')})`)
  check(attachHost.calls.create.length === 0, 'an attach creates no new row')

  // ── The owner waiver removes the refusal and is journaled ──────────────────
  const waiverHost = host(cwd)
  const waiver = await waiverHost.delegate(base({ debtWaiver: { reason: 'ship the release first', by: 'human' } }))
  check(waiver.ok !== false, `the owner waiver lets the delegation through (${String(waiver.code ?? 'passed')})`)
  let waiverEvent = null
  try {
    const lines = readFileSync(join(cwd, 'state', 'events.jsonl'), 'utf8').split('\n').filter((line) => line.trim() !== '')
    for (const line of lines) {
      const event = JSON.parse(line)
      if (event?.code === 'debt_limit' && event?.kind === 'waiver') waiverEvent = event
    }
  } catch { waiverEvent = null }
  check(waiverEvent !== null, 'the waiver left a debt_limit entry in the state journal')
  check(waiverEvent?.reason === 'ship the release first' && waiverEvent?.by === 'human', 'the journal entry carries the reason and the human author')
  check(waiverEvent?.count === 11 && waiverEvent?.threshold === 10, `the journal entry carries the count and the threshold (${String(waiverEvent?.count)}/${String(waiverEvent?.threshold)})`)

  // ── One number: the projections and the feed carry debt.count ─────────────
  const state = waiverHost.services.get('ccProjectState')
  await state.regenerateViews(cwd)
  let indexCount = null
  let indexThreshold = null
  let indexItems = null
  try {
    const index = JSON.parse(readFileSync(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
    indexCount = index?.debt?.count ?? null
    indexThreshold = index?.debt?.threshold ?? null
    indexItems = Array.isArray(index?.debt?.items) ? index.debt.items.length : null
  } catch { /* missing index is a failed check below */ }
  check(indexCount === debt?.count, `state/views/index.json carries debt.count ${String(debt?.count)} (${String(indexCount)})`)
  check(indexThreshold === 10 && indexItems === 11, `state/views/index.json carries the threshold and the 11 items (${String(indexThreshold)}/${String(indexItems)})`)

  let snapshotCount = null
  try {
    const match = /^- DEBT: (\d+)/m.exec(readFileSync(join(cwd, 'state', 'views', 'snapshot.md'), 'utf8'))
    snapshotCount = match === null ? null : Number(match[1])
  } catch { snapshotCount = null }
  check(snapshotCount === debt?.count, `state/views/snapshot.md carries the DEBT line ${String(debt?.count)} (${String(snapshotCount)})`)

  let feedCount = null
  try {
    const feedState = readState(cwd)
    const delta = feedState.ok === true ? composeL2(feedState, '0'.repeat(64)) : ''
    const match = /^- DEBT: (\d+)/m.exec(delta)
    feedCount = match === null ? null : Number(match[1])
  } catch { feedCount = null }
  check(feedCount === debt?.count, `the state-feed delta carries the DEBT line ${String(debt?.count)} (${String(feedCount)})`)

  // The driver's own control: with CASE_NEGATIVE_CONTROL set one expectation is deliberately
  // wrong, so the driver must fail. It proves the assertions above can fail at all.
  if (CONTROL !== '') check(debt?.count === 12, `negative control "${CONTROL}": 12 planned requirements are expected (false on purpose)`)

  const summary = process.env.CASE_SUMMARY
  if (typeof summary === 'string' && summary !== '') {
    writeFileSync(summary, `${JSON.stringify({
      metrics: {
        debtCount: Number.isInteger(debt?.count) ? debt.count : -1,
        debtThreshold: Number.isInteger(debt?.threshold) ? debt.threshold : -1,
        debtItems: Array.isArray(debt?.items) ? debt.items.length : -1,
        l1Refused: l1Refused ? 1 : 0,
        l2Refused: l2.ok === false ? 1 : 0,
        refusalNamesThree: ['alpha/FR1', 'alpha/FR2', 'alpha/FR3'].every((name) => l1Message.includes(name)) ? 1 : 0,
        exemptPassed,
        attachPassed: attach.ok !== false ? 1 : 0,
        waiverPassed: waiver.ok !== false ? 1 : 0,
        waiverJournaled: waiverEvent !== null ? 1 : 0,
        indexCount: indexCount ?? -1,
        snapshotCount: snapshotCount ?? -1,
        feedCount: feedCount ?? -1,
        createsFromRefused: l1Host.calls.create.length + l2Host.calls.create.length,
      },
      notes: `debt ${String(debt?.count)}/${String(debt?.threshold)}; oldest ${oldest.join(',')}`,
    }, null, 2)}\n`)
  }

  console.log('')
  console.log(failures === 0 ? 'debt gate acceptance: PASS' : `debt gate acceptance: ${failures} check(s) failed`)
  process.exit(failures === 0 ? 0 : 1)
}

await main()
