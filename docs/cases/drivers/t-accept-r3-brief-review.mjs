// Acceptance driver for R-3 in ONE run: the brief carries the contract, a local edit does not need
// an architect consultation while a decision naming another requirement is refused, and the
// reviewer's block names the base version and the command that opens the change.
//
// Oracle: docs/analysis/harness-review.json R-3 / R3-AC-1..3 and HARNESS-REVIEW.md §3
// ("ключевая ссылка не должна пропасть при сокращении текста"; "использование действующего
// контракта не требует новой консультации"; "ревьюер ... исходная версия, изменённые пути").
// Public surface: renderBrief / briefLimitRefusal / reviewTargetBlock and architectConsultation
// of the orchestrator, plus the architect gate test the delegation path runs.
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
let orchestrator = null
try {
  orchestrator = await import(pathToFileURL(join(ROOT, 'plugins/orchestrator/orchestrator.mjs')).href)
} catch {
  orchestrator = null
}

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

// R3-AC-1: the contract reaches the executor whole; a contract that cannot fit is a named refusal.
const inputs = Array.from({ length: 100 }, (_, at) => `docs/material-${at}.md: материал для чтения ${at}, менять нельзя`)
const criteria = Array.from({ length: 20 }, (_, at) => ({ id: `AC-${at + 1}`, text: `критерий номер ${at + 1}` }))
const task = {
  id: 'TASK-R3', title: 'Бриф и ревьюер', role: 'BACKEND', objective: 'Довести контракт до исполнителя целиком.',
  scope: ['plugins/orchestrator/'], nonScope: ['docs/cases/ — только чтение'],
  acceptance: criteria.map((entry) => ({ text: entry.text })), criteria, verification: 'independent',
  constraints: ['не менять форму ответа'], baseCommit: 'dab9b364b4a9d8bbe06dccc07bfffc4bad69bc6d',
}
const input = { role: 'BACKEND', preset: 'backend', inputs, timebox: '45 минут' }
let brief = ''
let refusal = null
try {
  brief = typeof orchestrator?.renderBrief === 'function' ? orchestrator.renderBrief(task, input, 20000) : ''
  refusal = typeof orchestrator?.briefLimitRefusal === 'function' ? orchestrator.briefLimitRefusal(task, input, 2000) : null
} catch (error) {
  brief = `threw: ${error instanceof Error ? error.message : String(error)}`
}
const lostInputs = inputs.filter((entry) => !brief.includes(entry))
const lostCriteria = criteria.filter((entry) => !brief.includes(entry.id) || !brief.includes(entry.text))
check('R3-AC-1 brief keeps every input and criterion', lostInputs.length === 0 && lostCriteria.length === 0, JSON.stringify({ lostInputs: lostInputs.slice(0, 2), lostCriteria: lostCriteria.slice(0, 2) }).slice(0, 600))
check('R3-AC-1 over-limit contract is a named refusal', refusal?.ok === false && refusal?.code === 'brief_too_long', JSON.stringify(refusal).slice(0, 500))

// R3-AC-2: a local edit is L0 and the consultation gate only needs a decision that names the
// requirement of THIS delegation; a decision about another requirement is not that decision.
const localClass = typeof orchestrator?.computeChangeClass === 'function' ? orchestrator.computeChangeClass({ scope: ['plugins/orchestrator/orchestrator.mjs'] }) : null
const foreignDecision = { id: 'ARCH-9', decision: 'settles another requirement', rationale: 'other work', requirementIds: ['R-9'] }
const ownDecision = { id: 'ARCH-3', decision: 'settles R-3', rationale: 'this work', requirementIds: ['R-3'] }
const serviceFor = (decisions) => ({ read: () => ({ ok: true, exists: true, record: { decisions } }) })
const foreign = typeof orchestrator?.architectConsultation === 'function' ? orchestrator.architectConsultation(serviceFor([foreignDecision]), ROOT, 'init-r3', ['R-3']) : null
const own = typeof orchestrator?.architectConsultation === 'function' ? orchestrator.architectConsultation(serviceFor([ownDecision]), ROOT, 'init-r3', ['R-3']) : null
check('R3-AC-2 local edit is L0 and needs no consultation', localClass === 'L0', JSON.stringify({ localClass }))
check('R3-AC-2 decision naming another requirement is refused', foreign?.ok === false && foreign?.code === 'architect_consult_required', JSON.stringify(foreign).slice(0, 500))
check('R3-AC-2 decision naming this requirement passes', own?.ok === true && own?.decisionId === 'ARCH-3', JSON.stringify(own).slice(0, 500))
const gate = spawnSync(process.execPath, ['--test', '--test-name-pattern', 'L0, L1 and L2 without architectureImpact|architectureImpact and no ARCH-|the same L2 change passes', 'plugins/orchestrator/test/architect-consult-gate.test.mjs'], { cwd: ROOT, encoding: 'utf8', timeout: 120000 })
const gateOutput = `${gate.stdout ?? ''}\n${gate.stderr ?? ''}`
check('R3-AC-2 delegation gate: local pass, impact without decision refused', gate.status === 0 && /tests 3/.test(gateOutput) && /pass 3/.test(gateOutput) && /fail 0/.test(gateOutput), gateOutput.trim().split('\n').slice(-8).join('\n'))

// R3-AC-3: the reviewer opens the actual change, not only the implementer's claim.
let reviewer = ''
let legacy = ''
try {
  reviewer = typeof orchestrator?.reviewTargetBlock === 'function' ? orchestrator.reviewTargetBlock(task) : ''
  legacy = typeof orchestrator?.reviewTargetBlock === 'function' ? orchestrator.reviewTargetBlock({ ...task, baseCommit: '' }) : ''
} catch (error) {
  reviewer = `threw: ${error instanceof Error ? error.message : String(error)}`
}
check('R3-AC-3 reviewer block names the base version and the change command', reviewer.includes(task.baseCommit) && reviewer.includes(`git diff ${task.baseCommit}`) && reviewer.includes(`git log --oneline ${task.baseCommit}`), reviewer.slice(0, 700))
check('R3-AC-3 a row without baseCommit is named as NOT RECORDED', /NOT RECORDED/.test(legacy), legacy.slice(0, 500))

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: ['R3-AC-1', 'R3-AC-2', 'R3-AC-3'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
