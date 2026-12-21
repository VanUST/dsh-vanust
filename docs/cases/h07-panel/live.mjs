/*
PURPOSE   H07 AC-1 on the live :3080 panel: the continuous owner scenario checks the CONTENT of each
          intermediate state (panel open, Owner status nine answers, Plan order vs Actual events,
          Requirements filters/sort/actions/review coverage, Documents registry/registration, return),
          axe, keyboard focus order and a narrow screen. A wrong intermediate state must fail even
          when the final state would look right.
INPUTS    The running :3080 Web GUI authenticated by the token in $DSH_HOME/web-url.txt, a live
          session with the State header action, and a real Chromium via the kit's playwright-core.
OUTPUTS   exit 0 with ok true when every intermediate state matches; exit 1 at first mismatch.
KEYWORDS  H07, R-H27, R-H30, live panel, intermediate states, axe, keyboard, narrow
*/
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '../../../.tools/node_modules/playwright-core/index.mjs'

const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const wrongIntermediate = control !== '' || process.env.H07_WRONG_INTERMEDIATE === '1'
const home = process.env.DSH_HOME ?? '/home/iustimov/.npm/dsh'
const urlFile = join(home, 'web-url.txt')
assert.equal(existsSync(urlFile), true, 'the live web-url file exists')
const url = readFileSync(urlFile, 'utf8').trim()
const browser = await chromium.launch({ headless: true })
const intermediate = []
let failed = null
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(800)
  await page.getByText('Обсуждение требований к харнессу и решений').filter({ visible: true }).first().click({ timeout: 5000 }).catch(() => {})
  await page.waitForTimeout(600)
  const stateButton = page.getByRole('button', { name: /Requirements that owe proof/ }).first()
  if (await stateButton.count() > 0) await stateButton.click()
  else await page.locator('button', { hasText: /State/ }).first().click()
  await page.getByText(/plan order/i).first().waitFor({ timeout: 25000 })
  let body = await page.locator('body').innerText()
  // 1. Panel open: the sections and the build note are visible.
  assert.match(body, /Project state/, 'the panel header is open')
  for (const section of ['Owner status', 'Plan', 'Requirements', 'Tasks', 'Cases', 'Documents', 'Map', 'Import Markdown']) assert.ok(body.includes(section), 'section ' + section + ' is listed')
  assert.match(body, /Cases checked against a fault: not measured/, 'an absent coverage measurement is shown explicitly')
  intermediate.push('panel-open')

  // 2. Plan: Plan order and Actual events are separate; the content is the plan projection.
  assert.match(body, /Plan order/i, 'Plan order is shown')
  assert.match(body, /Actual events \(/i, 'Actual events is a separate block')
  assert.match(body, /Order and dependencies from the plan\. What actually happened is listed separately below\./, 'the plan says actual events are listed separately')
  assert.match(body, /PLAN-\d+/, 'the plan shows real plan items')
  intermediate.push('plan-order-and-events')

  // 3. Owner status: nine answers computed from projections, absent data named explicitly.
  await page.locator('button', { hasText: 'Owner status' }).first().click()
  await page.waitForTimeout(800)
  body = await page.locator('body').innerText()
  const questions = ['What works', 'What is happening now', 'What is left', 'What has been spent', 'When will it finish', 'Why did the date change', 'What is blocking', 'What happens if work stops', 'When is the owner needed']
  for (const question of questions) assert.ok(body.includes(question), 'owner answer is present: ' + question)
  assert.match(body, /Not measured: the state projections carry no time, agent work or cost record\./, 'missing spend data is shown as Not measured')
  assert.match(body, /No forecast recorded: the state projections carry no expected finish date\./, 'missing forecast is shown explicitly')
  assert.match(body, /Not recorded: the plan projection carries no forecast history or reason for a date change\./, 'missing date-change reason is shown explicitly')
  assert.match(body, /Evidence \(\d+\)/, 'details and evidence are available on request')
  await page.getByText(/Evidence \(\d+\)/).first().click()
  await page.waitForTimeout(300)
  assert.ok((await page.locator('body').innerText()).length > body.length - 50, 'opening evidence keeps the answers visible')
  intermediate.push('owner-status-nine')
  if (wrongIntermediate) assert.fail('wrong intermediate state: Owner status content was not measured from the projections')

  // 4. Requirements: filters, sort, quick actions and review coverage.
  await page.locator('button', { hasText: 'Requirements' }).first().click()
  await page.waitForTimeout(1000)
  body = await page.locator('body').innerText()
  for (const marker of ['SEARCH', 'STATUS', 'ORDER', 'Oldest first', 'Newest first', 'Edit', 'Change status', 'Delete']) assert.ok(body.includes(marker), 'requirements control is present: ' + marker)
  assert.match(body, /Showing \d+ of \d+/, 'the list reports how many requirements are shown')
  assert.match(body, /Proven \d+ of \d+/, 'the header reports proven requirements')
  assert.match(body, /Drafts: \d+/, 'the header reports drafts')
  const sortSelect = page.locator('select').filter({ has: page.locator('option', { hasText: 'Oldest first' }) }).first()
  await sortSelect.selectOption('new')
  await page.waitForTimeout(400)
  const newestBody = await page.locator('body').innerText()
  await sortSelect.selectOption('old')
  await page.waitForTimeout(400)
  const oldestBody = await page.locator('body').innerText()
  assert.notEqual(oldestBody, newestBody, 'switching between oldest and newest changes the visible order')
  assert.equal(await page.locator('button', { hasText: 'Delete' }).count() > 0, true, 'quick Delete action stays available')
  intermediate.push('requirements-content')

  // 5. Documents: live registry, volume area, registration form, Overview and copy actions.
  await page.locator('button', { hasText: 'Documents' }).first().click()
  await page.waitForTimeout(800)
  body = await page.locator('body').innerText()
  assert.match(body, /Live documents/, 'live documents registry is shown')
  assert.match(body, /Registry state\/views\/docs\.json/, 'the registry source is named')
  assert.match(body, /\d+ documents/, 'the document count is shown')
  for (const marker of ['Скопировать все документы', 'Скопировать выбранные (0)', 'Overview', 'Register document']) assert.ok(body.includes(marker), 'documents control is present: ' + marker)
  await page.locator('button', { hasText: 'Register document' }).first().click()
  await page.waitForTimeout(600)
  body = await page.locator('body').innerText()
  assert.match(body, /Choose a document/, 'the simplified registration form chooses a document')
  assert.match(body, /docs\/ARCHITECTURE\.md/, 'the registration form lists the workspace documents')
  intermediate.push('documents-register')

  // 6. Return to the panel start and verify the state survived the round trip.
  await page.locator('button', { hasText: 'Owner status' }).first().click()
  await page.waitForTimeout(600)
  body = await page.locator('body').innerText()
  assert.match(body, /owner status/i, 'returning to Owner status shows the same mode')
  assert.match(body, /What works/, 'returning keeps the answers')
  intermediate.push('return')

  // 7. Accessibility, keyboard order and narrow layout.
  const axeSource = readFileSync(new URL('../../../.tools/node_modules/axe-core/axe.min.js', import.meta.url), 'utf8')
  await page.evaluate(axeSource)
  const axe = await page.evaluate(async () => {
    const all = [...document.querySelectorAll('*')]
    let root = all.find((el) => el.children.length === 0 && /Project state/i.test(el.textContent || ''))
    while (root !== null && !/Owner status/i.test(root.innerText || '')) root = root.parentElement
    return await window.axe.run(root || document)
  })
  const serious = axe.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
  assert.equal(serious.length, 0, 'no serious or critical axe violations: ' + serious.map((violation) => violation.id + ' -> ' + violation.nodes.slice(0, 2).map((node) => node.target.join(' ')).join(' ; ')).join(' | '))
  const order = []
  await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {})
  for (let index = 0; index < 6; index += 1) {
    await page.keyboard.press('Tab')
    order.push(await page.evaluate(() => {
      const active = document.activeElement
      return active === null || active === document.body ? '' : (active.getAttribute('aria-label') || active.innerText || active.tagName).trim().slice(0, 60)
    }))
  }
  assert.equal(order.every((entry) => entry !== ''), true, 'keyboard focus moves through real controls: ' + JSON.stringify(order))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(500)
  const narrow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth, panel: document.body.innerText.includes('Project state') }))
  assert.equal(narrow.panel, true, 'the panel stays visible on a narrow screen')
  assert.ok(narrow.scroll <= narrow.width + 8, 'the narrow screen has no horizontal overflow: ' + JSON.stringify(narrow))
  intermediate.push('axe-keyboard-narrow')

  console.log(JSON.stringify({ ok: true, check: 'h07-panel', intermediate, axe: { violations: axe.violations.length, serious: serious.length }, focus: order, narrow, selectedSession: 'Обсуждение требований к харнессу и решений' }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, intermediate: intermediate.length }, coveredCriterionIds: ['AC-1'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h07-panel', failedAt: intermediate.at(-1) ?? 'start', message: error instanceof Error ? error.message.slice(0, 500) : String(error) }))
} finally {
  await browser.close()
}
if (failed !== null) process.exit(1)
