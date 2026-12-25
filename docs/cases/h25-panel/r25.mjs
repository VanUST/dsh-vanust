/*
PURPOSE   R-H25: confirming a draft requirement must not block the panel; during a 3 s delay the
          owner opens another requirement and changes the status filter without a reload and keeps
          both after the response; a repeated click on the same row sends one write; a refusal is
          shown at the original requirement and leaves it unconfirmed.
INPUTS    Isolated candidate URL in target-url.txt, built panel client, and intercepted
          /api/commands/execute for the intake confirm.
OUTPUTS   exit 0 with ok true and coveredCriterionIds AC-1..AC-2; exit 1 names the failed step.
*/
import assert from 'node:assert/strict'
import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '../../../.tools/node_modules/playwright-core/index.mjs'
const targetUrl = fileURLToPath(new URL('./target-url.txt', import.meta.url))
const url = readFileSync(existsSync(targetUrl) ? targetUrl : '/home/iustimov/.npm/dsh/web-url.txt', 'utf8').trim()
let failed = null; let step = 'start'
const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  let mode = 'delay'
  let confirmCount = 0
  await page.route('**/api/commands/execute', async (route) => {
    const raw = route.request().postData() || ''
    if (!raw.includes('intake') || !raw.includes('confirm')) return route.continue()
    confirmCount += 1
    if (mode === 'refuse') {
      const req = JSON.parse(raw)
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ type: 'server-response', rpcId: req.rpcId, result: { ok: true, value: { commandId: 'cmd-refused', result: { kind: 'success', text: JSON.stringify({ ok: false, code: 'stale', message: 'expected revision is stale' }) } } } }) })
    }
    await new Promise((resolve) => setTimeout(resolve, 3000))
    return route.continue()
  })
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1400)
  const session = page.locator('[role="treeitem"][data-row-key^="session:"]').filter({ hasNotText: /^New Session/ }).first()
  if (await session.count() === 0) {
    await page.getByText('dsh-kit', { exact: true }).first().click()
    await page.waitForTimeout(1000)
  }
  await session.click()
  await page.waitForTimeout(700)
  const stateButton = page.locator('button').filter({ hasText: /State/ }).first()
  await stateButton.click()
  await page.waitForTimeout(700)
  await page.locator('button').filter({ hasText: 'Requirements' }).first().click()
  await page.waitForTimeout(800)
  const status = page.locator('.ps-reqfilter select').nth(0)
  assert.equal(await status.inputValue(), 'all', 'the requirements screen starts on the all filter')

  const firstRow = page.locator('li.ps-reqitem').filter({ has: page.getByRole('button', { name: 'Confirm draft' }) }).first()
  assert.ok(await firstRow.count(), 'a draft requirement row is present')
  const firstId = (await firstRow.innerText()).match(/\bR-[A-Z0-9]+\b/)?.[0]
  assert.ok(firstId, 'the draft row names its requirement id')
  const rowById = (id) => page.locator('li.ps-reqitem').filter({ hasText: id }).first()
  step = 'ac1-other-requirement-and-filter-during-delay'
  mode = 'delay'; confirmCount = 0
  await page.evaluate(() => { window.__r25Marker = 'alive' })
  await firstRow.getByRole('button', { name: 'Confirm draft' }).click()
  await page.waitForTimeout(300)
  const other = page.locator('li.ps-reqitem').filter({ has: page.getByRole('button', { name: 'Confirm draft' }) }).nth(1)
  assert.ok(await other.count(), 'another requirement row exists while the confirm is pending')
  const otherId = (await other.innerText()).match(/\bR-[A-Z0-9]+\b/)?.[0]
  assert.ok(otherId && otherId !== firstId, 'the other requirement is distinct from the confirmed row')
  await other.getByRole('button', { name: 'Edit' }).click()
  await page.waitForTimeout(250)
  const openedText = await page.locator('body').innerText()
  assert.ok(openedText.includes('REQUIREMENT') && openedText.includes(otherId), 'the other requirement opens its card')
  await status.selectOption('draft')
  await page.waitForTimeout(400)
  assert.equal(await status.inputValue(), 'draft', 'the status filter changes to Drafts while the confirm is pending')
  assert.ok((await page.locator('body').innerText()).includes('REQUIREMENT'), 'the other requirement card stays open while the filter changes')
  await page.waitForTimeout(3300)
  assert.equal(await page.evaluate(() => window.__r25Marker), 'alive', 'the page was not reloaded by the confirmation')
  assert.equal(await status.inputValue(), 'draft', 'the filter stays on Drafts after the response')
  assert.ok((await page.locator('body').innerText()).includes('REQUIREMENT'), 'the other requirement card stays open after the response')

  step = 'ac2-repeat-click-same-row-one-write'
  mode = 'delay'; confirmCount = 0
  await status.selectOption('all')
  await page.waitForTimeout(300)
  const repeatRow = page.locator('li.ps-reqitem').filter({ has: page.getByRole('button', { name: 'Confirm draft' }) }).first()
  assert.ok(await repeatRow.count(), 'a draft row remains for the repeat check')
  const repeatId = (await repeatRow.innerText()).match(/\bR-[A-Z0-9]+\b/)?.[0]
  const repeatButton = rowById(repeatId).getByRole('button', { name: 'Confirm draft' })
  await repeatButton.click()
  await page.waitForTimeout(120)
  if (await repeatButton.isEnabled()) await repeatButton.click()
  else assert.ok(await repeatButton.isDisabled(), 'the pending confirm button is disabled')
  await page.waitForTimeout(3500)
  assert.equal(confirmCount, 1, 'two clicks on the same row send exactly one confirmation write')

  step = 'ac2-refusal-at-original-requirement'
  mode = 'refuse'; confirmCount = 0
  await page.waitForTimeout(300)
  const refuseRow = page.locator('li.ps-reqitem').filter({ has: page.getByRole('button', { name: 'Confirm draft' }) }).first()
  assert.ok(await refuseRow.count(), 'a draft row remains for the refusal check')
  const refuseId = (await refuseRow.innerText()).match(/\bR-[A-Z0-9]+\b/)?.[0]
  assert.ok(refuseId, 'the refusal row names its requirement id')
  await refuseRow.getByRole('button', { name: 'Confirm draft' }).click()
  await page.waitForTimeout(1100)
  const refusedRow = rowById(refuseId)
  assert.ok(await refusedRow.count(), 'the original requirement row is still present after refusal')
  const rowText = await refusedRow.innerText()
  assert.ok(rowText.includes('expected revision is stale'), 'the refusal reason is shown inside the original requirement row')
  assert.ok(rowText.includes('Confirm draft') && rowText.includes('Draft'), 'the refused requirement is not marked confirmed')
  const globalNotice = await page.locator('.ps-notice').innerText().catch(() => '')
  assert.ok(!globalNotice.includes('expected revision is stale') || rowText.includes('expected revision is stale'), 'the reason is not only a global top notice')
  console.log(JSON.stringify({ ok: true, check: 'h25-r25', row: refuseId, intermediate: ['confirm-pending', 'other-requirement', 'filter-changed', 'kept-selection', 'repeat-once', 'refusal-in-row'] }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
} catch (error) { failed = error; console.error(JSON.stringify({ ok: false, check: 'h25-r25', failedAt: step, message: error instanceof Error ? error.message.slice(0, 900) : String(error) })) } finally { await browser.close() }
if (failed !== null) process.exit(1)
