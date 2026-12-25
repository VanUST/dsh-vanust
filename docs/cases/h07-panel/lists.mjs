/*
PURPOSE   R-H35, R-H36 and R-H38 on the live panel: every list has separate oldest/newest and
          status controls, every one of the five entity lists opens details on the right, and the
          section palette is shared and distinguishes the named sections.
INPUTS    Isolated candidate URL (target-url.txt) and workspace (target-workspace.txt).
OUTPUTS   exit 0 with ok true; exit 1 at the first violated rule.
*/
import assert from 'node:assert/strict'
import { chromium } from '../../../.tools/node_modules/playwright-core/index.mjs'
import { openPanel, rail, urlOf } from './support.mjs'

const expectedColors = { 'Owner status': '#94A3B8', Plan: '#A78BFA', Requirements: '#FFB020', Tasks: '#38BDF8', Cases: '#A3E635', Documents: '#2DD4BF', 'Import Markdown': '#F97316' }
const sections = ['Plan', 'Requirements', 'Tasks', 'Cases', 'Documents']
const browser = await chromium.launch({ headless: true })
let failed = null
let step = 'start'
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  step = 'open'
  await openPanel(page, urlOf())

  step = 'palette'
  const modes = await page.locator('.ps-mode').evaluateAll((buttons) => buttons.map((button) => ({ label: button.innerText.trim(), color: getComputedStyle(button).getPropertyValue('--ps-type').trim() })))
  for (const [label, color] of Object.entries(expectedColors)) {
    const entry = modes.find((mode) => mode.label === label)
    assert.ok(entry !== undefined, 'section is present in the panel menu: ' + label)
    assert.equal(entry.color.toUpperCase(), color.toUpperCase(), 'section uses the shared palette colour: ' + label)
  }
  assert.equal(new Set(Object.values(expectedColors)).size, Object.keys(expectedColors).length, 'named section colours are distinct')
  const requirementChip = await page.locator('.ps-chip[style*="--ps-type"]').first().evaluate((el) => getComputedStyle(el).getPropertyValue('--ps-type').trim()).catch(() => '')
  if (requirementChip !== '') assert.equal(requirementChip.toUpperCase(), '#FFB020', 'the requirement chip uses the same shared section colour')

  const openTab = async (name) => {
    const tab = page.getByRole('tab', { name, exact: true }).first()
    if (await tab.count() > 0) await tab.click()
    else await page.locator('button', { hasText: name }).first().click()
    await page.waitForTimeout(600)
  }
  const selectWith = async (optionText) => await page.locator('select').filter({ has: page.locator('option', { hasText: optionText }) }).first()
  const choose = async (locator, pick) => {
    await locator.evaluate((el, value) => {
      const option = typeof value === 'number' ? [...el.options][value] : [...el.options].find((entry) => entry.value === value)
      if (option === undefined) throw new Error('option not found')
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, option.value)
      el.dispatchEvent(new Event('change', { bubbles: true }))
    }, pick)
    await page.waitForTimeout(400)
  }

  for (const name of sections) {
    step = 'sort-and-filter-' + name
    await openTab(name)
    if (name === 'Plan') { await page.getByText(/^Actual events \(/).first().click(); await page.waitForTimeout(300) }
    if (name === 'Tasks') { await page.getByRole('button', { name: 'List', exact: true }).click(); await page.waitForTimeout(300) }
    const sort = await selectWith('Oldest first')
    const sortSelect = await sort.count() > 0
    const sortGroup = page.getByRole('group', { name: 'Sort tasks' })
    if (sortSelect) {
      const sortOptions = await sort.locator('option').allTextContents()
      assert.ok(sortOptions.some((text) => /Oldest first/i.test(text)) && sortOptions.some((text) => /Newest first/i.test(text)), name + ' offers both oldest and newest')
    } else {
      assert.ok(await sortGroup.count() > 0, name + ' has an oldest/newest sort control')
      assert.ok(await sortGroup.getByRole('button', { name: 'Oldest first', exact: true }).count() > 0, name + ' offers Oldest first')
      assert.ok(await sortGroup.getByRole('button', { name: 'Newest first', exact: true }).count() > 0, name + ' offers Newest first')
    }
    const status = page.locator('select').filter({ has: page.locator('option[value="all"]') }).filter({ hasNot: page.locator('option', { hasText: 'Oldest first' }) }).first()
    assert.equal(await status.count() > 0, true, name + ' has a separate status filter')
    const base = await page.locator('body').innerText()
    await choose(status, 1)
    const filtered = await page.locator('body').innerText()
    assert.notEqual(filtered, base, name + ' status filter changes the visible list')
    await choose(status, 'all')
    const setSort = async (value) => {
      if (sortSelect) await choose(sort, value)
      else await sortGroup.getByRole('button', { name: value === 'old' ? 'Oldest first' : 'Newest first', exact: true }).click()
      await page.waitForTimeout(400)
    }
    await setSort('old')
    const oldest = await page.locator('body').innerText()
    await setSort('new')
    const newest = await page.locator('body').innerText()
    assert.notEqual(oldest, newest, name + ' switching oldest/newest changes the visible order')
    await setSort('old')

    step = 'details-right-' + name
    if (name === 'Plan') await page.getByText('PLAN-007', { exact: true }).first().click({ force: true })
    else if (name === 'Requirements') {
      await page.locator('input[type="search"]').first().fill('R-PL01')
      await page.waitForTimeout(400)
      await page.locator('button', { hasText: /^Edit$/ }).first().click()
    } else if (name === 'Tasks') await page.getByText('TASK-593', { exact: true }).first().click()
    else if (name === 'Cases') await page.getByRole('button', { name: /^Open case/ }).first().click()
    else await page.getByText('границы, владельцы, контракты и инварианты').first().click()
    await page.waitForTimeout(700)
    const box = await rail(page)
    assert.ok(box !== null && box.x > box.viewport * 0.5, name + ' details open on the right, not below: ' + JSON.stringify(box))
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: every list has a right-side rule')
  }
  console.log(JSON.stringify({ ok: true, check: 'h07-lists', sections, palette: expectedColors }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, sections: sections.length }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h07-lists', failedAt: step, message: error instanceof Error ? error.message.slice(0, 500) : String(error) }))
} finally { await browser.close() }
if (failed !== null) process.exit(1)
