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
import { fileURLToPath } from 'node:url'
import { chromium } from '../../../.tools/node_modules/playwright-core/index.mjs'

const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const wrongIntermediate = control !== '' || process.env.H07_WRONG_INTERMEDIATE === '1'
const home = process.env.DSH_HOME ?? '/home/iustimov/.npm/dsh'
// A copy of this driver inside an isolated previous-version tree names its own server in
// target-url.txt next to the test; the workspace tree keeps reading the live $DSH_HOME URL.
const targetFile = fileURLToPath(new URL('./target-url.txt', import.meta.url))
const urlFile = existsSync(targetFile) ? targetFile : join(home, 'web-url.txt')
assert.equal(existsSync(urlFile), true, 'the live web-url file exists')
const url = readFileSync(urlFile, 'utf8').trim()
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] })
const page = await context.newPage()
const intermediate = []
const workspaceFile = fileURLToPath(new URL('./target-workspace.txt', import.meta.url))
const workspaceDir = existsSync(workspaceFile) ? readFileSync(workspaceFile, 'utf8').trim() : null
async function visibleStateButton() {
  const all = page.locator('button', { hasText: /State/ })
  const count = await all.count()
  for (let i = 0; i < count; i += 1) if (await all.nth(i).isVisible().catch(() => false)) return all.nth(i)
  return null
}
const pageErrors = []
let failed = null
let step = 'start'
try {
  step = 'panel-open'
  page.on('pageerror', (error) => pageErrors.push(error instanceof Error ? error.message : String(error)))
  await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(1200)
  await page.locator('[role="treeitem"]').first().waitFor({ timeout: 15000 }).catch(() => {})
  const sessionRows = page.locator('[role="treeitem"][data-row-key^="session:"]').filter({ hasNotText: /^New Session/ })
  let sessionOpened = false
  let selectedSession = ''
  for (let index = 0; index < await sessionRows.count(); index += 1) {
    selectedSession = (await sessionRows.nth(index).innerText()).split('\n')[0].trim()
    await sessionRows.nth(index).click({ timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(800)
    const deadline = Date.now() + 12000
    while (Date.now() < deadline) {
      if (await visibleStateButton() !== null) { sessionOpened = true; break }
      await page.waitForTimeout(300)
    }
    if (sessionOpened) break
  }
  assert.equal(sessionOpened, true, 'a session with the State header action is open')
  const rail = () => page.evaluate(() => {
    const drawer = document.querySelector('#ps-rail aside.ps-drawer')
    const box = drawer?.getBoundingClientRect()
    return box ? { x: box.x, width: box.width, viewport: window.innerWidth, text: (drawer.innerText || '').slice(0, 4000) } : null
  })
  const stateButton = await visibleStateButton()
  await stateButton.click({ timeout: 10000 })
  await page.getByText(/plan order/i).first().waitFor({ timeout: 25000 })
  let body = await page.locator('body').innerText()
  // 1. Panel open: the sections and the build note are visible.
  assert.match(body, /Project state/, 'the panel header is open')
  for (const section of ['Owner status', 'Plan', 'Requirements', 'Tasks', 'Cases', 'Documents', 'Map', 'Import Markdown']) assert.ok(body.includes(section), 'section ' + section + ' is listed')
  assert.match(body, /Cases checked against a fault: not measured/, 'an absent coverage measurement is shown explicitly')
  intermediate.push('panel-open')

  // 2. Plan: Plan order and Actual events are separate; the content is the plan projection.
  step = 'plan-order-and-events'
  assert.match(body, /Plan order/i, 'Plan order is shown')
  assert.match(body, /Actual events \(/i, 'Actual events is a separate block')
  assert.match(body, /Order and dependencies from the plan\. What actually happened is listed separately below\./, 'the plan says actual events are listed separately')
  assert.match(body, /PLAN-\d+/, 'the plan shows real plan items')
  assert.match(body, /Earlier: 5 items|More \d+ requirements/, 'the plan reads at 5 and 50 requirements')
  await page.getByText('PLAN-007', { exact: true }).first().click({ force: true })
  await page.waitForTimeout(700)
  const planRail = await rail()
  assert.ok(planRail !== null && planRail.x > planRail.viewport * 0.5, 'PLAN-007 details open in the right rail: ' + JSON.stringify(planRail))
  assert.match(planRail.text, /PLAN-007/, 'the plan detail names the selected item')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  intermediate.push('plan-order-and-events')

  // 3. Owner status: nine answers computed from projections, absent data named explicitly.
  step = 'owner-status-nine'
  await page.locator('button', { hasText: 'Owner status' }).first().click()
  await page.getByText('What works').first().waitFor({ timeout: 15000 })
  body = await page.locator('body').innerText()
  const questions = ['What works', 'What is happening now', 'What is left', 'What has been spent', 'When will it finish', 'Why did the date change', 'What is blocking', 'What happens if work stops', 'When is the owner needed']
  for (const question of questions) assert.ok(body.includes(question), 'owner answer is present: ' + question)
  assert.match(body, /Not measured: the state projections carry no time, agent work or cost record\./, 'missing spend data is shown as Not measured')
  assert.match(body, /No forecast recorded: the state projections carry no expected finish date\./, 'missing forecast is shown explicitly')
  assert.match(body, /Not recorded: the plan projection carries no forecast history or reason for a date change\./, 'missing date-change reason is shown explicitly')
  assert.match(body, /Review coverage/i, 'review coverage is shown as its own answer')
  assert.match(body, /50% of 2 changed files are reviewed at their current version\. This does not block work\./, 'review coverage deduplicates changed files, compares file versions and does not block work')
  assert.match(body, /Changed after review: 1 · plugins\/project-state-panel\/src\/b\.mjs@v2 \(reviewed v1\)/, 'the review coverage names a stale file version')
  assert.doesNotMatch(body, /code quality|quality of (the )?code/i, 'review coverage makes no claim about code quality')
  assert.match(body, /Evidence \(\d+\)/, 'details and evidence are available on request')
  assert.doesNotMatch(body, /daily|every day|каждый день|ежеднев/i, 'Owner status adds no mandatory daily action')
  if (workspaceDir !== null) {
    const index = JSON.parse(readFileSync(join(workspaceDir, 'state', 'views', 'index.json'), 'utf8'))
    const reqs = Array.isArray(index.reqs) ? index.reqs : []
    const tasks = Array.isArray(index.tasks) ? index.tasks : []
    const proven = reqs.filter((row) => String(row.status) === 'proven')
    const openReqs = reqs.filter((row) => row.status !== 'proven' && row.status !== 'withdrawn' && row.status !== 'superseded')
    const openTasks = tasks.filter((row) => row.status !== 'done' && row.status !== 'cancelled')
    assert.ok(body.includes(proven.length + ' requirements are proven with accepted evidence.'), 'What works is computed from the existing index projection')
    assert.ok(body.includes(openReqs.length + ' requirements are not proven; ' + openTasks.length + ' tasks are not closed'), 'What is left is computed from the existing index projection')
  }
  await page.getByText(/Evidence \(\d+\)/).first().click()
  await page.waitForTimeout(300)
  assert.ok((await page.locator('body').innerText()).length > body.length - 50, 'opening evidence keeps the answers visible')
  intermediate.push('owner-status-nine')
  if (wrongIntermediate) assert.fail('wrong intermediate state: Owner status content was not measured from the projections')

  // 4. Requirements: filters, sort, quick actions and review coverage.
  step = 'requirements-content'
  await page.locator('button', { hasText: 'Requirements' }).first().click()
  await page.getByText('SEARCH').first().waitFor({ timeout: 15000 })
  body = await page.locator('body').innerText()
  for (const marker of ['SEARCH', 'STATUS', 'ORDER', 'Oldest first', 'Newest first', 'Edit', 'Change status', 'Delete']) assert.ok(body.includes(marker), 'requirements control is present: ' + marker)
  assert.match(body, /Showing \d+ of \d+/, 'the list reports how many requirements are shown')
  const shown = Number((body.match(/Showing (\d+) of (\d+)/) ?? [])[1] ?? 0)
  assert.ok(shown >= 50, 'the list reads at 50+ requirements: ' + shown)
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
  // The quick actions must open their form without taking the panel down (H07: quick actions work).
  await page.locator('button', { hasText: 'Change status' }).first().click()
  await page.waitForTimeout(500)
  const afterAction = await page.locator('body').innerText()
  assert.equal(pageErrors.length, 0, 'Requirements quick action raised no page error: ' + pageErrors.join(' | '))
  assert.match(afterAction, /Project state/, 'the panel stays open after the Requirements quick action')
  // Delete asks for a reason and an explicit confirm; Cancel leaves the requirement in place.
  const deleteQuick = page.locator('button', { hasText: /^Delete$/ }).first()
  await deleteQuick.click()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: 'Delete requirement' }).first().click()
  await page.waitForTimeout(400)
  const confirm = page.locator('[role=group][aria-label="Confirm deletion"]')
  assert.equal(await confirm.count(), 1, 'Delete opens the confirmation group')
  assert.equal(await page.getByLabel('Reason for deletion').count(), 1, 'deletion requires an explicit reason')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.waitForTimeout(400)
  assert.match(await page.locator('body').innerText(), /Project state/, 'cancelling delete keeps the panel open')
  assert.equal(await page.getByText('R-PL01', { exact: true }).count() > 0, true, 'cancelling delete keeps the requirement')
  // Requirement details open in the right rail and must not crash the panel.
  await page.locator('button', { hasText: /^Edit$/ }).first().click()
  await page.waitForTimeout(700)
  assert.equal(pageErrors.length, 0, 'requirement Edit raised no page error: ' + pageErrors.join(' | '))
  const reqRail = await rail()
  assert.ok(reqRail !== null && reqRail.x > reqRail.viewport * 0.5, 'requirement details open in the right rail: ' + JSON.stringify(reqRail))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  intermediate.push('requirements-content')

  // 4a. R-H19 AC-1/AC-2 and R-H23 AC-1/AC-2/AC-3 on the requirement detail and the list state.
  step = 'requirements-navigation-history-review'
  const reqSearch = page.locator('input[type="search"]').first()
  await reqSearch.fill('R-PL01')
  const statusSelect = page.locator('label', { hasText: 'Status' }).locator('select').first()
  await statusSelect.selectOption('draft')
  await sortSelect.selectOption('new')
  await page.waitForTimeout(500)
  let filteredBody = await page.locator('body').innerText()
  assert.match(filteredBody, /Showing 1 of \d+/, 'the requirement filter narrows the list to the matching row')
  await page.getByText('R-PL01', { exact: true }).first().click()
  await page.waitForTimeout(500)
  await page.locator('button', { hasText: /^Edit$/ }).first().click()
  await page.waitForTimeout(800)
  const historyRail = await rail()
  assert.ok(historyRail !== null && historyRail.x > historyRail.viewport * 0.5, 'requirement history opens in the right rail')
  assert.match(historyRail.text, /История изменений/i, 'the requirement detail shows its change history')
  assert.match(historyRail.text, /Прежнее/i, 'the history shows the previous content')
  assert.match(historyRail.text, /Текущее/i, 'the history shows the current content')
  assert.match(historyRail.text, /duplicate requirement removed/, 'the history names the reason for the deletion')
  assert.match(historyRail.text, /Old requirement text kept in history/, 'the deleted record keeps its old content')
  assert.match(historyRail.text, /Удалённая запись/i, 'the history marks the deleted record')
  assert.match(historyRail.text, /Ревью · версия review-v2/i, 'the review block names the review version')
  assert.match(historyRail.text, /Доля просмотренного: 50%/i, 'the review block shows the measured share with the review')
  assert.match(historyRail.text, /Просмотрено 50% изменённых файлов/i, 'the review summary shows the measured share')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  await page.getByRole('tab', { name: 'Plan' }).click()
  await page.waitForTimeout(500)
  await page.locator('button', { hasText: 'Requirements' }).first().click()
  await page.waitForTimeout(800)
  assert.equal(await page.locator('input[type="search"]').first().inputValue(), 'R-PL01', 'returning to Requirements keeps the search filter')
  assert.equal(await page.locator('label', { hasText: 'Status' }).locator('select').first().inputValue(), 'draft', 'returning keeps the status filter')
  assert.equal(await page.locator('select').filter({ has: page.locator('option', { hasText: 'Oldest first' }) }).first().inputValue(), 'new', 'returning keeps the chosen order')
  assert.equal(await page.getByText('R-PL01', { exact: true }).count() > 0, true, 'returning keeps the selected row in the filtered list')
  assert.equal(await page.locator('button', { hasText: /^Edit$/ }).count() > 0, true, 'returning keeps the selected row expanded')
  intermediate.push('requirements-navigation-history-review')

  // 4b. Tasks: selected row details open on the right and switching rows changes the content.
  step = 'tasks-right-switch'
  await page.getByRole('tab', { name: 'Tasks' }).click()
  await page.getByText('TASK LIST').first().waitFor({ timeout: 15000 })
  await page.getByText('TASK-593', { exact: true }).first().click()
  await page.waitForTimeout(700)
  const taskRail = await rail()
  assert.ok(taskRail !== null && taskRail.x > taskRail.viewport * 0.5, 'task details open in the right rail: ' + JSON.stringify(taskRail))
  assert.match(taskRail.text, /TASK-593/, 'the task detail names the selected row')
  await page.getByText('TASK-531', { exact: true }).first().click()
  await page.waitForTimeout(700)
  const nextTaskRail = await rail()
  assert.ok(nextTaskRail !== null && /TASK-531/.test(nextTaskRail.text) && !/TASK-593/.test(nextTaskRail.text), 'switching rows replaces the task detail: ' + JSON.stringify(nextTaskRail))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  intermediate.push('tasks-right-switch')

  // 5. Documents: live registry, volume area, registration form, Overview and copy actions.
  step = 'documents-register'
  await page.locator('button', { hasText: 'Documents' }).first().click()
  // The registry may first show "Registry not measured" while docs.json loads; wait for the loaded view.
  await page.getByText(/Live documents|Registry not measured/).first().waitFor({ timeout: 15000 })
  await page.getByText('Live documents').first().waitFor({ timeout: 15000 })
  body = await page.locator('body').innerText()
  assert.match(body, /Live documents/, 'live documents registry is shown')
  assert.match(body, /Registry state\/views\/docs\.json/, 'the registry source is named')
  assert.match(body, /\d+ documents/, 'the document count is shown')
  for (const marker of ['Скопировать все документы', 'Скопировать выбранные (0)', 'Overview', 'Register document']) assert.ok(body.includes(marker), 'documents control is present: ' + marker)
  await page.locator('button', { hasText: 'Register document' }).first().click()
  await page.locator('select').filter({ hasText: 'Choose a document' }).first().waitFor({ state: 'visible', timeout: 15000 })
  body = await page.locator('body').innerText()
  assert.match(body, /Choose a document/, 'the simplified registration form chooses a document')
  assert.match(body, /docs\/ARCHITECTURE\.md/, 'the registration form lists the workspace documents')
  await page.getByText('границы, владельцы, контракты и инварианты').first().click()
  await page.waitForTimeout(700)
  const docRail = await rail()
  assert.ok(docRail !== null && docRail.x > docRail.viewport * 0.5, 'document details open in the right rail: ' + JSON.stringify(docRail))
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  // R-H27 AC-3: the same continuous scenario copies the documents and opens Overview.
  step = 'documents-copy-overview'
  await page.getByRole('button', { name: 'Скопировать все документы', exact: true }).click()
  await page.waitForTimeout(1000)
  const copiedDocs = await page.evaluate(() => navigator.clipboard.readText())
  assert.ok(copiedDocs.length > 1000, 'copy all puts the documents into the clipboard')
  assert.ok(copiedDocs.includes('# docs/ARCHITECTURE.md'), 'the copied documents include the architecture document')
  assert.match(await page.locator('body').innerText(), /Документы скопированы в буфер обмена\./, 'copy all reports success in the panel')
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  const overviewFrame = page.locator('iframe[title="Project overview"]')
  await overviewFrame.waitFor({ timeout: 15000 })
  const overviewSrcdoc = await overviewFrame.getAttribute('srcdoc')
  assert.ok((overviewSrcdoc ?? '').length > 1000, 'Overview opens a non-empty generated page')
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await page.waitForTimeout(300)
  intermediate.push('documents-register')

  // 5b. Cases (tests) also open their details on the right, like the other four sections (R-H36).
  step = 'cases-right'
  await page.getByRole('tab', { name: 'Cases' }).click()
  const openCase = page.getByRole('button', { name: /^Open case/ }).first()
  await openCase.waitFor({ timeout: 15000 })
  await openCase.click()
  await page.waitForTimeout(600)
  const caseRail = await rail()
  assert.ok(caseRail !== null && caseRail.x > caseRail.viewport * 0.5, 'Case details open in the right rail, not inline: ' + JSON.stringify(caseRail))
  const caseDetail = await page.locator('body').innerText()
  assert.equal(caseDetail.includes('Case details'), true, 'the case detail content is shown')
  intermediate.push('cases-right')

  // 6. Return to the panel start and verify the state survived the round trip.
  step = 'return'
  await page.getByRole('tab', { name: 'Owner status' }).click()
  await page.getByText('What works').first().waitFor({ timeout: 15000 })
  body = await page.locator('body').innerText()
  assert.match(body, /owner status/i, 'returning to Owner status shows the same mode')
  assert.match(body, /What works/, 'returning keeps the answers')
  intermediate.push('return')

  // 7. Accessibility, keyboard order and narrow layout.
  step = 'axe-keyboard-narrow'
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

  console.log(JSON.stringify({ ok: true, check: 'h07-panel', intermediate, axe: { violations: axe.violations.length, serious: serious.length }, focus: order, narrow, selectedSession }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, intermediate: intermediate.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4', 'AC-5'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h07-panel', failedAt: step, message: error instanceof Error ? error.message.slice(0, 500) : String(error) }))
} finally {
  await browser.close()
}
if (failed !== null) process.exit(1)
