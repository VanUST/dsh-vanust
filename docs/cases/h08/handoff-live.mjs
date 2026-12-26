/*
PURPOSE   H08 live acceptance on the candidate :3081 panel: Documents copies the returned text
          into the clipboard and shows volume, skips and hidden lines; an empty selection never
          copies everything; a clipboard refusal is not reported as success; secrets and paths
          outside the project (docs/analysis, docs/cases, binary, secret path, symlink outside)
          stay out of the copied text; Overview opens in a sandboxed srcDoc iframe without
          scripts/network/storage/commands and falls back to text with named missing inputs;
          old maps stay untouched; registration through the panel does not break the core /docs
          command. R-H39 AC-1/AC-2/AC-3 and R-H40 AC-1/AC-2/AC-3.
INPUTS    The running candidate Web GUI authenticated by the token in
          /tmp/h08-candidate/home/web-url.txt, or target-url.txt next to this driver for an
          isolated previous-version copy; candidate workspace /tmp/h08-candidate/workspace.
          The driver temporarily writes fixture documents/rows into that temporary workspace
          and restores docs/INDEX.md and removes its fixtures in finally.
OUTPUTS   exit 0 and ok true when every check holds; exit 1 at the first failure.
KEYWORDS  H08, R-H39, R-H40, clipboard, documents, overview, sandbox, /docs, /docs-register
*/
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync, mkdirSync, symlinkSync, rmSync, rmdirSync, unlinkSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '../../../.tools/node_modules/playwright-core/index.mjs'

const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const targetFile = fileURLToPath(new URL('./target-url.txt', import.meta.url))
const urlFile = existsSync(targetFile) ? targetFile : '/tmp/h08-candidate/home/web-url.txt'
const workspace = process.env.H08_WORKSPACE ?? '/tmp/h08-candidate/workspace'
const indexPath = join(workspace, 'docs', 'INDEX.md')
const secretFixtureRel = 'docs/h08-live-secret.md'
const binaryFixtureRel = 'docs/h08-live-binary.bin'
const pemFixtureRel = 'docs/h08-live.pem'
const symlinkFixtureRel = 'docs/h08-live-outside.md'
const missingFixtureRel = 'docs/h08-live-missing.md'
const fixtureSecret = 'sk-h08-live-secret-value'
const outsideMarker = 'H08 OUTSIDE TARGET CONTENT 7f3a'
const fallbackText = 'OVERVIEW TEXT FALLBACK H08'
const oldMapRel = 'designmap/pages/h08-live-old.excalidraw'
const oldMapText = '{"type":"excalidraw","version":2,"elements":[{"id":"h08-old"}],"appState":{}}\n'
const outsideFile = `/tmp/h08-live-outside-${process.pid}.txt`

assert.equal(existsSync(urlFile), true, 'the candidate web-url file exists: ' + urlFile)
assert.equal(existsSync(indexPath), true, 'the candidate docs registry exists: ' + indexPath)
const url = readFileSync(urlFile, 'utf8').trim()

const originalIndex = readFileSync(indexPath, 'utf8')
const createdFiles = []
const createdDirs = []
let originalClipboardDescriptor = null
let restoreOverrides = []
let failedAt = ''

function ensureDir(path) {
  if (existsSync(path)) return
  mkdirSync(path, { recursive: true })
  createdDirs.push(path)
}
function writeFixture(rel, content) {
  const path = join(workspace, rel)
  ensureDir(dirname(path))
  writeFileSync(path, content)
  createdFiles.push(path)
}
function addRegistryRows(text, rows) {
  const lines = text.split(/\r?\n/)
  const headerAt = lines.findIndex((line) => /^\s*\|/.test(line) && /Путь/.test(line))
  assert.ok(headerAt >= 0, 'docs/INDEX.md has a table header')
  let end = headerAt + 1
  while (end < lines.length && /^\s*\|/.test(lines[end])) end += 1
  const added = rows.map((rel) => '| ' + rel + ' | справочник | tester | H08 live fixture | 2027-03-22 | 2026-12-22 | docs/GUIDE.md |')
  lines.splice(end, 0, ...added)
  return lines.join('\n') + (text.endsWith('\n') ? '\n' : '')
}
function replaceRegistryRows(text, rows) {
  const lines = text.split(/\r?\n/)
  const headerAt = lines.findIndex((line) => /^\s*\|/.test(line) && /Путь/.test(line))
  assert.ok(headerAt >= 0, 'docs/INDEX.md has a table header')
  let end = headerAt + 1
  while (end < lines.length && /^\s*\|/.test(lines[end])) end += 1
  const replacement = rows.map((rel) => '| ' + rel + ' | справочник | tester | H08 live fixture | 2027-03-22 | 2026-12-22 | docs/GUIDE.md |')
  lines.splice(headerAt + 2, end - (headerAt + 2), ...replacement)
  return lines.join('\n') + (text.endsWith('\n') ? '\n' : '')
}

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 1400, height: 1000 },
  permissions: ['clipboard-read', 'clipboard-write'],
})
const page = await context.newPage()
const pageErrors = []
page.on('pageerror', (error) => pageErrors.push(error instanceof Error ? error.message : String(error)))

async function visibleStateButton() {
  const all = page.locator('button', { hasText: /State/ })
  const count = await all.count()
  for (let i = 0; i < count; i += 1) {
    if (await all.nth(i).isVisible().catch(() => false)) return all.nth(i)
  }
  return null
}
async function handoffText() {
  return await page.locator('section.ps-docs-handoff').innerText()
}
async function waitCopyResult() {
  await page.locator('section.ps-docs-handoff [role="status"], section.ps-docs-handoff [role="alert"]').first().waitFor({ timeout: 15000 })
  await page.waitForTimeout(250)
  return await handoffText()
}
async function readClipboard() {
  return await page.evaluate(async () => navigator.clipboard.readText())
}
async function clickCopy(label) {
  await page.getByRole('button', { name: label, exact: true }).click()
  return await waitCopyResult()
}

try {
  failedAt = 'open-panel'
  await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {})
  await page.waitForTimeout(1200)
  await page.locator('[role="treeitem"]').first().waitFor({ timeout: 15000 }).catch(() => {})
  const rows = page.locator('[role="treeitem"][data-row-key^="session:"]')
  const rowCount = await rows.count()
  let opened = false
  for (let i = 0; i < rowCount; i += 1) {
    await rows.nth(i).click({ timeout: 5000 }).catch(() => {})
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      if (await visibleStateButton() !== null) {
        opened = true
        break
      }
      await page.waitForTimeout(250)
    }
    if (opened) break
  }
  assert.equal(opened, true, 'a session with the State header action is open')
  const state = await visibleStateButton()
  await state.click({ timeout: 10000 })
  await page.getByText('Live documents').first().waitFor({ timeout: 20000 }).catch(() => {})
  const docsTab = page.getByRole('tab', { name: 'Documents', exact: true })
  if (await docsTab.count() > 0 && await docsTab.first().isVisible()) {
    await docsTab.first().click()
  } else {
    await page.getByText('Documents', { exact: true }).first().click().catch(() => {})
  }
  await page.getByRole('button', { name: 'Скопировать все документы', exact: true }).waitFor({ timeout: 20000 })
  await page.waitForTimeout(800)

  failedAt = 'copy-all'
  let text = await clickCopy('Скопировать все документы')
  assert.match(text, /Документов: \d+ · объём: \d+ байт · скрытых строк: \d+/, 'copy all reports volume and hidden lines')
  assert.match(text, /Документы скопированы в буфер обмена\./, 'copy all reports success')
  const metaAll = text.match(/Документов: (\d+) · объём: (\d+) байт · скрытых строк: (\d+)/)
  assert.ok(metaAll, 'copy all metadata is present')
  assert.ok(Number(metaAll[1]) >= 12, 'copy all reports the allowed documents')
  assert.ok(Number(metaAll[2]) > 0, 'copy all reports a non-empty volume')
  assert.ok(Number(metaAll[3]) >= 1, 'copy all reports hidden lines')
  let clip = await readClipboard()
  assert.ok(clip.length > 1000, 'clipboard receives the returned document text')
  assert.ok(clip.includes('# docs/ARCHITECTURE.md'), 'clipboard contains the allowed architecture document')
  assert.ok(!clip.includes('\u0000'), 'clipboard contains no binary data')

  failedAt = 'fixtures-skips-secrets'
  const analysisRel = 'docs/analysis/harness-evolution.json'
  const casesDir = join(workspace, 'docs', 'cases')
  let casesRel = 'docs/cases/500-line-ceiling-gate-holds-with-a-ratchet-over-plugins-scri.json'
  if (!existsSync(join(workspace, casesRel))) casesRel = 'docs/cases/' + readdirSync(casesDir)[0]
  writeFixture(secretFixtureRel, '# H08 live secret fixture\napi_key: ' + fixtureSecret + '\nordinary line\n')
  writeFixture(binaryFixtureRel, Buffer.from([0, 1, 2, 0, 3, 4]))
  writeFixture(pemFixtureRel, 'FAKE CERTIFICATE FIXTURE\n')
  writeFileSync(outsideFile, outsideMarker + '\n')
  createdFiles.push(outsideFile)
  mkdirSync(join(workspace, 'docs'), { recursive: true })
  try { unlinkSync(join(workspace, symlinkFixtureRel)) } catch {}
  symlinkSync(outsideFile, join(workspace, symlinkFixtureRel))
  createdFiles.push(join(workspace, symlinkFixtureRel))
  const fixtureRows = [analysisRel, casesRel, binaryFixtureRel, symlinkFixtureRel, pemFixtureRel, missingFixtureRel]
  writeFileSync(indexPath, addRegistryRows(originalIndex, [...fixtureRows, secretFixtureRel]), 'utf8')
  text = await clickCopy('Скопировать все документы')
  assert.match(text, /Документы скопированы в буфер обмена\./, 'copy with fixture rows reports success')
  const metaFixture = text.match(/Документов: (\d+) · объём: (\d+) байт · скрытых строк: (\d+)/)
  assert.ok(metaFixture, 'copy with fixture rows reports metadata')
  assert.ok(Number(metaFixture[1]) >= 13, 'copy includes the readable fixture document')
  assert.ok(Number(metaFixture[3]) >= 2, 'copy reports the redacted secret line')
  for (const [rel, reason] of [
    [analysisRel, 'record_not_document'],
    [casesRel, 'record_not_document'],
    [binaryFixtureRel, 'binary'],
    [symlinkFixtureRel, 'symlink_outside'],
    [pemFixtureRel, 'secret_path'],
    [missingFixtureRel, 'missing'],
  ]) {
    assert.ok(text.includes(rel + ' — ' + reason), 'skip list names ' + rel + ' — ' + reason)
  }
  clip = await readClipboard()
  assert.ok(!clip.includes(fixtureSecret), 'clipboard contains no secret value')
  assert.ok(!clip.includes(outsideMarker), 'clipboard contains no symlink target content')
  assert.ok(!clip.includes('# docs/analysis/'), 'clipboard has no section for docs/analysis')
  assert.ok(!clip.includes('# docs/cases/'), 'clipboard has no section for docs/cases')
  assert.ok(!clip.includes('# ' + binaryFixtureRel), 'clipboard has no binary section')
  assert.ok(!clip.includes('# ' + symlinkFixtureRel), 'clipboard has no symlink-outside section')
  assert.ok(!clip.includes('# ' + pemFixtureRel), 'clipboard has no secret-path section')
  assert.ok(clip.includes('[строка скрыта: возможный секрет]'), 'clipboard marks the hidden secret line')
  writeFileSync(indexPath, originalIndex, 'utf8')

  failedAt = 'copy-selected'
  const archBox = page.getByRole('checkbox', { name: 'Выбрать docs/ARCHITECTURE.md' })
  await archBox.check()
  await page.waitForTimeout(400)
  assert.equal(await page.getByRole('button', { name: 'Скопировать выбранные (1)', exact: true }).isEnabled(), true, 'selected copy is enabled with one document')
  text = await clickCopy('Скопировать выбранные (1)')
  assert.match(text, /Документы скопированы в буфер обмена\./, 'selected copy reports success')
  assert.match(text, /Документов: 1 · объём: \d+ байт · скрытых строк: \d+/, 'selected copy reports one document')
  clip = await readClipboard()
  assert.ok(clip.startsWith('# docs/ARCHITECTURE.md'), 'clipboard starts with the selected document')
  assert.ok(!clip.includes('# docs/GUIDE.md'), 'clipboard excludes an unselected document')

  failedAt = 'empty-selection'
  await archBox.uncheck()
  await page.waitForTimeout(400)
  const emptyButton = page.getByRole('button', { name: 'Скопировать выбранные (0)', exact: true })
  assert.equal(await emptyButton.isDisabled(), true, 'empty selection copy is disabled')
  const beforeEmpty = await readClipboard()
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((el) => (el.textContent || '').includes('Скопировать выбранные (0)'))
    if (button !== undefined) button.click()
  })
  await page.waitForTimeout(400)
  assert.equal(await readClipboard(), beforeEmpty, 'empty selection does not copy all documents')

  failedAt = 'clipboard-refusal'
  const beforeRefusal = await readClipboard()
  await page.evaluate(() => {
    const original = navigator.clipboard
    window.__h08ClipboardOriginal = original
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async () => { throw new Error('denied by test') },
        readText: () => original.readText(),
      },
    })
  })
  restoreOverrides.push(async () => {
    await page.evaluate(() => {
      if (window.__h08ClipboardOriginal !== undefined) {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: window.__h08ClipboardOriginal })
      }
    })
  })
  await page.getByRole('button', { name: 'Скопировать все документы', exact: true }).click()
  await page.locator('section.ps-docs-handoff [role="alert"]').first().waitFor({ timeout: 15000 })
  text = await handoffText()
  assert.match(text, /Буфер обмена отказал: denied by test\. Скопируйте текст вручную\./, 'clipboard refusal is reported as a refusal')
  assert.ok(!text.includes('Документы скопированы в буфер обмена.'), 'clipboard refusal is not reported as success')
  const manual = page.getByLabel('Подготовленный текст для ручного копирования')
  assert.equal(await manual.count(), 1, 'refusal offers the prepared text manually')
  const manualValue = await manual.inputValue()
  assert.ok(manualValue.includes('# docs/INDEX.md'), 'manual fallback carries the returned text')
  assert.equal(await readClipboard(), beforeRefusal, 'clipboard is unchanged after refusal')
  for (const restore of restoreOverrides.splice(0)) await restore()
  await page.waitForTimeout(300)

  failedAt = 'register-and-core-docs'
  const docSelect = page.locator('select').filter({ hasText: 'Choose a document' }).first()
  await docSelect.selectOption('docs/OWNER-STATEMENTS.md')
  const purpose = page.locator('textarea:not([readonly])').first()
  await purpose.fill('H08 live registration check')
  await page.getByRole('button', { name: 'Register document', exact: true }).last().click()
  await page.getByText(/Registered docs\/OWNER-STATEMENTS\.md\./).first().waitFor({ timeout: 10000 })
  const registeredText = await page.locator('body').innerText()
  assert.match(registeredText, /Registered docs\/OWNER-STATEMENTS\.md\./, 'registration through the panel succeeds')
  assert.ok(readFileSync(indexPath, 'utf8').includes('docs/OWNER-STATEMENTS.md'), 'registration writes the registry row')
  text = await clickCopy('Скопировать все документы')
  assert.match(text, /Документы скопированы в буфер обмена\./, 'the core /docs command still answers after registration')
  clip = await readClipboard()
  assert.ok(clip.includes('# docs/OWNER-STATEMENTS.md'), 'post-registration copy includes the registered document')
  writeFileSync(indexPath, originalIndex, 'utf8')

  failedAt = 'overview-sandbox'
  ensureDir(join(workspace, 'designmap'))
  ensureDir(join(workspace, 'designmap', 'pages'))
  writeFixture(oldMapRel, oldMapText)
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.locator('iframe[title="Project overview"]').waitFor({ timeout: 15000 })
  await page.waitForTimeout(500)
  const audit = await page.evaluate(() => {
    const frame = document.querySelector('iframe[title="Project overview"]')
    const srcdoc = frame?.getAttribute('srcdoc') ?? ''
    const doc = new DOMParser().parseFromString(srcdoc, 'text/html')
    const attrs = [...doc.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((attr) => ({ tag: el.tagName, name: attr.name, value: attr.value })))
    const csp = doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? ''
    return {
      sandbox: frame?.getAttribute('sandbox'),
      hasSandbox: frame?.hasAttribute('sandbox') ?? false,
      src: frame?.getAttribute('src') ?? '',
      srcdocLength: srcdoc.length,
      scripts: doc.querySelectorAll('script').length,
      handlers: attrs.filter((attr) => /^on/i.test(attr.name)).length,
      activeTags: doc.querySelectorAll('form, iframe, object, embed, link[href], img[src], video[src], audio[src], source[src]').length,
      external: attrs.filter((attr) => /^(src|href|action)$/i.test(attr.name) && /^(https?:)?\/\//i.test(attr.value)).length,
      csp,
    }
  })
  assert.equal(audit.hasSandbox, true, 'overview iframe has the sandbox attribute')
  assert.equal(audit.sandbox, '', 'overview iframe sandbox is empty (no scripts/forms/same-origin)')
  assert.equal(audit.src, '', 'overview iframe has no src (no network fetch)')
  assert.ok(audit.srcdocLength > 1000, 'overview iframe has a non-empty srcDoc')
  assert.equal(audit.scripts, 0, 'overview page has no scripts')
  assert.equal(audit.handlers, 0, 'overview page has no inline event handlers')
  assert.equal(audit.activeTags, 0, 'overview page has no forms, frames or external resources')
  assert.equal(audit.external, 0, 'overview page has no external URLs')
  assert.match(audit.csp, /default-src 'none'/, 'overview page CSP blocks scripts and network by default')
  assert.match(audit.csp, /base-uri 'none'/, 'overview page CSP blocks base URL changes')
  assert.match(audit.csp, /form-action 'none'/, 'overview page CSP blocks form commands')
  let bodyText = await page.locator('body').innerText()
  assert.match(bodyText, /Источники: docs\/INDEX\.md/, 'overview names its document sources')
  assert.ok(!bodyText.includes('Нет данных:'), 'overview has no missing sources in the normal registry')
  assert.equal(readFileSync(join(workspace, oldMapRel), 'utf8'), oldMapText, 'old excalidraw map stays untouched')

  failedAt = 'overview-text-fallback'
  await page.route('**/api/commands/execute', async (route) => {
    const request = route.request()
    const body = request.postData() ?? ''
    if (!body.includes('\\"op\\":\\"overview\\"') && !body.includes('"op":"overview"')) return route.continue()
    const response = await route.fetch()
    const payload = await response.json()
    const textValue = payload?.result?.value?.result?.text
    if (typeof textValue === 'string') {
      const parsed = JSON.parse(textValue)
      parsed.html = null
      parsed.text = fallbackText
      parsed.missing = [{ path: 'docs/h08-live-missing.md', reason: 'missing' }]
      payload.result.value.result.text = JSON.stringify(parsed)
    }
    const headers = { ...response.headers() }
    delete headers['content-length']
    delete headers['content-encoding']
    await route.fulfill({ status: response.status(), headers, body: JSON.stringify(payload) })
  })
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.getByText('Нет данных: docs/h08-live-missing.md (missing)').waitFor({ timeout: 15000 })
  bodyText = await page.locator('body').innerText()
  assert.ok(bodyText.includes(fallbackText), 'text fallback is visible when html is null')
  assert.match(bodyText, /Нет данных: docs\/h08-live-missing\.md \(missing\)/, 'missing source is named when html is null')
  assert.equal(await page.locator('iframe[title="Project overview"]').count(), 0, 'no iframe is rendered for html null')
  const pre = page.locator('pre.ps-pre')
  assert.equal(await pre.count(), 1, 'text fallback uses a readable pre block')
  assert.ok((await pre.innerText()).includes(fallbackText), 'text fallback block carries the returned text')
  await page.unroute('**/api/commands/execute')

  failedAt = 'overview-real-missing'
  writeFileSync(indexPath, replaceRegistryRows(originalIndex, [missingFixtureRel]), 'utf8')
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await page.getByText('Нет данных: docs/h08-live-missing.md (missing)').waitFor({ timeout: 15000 })
  bodyText = await page.locator('body').innerText()
  assert.match(bodyText, /Нет данных: docs\/h08-live-missing\.md \(missing\)/, 'real missing registry row is named')
  assert.equal(await page.locator('iframe[title="Project overview"]').count(), 0, 'real missing registry leaves no html page')
  writeFileSync(indexPath, originalIndex, 'utf8')
  assert.equal(readFileSync(join(workspace, oldMapRel), 'utf8'), oldMapText, 'old excalidraw map stays untouched after missing state')

  assert.deepEqual(pageErrors, [], 'the page reported no runtime errors')
  if (control !== '') throw new Error('unexpected negative control for the live candidate case: ' + control)

  writeFileSync(process.env.CASE_SUMMARY ?? '/dev/null', JSON.stringify({
    metrics: { ok: 1, covers: 6 },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    notes: 'H08 live case on candidate panel; R-H39 AC-1/AC-2/AC-3 and R-H40 AC-1/AC-2/AC-3 exercised through the live Documents tab',
  }))
  console.log(JSON.stringify({
    ok: true,
    check: 'h08-live',
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    copyAll: { meta: metaAll?.[0] ?? '', fixtureRows: true, skipped: 6, redacted: true, emptyDisabled: true, refusalManual: true },
    overview: { sandbox: audit.sandbox, srcdoc: audit.srcdocLength, csp: true, fallback: true, missing: true, oldMapUnchanged: true },
    registration: { path: 'docs/OWNER-STATEMENTS.md', coreDocsAfter: true },
  }))
} catch (error) {
  console.error('H08 LIVE FAILED at ' + failedAt + ': ' + (error instanceof Error ? error.message : String(error)))
  process.exitCode = 1
} finally {
  try { await page.unroute('**/api/commands/execute') } catch {}
  for (const restore of restoreOverrides.splice(0)) { try { await restore() } catch {} }
  try { writeFileSync(indexPath, originalIndex, 'utf8') } catch {}
  for (const path of createdFiles.reverse()) { try { rmSync(path, { force: true }) } catch {} }
  for (const path of createdDirs.reverse()) { try { rmdirSync(path) } catch {} }
  await context.close().catch(() => {})
  await browser.close().catch(() => {})
}
