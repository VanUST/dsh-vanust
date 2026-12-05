/*
 * T-LIVE panel exploration on the disposable 0.1.74 instance (127.0.0.1:3081).
 * The launch URL is read from the instance log and is never printed.
 */
import { readFileSync } from 'node:fs'
import playwright from '../../../.tools/node_modules/playwright-core/index.js'
const { chromium } = playwright

const LOG = '/tmp/dsh-panel-3081.log'
const url = readFileSync(LOG, 'utf8').match(/http:\/\/127\.0\.0\.1:3081\/\?token=[A-Za-z0-9_-]+/)?.[0]
if (url === undefined) throw new Error('no launch URL in the instance log')

const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))
await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(9000)
console.log('url', page.url().replace(/token=[^&]+/, 'token=<redacted>'))
console.log('title', await page.title())
const text = await page.evaluate(() => document.body.innerText)
console.log('--- TEXT (first 9000) ---')
console.log(text.slice(0, 9000))
const controls = await page.evaluate(() => [...document.querySelectorAll('button, a, [role="button"], [role="tab"], [role="menuitem"], select, input')].map((el) => ({
  tag: el.tagName, role: el.getAttribute('role'),
  name: (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 70),
})).filter((e) => e.name !== ''))
console.log('--- CONTROLS ---')
console.log(JSON.stringify(controls, null, 1).slice(0, 9000))
console.log('--- ERRORS ---')
console.log(errors.slice(0, 10).join('\n'))
await page.screenshot({ path: '/tmp/panel-explore.png', fullPage: false })
await browser.close()
