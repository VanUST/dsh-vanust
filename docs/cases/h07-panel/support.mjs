/* Shared navigation for the independent H07 panel cases. */
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const targetUrlFile = fileURLToPath(new URL('./target-url.txt', import.meta.url))
const targetWorkspaceFile = fileURLToPath(new URL('./target-workspace.txt', import.meta.url))
export const workspaceDir = existsSync(targetWorkspaceFile) ? readFileSync(targetWorkspaceFile, 'utf8').trim() : null

export function urlOf() {
  const home = process.env.DSH_HOME ?? '/home/iustimov/.npm/dsh'
  const file = existsSync(targetUrlFile) ? targetUrlFile : join(home, 'web-url.txt')
  return readFileSync(file, 'utf8').trim()
}

export async function visibleStateButton(page) {
  const all = page.locator('button', { hasText: /State/ })
  for (let index = 0; index < await all.count(); index += 1) {
    if (await all.nth(index).isVisible().catch(() => false)) return all.nth(index)
  }
  return null
}

export async function openPanel(page, url) {
  await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(1200)
  await page.locator('[role="treeitem"]').first().waitFor({ timeout: 15000 }).catch(() => {})
  const rows = page.locator('[role="treeitem"][data-row-key^="session:"]').filter({ hasNotText: /^New Session/ })
  let opened = false
  for (let index = 0; index < await rows.count(); index += 1) {
    await rows.nth(index).click({ timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(800)
    const deadline = Date.now() + 12000
    while (Date.now() < deadline) {
      if (await visibleStateButton(page) !== null) { opened = true; break }
      await page.waitForTimeout(300)
    }
    if (opened) break
  }
  if (!opened) throw new Error('no session with State header action')
  await (await visibleStateButton(page)).click({ timeout: 10000 })
  await page.getByText(/plan order/i).first().waitFor({ timeout: 25000 })
}

export async function rail(page) {
  return await page.evaluate(() => {
    const drawer = document.querySelector('#ps-rail aside.ps-drawer')
    const box = drawer?.getBoundingClientRect()
    return box ? { x: box.x, width: box.width, viewport: window.innerWidth, text: (drawer.innerText || '').slice(0, 4000) } : null
  })
}
