/*
PURPOSE   R-H41 independent acceptance: an analysis requirement/decision carries forecast and
          falsification before work; unknown stays "не измерено", never zero; a revision after
          the fact keeps the old forecast in history with its reason.
INPUTS    a temporary workspace and the real plugins/analysis/store.mjs public write path.
OUTPUTS   exit 0 and CASE_SUMMARY metrics ok 1 with coveredCriterionIds AC-1..AC-3; exit 1 at the
          first failed expectation.
KEYWORDS  H11, T1, R-H41, forecast, falsification, history, revision, reason, AC-1, AC-2, AC-3
*/
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../plugins/analysis/store.mjs'

const HUMAN = { what: 'прогноз результата', why: 'видеть обещанный результат до работы', status: 'в работе', fromYou: 'запишите прогноз и условие опровержения до работы' }
const initiative = 'h18-h11-forecast'
const cwd = mkdtempSync(join(tmpdir(), 'h18-h11-forecast-'))
const service = createService({}, { warn() {}, info() {} })
const readRecord = () => JSON.parse(readFileSync(join(cwd, 'docs', 'analysis', `${initiative}.json`), 'utf8'))
const quote = 'прогноз записан до работы'
const quoteHash = createHash('sha256').update(quote).digest('hex')

const baseRequirement = (id, text, extra = {}) => ({
  id, kind: 'FR', text, acceptance: ['AC-1: the promised outcome is visible'],
  capability: `the owner sees ${id}`, status: 'unverified',
  source: { kind: 'owner', by: 'owner', quote, quoteHash, capturedAt: '2026-12-22T00:00:00.000Z' },
  draft: false, updatedAt: '2026-12-22T00:00:00.000Z', ...extra,
})

try {
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  const originalRequirementForecast = '≤ 4 h; первый результат покажет время решения'
  const revisedRequirementForecast = '6 h; сверка с фактом первого результата'
  const originalDecisionForecast = 'один вызов называет все поля'
  const revisedDecisionForecast = 'история хранит оба прогноза'
  const revisionReason = 'сверка с фактом: первый результат занял 6 h; прогноз пересмотрен, старый сохранён'

  const created = await service.upsert(cwd, {
    initiative, by: 'human', human: HUMAN, expectedRev: 0,
    patch: {
      title: 'H18 H11 forecast fixture', requestedSolution: 'Записать прогноз и условие опровержения до работы.', status: 'ready',
      businessOutcome: { problem: 'Владелец не видит обещанный результат до работы.', outcome: 'Прогноз и условие опровержения видны до работы.' },
      process: { current: [{ id: 'P-1', name: 'Прогноз и сверка', actors: ['owner'], steps: ['forecast', 'compare', 'revise'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'Запись анализа', responsibility: 'Хранит прогноз и историю.', owner: 'backend', owns: [], dependsOn: [] }] },
      sizing: { class: 'L1', reasons: ['кейс приёмки H11'] },
      requirements: [
        baseRequirement('R-OWN', 'Владелец видит прогноз до работы.', { forecast: originalRequirementForecast, falsification: 'факт первого результата выйдет за порог 4 h' }),
        baseRequirement('R-UNKNOWN', 'Неизвестное значение не равно нулю.', { forecast: 'не измерено: базовый замер ещё не снят', falsification: 'замер появится с нулём вместо «не измерено»' }),
        baseRequirement('R-EMPTY', 'Отсутствующий прогноз не подменяется нулём.'),
      ],
      decisions: [{ id: 'DEC-1', decision: 'Прогноз хранится в записи.', rationale: 'владелец видит обещание', alternatives: ['второй журнал - отклонён'], requirementIds: ['R-OWN'], forecast: originalDecisionForecast, falsification: 'поле принимается записью, но пропадает из ответа' }],
      trace: ['R-OWN', 'R-UNKNOWN', 'R-EMPTY'].map((requirementId) => ({ requirementId, processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [] })),
      architectVerdict: { verdict: 'approved', role: 'architect', at: '2026-12-22T00:00:00.000Z', findings: [] },
    },
  })
  assert.notEqual(created?.ok, false, 'the owner record with forecast/falsification is accepted: ' + JSON.stringify(created))
  const base = readRecord()
  const requirementOf = (record, id) => record.requirements.find((row) => row.id === id)
  const decisionOf = (record, id) => record.decisions.find((row) => row.id === id)

  // AC-1: the fields are stored on the requirement and the decision before dependent work.
  assert.equal(requirementOf(base, 'R-OWN').forecast, originalRequirementForecast, 'the requirement carries its forecast')
  assert.equal(requirementOf(base, 'R-OWN').falsification, 'факт первого результата выйдет за порог 4 h', 'the requirement carries its falsification')
  assert.equal(decisionOf(base, 'DEC-1').forecast, originalDecisionForecast, 'the decision carries its forecast')
  assert.equal(decisionOf(base, 'DEC-1').falsification, 'поле принимается записью, но пропадает из ответа', 'the decision carries its falsification')
  assert.equal(requirementOf(base, 'R-EMPTY').forecast, undefined, 'a missing forecast is absent, not zero')
  assert.equal(requirementOf(base, 'R-EMPTY').falsification, undefined, 'a missing falsification is absent, not zero')

  // AC-3: unknown is the word "не измерено", not a number and not zero.
  assert.equal(requirementOf(base, 'R-UNKNOWN').forecast, 'не измерено: базовый замер ещё не снят', 'the unknown forecast is kept as "не измерено"')
  assert.equal(typeof requirementOf(base, 'R-UNKNOWN').forecast, 'string', 'unknown stays text, not a numeric zero')

  // AC-2: after the fact, the architect revises the requirement forecast with a reason; the old forecast remains in history.
  const reqRevision = await service.upsert(cwd, {
    initiative, by: 'agent', expectedRev: base.rev, reason: revisionReason,
    patch: {
      requirements: [{ id: 'R-OWN', forecast: revisedRequirementForecast, falsification: 'факт снова выйдет за порог 6 h' }],
    },
  })
  assert.notEqual(reqRevision?.ok, false, 'the agent requirement revision with reason is accepted: ' + JSON.stringify(reqRevision))
  const afterReq = readRecord()
  assert.equal(requirementOf(afterReq, 'R-OWN').forecast, revisedRequirementForecast, 'the current requirement forecast is the revised one')
  const reqHistory = Array.isArray(afterReq.history) ? afterReq.history : []
  const reqEntry = reqHistory[reqHistory.length - 1]
  assert.ok(reqEntry !== undefined, 'the requirement revision is recorded in history')
  const reqChange = (reqEntry.changes ?? []).find((entry) => entry.requirementId === 'R-OWN')
  assert.ok(reqChange !== undefined, 'the requirement revision is in history')
  assert.equal(reqChange.before.forecast, originalRequirementForecast, 'the old requirement forecast is preserved before the revision')
  assert.equal(reqChange.after.forecast, revisedRequirementForecast, 'the new requirement forecast is beside the old one')
  assert.equal(reqChange.before.falsification, 'факт первого результата выйдет за порог 4 h', 'the old requirement falsification is preserved')
  assert.equal(reqChange.reason, revisionReason, 'the requirement revision names the reason')

  // AC-1: the agent also revises the decision forecast with a reason; its old forecast stays in history.
  const decisionRevision = await service.upsert(cwd, {
    initiative, by: 'agent', expectedRev: afterReq.rev, reason: revisionReason,
    patch: {
      decisions: [{ id: 'DEC-1', decision: 'Прогноз хранится в записи.', rationale: 'владелец видит обещание', alternatives: ['второй журнал - отклонён'], requirementIds: ['R-OWN'], forecast: revisedDecisionForecast, falsification: 'старый прогноз пропал из истории' }],
    },
  })
  assert.notEqual(decisionRevision?.ok, false, 'the agent decision forecast revision with reason is accepted: ' + JSON.stringify(decisionRevision))
  const revised = readRecord()
  assert.equal(decisionOf(revised, 'DEC-1').forecast, revisedDecisionForecast, 'the current decision forecast is the revised one')
  const history = Array.isArray(revised.history) ? revised.history : []
  const last = history[history.length - 1]
  assert.ok(last !== undefined, 'the decision revision is recorded in history')
  const decisionChange = (last.decisionChanges ?? []).find((entry) => entry.decisionId === 'DEC-1')
  assert.ok(decisionChange !== undefined, 'the decision revision is in history')
  assert.equal(decisionChange.before.forecast, originalDecisionForecast, 'the old decision forecast is preserved before the revision')
  assert.equal(decisionChange.after.forecast, revisedDecisionForecast, 'the new decision forecast is beside the old one')
  assert.equal(decisionChange.reason, revisionReason, 'the decision revision names the reason')
  const older = history.find((entry) => entry.revision === reqEntry.revision)
  assert.ok(older !== undefined && (older.changes ?? []).some((entry) => entry.requirementId === 'R-OWN'), 'the earlier requirement history survives the later decision revision')
  assert.equal(requirementOf(revised, 'R-UNKNOWN').forecast, 'не измерено: базовый замер ещё не снят', 'the unknown forecast remains unchanged after another revision')

  // The rest of a decision stays owner-authored: an agent change to the decision text is refused and changes nothing.
  const agentOtherField = await service.upsert(cwd, {
    initiative, by: 'agent', expectedRev: revised.rev, reason: 'агент пытается переписать текст решения',
    patch: { decisions: [{ ...decisionOf(revised, 'DEC-1'), decision: 'Другое решение' }] },
  })
  assert.equal(agentOtherField?.ok, false, 'an agent change to a decision field other than forecast/falsification is refused')
  const afterOtherField = readRecord()
  assert.equal(afterOtherField.rev, revised.rev, 'the refused agent change did not move the record revision')
  assert.equal(decisionOf(afterOtherField, 'DEC-1').decision, 'Прогноз хранится в записи.', 'the refused agent change left the decision text intact')
  assert.equal(decisionOf(afterOtherField, 'DEC-1').forecast, revisedDecisionForecast, 'the refused agent change left the revised forecast intact')

  const summary = {
    metrics: { ok: 1, requirementHistory: 1, agentDecisionHistory: 1, otherDecisionFieldRefused: 1, oldForecastPreserved: 1, reasonRecorded: 1, unknownNotZero: 1 },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
  }
  console.log(JSON.stringify({ ok: true, check: 'h18-h11-forecast', requirementForecast: requirementOf(revised, 'R-OWN').forecast, oldRequirementForecast: reqChange.before.forecast, decisionForecast: decisionOf(revised, 'DEC-1').forecast, oldDecisionForecast: decisionChange.before.forecast, reason: reqChange.reason, agentOtherFieldRefusal: agentOtherField?.code, unknown: requirementOf(revised, 'R-UNKNOWN').forecast }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
