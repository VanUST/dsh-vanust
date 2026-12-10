// Manual control (MC-1..MC-4) in the real panel: forms, accept, delete, no blocking.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const KIT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const ROOT = mkdtempSync(join(tmpdir(), 'mc-real-'))
cpSync(join(KIT, 'state'), join(ROOT, 'state'), { recursive: true })
cpSync(join(KIT, 'docs', 'analysis'), join(ROOT, 'docs', 'analysis'), { recursive: true })
cpSync(join(KIT, 'docs', 'cases'), join(ROOT, 'docs', 'cases'), { recursive: true })
cpSync(join(KIT, 'docs', 'OWNER-BRIEF.md'), join(ROOT, 'docs', 'OWNER-BRIEF.md'))
const PANEL = process.env.PANEL ?? join(KIT, 'plugins', 'project-state-panel', 'client.js')
const OUT = process.env.CASE_ARTIFACTS ?? process.env.OUT ?? join(KIT, '.tmp', 'mc-real')
const REACT = join(KIT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(KIT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
mkdirSync(OUT, { recursive: true })
const sha = createHash('sha256').update(readFileSync(PANEL)).digest('hex')
const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'mc-real-stand.html'), 'utf8')
let analysisHandler = null
let testCasesHandler = null
try {
  const analysis = await import(join(KIT, 'plugins', 'analysis', 'analysis.mjs'))
  analysis.apply({ commands: { register(spec) { analysisHandler = spec.handler } }, tools: { register() {}, guard() {} }, systemPrompt: { getSectionOrder() { return [] }, section() { return () => {} } }, on() {}, get() { return undefined }, provide() {}, effect() {} })
} catch {}
try {
  const testCases = await import(join(KIT, 'plugins', 'test-cases', 'test-cases.mjs'))
  testCases.apply({ commands: { register(spec) { testCasesHandler = spec.handler } }, tools: { register(tool) { return () => {} }, guard() {} }, systemPrompt: { getSectionOrder() { return [] }, section() { return () => {} } }, on() {}, get() { return undefined }, provide() {}, effect() {} })
} catch {}
const commandBody = (req) => new Promise((resolve) => { let data = ''; req.on('data', (chunk) => { data += chunk }); req.on('end', () => resolve(data)) })
const inside = (p) => { const f = normalize(join(ROOT, p)); return f === normalize(ROOT) || f.startsWith(normalize(ROOT) + sep) ? f : null }
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  const send = (s, t, b) => { res.writeHead(s, { 'content-type': t, 'cache-control': 'no-store' }); res.end(b) }
  if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', html)
  if (url.pathname === '/react.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT))
  if (url.pathname === '/react-dom.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT_DOM))
  if (url.pathname === '/client.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(PANEL))
  if (url.pathname === '/read') { const f = inside(String(url.searchParams.get('path') ?? '')); if (f === null || !existsSync(f) || !statSync(f).isFile()) return send(404, 'text/plain', 'not found'); return send(200, 'text/plain; charset=utf-8', readFileSync(f)) }
  if (url.pathname === '/list') { const f = inside(String(url.searchParams.get('dir') ?? '')); if (f === null || !existsSync(f)) return send(404, 'text/plain', 'not found'); return send(200, 'application/json; charset=utf-8', JSON.stringify(readdirSync(f, { withFileTypes: true }).map((e) => ({ name: e.name, type: e.isDirectory() ? 'directory' : 'file' })))) }
  if (url.pathname === '/command') {
    const body = await commandBody(req)
    const isAnalysis = body.startsWith('/analysis ')
    const handler = isAnalysis ? analysisHandler : testCasesHandler
    if (typeof handler !== 'function') return send(500, 'application/json', JSON.stringify({ ok: false, error: { code: 'handler_missing' } }))
    let outcome
    try {
      outcome = await handler({ rawInput: body.slice(isAnalysis ? '/analysis '.length : '/test-cases '.length), agent: { session: { header: { cwd: ROOT, id: 'mc-stand' } } } })
    } catch (error) {
      outcome = { kind: 'error', text: String(error?.message ?? error) }
    }
    return send(200, 'application/json', JSON.stringify({ ok: true, value: { result: outcome } }))
  }
  return send(404, 'text/plain', 'not found')
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = 'http://127.0.0.1:' + server.address().port + '/'
const CHROME = (() => { const b = join(homedir(), '.cache', 'ms-playwright'); if (existsSync(b)) { const d = readdirSync(b).filter((n) => n.startsWith('chromium_headless_shell-') || n.startsWith('chromium-')).sort().reverse(); for (const dir of d) for (const p of [join(b, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'), join(b, dir, 'chrome-linux64', 'chrome'), join(b, dir, 'chrome-linux', 'chrome')]) if (existsSync(p)) return p } return undefined })()
const probe = () => {
  const rows = [...document.querySelectorAll('.ps-reqrow')]
  const overlays = [...document.querySelectorAll('.ps-root *')].filter((el) => { const cs = getComputedStyle(el); if (!['fixed', 'absolute'].includes(cs.position)) return false; const b = el.getBoundingClientRect(); return b.width * b.height > innerWidth * innerHeight * 0.3 })
  return {
    rows: rows.length,
    firstRowTop: rows.length === 0 ? null : Math.round(rows[0].getBoundingClientRect().top),
    overlays: overlays.length,
    formOpen: document.querySelector('.ps-form') !== null,
    acceptList: document.querySelectorAll('.ps-runs li').length,
    tables: document.querySelectorAll('.ps-table').length,
    doc: { scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth },
  }
}
const playwright = (await import(new URL('file://' + join(KIT, '.tools/node_modules/playwright-core/index.js')).href)).default
const out = { panelSha: sha, checks: [], steps: {}, consoleErrors: [], pageErrors: [] }
const check = (name, pass, detail) => { console.log((pass === true ? 'PASS ' : 'FAIL ') + name + ' :: ' + detail); out.checks.push({ name, pass: pass === true, detail }) }
const browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  const context = await browser.newContext({ viewport: { width: 1437, height: 1084 } })
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) out.consoleErrors.push(m.text().slice(0, 160)) })
  page.on('pageerror', (e) => out.pageErrors.push(String(e).slice(0, 160)))
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.ps-reqrow', { timeout: 40000 })
  await page.waitForTimeout(900)
  const before = await page.evaluate(probe)
  const service = () => page.evaluate(() => window.__PROBE__.service ?? [])
  // MC-1: create a requirement
  await page.locator('button', { hasText: 'New requirement' }).first().click()
  await page.waitForTimeout(200)
  const formState = await page.evaluate(probe)
  await page.locator('.ps-form input[placeholder="R-3"]').fill('R-9')
  await page.locator('.ps-form textarea').first().fill('Требование, заведённое владельцем из панели')
  await page.locator('.ps-form textarea').nth(1).fill('первый критерий\nвторой критерий')
  await page.locator('.ps-form input[placeholder="docs/OWNER-BRIEF.md"]').fill('docs/OWNER-BRIEF.md')
  await page.locator('.ps-form input[placeholder="the section it came from"]').fill('## Проба')
  await page.locator('.ps-form button', { hasText: 'Create' }).first().click()
  await page.waitForTimeout(900)
  const afterCreate = await service()
  await page.screenshot({ path: join(OUT, 'mc1-created.png') })
  const createdRow = page.locator('.ps-reqrow').filter({ hasText: 'Требование, заведённое владельцем из панели' }).first()
  if (await createdRow.count() > 0) {
    await createdRow.click()
    await page.waitForSelector('.ps-reqeditor', { timeout: 10000 })
    await page.locator('.ps-reqeditor textarea').first().fill('Требование, изменённое владельцем из панели')
    await page.locator('.ps-reqeditor button', { hasText: 'Save' }).first().click()
    await page.waitForTimeout(900)
  }
  const afterEdit = await service()
  // MC-3: initiative form
  await page.locator('button', { hasText: 'New initiative' }).first().click()
  await page.waitForTimeout(200)
  await page.locator('.ps-form input[placeholder="lowercase-name"]').fill('owner-probe')
  await page.locator('.ps-form input[placeholder="R-3"]').fill('R-1')
  await page.locator('.ps-form textarea').first().fill('Первое требование новой инициативы')
  await page.locator('.ps-form button', { hasText: 'Create' }).first().click()
  await page.waitForTimeout(900)
  const afterInitiative = await service()
  // MC-4: open the card, accept + delete
  await page.locator('.ps-reqrow').filter({ hasText: 'Владелец правит требование и работает с планом' }).first().click()
  await page.waitForSelector('.ps-reqeditor .ps-accept', { timeout: 15000 })
  await page.waitForTimeout(800)
  const cardState = await page.evaluate(probe)
  await page.screenshot({ path: join(OUT, 'mc4-card.png') })
  const acceptButton = page.locator('.ps-accept button', { hasText: 'Accept run' }).first()
  const acceptEnabled = await acceptButton.isEnabled()
  if (acceptEnabled) { await acceptButton.click(); await page.waitForTimeout(900) }
  const afterAccept = await service()
  // MC-4 decision: deferred with a date and reason, then rejected.
  const openCard = async () => { if (await page.locator('.ps-reqeditor').count() === 0) { const row = page.locator('.ps-reqrow').filter({ hasText: 'Владелец правит требование и работает с планом' }).first(); if (await row.count() > 0) { await row.click(); await page.waitForSelector('.ps-reqeditor', { timeout: 10000 }); await page.waitForTimeout(300) } } }
  await openCard()
  const closeBox = page.locator('.ps-acceptclose').first()
  await closeBox.locator('select').selectOption('deferred')
  await closeBox.locator('input[type="date"]').fill('2027-01-01')
  await closeBox.locator('input[placeholder="why the requirement is closed"]').fill('владелец откладывает требование до января')
  await closeBox.locator('button', { hasText: 'Defer' }).first().click()
  await page.waitForTimeout(900)
  const afterDefer = await service()
  await openCard()
  const closeBox2 = page.locator('.ps-acceptclose').first()
  await closeBox2.locator('select').selectOption('rejected')
  await closeBox2.locator('input[placeholder="why the requirement is closed"]').fill('владелец отклоняет требование')
  await closeBox2.locator('button', { hasText: 'Reject' }).first().click()
  await page.waitForTimeout(900)
  const afterReject = await service()
  // MC-2: save the case first; the second pass deletes it.
  const editCase = page.locator('button', { hasText: 'Edit case' }).first()
  if (await editCase.count() > 0) {
    await editCase.click()
    await page.waitForTimeout(300)
    const saveCase = page.locator('.ps-form button', { hasText: 'Save case' }).first()
    if (await saveCase.count() > 0) { await saveCase.click(); await page.waitForTimeout(900) }
  }
  const afterCase = await service()
  await openCard()
  await page.waitForTimeout(500)
  await openCard()
  // debug removed
  if (false) console.log('CASEDEBUG', JSON.stringify({ editor: await page.locator('.ps-reqeditor').count(), edit: await page.locator('button', { hasText: 'Edit case' }).count(), del: await page.locator('button', { hasText: 'Delete case' }).count(), caseLimit: await page.locator('.ps-caselimit').count(), text: await page.locator('.ps-reqeditor').innerText().catch(() => '') }))
  const editCaseAgain = page.locator('button', { hasText: 'Edit case' }).first()
  if (await editCaseAgain.count() > 0) { await editCaseAgain.click(); await page.waitForTimeout(400) }
  const deleteCaseAgain = page.locator('button', { hasText: 'Delete case' }).first()
  if (await deleteCaseAgain.count() > 0) {
    await deleteCaseAgain.click()
    await page.waitForTimeout(500)
    const reasonField = page.locator('input[placeholder="reason"]')
    if (await reasonField.count() === 0) {
      out.caseDeleteBlocked = 'the case delete confirmation has no reason field; Delete sends remove without expectedRevision'
    } else {
      await reasonField.fill('кейс устарел и удаляется')
      await page.locator('button', { hasText: 'Mark deprecated' }).first().click()
      await page.waitForTimeout(900)
      await page.locator('button', { hasText: 'Remove case' }).first().click()
      await page.waitForTimeout(900)
    }
  }
  const afterCaseDelete = await service()
  // MC-1 delete: confirmation with a reason, then the retire write.
  const r3row = page.locator('.ps-reqrow').filter({ hasText: 'Владелец правит требование и работает с планом' }).first()
  if (await r3row.count() > 0 && await page.locator('.ps-reqeditor').count() === 0) { await r3row.click(); await page.waitForSelector('.ps-reqeditor', { timeout: 10000 }); await page.waitForTimeout(300) }
  await page.locator('.ps-reqeditor button', { hasText: 'Delete requirement' }).first().click()
  await page.waitForTimeout(250)
  const confirmVisible = await page.locator('.ps-confirm').count()
  if (confirmVisible > 0) {
    await page.locator('.ps-confirm input[placeholder="reason"]').fill('владелец удалил требование')
    await page.locator('.ps-confirm button', { hasText: 'Delete' }).first().click()
    await page.waitForTimeout(900)
  }
  const afterDelete = await service()
  await page.evaluate(() => window.scrollTo(0, 0)); await page.locator('.ps-reqeditor button', { hasText: 'Collapse' }).first().click().catch(() => {}); await page.waitForTimeout(300); const after = await page.evaluate(probe)
  await page.screenshot({ path: join(OUT, 'mc2-case.png') })
  out.steps = { before, formState, cardState, after }
  out.service = { afterCreate, afterEdit, afterInitiative, afterAccept, afterDefer, afterReject, afterDelete, afterCase, afterCaseDelete }
  const analysis = (list) => list.filter((entry) => entry.name === 'analysis')
  check('MC-1 create sends an upsert with the new requirement', analysis(afterCreate).some((entry) => entry.op === 'upsert' && entry.requirements !== null), JSON.stringify(analysis(afterCreate)))
  check('MC-1 edit sends an upsert with changed requirements', analysis(afterEdit).some((entry) => entry.op === 'upsert' && entry.requirements !== null), JSON.stringify(analysis(afterEdit).slice(-1)))
  check('MC-3 initiative sends upsert with expectedRev 0', analysis(afterInitiative).some((entry) => entry.op === 'upsert' && entry.expectedRev === 0 && entry.initiative === 'owner-probe'), JSON.stringify(analysis(afterInitiative).slice(-2)))
  check('MC-4 the card lists runs and offers Accept', cardState.acceptList >= 1 && acceptEnabled === true, JSON.stringify({ runs: cardState.acceptList, acceptEnabled }))
  check('MC-4 Accept run sends the accept op with the run id', analysis(afterAccept).some((entry) => entry.op === 'upsert' && Number(entry.proofRuns ?? 0) > 0), JSON.stringify(analysis(afterAccept).slice(-2)))
  check('MC-4 deferred sends a decision with reason and date', analysis(afterDefer).some((entry) => entry.op === 'decision' && entry.status === 'deferred' && String(entry.expiresAt ?? '') !== ''), JSON.stringify(analysis(afterDefer).slice(-1)))
  check('MC-4 rejected sends a decision with reason', analysis(afterReject).some((entry) => entry.op === 'decision' && entry.status === 'rejected'), JSON.stringify(analysis(afterReject).slice(-1)))
  check('MC-1 delete asks for a reason first and sends the retire upsert', confirmVisible === 1 && analysis(afterDelete).some((entry) => entry.op === 'requirement.remove'), JSON.stringify({ confirmVisible, last: analysis(afterDelete).slice(-1) }))
  check('MC-2 case save and delete reach the case library', afterCase.some((entry) => entry.name === 'test-cases' && entry.op === 'update') && afterCaseDelete.some((entry) => entry.name === 'test-cases' && entry.op === 'remove'), JSON.stringify({ update: afterCase.filter((e) => e.name === 'test-cases'), afterDelete: afterCaseDelete.filter((e) => e.name === 'test-cases') }))
  check('no overlay and no layout shift while the forms work', before.overlays === 0 && after.overlays === 0 && before.firstRowTop === after.firstRowTop && after.doc.scroll === after.doc.client, JSON.stringify({ before: before.firstRowTop, after: after.firstRowTop, overlays: after.overlays, doc: after.doc }))
} finally { await browser.close(); server.close() }
writeFileSync(join(OUT, 'manual.json'), JSON.stringify(out, null, 2))
console.log('PANEL ' + sha + ' console ' + JSON.stringify(out.consoleErrors) + ' page ' + JSON.stringify(out.pageErrors))
const failedChecks = out.checks.filter((c) => c.pass !== true)
const summary = { metrics: { checks: out.checks.length, pass: out.checks.length - failedChecks.length, fail: failedChecks.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failedChecks.length === 0 ? 0 : 1)
