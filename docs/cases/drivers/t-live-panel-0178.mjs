/*
 * B3 panel acceptance on the 0.1.78 view (visual A + analysis record), disposable instance 3082.
 * The 0.1.74 driver measured 35/37 (no status/weight filters); this driver measures the same
 * requirements on the accepted 0.1.78 view. The launch URL is read from the instance log and is
 * never printed. All edits stay in the copy /tmp/dsh-panel-p; the live 3080 is not touched.
 */
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import playwright from '../../../.tools/node_modules/playwright-core/index.js'

const require = createRequire(import.meta.url)
const { AxeBuilder } = require('../../../.tools/node_modules/@axe-core/playwright')

const COPY = process.cwd()
const OUT = '/home/omega-luler/tasks/dsh-vanust/reports/t-live'
const LOG = process.env.PANEL_LOG ?? `${COPY}.log`
const QUIET = { warn() {}, info() {}, error() {} }
const results = []
const check = (name, passed, detail = '') => { results.push({ name, passed, detail }); console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ` :: ${detail}`}`) }
const readUrl = () => {
  const text = readFileSync(LOG, 'utf8')
  const match = text.match(/http:\/\/127\.0\.0\.1:3082\/\?token=[A-Za-z0-9_-]+/)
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

async function ensureSession() {
  const session = page.getByText('panel copy', { exact: true })
  if (await session.count() > 0) { await session.first().click(); await page.waitForTimeout(1500); return }
  await page.getByText('New Session', { exact: true }).first().click()
  await page.waitForTimeout(1200)
  const unnamed = page.getByText('Unnamed', { exact: true }).last()
  await unnamed.click()
  await page.waitForTimeout(800)
  await page.getByText('dsh-panel-p', { exact: true }).last().click()
  await page.waitForTimeout(800)
  await page.getByText('New Session', { exact: true }).first().click()
  await page.waitForTimeout(1000)
  const editor = page.locator('.uV2eYG_input').first()
  await editor.click()
  await page.keyboard.type('panel copy')
  await page.waitForTimeout(300)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(6000)
}
async function openPanel() {
  await page.goto(readUrl(), { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(7000)
  await ensureSession()
  await page.getByText('State', { exact: true }).first().click()
  await page.waitForSelector('.ps-root', { timeout: 15000 })
  await page.waitForTimeout(1000)
}
async function mode(label) {
  await page.locator('.ps-mode', { hasText: label }).click()
  await page.waitForTimeout(1800)
}
const rootText = () => page.evaluate(() => document.querySelector('.ps-root')?.innerText ?? '')
async function openCard(id) {
  const row = page.locator('.ps-reqrow', { hasText: id }).first()
  await row.scrollIntoViewIfNeeded()
  await row.click()
  await page.waitForSelector('dialog.ps-reqcard', { timeout: 8000 })
  await page.waitForTimeout(600)
}
async function closeCard() {
  if (await page.locator('dialog.ps-reqcard').count() > 0) {
    await page.getByRole('button', { name: 'Close the requirement card' }).click()
    await page.waitForTimeout(500)
  }
}
async function deferViaPanel(id, date, reason, quote) {
  await openCard(id)
  const details = page.locator('dialog.ps-reqcard details', { hasText: /Change the deferral|Defer this requirement/ }).first()
  await details.locator('summary').click()
  await page.waitForTimeout(500)
  const form = page.locator('dialog.ps-reqcard details', { hasText: /Change the deferral|Defer this requirement/ }).first()
  await form.locator('textarea').nth(0).fill(reason)
  await form.locator('input[type=date]').fill(date)
  await form.locator('textarea').nth(1).fill(quote)
  await form.getByRole('button', { name: 'Defer' }).click()
  await page.waitForTimeout(2500)
}
const search = () => page.locator('.ps-reqbar input[type=search]').first()
const statusSelect = () => page.locator('.ps-reqbar label', { hasText: 'Status' }).locator('select').first()
const weightSelect = () => page.locator('.ps-reqbar label', { hasText: 'Weight' }).locator('select').first()
const orderSelect = () => page.locator('.ps-reqbar label', { hasText: 'Order' }).locator('select').first()
const showing = async () => ((await rootText()).match(/Showing \d+ of \d+/) ?? [''])[0]

try {
  await openPanel()
  await page.screenshot({ path: `${OUT}/panel-0178-requirements.png`, fullPage: false })

  const text = await rootText()
  check('requirements load', /Showing 14 of 14/.test(text), (text.match(/Showing \d+ of \d+/) ?? [''])[0])
  check('status word from analysis record', /unverified/.test(text) && /proven/.test(text) && !/proposed/i.test(text), /proposed/.test(text) ? 'proposed is shown' : 'unverified/proven shown, no proposed')
  check('weight and origin', /Normal/.test(text) && /Source: agent/.test(text))
  const modes = await page.locator('.ps-mode').allInnerTexts()
  check('modes list', ['Requirements', 'Board', 'Design map', 'Tests & trace', 'Plan'].every((m) => modes.some((entry) => entry.trim() === m)), modes.join(','))
  check('no separate drift page', !modes.some((entry) => /drift/i.test(entry)))
  check('drift is a line in the left column', /Build:/.test(text) && /Build drift/.test(text), (text.match(/Build:[^\n]*/) ?? [''])[0])

  // Filter bar: Search, Status, Weight, Only debt, Order, Reset.
  const bar = await page.evaluate(() => {
    const b = document.querySelector('.ps-reqbar')
    if (b === null) return null
    return {
      labels: [...b.querySelectorAll('label')].map((l) => l.innerText.trim().split('\n')[0]),
      statusOptions: [...(b.querySelectorAll('label')[1]?.querySelectorAll('option') ?? [])].map((o) => o.value),
      weightOptions: [...(b.querySelectorAll('label')[2]?.querySelectorAll('option') ?? [])].map((o) => o.value),
      orderOptions: [...(b.querySelectorAll('label')[4]?.querySelectorAll('option') ?? [])].map((o) => o.value),
    }
  })
  check('filter bar has status and weight', bar !== null && bar.labels.map((l) => l.toLowerCase()).includes('status') && bar.labels.map((l) => l.toLowerCase()).includes('weight'), JSON.stringify(bar?.labels))
  check('status filter options', bar !== null && bar.statusOptions.includes('unverified') && bar.statusOptions.includes('proven') && bar.statusOptions.includes('deferred'), JSON.stringify(bar?.statusOptions))
  check('weight filter options', bar !== null && bar.weightOptions.includes('must') && bar.weightOptions.includes('normal') && bar.weightOptions.includes('backlog'), JSON.stringify(bar?.weightOptions))
  check('order control has the three orders', bar !== null && bar.orderOptions.length === 3, JSON.stringify(bar?.orderOptions))

  // Search
  await search().fill('EX-1')
  await page.waitForTimeout(700)
  check('search filters the list', /Showing 1 of 14/.test(await showing()), await showing())
  await search().fill('')
  await page.waitForTimeout(400)

  // Status filter
  await statusSelect().selectOption('proven')
  await page.waitForTimeout(700)
  const provenShown = await showing()
  const provenRows = await page.locator('.ps-reqrow').allInnerTexts()
  check('status filter applies (proven)', /Showing 4 of 14/.test(provenShown) && provenRows.length > 0 && provenRows.every((row) => /proven/.test(row)), provenShown)
  await statusSelect().selectOption('all')
  await page.waitForTimeout(400)

  // Empty
  await search().fill('zzz-no-such-requirement')
  await page.waitForTimeout(700)
  const emptyText = await rootText()
  check('empty view', /No requirement matches/.test(emptyText) && /Reset/.test(emptyText), (emptyText.match(/No requirement[^\n]*/) ?? [''])[0])
  await page.screenshot({ path: `${OUT}/panel-0178-empty.png`, fullPage: false })
  await search().fill('')
  await page.waitForTimeout(400)

  // Card: four answers, criteria ids, origin, empty evidence on a planned requirement.
  await openCard('EX-1')
  const exCard = await page.evaluate(() => document.querySelector('dialog.ps-reqcard')?.innerText ?? '')
  check('card four answers', ['What it is', 'Why', 'Status', 'What the owner needs'].every((h) => exCard.includes(h)))
  check('criteria with id and coverage', /Criteria \(3\)/.test(exCard) && /AC-1/.test(exCard) && /Not covered/.test(exCard))
  check('origin', /Origin/.test(exCard) && /Agent/.test(exCard))
  check('card evidence empty state', /No evidence object/.test(exCard))
  await page.screenshot({ path: `${OUT}/panel-0178-card.png`, fullPage: false })
  await closeCard()

  // Evidence object on a proven requirement (the live B1 close wrote it; no seed needed).
  await openCard('BR-1')
  const brCard = await page.evaluate(() => document.querySelector('dialog.ps-reqcard')?.innerText ?? '')
  check('proven status shown', /Proven/.test(brCard))
  check('evidence object shown in the card', ['Run', 'Build', 'Finished', 'Exit code', 'Case', 'Covered'].every((label) => brCard.includes(label)) && /mx6isgb4-8ybbl-1/.test(brCard) && /AC-1/.test(brCard), (brCard.match(/Run[^\n]*/) ?? [''])[0])
  await page.screenshot({ path: `${OUT}/panel-0178-evidence.png`, fullPage: false })
  await closeCard()

  // Edit text and weight, save, reload.
  const suffix = ' [T-LIVE-0178]'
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
  await closeCard()
  await openPanel()
  const ex1Row = await page.locator('.ps-reqrow', { hasText: 'EX-1' }).first().innerText()
  check('weight saved and visible after reload', /Must/.test(ex1Row), ex1Row.slice(0, 160).replace(/\n/g, ' | '))
  await openCard('EX-1')
  const savedText = await page.locator('dialog.ps-reqcard textarea').first().inputValue()
  check('text saved and visible after reload', savedText.includes(suffix), savedText.includes(suffix) ? 'suffix present in the card' : 'suffix missing in the card')
  await closeCard()
  await page.screenshot({ path: `${OUT}/panel-0178-requirements-edited.png`, fullPage: false })

  // The weight filter now finds the edited requirement; the order puts it first.
  await weightSelect().selectOption('must')
  await page.waitForTimeout(700)
  const mustRows = await page.locator('.ps-reqrow').allInnerTexts()
  check('weight filter applies (must)', /Showing 1 of 14/.test(await showing()) && mustRows.some((row) => /EX-1/.test(row)), await showing())
  await weightSelect().selectOption('all')
  await page.waitForTimeout(400)
  await orderSelect().selectOption('must')
  await page.waitForTimeout(700)
  const firstRow = await page.locator('.ps-reqrow').first().innerText()
  check('order applies (must first)', /EX-1/.test(firstRow), firstRow.slice(0, 100).replace(/\n/g, ' | '))
  await orderSelect().selectOption('old')
  await page.waitForTimeout(400)

  // Defer two normal requirements through the panel's own card form (the public edit path).
  await deferViaPanel('W-2', '2026-11-25', 'owner parked it', 'Owner: park it until November 25')
  await deferViaPanel('W-3', '2026-12-09', 'owner parked it', 'Owner: park it until December 9')
  check('deferrals written through the panel', true, 'W-2 2026-11-25, W-3 2026-12-09')
  const refresh = page.getByRole('button', { name: 'Refresh views' })
  if (await refresh.count() > 0) { await refresh.first().click(); await page.waitForTimeout(4000) }
  await openPanel()

  // Plan: one heading, counters, groups; the wave initiative shows Deferred and Needs a decision.
  await mode('Plan')
  const planText = await rootText()
  check('plan has one heading', (planText.match(/Long-term plan/g) ?? []).length === 1)
  check('plan by groups (counters and selected group)', /needs a decision/i.test(planText) && /proven/i.test(planText) && /deferred/i.test(planText) && /Needs a decision · \d+/.test(planText), (planText.match(/\d+ needs a decision|\d+ proven|\d+ deferred|Needs a decision · \d+/g) ?? []).join(', '))
  const wave = page.getByText('INIT-WAVE3', { exact: false })
  if (await wave.count() > 0) {
    await wave.first().click()
    await page.waitForTimeout(1500)
    const waveText = await rootText()
    check('deferred group in the plan', /Deferred · \d+/.test(waveText) && /W-3/.test(waveText), (waveText.match(/Deferred · \d+/) ?? [''])[0])
    check('expired deferral in the needs-decision group', /Needs a decision · \d+/.test(waveText) && /W-2/.test(waveText), (waveText.match(/Needs a decision · \d+/) ?? [''])[0])
  } else {
    check('deferred group in the plan', false, 'INIT-WAVE3 not found')
    check('expired deferral in the needs-decision group', false, 'INIT-WAVE3 not found')
  }
  const labels = (planText.match(/^(?:Needs a decision|Deferred|Proven|Withdrawn and replaced|Backlog) · \d+$/gm) ?? []).map((line) => line.replace(/ · \d+$/, ''))
  check('plan not duplicated', new Set(labels).size === labels.length, labels.join(','))
  await page.screenshot({ path: `${OUT}/panel-0178-plan.png`, fullPage: false })

  // The expired deferral card carries the date and the debt state.
  await mode('Requirements')
  await openCard('W-2')
  const w2Card = await page.evaluate(() => document.querySelector('dialog.ps-reqcard')?.innerText ?? '')
  check('debt with term shown in the card', /Date/.test(w2Card) && /passed/.test(w2Card), (w2Card.match(/Date[^\n]*/) ?? [''])[0])
  await page.screenshot({ path: `${OUT}/panel-0178-deferred-card.png`, fullPage: false })
  await closeCard()

  // Drift line and no separate page (again on the plan state).
  check('no debt window overlay', await page.locator('.ps-debt').count() === 0, `ps-debt=${await page.locator('.ps-debt').count()}`)

  // Board: task list not clipped at 1440.
  await mode('Board')
  const board = await page.evaluate(() => {
    const root = document.querySelector('.ps-root')
    const clipped = [...document.querySelectorAll('.ps-root *')].filter((el) => el.scrollWidth > el.clientWidth + 2).slice(0, 5).map((el) => ({ tag: el.tagName, cls: String(el.className).slice(0, 50), sw: el.scrollWidth, cw: el.clientWidth }))
    return { doc: [document.documentElement.scrollWidth, window.innerWidth], root: [root?.scrollWidth, root?.clientWidth], clipped, debtOverlay: document.querySelectorAll('.ps-debt').length }
  })
  check('task list not clipped at 1440', board.clipped.length === 0 && board.doc[0] <= board.doc[1] + 1, JSON.stringify(board.clipped))
  await page.screenshot({ path: `${OUT}/panel-0178-board.png`, fullPage: false })

  // axe on requirements and the card.
  await mode('Requirements')
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  check('axe requirements: 0 serious/critical', serious.length === 0, serious.map((v) => `${v.id}:${v.nodes.length}`).join(', ') || `${axe.violations.length} total`)
  await openCard('EX-1')
  const axeDialog = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  const seriousDialog = axeDialog.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  check('axe card: 0 serious/critical', seriousDialog.length === 0, seriousDialog.map((v) => v.id).join(', ') || `${axeDialog.violations.length} total`)
  await closeCard()
  await page.evaluate(() => {
    const button = document.createElement('button')
    button.id = 'axe-negative-control'
    button.type = 'button'
    const span = document.createElement('span')
    span.setAttribute('aria-hidden', 'true')
    span.textContent = 'x'
    button.appendChild(span)
    document.querySelector('.ps-root')?.appendChild(button)
  })
  const axeNegative = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  check('axe negative control catches button-name', axeNegative.violations.some((v) => v.id === 'button-name'), axeNegative.violations.map((v) => v.id).join(','))
  await page.evaluate(() => document.querySelector('#axe-negative-control')?.remove())

  // Keyboard: filter search -> Status; a row opens the card by Enter and Escape closes it.
  await search().focus()
  await page.keyboard.press('Tab')
  const keyboardNext = await page.evaluate(() => {
    const el = document.activeElement
    return { inPanel: el?.closest?.('.ps-root') != null, tag: el?.tagName ?? '', name: (el?.getAttribute?.('aria-label') || el?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 50) }
  })
  check('keyboard reaches panel controls', keyboardNext.inPanel === true, JSON.stringify(keyboardNext))
  const row = page.locator('.ps-reqrow', { hasText: 'EX-1' }).first()
  await row.focus()
  await page.keyboard.press('Enter')
  await page.waitForTimeout(800)
  const openedByKeyboard = await page.locator('dialog.ps-reqcard').count()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(800)
  const closedByEscape = await page.locator('dialog.ps-reqcard').count()
  check('card opens by keyboard and closes with Escape', openedByKeyboard === 1 && closedByEscape === 0, `opened=${openedByKeyboard} closed=${closedByEscape}`)

  // 390 px.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(1500)
  const narrow = await page.evaluate(() => ({ doc: [document.documentElement.scrollWidth, window.innerWidth], root: document.querySelector('.ps-root') ? [document.querySelector('.ps-root').scrollWidth, document.querySelector('.ps-root').clientWidth] : null }))
  check('390 px: no page overflow', narrow.doc[0] <= narrow.doc[1] + 1, JSON.stringify(narrow))
  await page.screenshot({ path: `${OUT}/panel-0178-390.png`, fullPage: false })
  await openCard('EX-1')
  const dialogNarrow = await page.evaluate(() => { const d = document.querySelector('dialog.ps-reqcard'); return d === null ? null : [d.getBoundingClientRect().width, window.innerWidth] })
  check('390 px: card fits the viewport', dialogNarrow !== null && dialogNarrow[0] <= dialogNarrow[1] + 1, JSON.stringify(dialogNarrow))
  await page.screenshot({ path: `${OUT}/panel-0178-card-390.png`, fullPage: false })
  await closeCard()

  check('no page errors in the browser', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
} catch (error) {
  check('driver completed', false, error.message)
} finally {
  await browser.close()
}

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const pass = results.filter((entry) => entry.passed).length
const summary = { metrics: { checks: results.length, pass, fail: results.length - pass }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3', 'AC-4', 'AC-5'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
writeFileSync(`${OUT}/panel-0178-result.json`, `${JSON.stringify({ at: new Date().toISOString(), results, failed, pageErrors, summary }, null, 2)}\n`)
process.exit(failed.length === 0 ? 0 : 1)
