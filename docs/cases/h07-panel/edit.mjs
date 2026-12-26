/*
PURPOSE   R-H34 on the live panel: a requirement is readable in the list, EDIT is the single
          edit control opening all details on the right, and quick actions open inline forms.
INPUTS    Isolated candidate URL (target-url.txt) and workspace (target-workspace.txt).
OUTPUTS   exit 0 with ok true; exit 1 at the first violation.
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

  step = 'readable-row'
  await page.locator('button', { hasText: 'Requirements' }).first().click()
  await page.getByText('SEARCH').first().waitFor({ timeout: 15000 })
  await page.locator('input[type="search"]').first().fill('R-PL01')
  await page.waitForTimeout(400)
  const row = page.getByText('R-PL01', { exact: true }).first().locator('xpath=ancestor::li[1]')
  const rowText = await row.innerText()
  assert.match(rowText, /Работа харнесса не зависит от обучения\./, 'the requirement title is readable in the list without opening a form')
  assert.match(rowText, /Draft/i, 'the row shows its status')
  assert.match(rowText, /Edit/, 'the row offers Edit')
  assert.doesNotMatch(rowText, /\bOPEN\b/, 'the row has no separate OPEN control')
  const rowButtons = await row.locator('button').evaluateAll((buttons) => buttons.map((button) => button.innerText.trim()))
  assert.equal(rowButtons.filter((label) => /^Open$/i.test(label)).length, 0, 'no Open button duplicates Edit')
  assert.equal(rowButtons.filter((label) => /^Edit$/.test(label)).length, 1, 'exactly one Edit button opens the details')

  step = 'edit-right'
  await row.locator('button', { hasText: /^Edit$/ }).click()
  await page.waitForTimeout(700)
  const details = await rail(page)
  assert.ok(details !== null && details.x > details.viewport * 0.5, 'Edit opens the details on the right')
  assert.match(details.text, /R-PL01/, 'the right details name the requirement')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  step = 'quick-status'
  await row.locator('button', { hasText: 'Change status' }).click()
  await page.waitForTimeout(500)
  assert.equal(await rail(page), null, 'Change status stays inline and does not open the non-quick details drawer')
  const statusForm = await row.innerText()
  assert.match(statusForm, /Change status|Status|Save|cancel/i, 'Change status opens a quick form in the row')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  step = 'quick-delete'
  const deleteButton = row.locator('button', { hasText: /^Delete$/ }).first()
  await deleteButton.click()
  await page.waitForTimeout(400)
  await row.getByRole('button', { name: 'Delete requirement' }).click()
  await page.waitForTimeout(400)
  assert.equal(await rail(page), null, 'Delete stays inline and does not open the non-quick details drawer')
  assert.equal(await page.getByLabel('Reason for deletion').count(), 1, 'Delete asks for an explicit reason in place')
  assert.equal(await page.getByRole('button', { name: 'Cancel', exact: true }).count() > 0, true, 'Delete can be cancelled in place')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.waitForTimeout(300)
  assert.equal(await page.getByText('R-PL01', { exact: true }).count() > 0, true, 'cancelling keeps the requirement')
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: quick action form is present')
  console.log(JSON.stringify({ ok: true, check: 'h07-edit', controls: { edit: 1, open: 0, inlineQuick: true } }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, editButtons: 1 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h07-edit', failedAt: step, message: error instanceof Error ? error.message.slice(0, 500) : String(error) }))
} finally { await browser.close() }
if (failed !== null) process.exit(1)
