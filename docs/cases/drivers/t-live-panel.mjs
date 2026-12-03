/*
 * T-LIVE B3 panel acceptance on the disposable 0.1.74 instance (127.0.0.1:3081).
 * The launch URL is read from the instance log and is never printed. All board data stays in the
 * copy (/tmp/dsh-panel-3081); the live 3080 instance and the live tree are not touched.
 */
import { createRequire } from 'node:module'
import { createService } from '../../../plugins/analysis/store.mjs'
import playwright from '../../../.tools/node_modules/playwright-core/index.js'

const require = createRequire(import.meta.url)
const { AxeBuilder } = require('../../../.tools/node_modules/@axe-core/playwright')

const COPY = '/tmp/dsh-panel-3081'
const OUT = '/home/omega-luler/tasks/dsh-vanust/reports/t-live'
const LOG = '/tmp/dsh-panel-3081.log'
const QUIET = { warn() {}, info() {}, error() {} }
const results = []
const check = (name, passed, detail = '') => { results.push({ name, passed, detail }); console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ` :: ${detail}`}`) }
const readUrl = () => {
  const text = require('node:fs').readFileSync(LOG, 'utf8')
  const match = text.match(/http:\/\/127\.0\.0\.1:3081\/\?token=[A-Za-z0-9_-]+/)
  if (match === null) throw new Error('no launch URL in the instance log')
  return match[0]
}

const { chromium } = playwright
const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()
const pageErrors = []
page.on('pageerror', (error) => pageErrors.push(String(error)))
page.on('console', (message) => { if (message.type() === 'error') pageErrors.push(message.text()) })

async function openPanel() {
  await page.goto(readUrl(), { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(7000)
  const session = page.getByText('panel check', { exact: true })
  if (await session.count() > 0) { await session.first().click(); await page.waitForTimeout(1500) }
  await page.getByText('State', { exact: true }).first().click()
  await page.waitForSelector('.ps-root', { timeout: 15000 })
  await page.waitForTimeout(1200)
}
async function mode(label) {
  await page.locator('.ps-mode', { hasText: label }).click()
  await page.waitForTimeout(1800)
}
const rootText = () => page.evaluate(() => document.querySelector('.ps-root')?.innerText ?? '')

try {
  await openPanel()
  await page.screenshot({ path: `${OUT}/panel-requirements.png`, fullPage: false })

  const text = await rootText()
  check('requirements load', /BUSINESS REQUIREMENTS/.test(text) && /Showing 14 of 14/.test(text), text.slice(0, 120).replace(/\n/g, ' | '))
  check('status word from analysis record', /unverified/.test(text) && !/proposed/i.test(text), /proposed/.test(text) ? 'proposed is shown' : 'unverified shown, no proposed')
  check('weight and origin', /Normal/.test(text) && /Source: agent/.test(text))
  check('criteria with id and coverage', /AC-1/.test(text) && /not covered/.test(text))
  check('evidence empty state', /No evidence/.test(text))
  const modes = await page.locator('.ps-mode').allInnerTexts()
  check('modes list', ['Requirements', 'Board', 'Design map', 'Tests & trace', 'Plan'].every((m) => modes.some((entry) => entry.trim() === m)), modes.join(','))
  check('no separate drift page', !modes.some((entry) => /drift/i.test(entry)))
  const leftText = await page.evaluate(() => document.querySelector('.ps-root .ps-rail, .ps-root aside, .ps-root .ps-col')?.innerText ?? '')
  check('drift is a line in the left column', /Build:/.test(leftText) || /Build:/.test(text.slice(0, 400)), leftText.slice(0, 80).replace(/\n/g, ' | '))
  const statusWeight = await page.evaluate(() => {
    const bar = document.querySelector('.ps-reqbar')
    if (bar === null) return { status: false, weight: false }
    const names = [...bar.querySelectorAll('button,select,input')].map((el) => (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || '').trim().toLowerCase())
    return { status: names.some((n) => n === 'status' || n.startsWith('status ')), weight: names.some((n) => n === 'weight' || n.startsWith('weight ')) }
  })
  check('status filter present', statusWeight.status === true, JSON.stringify(statusWeight))
  check('weight filter present', statusWeight.weight === true, JSON.stringify(statusWeight))

  // Search filter
  const search = page.getByPlaceholder('id, text, capability')
  await search.fill('EX-1')
  await page.waitForTimeout(800)
  const searchText = await rootText()
  check('search filters the list', /Showing 1 of 14/.test(searchText) && /EX-1/.test(searchText), (searchText.match(/Showing[^\n]*/) ?? [''])[0])
  await search.fill('')
  await page.waitForTimeout(500)

  // Empty state
  await search.fill('zzz-no-such-requirement')
  await page.waitForTimeout(800)
  const emptyText = await rootText()
  check('empty view', /No requirement matches this view/.test(emptyText), (emptyText.match(/No requirement[^\n]*/) ?? [''])[0])
  await page.screenshot({ path: `${OUT}/panel-empty.png`, fullPage: false })
  await search.fill('')
  await page.waitForTimeout(600)

  // Card: four answers, criteria, origin, evidence
  await page.getByRole('button', { name: 'Details' }).first().click()
  await page.waitForSelector('dialog.ps-reqcard', { timeout: 8000 })
  await page.waitForTimeout(800)
  const dialogText = await page.evaluate(() => document.querySelector('dialog.ps-reqcard')?.innerText ?? '')
  check('card four answers', ['What it is', 'Why', 'Status', 'What the owner needs'].every((h) => dialogText.includes(h)))
  check('card criteria and origin', /Criteria \(3\)/.test(dialogText) && /AC-1/.test(dialogText) && /Origin/.test(dialogText) && /Agent/.test(dialogText))
  check('card evidence empty state', /No evidence object/.test(dialogText))
  await page.screenshot({ path: `${OUT}/panel-card.png`, fullPage: false })
  await page.getByRole('button', { name: 'Close the requirement card' }).click()
  await page.waitForTimeout(700)

  // Edit text and weight, save, reload
  const suffix = ' [T-LIVE]'
  const openCard = async (id) => {
    await page.locator('.ps-reqrow', { hasText: id }).first().getByRole('button', { name: 'Details' }).click()
    await page.waitForSelector('dialog.ps-reqcard', { timeout: 8000 })
    await page.waitForTimeout(600)
  }
  await openCard('EX-1')
  const textArea = page.locator('dialog.ps-reqcard textarea').first()
  const original = await textArea.inputValue()
  await textArea.fill(`${original}${suffix}`)
  await page.getByRole('button', { name: 'Save text' }).click()
  await page.waitForTimeout(2500)
  if (await page.locator('dialog.ps-reqcard').count() === 0) await openCard('EX-1')
  await page.locator('dialog.ps-reqcard select').first().selectOption('must')
  await page.getByRole('button', { name: 'Save weight' }).click()
  await page.waitForTimeout(2500)
  if (await page.locator('dialog.ps-reqcard').count() > 0) await page.getByRole('button', { name: 'Close the requirement card' }).click()
  await page.waitForTimeout(800)
  await openPanel()
  const afterReload = await rootText()
  const ex1Tier = await page.locator('.ps-reqrow', { hasText: 'EX-1' }).first().locator('.ps-tier').innerText().catch(() => '')
  check('weight saved and visible after reload', ex1Tier.trim() === 'Must', `tier=${ex1Tier.trim()}`)
  await openCard('EX-1')
  const savedText = await page.locator('dialog.ps-reqcard textarea').first().inputValue()
  check('text saved and visible after reload', savedText.includes(suffix), savedText.includes(suffix) ? 'suffix present in the card' : 'suffix missing in the card')
  await page.getByRole('button', { name: 'Close the requirement card' }).click()
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/panel-requirements-edited.png`, fullPage: false })

  // Order: Must first moves the edited requirement to the top
  const order = page.locator('.ps-reqbar select').first()
  const orderOptions = await order.locator('option').allInnerTexts()
  check('order control has the three orders', orderOptions.length === 3, orderOptions.join(','))
  await order.selectOption({ label: 'Must first' })
  await page.waitForTimeout(800)
  const firstRow = await page.evaluate(() => document.querySelector('.ps-root .ps-reqrow')?.innerText.slice(0, 80) ?? '')
  check('order applies (Must first)', /EX-1/.test(firstRow), firstRow.replace(/\n/g, ' | '))

  // Defer a normal requirement in the copy so the card shows a term, then reload
  const svc = createService({}, QUIET)
  const read = svc.read(COPY, { initiative: 'init-wave3' })
  if (read.ok) {
    const requirements = read.record.requirements.map((row) => {
      if (row.id === 'W-2') return { ...row, status: 'deferred', reason: 'owner parked it', expiresAt: '2026-11-25T00:00:00.000Z', ownerQuote: 'Owner: park it until November 25', source: { by: 'agent', quote: 'Owner: park it until November 25' } }
      if (row.id === 'W-3') return { ...row, status: 'deferred', reason: 'owner parked it', expiresAt: '2026-12-09T00:00:00.000Z', ownerQuote: 'Owner: park it until December 9', source: { by: 'agent', quote: 'Owner: park it until December 9' } }
      return row
    })
    const up = svc.upsert(COPY, { initiative: 'init-wave3', expectedRev: read.rev, patch: { requirements } })
    check('deferral written to the copy for the term check', up.ok === true, up.message ?? '')
  } else {
    check('deferral written to the copy for the term check', false, read.message ?? '')
  }
  await page.getByRole('button', { name: 'Refresh views' }).click()
  await page.waitForTimeout(4000)
  await openPanel()
  await mode('Plan')
  const planText = await rootText()
  check('plan has one heading', (planText.match(/Long-term plan/g) ?? []).length === 1)
  const planGroups = planText.match(/^(?:Needs a decision|Deferred|Proven|Withdrawn and replaced|Backlog) · \d+$/gm) ?? []
  check('plan groups by status', planGroups.length >= 1, planGroups.join(', '))
  const labels = planGroups.map((line) => line.replace(/ · \d+$/, ''))
  check('plan not duplicated', new Set(labels).size === labels.length, labels.join(','))
  await page.screenshot({ path: `${OUT}/panel-plan.png`, fullPage: false })

  // Card of the deferred requirement shows the date and the debt state
  await mode('Requirements')
  const w3 = page.locator('.ps-reqrow', { hasText: 'W-2' }).getByRole('button', { name: 'Details' })
  if (await w3.count() > 0) {
    await w3.first().click()
    await page.waitForSelector('dialog.ps-reqcard', { timeout: 8000 })
    await page.waitForTimeout(700)
    const deferralText = await page.evaluate(() => document.querySelector('dialog.ps-reqcard')?.innerText ?? '')
    check('debt with term shown in the card', /Date/.test(deferralText) && /passed/.test(deferralText), (deferralText.match(/Date[^\n]*/) ?? [''])[0])
    await page.screenshot({ path: `${OUT}/panel-deferred-card.png`, fullPage: false })
    await page.getByRole('button', { name: 'Close the requirement card' }).click()
    await page.waitForTimeout(500)
  } else {
    check('debt with term shown in the card', false, 'W-2 row not found')
  }

  // Evidence object: write the B1 batch evidence into the copy and read it in the card.
  const evidenceSeed = svc.recordEvidence(COPY, {
    taskId: 'task-mx6bimt5-xhj0zy',
    runs: [{ caseId: 'zakrytie-s-prinyatym-polnym-progonom-pishet-dokazatelstvo-i', runId: 'mx6ice9g-nrw5x-1', coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4'] }],
  })
  check('evidence object written in the copy', evidenceSeed.ok === true, JSON.stringify(evidenceSeed.proven ?? evidenceSeed.message))
  await openPanel()
  await page.getByPlaceholder('id, text, capability').fill('BR-1')
  await page.waitForTimeout(900)
  await page.locator('.ps-reqrow', { hasText: 'BR-1' }).first().getByRole('button', { name: 'Details' }).click()
  await page.waitForSelector('dialog.ps-reqcard', { timeout: 8000 })
  await page.waitForTimeout(700)
  const evidenceText = await page.evaluate(() => document.querySelector('dialog.ps-reqcard')?.innerText ?? '')
  check('proven status shown from the record', /Proven/.test(evidenceText), (evidenceText.match(/Proven/) ?? [''])[0])
  check('evidence object shown in the card', ['Run', 'Build', 'Finished', 'Exit code', 'Case', 'Covered'].every((label) => evidenceText.includes(label)) && /mx6ice9g-nrw5x-1/.test(evidenceText) && /AC-1, AC-2, AC-3, AC-4/.test(evidenceText), evidenceText.slice(0, 400).replace(/\n/g, ' | '))
  await page.screenshot({ path: `${OUT}/panel-evidence.png`, fullPage: false })
  await page.getByRole('button', { name: 'Close the requirement card' }).click()
  await page.waitForTimeout(600)
  await page.getByPlaceholder('id, text, capability').fill('')
  await page.waitForTimeout(500)

  // Board: task list not clipped at 1440, and the debt overlay is not used
  await mode('Board')
  const board = await page.evaluate(() => {
    const root = document.querySelector('.ps-root')
    const clipped = [...document.querySelectorAll('.ps-root *')].filter((el) => el.scrollWidth > el.clientWidth + 2).slice(0, 5).map((el) => ({ tag: el.tagName, cls: String(el.className).slice(0, 50), sw: el.scrollWidth, cw: el.clientWidth }))
    return { doc: [document.documentElement.scrollWidth, window.innerWidth], root: [root?.scrollWidth, root?.clientWidth], clipped, debtOverlay: document.querySelectorAll('.ps-debt').length }
  })
  check('task list not clipped at 1440', board.clipped.length === 0 && board.doc[0] <= board.doc[1] + 1, JSON.stringify(board.clipped))
  check('no debt window overlay', board.debtOverlay === 0, `ps-debt=${board.debtOverlay}`)
  await page.screenshot({ path: `${OUT}/panel-board.png`, fullPage: false })

  // axe on the requirements screen and the card dialog
  await mode('Requirements')
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  check('axe requirements: 0 serious/critical', serious.length === 0, serious.map((v) => `${v.id}:${v.nodes.length}`).join(', ') || `${axe.violations.length} total`)
  await page.getByRole('button', { name: 'Details' }).first().click()
  await page.waitForSelector('dialog.ps-reqcard', { timeout: 8000 })
  await page.waitForTimeout(600)
  const axeDialog = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  const seriousDialog = axeDialog.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  check('axe card: 0 serious/critical', seriousDialog.length === 0, seriousDialog.map((v) => v.id).join(', ') || `${axeDialog.violations.length} total`)
  await page.getByRole('button', { name: 'Close the requirement card' }).click()
  await page.waitForTimeout(700)
  await page.evaluate(() => {
    const button = document.createElement('button')
    button.id = 'axe-negative-control'
    button.type = 'button'
    const span = document.createElement('span')
    span.setAttribute('aria-hidden', 'true')
    span.textContent = 'x'
    button.appendChild(span)
    document.querySelector('.ps-root')?.appendChild(button) ?? document.body.appendChild(button)
  })
  const axeNegative2 = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  check('axe negative control catches button-name', axeNegative2.violations.some((v) => v.id === 'button-name'), axeNegative2.violations.map((v) => v.id).join(','))
  await page.evaluate(() => document.querySelector('#axe-negative-control')?.remove())

  // Keyboard walk: focus reaches the panel controls and the card opens/closes by keyboard.
  await page.getByPlaceholder('id, text, capability').focus()
  await page.keyboard.press('Tab')
  const keyboardNext = await page.evaluate(() => {
    const el = document.activeElement
    return { inPanel: el?.closest?.('.ps-root') !== null && el?.closest?.('.ps-root') !== undefined, tag: el?.tagName ?? '', name: (el?.getAttribute?.('aria-label') || el?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50) }
  })
  check('keyboard reaches panel controls', keyboardNext.inPanel === true, JSON.stringify(keyboardNext))
  const details = page.getByRole('button', { name: 'Details' }).first()
  await details.focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(800)
  const openedByKeyboard = await page.locator('dialog.ps-reqcard').count()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(800)
  const closedByEscape = await page.locator('dialog.ps-reqcard').count()
  check('card opens by keyboard and closes with Escape', openedByKeyboard === 1 && closedByEscape === 0, `opened=${openedByKeyboard} closed=${closedByEscape}`)

  // 390 px: no page-level horizontal overflow, requirements readable
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(1500)
  const narrow = await page.evaluate(() => ({ doc: [document.documentElement.scrollWidth, window.innerWidth], root: document.querySelector('.ps-root') ? [document.querySelector('.ps-root').scrollWidth, document.querySelector('.ps-root').clientWidth] : null }))
  check('390 px: no page overflow', narrow.doc[0] <= narrow.doc[1] + 1, JSON.stringify(narrow))
  await page.screenshot({ path: `${OUT}/panel-390.png`, fullPage: false })
  await page.getByRole('button', { name: 'Details' }).first().click()
  await page.waitForTimeout(800)
  const dialogNarrow = await page.evaluate(() => { const d = document.querySelector('dialog.ps-reqcard'); return d === null ? null : [d.getBoundingClientRect().width, window.innerWidth] })
  check('390 px: card fits the viewport', dialogNarrow !== null && dialogNarrow[0] <= dialogNarrow[1] + 1, JSON.stringify(dialogNarrow))
  await page.screenshot({ path: `${OUT}/panel-card-390.png`, fullPage: false })

  check('no page errors in the browser', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
} catch (error) {
  check('driver completed', false, error.message)
} finally {
  await browser.close()
}

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
console.log(JSON.stringify({ results, failed }, null, 2))
require('node:fs').writeFileSync(`${OUT}/panel-result.json`, `${JSON.stringify({ at: new Date().toISOString(), results, failed, pageErrors }, null, 2)}\n`)
process.exit(failed.length === 0 ? 0 : 1)
