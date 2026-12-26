/*
PURPOSE   R-H09 acceptance: the delegation brief keeps mandatory constraints and return conditions,
          the risky-task brief names the rule owner, the non-duplication rule and a formally
          working unacceptable example, and the review target carries those critical constraints
          plus the requirement to name the duplicate rule's file and line.
INPUTS    plugins/orchestrator/lib/orch-brief.mjs renderBrief and reviewTargetBlock.
OUTPUTS   exit 0 with ok true; exit 1 naming the missing critical constraint of the brief/review.
KEYWORDS  H09, R-H09, brief, constraints, return conditions, risky task, duplicate rule, review
*/
import assert from 'node:assert/strict'
import { renderBrief, reviewTargetBlock } from '../../../plugins/orchestrator/lib/orch-brief.mjs'

const constraints = [
  'Обязательное ограничение: правило живёт в одном владельце, второй копии быть не должно.',
  'Условие возврата: при повторе правила вернуть задачу архитектору до зависимой работы.',
  'Владелец правила: plugins/orchestrator/lib/orch-brief.mjs.',
  'Нельзя дублировать: текст правила в новом модуле или в сообщении об ошибке.',
  'Формально работающий неприемлемый пример: копия правила в новом обработчике проходит тест, но расходится с владельцем.',
]
const task = {
  id: 'TASK-R-H09', title: 'Рискованная задача с критичным ограничением',
  objective: 'Изменить правило в одном владельце.', scope: ['plugins/orchestrator/lib/orch-brief.mjs'],
  nonScope: ['Не создавать вторую копию правила.'], constraints,
  acceptance: [{ text: 'Владелец правила назван, дублирование не допускается.' }],
  verification: 'independent',
  result: { summary: 'Готово: правило продублировано в новом модуле, пример работает.', evidence: ['новый модуль экспортирует ту же строку правила'] },
}
let failed = null
let step = 'start'
try {
  step = 'ac1-brief-and-return'
  const brief = renderBrief(task, { role: 'BACKEND', preset: 'backend' }, 20000)
  assert.match(brief, /Обязательное ограничение:/, 'the brief keeps the mandatory constraint')
  assert.match(brief, /Условие возврата:/, 'the brief keeps the return condition')

  step = 'ac3-risky-brief-names-rule-owner-and-example'
  for (const phrase of ['Владелец правила:', 'Нельзя дублировать:', 'Формально работающий неприемлемый пример:']) {
    assert.ok(brief.includes(phrase), 'the risky brief names ' + phrase)
  }

  step = 'ac2-review-sees-critical-rule-and-names-file-line'
  const review = reviewTargetBlock(task)
  for (const phrase of ['Владелец правила:', 'Нельзя дублировать:', 'Формально работающий неприемлемый пример:']) {
    assert.ok(review.includes(phrase), 'the review target carries the critical constraint ' + phrase)
  }
  assert.match(review, /файл.*строк|file.*line/i, 'the review target requires naming the duplicate rule file and line')
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: risky brief and review constraints are checked')
  console.log(JSON.stringify({ ok: true, check: 'h09-brief', constraints: constraints.length }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, constraints: constraints.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h09-brief', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) }))
}
if (failed !== null) process.exit(1)
