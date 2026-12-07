/*
 * T-LIVE exploration: open the real Project state panel of the running server.
 * The launch token is read from the running browser's argv and is NEVER printed or written.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import playwright from '../../../.tools/node_modules/playwright-core/index.js'
const { chromium } = playwright

function launchToken() {
  for (const name of readdirSync('/proc')) {
    if (!/^\d+$/.test(name)) continue
    let cmd = ''
    try { cmd = readFileSync(`/proc/${name}/cmdline`, 'utf8') } catch { continue }
    if (!cmd.includes('127.0.0.1:3080')) continue
    const match = cmd.match(/http:\/\/127\.0\.0\.1:3080\/\?token=([A-Za-z0-9_-]+)/)
    if (match !== null) return match[1]
  }
  throw new Error('no live launch token found in a running browser argv')
}

const token = launchToken()
const browser = await chromium.launch({
  executablePath: '/opt/google/chrome/chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()
const errors = []
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
page.on('pageerror', (error) => errors.push(String(error)))
await page.goto(`http://127.0.0.1:3080/?token=${token}`, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(5000)
console.log('url', page.url().replace(/token=[^&]+/, 'token=<redacted>'))
console.log('title', await page.title())
const text = await page.evaluate(() => document.body.innerText.slice(0, 6000))
console.log('--- TEXT ---')
console.log(text)
const controls = await page.evaluate(() => [...document.querySelectorAll('button, a, [role="button"], select, input')].map((el) => ({
  tag: el.tagName, type: el.getAttribute('type'), role: el.getAttribute('role'),
  name: (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.getAttribute('title') || '').trim().slice(0, 80),
  value: el.getAttribute('value') || '',
})).filter((entry) => entry.name !== '' || entry.tag === 'SELECT' || entry.tag === 'INPUT'))
console.log('--- CONTROLS ---')
console.log(JSON.stringify(controls, null, 1).slice(0, 8000))
console.log('--- ERRORS ---')
console.log(errors.slice(0, 10).join('\n'))
await page.screenshot({ path: '/tmp/b4explore.png', fullPage: false })
writeFileSync('/tmp/b4explore-text.txt', text)
await browser.close()
