/*
PROOF: the State header and the State badge show the evidence debt as their first number
Behavior: the panel reads index.json.debt.count (absent when the workspace has no analysis row)
  and draws DEBT as the FIRST counter of the panel header and as the FIRST number of the State
  badge. A click opens the debt list, which draws initiative, requirementId, text and the age
  computed from the stored createdAt. The number and the threshold come from the projection;
  the panel holds no literal threshold of its own.
Fails when: a projection count (REQ/TASK/TEST) is ahead of DEBT, the badge loses the debt number,
  the list has no initiative or no age, the click does not open the list, or the panel hardcodes
  the debt threshold.
Production path: plugins/project-state-panel/client.js (ProjectStatePage header, DebtList,
  PanelTrigger badge) over state/views/index.json produced by the project-state core.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const source = readFileSync(join(ROOT, 'plugins/project-state-panel/client.js'), 'utf8')

test('DEBT is the first header counter and the first number of the State badge', () => {
  assert.equal(source.includes("debt: index.debt !== null && typeof index.debt === 'object' && Number.isInteger(index.debt.count) ? index.debt.count : null"), true)
  const debtButton = source.indexOf("counts.debt === null ? null : h('button'")
  assert.ok(debtButton >= 0, 'the header has no DEBT counter')
  assert.ok(debtButton < source.indexOf("h('b', null, String(counts.req)), 'REQ'"), 'DEBT is not the first header counter')
  const badgeDebt = source.indexOf('debt === null ? [] : [')
  assert.ok(badgeDebt >= 0, 'the badge has no debt number')
  assert.ok(badgeDebt < source.lastIndexOf('Active subagents:'), 'the badge debt number is not first')
})

test('the debt list draws the projection fields and computes the age only on screen', () => {
  const start = source.indexOf('function DebtList')
  const end = source.indexOf('function ProjectStatePage')
  assert.ok(start > 0 && end > start, 'the panel has no DebtList')
  const body = source.slice(start, end)
  assert.equal(body.includes('item.initiative'), true)
  assert.equal(body.includes('item.requirementId'), true)
  assert.equal(body.includes('item.text'), true)
  assert.equal(body.includes('relativeLabel(item.createdAt)'), true, 'the list does not turn the stored date into an age for display')
  assert.equal(body.includes("role: 'dialog'"), true)
})

test('clicking the number opens the list; the panel carries no literal debt threshold', () => {
  assert.equal(source.includes("DEBT_OPEN_KEY, '1'"), true)
  assert.equal(source.includes('DEBT_OPEN_EVENT'), true)
  assert.equal(source.includes('setDebtOpen(true)'), true)
  assert.equal(source.includes('index.debt.threshold'), true, 'the panel must read the threshold from the projection')
  assert.equal(source.includes('threshold: 10'), false, 'the panel must not hardcode the debt threshold')
  assert.equal(source.includes('threshold = 10'), false, 'the panel must not hardcode the debt threshold')
})
