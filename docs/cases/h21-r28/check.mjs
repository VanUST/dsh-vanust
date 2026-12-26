/*
PURPOSE   R-H28 independent acceptance: the risky-task brief names the rule owner, free decision
          bounds, non-duplication and a formally working unacceptable example; an automatic
          duplicate-rule audit reads the files itself (not the implementer's report) and rejects
          exactly the copied rule with file and line; review states next-change cost, new
          entities/dependencies and what to delete; risky work is split and the reviewer forms an
          opinion before reading the implementer's explanation; a defect after acceptance gets a
          cause analysis and a reproducible case.
INPUTS    plugins/orchestrator/lib/orch-brief.mjs (renderBrief, reviewTargetBlock) and
          plugins/test-cases/lib/proof-rule.mjs (auditRuleCopies, postAcceptanceDefect) on
          temporary files under /tmp; mechanism fixture, not product proof.
OUTPUTS   exit 0 with ok true and coveredCriterionIds AC-1..AC-5; exit 1 naming the gap.
CONTRACT EXPECTED FROM BACKEND
  renderBrief(task) names task.ruleOwner, task.freeDecisionBounds, task.doNotDuplicate and task.negativeExample.
  reviewTargetBlock(task) adds next-change cost, new entities/dependencies, what to delete, small reversible steps and opinion-before-explanation.
  auditRuleCopies({root, owner, candidates}) reads files: accepts the candidate that imports the owner, rejects the independent copy with {path, line}.
  postAcceptanceDefect({defect, cause, caseId}) returns cause and reproduction case.
*/
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { renderBrief, reviewTargetBlock } from '../../../plugins/orchestrator/lib/orch-brief.mjs'

let proof = null
try { proof = await import('../../../plugins/test-cases/lib/proof-rule.mjs') } catch {}
const dir = mkdtempSync(join(tmpdir(), 'h21-r28-'))
let failed = null
let step = 'start'
try {
  const task = {
    id: 'TASK-R-H28', title: 'Рискованное изменение правила', objective: 'Изменить правило.',
    scope: ['plugins/orchestrator/lib/orch-brief.mjs'], nonScope: ['Не дублировать правило.'],
    constraints: ['Не дублировать общее правило.'], acceptance: [{ text: 'Правило имеет одного владельца.' }],
    verification: 'independent', ruleOwner: 'plugins/orchestrator/lib/orch-brief.mjs:15',
    freeDecisionBounds: 'Можно менять только тело reviewTargetBlock; формат вызова не менять.',
    doNotDuplicate: 'Нельзя копировать список критических полей и проверку в новый модуль.',
    negativeExample: 'Новый модуль с собственной копией полей проходит свой тест, но расходится с владельцем.',
    result: { summary: 'Готово: копия правила в новом модуле, тест проходит.', evidence: ['собственный тест зелёный'] },
  }

  step = 'ac1-brief-risk-fields'
  const brief = renderBrief(task, { role: 'BACKEND', preset: 'backend' }, 20000)
  for (const value of [task.ruleOwner, task.freeDecisionBounds, task.doNotDuplicate, task.negativeExample]) assert.ok(brief.includes(value), 'the risky brief names: ' + value)

  step = 'ac2-independent-duplicate-audit'
  mkdirSync(join(dir, 'owner'), { recursive: true })
  mkdirSync(join(dir, 'reuse'), { recursive: true })
  mkdirSync(join(dir, 'copy'), { recursive: true })
  const ownerPath = 'owner/rule.mjs'
  const ruleLine = "export const CRITICAL_FIELDS = ['question', 'links', 'returnConditions']"
  writeFileSync(join(dir, ownerPath), ruleLine + '\n')
  writeFileSync(join(dir, 'reuse', 'use.mjs'), "import { CRITICAL_FIELDS } from '../owner/rule.mjs'\nexport const fields = CRITICAL_FIELDS\n")
  writeFileSync(join(dir, 'copy', 'dup.mjs'), '// independent copy of the rule\n' + ruleLine + '\n')
  assert.ok(proof !== null && typeof proof.auditRuleCopies === 'function', 'the public rule audit exists')
  const audit = proof.auditRuleCopies({ root: dir, owner: { path: ownerPath }, candidates: [{ id: 'reuse', path: 'reuse/use.mjs' }, { id: 'copy', path: 'copy/dup.mjs' }] })
  assert.deepEqual(audit.accepted, ['reuse'], 'only the shared-rule reuse is accepted')
  assert.deepEqual(audit.rejected.map((entry) => [entry.id, entry.path, entry.line]), [['copy', 'copy/dup.mjs', 2]], 'the independent copy is rejected with exact file and line')
  assert.deepEqual(audit.nextChangeFiles, [ownerPath], 'the next change needs only the owner file, not a second copy')

  step = 'ac3-review-cost-entities-delete'
  const review = reviewTargetBlock(task)
  for (const phrase of [/стоимость следующего похожего изменения/i, /новые сущности/i, /зависимост/i, /что удалить/i]) assert.match(review, phrase, 'the review names: ' + phrase)

  step = 'ac4-small-steps-and-opinion-first'
  assert.match(review, /небольшие независимо проверяемые обратимые изменения/i, 'the review asks for small independently verifiable reversible changes')
  const acceptanceAt = review.indexOf('Acceptance:')
  const resultAt = review.indexOf('Result (the implementer')
  assert.ok(acceptanceAt >= 0 && resultAt > acceptanceAt, 'requirements and acceptance come before the implementer explanation')
  assert.match(review, /сначала сформируй мнение.*затем.*объяснение|opinion.*before.*explanation/i, 'the reviewer is told to form an opinion before reading the explanation')

  step = 'ac5-post-acceptance-defect'
  assert.ok(typeof proof.postAcceptanceDefect === 'function', 'a post-acceptance defect gets a cause review')
  const defect = proof.postAcceptanceDefect({ defect: 'the second copy drifted from the owner', cause: 'review trusted the implementer self-report', caseId: 'case-h28-1' })
  assert.equal(defect.cause, 'review trusted the implementer self-report', 'the cause of the missed defect is named')
  assert.equal(defect.reproductionCase, 'case-h28-1', 'the defect gets a reproducible case')

  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: R-H28 rule checks are enabled')
  console.log(JSON.stringify({ ok: true, check: 'h21-r28', rules: 5 }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, rules: 5 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4', 'AC-5'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h21-r28', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) }))
} finally { rmSync(dir, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
