/*
PROOF: a case names the requirement's criteria by the ids its acceptance gives, or is refused at the write
Behavior: case_record and case_update read state/req/<REQ>.md and compare criterionId and
  coveredCriterionIds with the requirement's acceptance ids (AC-1, AC-2, … by position, the same ids
  the plan projection counts). An id the requirement does not have is refused (CRITERION_UNKNOWN) and
  the refusal lists the ids it does have; case_update can change the ids (before this change it could
  not even accept them). A library whose requirement is not in the register keeps the old permissive
  write, so an isolated workspace is not blocked by a missing register.
Fails when: a case stores a criterion id the requirement never declares (the owner's measured cases
  covered nothing and the testers were sent back after the run), or an edit can never repair the ids.
Production path: plugins/test-cases/test-cases.mjs (case_record, case_update, requirementCriterionIds);
  the ids themselves come from the requirement's acceptance list, the same rule as
  plugins/project-state/lib/coverage.mjs (criteriaOfRaw).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createTools } from '../test-cases.mjs'

const CRITERIA = ['первый критерий', 'второй критерий', 'третий критерий']

function workspace() {
  const cwd = mkdtempSync(join(tmpdir(), 'criterion-ids-'))
  mkdirSync(join(cwd, 'docs', 'cases'), { recursive: true })
  mkdirSync(join(cwd, 'state', 'req'), { recursive: true })
  writeFileSync(join(cwd, 'state', 'req', 'REQ-200.md'), [
    '---',
    'id: REQ-200',
    'kind: req',
    'title: "The probe passes"',
    'status: proposed',
    'revision: 1',
    'createdAt: 2026-01-01T00:00:00.000Z',
    'updatedAt: 2026-01-01T00:00:00.000Z',
    'criteria: ' + JSON.stringify(CRITERIA),
    'source: agent',
    '---',
    '',
    'The probe passes.',
    '',
  ].join('\n'), 'utf8')
  return cwd
}

const exec = (cwd) => ({ agent: { session: { id: 'sess-backend', header: { cwd, agentPreset: 'backend' } } } })

const base = (overrides = {}) => ({
  human: { what: 'проверка поведения', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' },
  title: 'The probe passes',
  requirement: 'The probe reports the expected outcome',
  expected: 'the probe exits 0',
  automated: false,
  reason: 'the register cannot run a case yet',
  reqId: 'REQ-200',
  authorRole: 'backend',
  ...overrides,
})

test('an unknown criterion id is refused before the write, and the refusal names the requirement ids', async () => {
  const cwd = workspace()
  const tools = createTools()
  const refused = await tools.case_record.execute(base({ criterionId: 'AC-9' }), exec(cwd))
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'CRITERION_UNKNOWN', JSON.stringify(refused))
  for (const id of ['AC-1', 'AC-2', 'AC-3']) assert.match(refused.message, new RegExp('\\b' + id + '\\b'), 'the allowed id ' + id + ' is named: ' + refused.message)
  assert.equal(existsSync(join(cwd, 'docs', 'cases', 'the-probe-passes.json')), false, 'a refused criterion writes no case')
})

test('a covered id the requirement does not have is refused and names the bad one', async () => {
  const cwd = workspace()
  const tools = createTools()
  const refused = await tools.case_record.execute(base({ coveredCriterionIds: ['AC-1', 'AC-4'] }), exec(cwd))
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'CRITERION_UNKNOWN')
  assert.match(refused.message, /"AC-4"/)
  assert.match(refused.message, /AC-1, AC-2, AC-3/)
})

test('the ids the requirement has are stored, and a requirement outside the register keeps the old write', async () => {
  const cwd = workspace()
  const tools = createTools()
  const made = await tools.case_record.execute(base({ criterionId: 'AC-2', coveredCriterionIds: ['AC-1', 'AC-3'] }), exec(cwd))
  assert.equal(made.ok, true, JSON.stringify(made))
  const stored = JSON.parse(readFileSync(join(cwd, 'docs', 'cases', 'the-probe-passes.json'), 'utf8'))
  assert.equal(stored.criterionId, 'AC-2')
  assert.deepEqual(stored.coveredCriterionIds, ['AC-1', 'AC-3'])
  const isolated = await tools.case_record.execute(base({ title: 'No register', reqId: 'REQ-999', criterionId: 'AC-9' }), exec(cwd))
  assert.equal(isolated.ok, true, JSON.stringify(isolated))
})

test('case_update repairs the criterion ids and refuses an unknown one', async () => {
  const cwd = workspace()
  const tools = createTools()
  const made = await tools.case_record.execute(base({ criterionId: 'AC-1' }), exec(cwd))
  assert.equal(made.ok, true, JSON.stringify(made))
  const id = made.case.id
  const human = base().human
  const bad = await tools.case_update.execute({ id, expectedRevision: made.case.revision, coveredCriterionIds: ['AC-9'], human }, exec(cwd))
  assert.equal(bad.ok, false, JSON.stringify(bad))
  assert.equal(bad.code, 'CRITERION_UNKNOWN', JSON.stringify(bad))
  const good = await tools.case_update.execute({ id, expectedRevision: made.case.revision, criterionId: 'AC-3', human }, exec(cwd))
  assert.equal(good.ok, true, JSON.stringify(good))
  const stored = JSON.parse(readFileSync(join(cwd, 'docs', 'cases', id + '.json'), 'utf8'))
  assert.equal(stored.criterionId, 'AC-3')
})
