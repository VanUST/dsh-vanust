/*
PURPOSE   R-H45 independent acceptance: a decision is revised after its forecast is falsified by
          fact while formal checks passed; a single return reason routes to the right owner; a
          revision carries only the affected set and requires recheck only of it; a requirement
          change reaches the owner as a package, rejects an answer to the old version, and
          resumes dependent work with the new criteria without stopping independent work.
INPUTS    temporary workspaces under /tmp and the real public services:
          plugins/analysis/store.mjs createService (upsert, change, taskCloseRefusal),
          plugins/taskboard/taskboard.mjs apply (service and the reply tool),
          plugins/orchestrator/lib/orch-policy.mjs when it owns the return route.
OUTPUTS   exit 0 and CASE_SUMMARY metrics ok=1 with coveredCriterionIds AC-1..AC-4, or exit 1
          with every failed criterion named on stderr and metrics set to 0 per failure.
KEYWORDS  H19, R-H45, decision revision, forecast, fact, falsification, return route, owner
          package, affected set, reverification, architect_answer_stale, AC-1..AC-4
PUBLIC CONTRACT EXPECTED FROM THE IMPLEMENTATION
  AC-1  analysis upsert by agent may write a decision's fact/observation together with its
        forecast/falsification and reason; history.decisionChanges keeps before/after and reason;
        the requirement criteria (the threshold) do not move.
  AC-2  the taskboard service exposes one return-route entry (routeReturn/returnTask/returnRoute,
        or the same function exported by orch-policy) taking {id, expectedRevision, returnReason,
        observation, options, recommendation, price}; it returns route -> executor|tester|
        architect|owner and, for owner triggers, the package {observation, options, recommendation,
        price}.
  AC-3  a decision revision creates pending impacts whose affected set is limited to the
        decision's linked requirements and their traced tasks; taskCloseRefusal blocks only that
        affected task, not the unrelated one; old forecast/falsification and history stay.
  AC-4  analysis.change of a requirement's criteria returns ownerPackage {observation, options,
        price, recommendation}; the taskboard reply tool rejects a snapshot from the old analysis
        revision (architect_answer_stale); an answer to the current snapshot (or the taskboard's
        resume entry) resumes the dependent task as active with the new criteria while the
        independent task stays active and unchanged.
*/
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService as createAnalysisService } from '../../../plugins/analysis/store.mjs'
import { apply as applyTaskboard } from '../../../plugins/taskboard/taskboard.mjs'
import * as orchPolicy from '../../../plugins/orchestrator/lib/orch-policy.mjs'

const HUMAN = { what: 'пересмотр решения по факту', why: 'владелец видит пересмотр и маршрут возврата', status: 'в работе', fromYou: 'пересмотри решение по факту и верни работу по адресу' }
const AT = '2026-12-22T00:00:00.000Z'
const failures = []
const metrics = {}

function expect(condition, message) {
  if (!condition) throw new Error(message)
}

function cleanup(paths) {
  for (const dir of paths) {
    try { rmSync(dir, { recursive: true, force: true }) } catch { /* best effort */ }
  }
}

function analysisFixture({ requirements, decisions, trace }) {
  return {
    title: 'H19 R-H45 fixture',
    requestedSolution: 'Пересмотреть решение по факту, не снижая порог.',
    status: 'ready',
    businessOutcome: { problem: 'формально пройденные проверки скрывают скопированное правило', outcome: 'прогноз сопоставлен с фактом, решение пересмотрено', successMetrics: [] },
    process: { current: [{ id: 'P-1', name: 'пересмотр', actors: ['архитектор'], steps: ['сопоставить прогноз с фактом', 'пересмотреть решение'] }], target: [] },
    architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'запись решения', responsibility: 'хранить прогноз, факт и историю', owner: 'backend', owns: [], dependsOn: [] }] },
    sizing: { class: 'L1', reasons: ['одна запись'] },
    requirements,
    decisions,
    trace,
  }
}

const ownerRequirement = (id, text, criteria) => ({
  id,
  kind: 'FR',
  text,
  acceptance: criteria,
  capability: `владелец видит ${id}`,
  status: 'unverified',
  source: { by: 'owner', quote: 'требование и порог заданы владельцем' },
})

function createRecord(service, cwd, initiative, fixture) {
  const created = service.upsert(cwd, {
    initiative,
    by: 'human',
    human: HUMAN,
    expectedRev: 0,
    patch: fixture,
  })
  expect(created.ok === true, `analysis record fixture was refused: ${JSON.stringify(created)}`)
  return created.record
}

function readRecord(cwd, initiative) {
  return JSON.parse(readFileSync(join(cwd, 'docs', 'analysis', `${initiative}.json`), 'utf8'))
}

function boardHarness(rows, analysisService) {
  const dir = mkdtempSync(join(tmpdir(), 'h19-r45-board-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const file = join(dir, '.dsh', 'taskboard.json')
  writeFileSync(file, JSON.stringify({ version: 1, revision: 1, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const tools = new Map()
  if (analysisService !== undefined) registry.set('analysis', analysisService)
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get(name) { return registry.get(name) },
    tools: { register(tool) { tools.set(tool.name, tool); return () => {} } },
    commands: { register() { return () => {} } },
  }
  applyTaskboard(ctx, { file, linksFile: join(dir, '.dsh', 'links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  return { dir, file, service, tools }
}

function taskRow(id, over = {}) {
  return {
    id,
    revision: 1,
    title: id,
    status: 'active',
    role: 'BACKEND',
    preset: 'backend',
    owner: { kind: 'agent', label: 'BACKEND' },
    chatId: 'chat-r45',
    priority: 'normal',
    caseIds: [],
    childSessionIds: [],
    createdAt: AT,
    updatedAt: AT,
    ...over,
  }
}

async function check(id, fn) {
  try {
    await fn()
    metrics[id] = 1
    console.log(`ok ${id}`)
  } catch (error) {
    metrics[id] = 0
    const message = String(error?.message ?? error)
    failures.push({ id, message })
    console.error(`FAIL ${id}: ${message}`)
  }
}

/* ---------------------------------------------------------------- AC-1 */
await check('ac1', async () => {
  const service = createAnalysisService({}, { warn() {}, info() {} })
  const cwd = mkdtempSync(join(tmpdir(), 'h19-r45-ac1-'))
  try {
    const threshold = 'AC-1: p95 <= 250 ms, порог не снижается задним числом'
    const oldForecast = 'прогноз: p95 уложится в 250 ms'
    const oldFalsification = 'опровержение: формальные проверки зелёные, но специалисту приходится копировать правило'
    const observation = 'факт: все формальные проверки пройдены, специалист скопировал правило; p95 = 410 ms'
    const initiative = 'h19-r45-ac1'
    const created = createRecord(service, cwd, initiative, analysisFixture({
      requirements: [ownerRequirement('R-A', 'Правило не копируется специалистом', [threshold])],
      decisions: [{ id: 'DEC-1', decision: 'Правило выражено в одном месте.', rationale: 'иначе копируется', alternatives: ['дублирование - отклонено'], requirementIds: ['R-A'], forecast: oldForecast, falsification: oldFalsification }],
      trace: [{ requirementId: 'R-A', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-A', role: 'BACKEND', at: AT, evidence: [] }] }],
    }))
    const before = created
    let revised = null
    let fieldUsed = ''
    let lastRefusal = null
    for (const field of ['fact', 'observation']) {
      const row = before.decisions.find((entry) => entry.id === 'DEC-1')
      const candidate = await service.upsert(cwd, {
        initiative,
        by: 'agent',
        expectedRev: before.rev,
        reason: `наблюдение: ${observation}; пересмотр после формально пройденных проверок`,
        patch: {
          decisions: [{
            ...row,
            forecast: 'новый прогноз: правило не копируется, порог 250 ms прежний',
            falsification: 'новое условие опровержения: специалист снова копирует правило при зелёных проверках',
            [field]: observation,
          }],
        },
      })
      if (candidate?.ok === true) {
        revised = candidate
        fieldUsed = field
        break
      }
      lastRefusal = candidate
    }
    expect(revised !== null, `an agent could not write the observation/fact into the decision forecast revision: ${JSON.stringify(lastRefusal)}`)
    const after = readRecord(cwd, initiative)
    const decision = after.decisions.find((entry) => entry.id === 'DEC-1')
    expect(String(decision?.[fieldUsed] ?? '') === observation, `the decision does not carry the observed fact in "${fieldUsed}": ${JSON.stringify(decision)}`)
    expect(decision.forecast.includes('новый прогноз'), `the decision forecast was not revised: ${JSON.stringify(decision)}`)
    expect(decision.falsification.includes('новое условие'), `the decision falsification was not revised: ${JSON.stringify(decision)}`)
    const historyEntry = after.history.at(-1)
    const decisionChange = (historyEntry?.decisionChanges ?? []).find((entry) => entry.decisionId === 'DEC-1')
    expect(decisionChange !== undefined, `history.decisionChanges has no entry for DEC-1: ${JSON.stringify(historyEntry)}`)
    expect(decisionChange.before?.forecast === oldForecast, `the old forecast is not preserved in history: ${JSON.stringify(decisionChange.before)}`)
    expect(decisionChange.before?.falsification === oldFalsification, `the old falsification (threshold condition) is not preserved in history: ${JSON.stringify(decisionChange.before)}`)
    expect(String(decisionChange.reason ?? '').includes(observation), `the revision reason does not link the observation: ${JSON.stringify(decisionChange.reason)}`)
    expect(decisionChange.after?.forecast === decision.forecast, `the history does not keep the revised forecast: ${JSON.stringify(decisionChange.after)}`)
    const requirement = after.requirements.find((entry) => entry.id === 'R-A')
    expect(JSON.stringify(requirement.acceptance) === JSON.stringify([threshold]), `the threshold criterion moved during the decision revision: ${JSON.stringify(requirement.acceptance)}`)
    expect(after.history.length >= before.history.length + 1, 'the revision was not appended to history')
  } finally {
    cleanup([cwd])
  }
})

/* ---------------------------------------------------------------- AC-2 */
const RETURN_CASES = [
  { target: 'executor', keys: ['ordinary-error', 'execution-error', 'executor-error', 'implementation-error', 'mistake'] },
  { target: 'tester', keys: ['weak-evidence', 'weak-proof', 'insufficient-evidence'] },
  { target: 'architect', keys: ['wrong-architecture', 'architecture-error', 'systematic-miss', 'systematic-gap'] },
  { target: 'owner', keys: ['intent-change', 'authority-change', 'contract-change', 'weakened-check', 'weak-check', 'limit-exceeded', 'irreversible', 'irreversibility'] },
]

function routeSurfaceCandidates(service, orch) {
  const candidates = []
  for (const name of ['routeReturn', 'returnTask', 'returnRoute', 'routeReturnReason', 'returnTaskRoute']) {
    if (typeof service?.[name] === 'function') candidates.push({ where: `taskboard.${name}`, call: (cwd, input) => service[name](cwd, input) })
  }
  for (const name of ['routeReturn', 'returnRoute', 'routeReturnOf', 'returnTargetOf', 'routeOfReturn', 'routeForReturn']) {
    if (typeof orch?.[name] === 'function') candidates.push({ where: `orch-policy.${name}`, call: (_cwd, input) => orch[name](input) })
  }
  return candidates
}

await check('ac2', async () => {
  const harness = boardHarness([taskRow('TASK-ROUTE')])
  try {
    const { dir, service } = harness
    const candidates = routeSurfaceCandidates(service, orchPolicy)
    expect(candidates.length > 0, 'no unified return-route entry exists on the taskboard service or orch-policy (expected routeReturn / returnTask / returnRoute)')
    const observation = 'наблюдение: проверка пройдена формально, правило скопировано'
    const options = ['пересмотреть правило', 'оставить порог прежним']
    const recommendation = 'пересмотреть решение, порог не снижать'
    const price = '2 h на пересмотр и повторную проверку'
    for (const entry of RETURN_CASES) {
      let ok = null
      let lastFailure = null
      for (const key of entry.keys) {
        for (const candidate of candidates) {
          const task = service.get(dir, 'TASK-ROUTE')
          const result = await candidate.call(dir, {
            id: 'TASK-ROUTE',
            expectedRevision: task?.revision ?? 1,
            returnReason: key,
            reason: `возврат: ${key}`,
            observation,
            options,
            recommendation,
            price,
          })
          if (result?.ok === true) { ok = { key, candidate, result }; break }
          lastFailure = { candidate: candidate.where, result }
        }
        if (ok !== null) break
      }
      expect(ok !== null, `return reason for "${entry.target}" was not classified by any surface: ${JSON.stringify(lastFailure)}`)
      const route = ok.result.route ?? ok.result.target ?? ok.result.to ?? ok.result.addressee
      expect(route === entry.target, `reason "${ok.key}" routed to ${JSON.stringify(route)}, expected ${entry.target}: ${JSON.stringify(ok.result)}`)
      if (entry.target === 'owner') {
        const stored = service.get(dir, 'TASK-ROUTE')
        const pack = ok.result.ownerPackage ?? ok.result.package ?? stored?.ownerPackage ?? stored?.returnPackage ?? ok.result
        expect(pack !== null && typeof pack === 'object', `owner route carried no package: ${JSON.stringify(ok.result)}`)
        const packObservation = pack.observation ?? stored?.observation
        const packOptions = pack.options ?? stored?.options
        const packRecommendation = pack.recommendation ?? stored?.recommendation
        const packPrice = pack.price ?? stored?.price
        expect(typeof packObservation === 'string' && packObservation.trim() !== '', `owner package has no observation: ${JSON.stringify(pack)}`)
        expect(Array.isArray(packOptions) && packOptions.length >= 2, `owner package has no variants/options: ${JSON.stringify(pack)}`)
        expect(typeof packRecommendation === 'string' && packRecommendation.trim() !== '', `owner package has no recommendation: ${JSON.stringify(pack)}`)
        expect(typeof packPrice === 'string' && packPrice.trim() !== '', `owner package has no price: ${JSON.stringify(pack)}`)
      }
    }
  } finally {
    cleanup([harness.dir])
  }
})

/* ---------------------------------------------------------------- AC-3 */
await check('ac3', async () => {
  const service = createAnalysisService({}, { warn() {}, info() {} })
  const cwd = mkdtempSync(join(tmpdir(), 'h19-r45-ac3-'))
  try {
    const initiative = 'h19-r45-ac3'
    const oldForecast = 'прогноз: правило не копируется'
    const oldFalsification = 'опровержение: правило скопировано при зелёных проверках'
    const before = createRecord(service, cwd, initiative, analysisFixture({
      requirements: [
        ownerRequirement('R-A', 'Затронутое правило', ['AC-1: правило не копируется']),
        ownerRequirement('R-B', 'Независимое правило', ['AC-1: независимый результат цел']),
      ],
      decisions: [{ id: 'DEC-1', decision: 'Правило живёт в одном месте.', rationale: 'не копировать', alternatives: ['копирование - отклонено'], requirementIds: ['R-A'], forecast: oldForecast, falsification: oldFalsification }],
      trace: [
        { requirementId: 'R-A', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-A', role: 'BACKEND', at: AT, evidence: [] }] },
        { requirementId: 'R-B', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-B', role: 'BACKEND', at: AT, evidence: [] }] },
      ],
    }))
    const oldHistoryLength = before.history.length
    const row = before.decisions.find((entry) => entry.id === 'DEC-1')
    const revised = await service.upsert(cwd, {
      initiative,
      by: 'agent',
      expectedRev: before.rev,
      reason: 'пересмотр после факта: правило скопировано при зелёных проверках',
      patch: {
        decisions: [{ ...row, forecast: 'новый прогноз: правило живёт в одном месте', falsification: 'новое опровержение: повторное копирование' }],
      },
    })
    expect(revised.ok === true, `decision revision was refused: ${JSON.stringify(revised)}`)
    const after = readRecord(cwd, initiative)
    const oldIds = new Set(before.pendingImpacts.map((entry) => entry.id))
    const fresh = after.pendingImpacts.filter((entry) => !oldIds.has(entry.id))
    expect(fresh.length > 0, 'the decision revision recorded no pending impact requiring re-verification')
    for (const impact of fresh) {
      const affected = impact.affected ?? {}
      expect(affected.global !== true, `the decision revision affected the whole record instead of the decision set: ${JSON.stringify(affected)}`)
      expect(affected.requirementIds?.includes('R-A') === true, `the affected set lost the decision requirement R-A: ${JSON.stringify(affected)}`)
      expect(affected.requirementIds?.includes('R-B') !== true, `the affected set swallowed unrelated requirement R-B: ${JSON.stringify(affected)}`)
      expect(affected.taskIds?.includes('TASK-A') === true, `the affected set lost the traced task TASK-A: ${JSON.stringify(affected)}`)
      expect(affected.taskIds?.includes('TASK-B') !== true, `the affected set swallowed unrelated task TASK-B: ${JSON.stringify(affected)}`)
    }
    const affectedRefusal = service.taskCloseRefusal(cwd, 'TASK-A')
    expect(affectedRefusal?.ok === false && affectedRefusal.code === 'analysis_stale', `the affected task TASK-A is not held for re-verification: ${JSON.stringify(affectedRefusal)}`)
    const independentRefusal = service.taskCloseRefusal(cwd, 'TASK-B')
    expect(independentRefusal?.code !== 'analysis_stale', `unrelated task TASK-B is blocked by the decision revision: ${JSON.stringify(independentRefusal)}`)
    const historyEntry = after.history[after.history.length - 1]
    const change = (historyEntry.decisionChanges ?? []).find((entry) => entry.decisionId === 'DEC-1')
    expect(change?.before?.forecast === oldForecast && change?.before?.falsification === oldFalsification, `old decision claim is not preserved in history: ${JSON.stringify(change)}`)
    expect(after.history.length >= oldHistoryLength + 1, 'earlier history entries were lost')
    expect(after.decisions.find((entry) => entry.id === 'DEC-1')?.rationale === row.rationale, 'the revision rewrote owner-authored decision fields')
  } finally {
    cleanup([cwd])
  }
})

/* ---------------------------------------------------------------- AC-4 */
await check('ac4', async () => {
  const analysis = createAnalysisService({}, { warn() {}, info() {} })
  const cwd = mkdtempSync(join(tmpdir(), 'h19-r45-ac4-'))
  const harness = boardHarness([
    taskRow('TASK-DEP', { status: 'needs-rebrief', reqIds: ['R-A'], acceptance: ['AC-1: старый критерий'], criteria: [{ id: 'AC-1', text: 'старый критерий' }] }),
    taskRow('TASK-IND', { status: 'active', reqIds: ['R-B'], acceptance: ['AC-1: независимый критерий'], criteria: [{ id: 'AC-1', text: 'независимый критерий' }] }),
  ], analysis)
  try {
    const initiative = 'h19-r45-ac4'
    const oldCriteria = ['AC-1: старый критерий']
    const newCriteria = [{ id: 'AC-1', text: 'новый критерий после изменения требования' }]
    const created = createRecord(analysis, cwd, initiative, analysisFixture({
      requirements: [
        ownerRequirement('R-A', 'Изменяемое требование', oldCriteria),
        ownerRequirement('R-B', 'Независимое требование', ['AC-1: независимый критерий']),
      ],
      decisions: [{ id: 'DEC-1', decision: 'Требование выражено старым критерием.', rationale: 'владелец выбрал', alternatives: ['оставить - отклонено'], requirementIds: ['R-A'], forecast: 'старый результат', falsification: 'старый критерий не выполнен' }],
      trace: [
        { requirementId: 'R-A', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-DEP', role: 'BACKEND', at: AT, evidence: [] }] },
        { requirementId: 'R-B', processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-IND', role: 'BACKEND', at: AT, evidence: [] }] },
      ],
    }))
    const oldRev = created.rev
    const architect = harness.service.registerAgent(cwd, {
      role: 'ARCHITECT',
      label: 'ARCHITECT',
      sessionId: 'arch-1',
      preset: 'architect',
      chatSessionId: 'arch-1',
      pendingQuestion: {
        messageId: 'm-old',
        questionId: 'q-old',
        questionRev: 1,
        briefHash: 'brief-1',
        initiative,
        analysisRev: oldRev,
        planRevisions: [],
        workHash: 'work-1',
        text: 'вопрос к прошлой версии требования',
      },
      messages: [],
    })
    expect(architect?.ok === true, `architect agent fixture was refused: ${JSON.stringify(architect)}`)
    const changed = analysis.change(cwd, {
      initiative,
      requirementId: 'R-A',
      expectedRev: created.rev,
      ownerQuote: 'владелец изменил критерий требования',
      criteria: newCriteria,
      reason: 'изменение требования после факта',
      observation: 'наблюдение: старый критерий не покрывает факт',
      options: ['принять новый критерий', 'оставить старый критерий'],
      recommendation: 'принять новый критерий',
      price: '1 h на перепроверку',
    })
    expect(changed.ok === true, `requirement change was refused: ${JSON.stringify(changed)}`)
    const pack = changed.ownerPackage ?? changed.package ?? changed.owner
    expect(pack !== null && typeof pack === 'object', `requirement change returned no owner package: ${JSON.stringify(changed)}`)
    expect(typeof pack.observation === 'string' && pack.observation.trim() !== '', `owner package has no observation: ${JSON.stringify(pack)}`)
    expect(Array.isArray(pack.options) && pack.options.length >= 2, `owner package has no options: ${JSON.stringify(pack)}`)
    expect(typeof pack.price === 'string' && pack.price.trim() !== '', `owner package has no price: ${JSON.stringify(pack)}`)
    expect(typeof pack.recommendation === 'string' && pack.recommendation.trim() !== '', `owner package has no recommendation: ${JSON.stringify(pack)}`)
    const changedRecord = readRecord(cwd, initiative)
    const newVersion = changedRecord.requirements.find((entry) => entry.id === 'R-A')?.version
    expect(Number.isInteger(newVersion) && newVersion >= 2, `the requirement version did not advance: ${JSON.stringify(newVersion)}`)

    const reply = harness.tools.get('reply')
    expect(reply !== undefined, 'the taskboard reply tool is not registered')
    const caller = { id: 'arch-1', session: { id: 'arch-1', header: { id: 'arch-1', cwd: harness.dir } } }
    const oldAnswer = await reply.execute({
      messageId: 'm-old',
      text: 'ответ к прошлой версии',
      snapshot: { questionId: 'q-old', questionRev: 1, briefHash: 'brief-1', initiative, analysisRev: oldRev, planRevisions: [], workHash: 'work-1' },
    }, { agent: caller })
    expect(oldAnswer?.ok === false && oldAnswer.code === 'architect_answer_stale', `an answer to the old requirement version was not rejected: ${JSON.stringify(oldAnswer)}`)

    const currentRev = changedRecord.rev
    const reopened = harness.service.registerAgent(cwd, {
      role: 'ARCHITECT',
      label: 'ARCHITECT',
      sessionId: 'arch-1',
      preset: 'architect',
      chatSessionId: 'arch-1',
      pendingQuestion: {
        messageId: 'm-new',
        questionId: 'q-new',
        questionRev: 2,
        briefHash: 'brief-2',
        initiative,
        analysisRev: currentRev,
        planRevisions: [],
        workHash: 'work-2',
        text: 'вопрос к текущей версии требования',
      },
      messages: [],
    })
    expect(reopened?.ok === true, `current architect question fixture was refused: ${JSON.stringify(reopened)}`)
    const currentAnswer = await reply.execute({
      messageId: 'm-new',
      text: 'ответ к текущей версии',
      snapshot: { questionId: 'q-new', questionRev: 2, briefHash: 'brief-2', initiative, analysisRev: currentRev, planRevisions: [], workHash: 'work-2' },
    }, { agent: caller })
    expect(currentAnswer?.ok === true, `the answer to the current requirement version was refused: ${JSON.stringify(currentAnswer)}`)

    const resumeNames = ['resumeAfterRequirementChange', 'resumeDependents', 'resumeAffected', 'applyRequirementAnswer', 'applyRequirementChange', 'resumeRequirementTasks']
    if (harness.service.get(cwd, 'TASK-DEP')?.status === 'needs-rebrief') {
      let resumed = null
      for (const name of resumeNames) {
        if (typeof harness.service[name] !== 'function') continue
        const result = await harness.service[name](cwd, {
          requirementId: 'R-A',
          version: newVersion,
          criteria: newCriteria,
          initiative,
          answer: 'ответ к текущей версии',
        })
        if (result?.ok === true) { resumed = { name, result }; break }
      }
      expect(resumed !== null, 'the dependent task did not resume after the answer to the current requirement version, and no taskboard resume entry exists')
    }
    const dependent = harness.service.get(cwd, 'TASK-DEP')
    expect(dependent?.status === 'active', `the dependent task did not resume: ${JSON.stringify(dependent?.status)}`)
    const dependentText = JSON.stringify([dependent?.criteria ?? [], dependent?.acceptance ?? []])
    expect(dependentText.includes('новый критерий после изменения требования'), `the resumed dependent task kept the old criteria: ${dependentText}`)
    const independent = harness.service.get(cwd, 'TASK-IND')
    expect(independent?.status === 'active', `the independent task was stopped: ${JSON.stringify(independent?.status)}`)
    expect(JSON.stringify(independent?.criteria ?? []) === JSON.stringify([{ id: 'AC-1', text: 'независимый критерий' }]), `the independent task criteria changed: ${JSON.stringify(independent?.criteria)}`)
  } finally {
    cleanup([cwd, harness.dir])
  }
})

if (process.env.CASE_NEGATIVE_CONTROL) {
  metrics.ok = 0
  failures.push({ id: 'negative-control', message: 'CASE_NEGATIVE_CONTROL requested: the driver must break its own assertion' })
}
const summary = {
  metrics: { ok: failures.length === 0 ? 1 : 0, ...metrics },
  coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4'],
  notes: failures.length === 0 ? 'all four criteria measured' : failures.map((entry) => `${entry.id}: ${entry.message}`).join(' | ').slice(0, 2000),
}
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
console.log(JSON.stringify({ ok: failures.length === 0, check: 'h19-r45', metrics: summary.metrics, failures }))
if (failures.length > 0) process.exit(1)
