/*
PURPOSE   R-H37 on the live panel: the top names the workspace and chat, the old build warning
          and state icon are gone, and divergence is one compact line at the bottom-left.
INPUTS    Isolated candidate URL and workspace with index.drift.status = behind.
OUTPUTS   exit 0 with ok true; exit 1 naming every violated part of R-H37.
*/
import assert from 'node:assert/strict'
import { chromium } from '../../../.tools/node_modules/playwright-core/index.mjs'
import { openPanel, urlOf } from './support.mjs'

const browser = await chromium.launch({ headless: true })
let failed = null
let step = 'start'
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  step = 'open'
  await openPanel(page, urlOf())
  const body = await page.locator('body').innerText()
  const problems = []

  step = 'header-workspace-chat'
  const brand = await page.locator('.ps-brand small').first().innerText()
  const parts = brand.split('·').map((part) => part.trim()).filter(Boolean)
  if (parts.length < 2) problems.push({ rule: 'AC-1', detail: 'top names only the chat, not the workspace and chat', brand })
  else if (parts[0] !== 'dsh-kit') problems.push({ rule: 'AC-1', detail: 'top does not name the workspace first', brand })

  step = 'old-warning-removed'
  if (/running build is behind the installation/i.test(body)) problems.push({ rule: 'AC-3', detail: 'the old build warning text is still shown' })
  if (await page.locator('.ps-stateicon, [data-state-icon]').count() > 0) problems.push({ rule: 'AC-3', detail: 'the old state icon is still present' })
  if (/dsh kit project state/i.test(await page.locator('.ps-top').innerText())) problems.push({ rule: 'AC-3', detail: 'the old top state label is still present' })

  step = 'single-build-line-bottom-left'
  if (/Build: behind/i.test(body)) problems.push({ rule: 'AC-2', detail: 'the top build badge duplicates the bottom-left divergence line' })
  const matches = await page.getByText(/Сборки различаются|Сборка не проверена|Build: not measured/i).evaluateAll((els) => els.map((el) => {
    const box = el.getBoundingClientRect()
    return { tag: el.tagName, cls: el.className, text: el.innerText.trim(), x: box.x, y: box.y, width: box.width, viewportWidth: window.innerWidth, viewportHeight: window.innerHeight }
  }))
  if (matches.length !== 1) problems.push({ rule: 'AC-2', detail: 'divergence is marked ' + matches.length + ' times', matches })
  else if (matches[0].y <= matches[0].viewportHeight * 0.7) problems.push({ rule: 'AC-2', detail: 'the build line is not at the bottom', matches })
  else if (matches[0].x >= matches[0].viewportWidth * 0.5) problems.push({ rule: 'AC-2', detail: 'the build line is not on the left', matches })

  assert.equal(problems.length, 0, JSON.stringify(problems))
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: header and build line are checked')
  console.log(JSON.stringify({ ok: true, check: 'h07-header', brand, buildMarks: matches }))
  if (process.env.CASE_SUMMARY) (await import('node:fs')).writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, buildMarks: matches.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h07-header', failedAt: step, message: error instanceof Error ? error.message.slice(0, 1200) : String(error) }))
} finally { await browser.close() }
if (failed !== null) process.exit(1)
