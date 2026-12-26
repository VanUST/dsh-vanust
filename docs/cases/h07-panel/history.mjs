/*
PURPOSE   R-H33 on the live panel: requirement and plan history show the previous content, date
          and reason; old values sit next to current ones and survive a refresh.
INPUTS    Isolated candidate URL (target-url.txt) and workspace (target-workspace.txt); the
          workspace carries a requirement and a plan history entry in state/views/history.json.
OUTPUTS   exit 0 with ok true; exit 1 at the first missing history fact.
*/
import assert from 'node:assert/strict'
import { chromium } from '../../../.tools/node_modules/playwright-core/index.mjs'
import { openPanel, rail, urlOf } from './support.mjs'

const browser = await chromium.launch({ headless: true })
let failed = null
let step = 'start'
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  step = 'open'
  await openPanel(page, urlOf())

  step = 'requirement-history'
  await page.locator('button', { hasText: 'Requirements' }).first().click()
  await page.getByText('SEARCH').first().waitFor({ timeout: 15000 })
  await page.locator('input[type="search"]').first().fill('R-PL01')
  await page.waitForTimeout(400)
  await page.locator('button', { hasText: /^Edit$/ }).first().click()
  await page.waitForTimeout(700)
  let text = (await rail(page))?.text ?? ''
  assert.match(text, /ИСТОРИЯ ИЗМЕНЕНИЙ/i, 'requirement detail shows change history')
  assert.match(text, /2026-12-22T10:30:00\.000Z/, 'requirement history shows the date')
  assert.match(text, /duplicate requirement removed/, 'requirement history shows the reason')
  assert.match(text, /ПРЕЖНЕЕ/i, 'requirement history shows the previous value side')
  assert.match(text, /ТЕКУЩЕЕ/i, 'requirement history shows the current value side')
  assert.match(text, /Old requirement text kept in history/, 'requirement history keeps the old content')
  assert.match(text, /Удалённая запись/i, 'requirement history marks the deletion')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  step = 'plan-history'
  await page.getByRole('tab', { name: 'Plan' }).click()
  await page.waitForTimeout(600)
  await page.getByText('PLAN-007', { exact: true }).first().click({ force: true })
  await page.waitForTimeout(700)
  text = (await rail(page))?.text ?? ''
  assert.match(text, /ИСТОРИЯ ИЗМЕНЕНИЙ/i, 'plan detail shows change history')
  assert.match(text, /2026-12-22T10:20:00\.000Z/, 'plan history shows the date')
  assert.match(text, /owner changed the order and the title/, 'plan history shows the reason')
  assert.match(text, /ПРЕЖНЕЕ/i, 'plan history shows the previous value side')
  assert.match(text, /ТЕКУЩЕЕ/i, 'plan history shows the current value side')
  assert.match(text, /Old plan title kept in history/, 'plan history keeps the old title')
  assert.match(text, /Current plan title/, 'plan history keeps the current title')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  step = 'history-survives-refresh'
  await page.getByRole('button', { name: 'Обновить', exact: true }).click()
  await page.waitForTimeout(900)
  await page.getByText('PLAN-007', { exact: true }).first().click({ force: true })
  await page.waitForTimeout(700)
  text = (await rail(page))?.text ?? ''
  assert.match(text, /Old plan title kept in history/, 'refreshing the projections keeps the old plan value')
  assert.match(text, /owner changed the order and the title/, 'refreshing the projections keeps the reason')
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: history comparison is enabled')
  console.log(JSON.stringify({ ok: true, check: 'h07-history', histories: 2 }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, histories: 2 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h07-history', failedAt: step, message: error instanceof Error ? error.message.slice(0, 500) : String(error) }))
} finally { await browser.close() }
if (failed !== null) process.exit(1)
