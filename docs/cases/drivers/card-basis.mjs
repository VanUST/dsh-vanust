// Requirement card: basis, visible build, case limit, stale-proof reason, no clipping, open path cost.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { homedir } from 'node:os'
import { dirname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const PANEL = process.env.PANEL ?? join(ROOT, 'plugins', 'project-state-panel', 'client.js')
const OUT = process.env.CASE_ARTIFACTS ?? process.env.OUT ?? join(ROOT, '.tmp', 'card-basis')
const REACT = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
mkdirSync(OUT, { recursive: true })
const sha = createHash('sha256').update(readFileSync(PANEL)).digest('hex')
const CHROME = (() => {
  const base = join(homedir(), '.cache', 'ms-playwright')
  if (existsSync(base)) {
    const dirs = readdirSync(base).filter((n) => n.startsWith('chromium_headless_shell-') || n.startsWith('chromium-')).sort().reverse()
    for (const dir of dirs) for (const p of [join(base, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'), join(base, dir, 'chrome-linux64', 'chrome'), join(base, dir, 'chrome-linux', 'chrome')]) if (existsSync(p)) return p
  }
  return undefined
})()
const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'card-basis-stand.html'), 'utf8')
const inside = (p) => { const f = normalize(join(ROOT, p)); return f === normalize(ROOT) || f.startsWith(normalize(ROOT) + sep) ? f : null }
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  const send = (s, t, b) => { res.writeHead(s, { 'content-type': t, 'cache-control': 'no-store' }); res.end(b) }
  if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', html)
  if (url.pathname === '/react.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT))
  if (url.pathname === '/react-dom.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT_DOM))
  if (url.pathname === '/client.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(PANEL))
  if (url.pathname === '/read') { const f = inside(String(url.searchParams.get('path') ?? '')); if (f === null || !existsSync(f) || !statSync(f).isFile()) return send(404, 'text/plain', 'not found'); return send(200, 'text/plain; charset=utf-8', readFileSync(f)) }
  if (url.pathname === '/list') { const f = inside(String(url.searchParams.get('dir') ?? '')); if (f === null || !existsSync(f)) return send(404, 'text/plain', 'not found'); return send(200, 'application/json; charset=utf-8', JSON.stringify(readdirSync(f, { withFileTypes: true }).map((e) => ({ name: e.name, type: e.isDirectory() ? 'directory' : 'file' })))) }
  return send(404, 'text/plain', 'not found')
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = 'http://127.0.0.1:' + server.address().port + '/'

const probe = () => {
  const card = document.querySelector('.ps-reqeditor')
  if (card === null) return { open: false }
  const main = document.querySelector('.ps-main')
  const mr = main.getBoundingClientRect()
  const cr = card.getBoundingClientRect()
  const text = (el) => (el === null ? '' : (el.textContent || '').trim())
  const section = (title) => {
    const h3 = [...card.querySelectorAll('h3')].find((el) => text(el) === title)
    return h3 === null || h3 === undefined ? null : h3.closest('section')
  }
  const basis = section('Basis')
  const evidence = section('Evidence')
  const dl = (root, label) => {
    if (root === null) return null
    const dts = [...root.querySelectorAll('dt')]
    const dt = dts.find((el) => text(el) === label)
    if (dt === null || dt === undefined) return null
    const dd = dt.nextElementSibling
    return { value: dd === null ? '' : text(dd), inFold: dt.closest('details') !== null }
  }
  return {
    open: true,
    basis: { document: dl(basis, 'Document'), section: dl(basis, 'Section'), by: dl(basis, 'Stated by'), quote: text(basis === null ? null : basis.querySelector('blockquote')) },
    build: dl(evidence, 'Build'),
    fingerprint: dl(evidence, 'Fingerprint'),
    lastRun: dl(evidence, 'Last run'),
    runState: dl(evidence, 'Run state'),
    caseLimit: { case: dl(evidence, 'Case'), trigger: dl(evidence, 'Trigger'), notCovered: dl(evidence, 'Not covered') },
    staleReason: text(card.querySelector('.ps-whyunverified')) || null,
    foldedOpen: [...card.querySelectorAll('details')].map((d) => d.open),
    clip: { cardScroll: card.scrollWidth, cardClient: card.clientWidth, cardRight: Math.round(cr.right), mainRight: Math.round(mr.right), overflowsMain: cr.right > mr.right + 0.5 },
  }
}

const playwright = (await import(new URL('file://' + join(ROOT, '.tools/node_modules/playwright-core/index.js')).href)).default
const report = { panelSha: sha, runs: [], consoleErrors: [], pageErrors: [] }
const check = (name, pass, detail) => { console.log((pass === true ? 'PASS ' : 'FAIL ') + name + ' :: ' + detail); report.runs.push({ name, pass: pass === true, detail }) }
const browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
try {
  for (const variant of ['real', 'unverified']) {
    const context = await browser.newContext({ viewport: { width: 1437, height: 1084 } })
    const page = await context.newPage()
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) report.consoleErrors.push(m.text().slice(0, 160)) })
    page.on('pageerror', (e) => report.pageErrors.push(String(e).slice(0, 160)))
    if (variant === 'real') {
      // The row names a run; its build must come from that run, not from the record's newest
      // entry. The fixture adds the row's run with a distinctive build `aaaa…`.
      await page.route('**/read?*', async (route) => {
        const url = new URL(route.request().url())
        const path = url.searchParams.get('path') ?? ''
        if (!path.endsWith('docs/analysis/panel-owner-view.json')) return route.continue()
        const response = await route.fetch()
        let patched = await response.text()
        try {
          const parsed = JSON.parse(patched)
          for (const trace of parsed.trace || []) {
            if (String(trace.requirementId) !== 'R-3') continue
            for (const task of trace.tasks || []) {
              const list = Array.isArray(task.evidence) ? task.evidence : []
              if (!list.some((e) => e.runId === 'mxelwu79-ywrw0-1')) {
                list.push({ runId: 'mxelwu79-ywrw0-1', caseId: 'plan-angliyskaya-obolochka-tekst-zapisi-na-yazyke-zapisi', exitCode: 0, finishedAt: '2026-12-09T10:00:00.000Z', build: { kind: 'tree', hash: 'a'.repeat(64) }, coveredCriterionIds: ['PX-AC-1', 'PX-AC-3'] })
              }
              task.evidence = list
            }
          }
          patched = JSON.stringify(parsed)
        } catch (error) {}
        await route.fulfill({ status: 200, contentType: 'application/json', body: patched })
      })
    }
    if (variant === 'unverified') {
      await page.route('**/read?*', async (route) => {
        const url = new URL(route.request().url())
        const path = url.searchParams.get('path') ?? ''
        if (!path.endsWith('docs/analysis/panel-owner-view.json')) return route.continue()
        const response = await route.fetch()
        let patched = await response.text()
        try {
          const parsed = JSON.parse(patched)
          const r3 = (parsed.requirements || []).find((r) => r.id === 'R-3')
          if (r3 !== undefined) r3.status = 'unverified'
          // The newest recorded run no longer covers PX-AC-2: this is the state the tester saw -
          // a criterion moved after the accepted run, so the requirement reads unverified.
          for (const trace of parsed.trace || []) {
            if (String(trace.requirementId) !== 'R-3') continue
            for (const task of trace.tasks || []) {
              const entries = (task.evidence || []).slice().sort((a, b) => String(b.finishedAt ?? '').localeCompare(String(a.finishedAt ?? '')))
              if (entries.length > 0) entries[0].coveredCriterionIds = ['PX-AC-1', 'PX-AC-3']
            }
          }
          patched = JSON.stringify(parsed)
        } catch (error) {}
        await route.fulfill({ status: 200, contentType: 'application/json', body: patched })
      })
    }
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.ps-reqrow', { timeout: 40000 })
    await page.waitForTimeout(800)
    const row = page.locator('.ps-reqrow').filter({ hasText: 'Владелец правит требование и работает с планом' }).first()
    const readsBefore = await page.evaluate(() => ({ analysis: window.__PROBE__.reads.filter((r) => r.path.includes('docs/analysis')).length, case: window.__PROBE__.reads.filter((r) => r.path.includes('docs/cases')).length }))
    const t0 = Date.now()
    await row.click()
    await page.waitForSelector('.ps-reqeditor .ps-basis', { timeout: 10000 }).catch(() => {})
    const openMs = Date.now() - t0
    await page.waitForSelector('.ps-reqeditor', { timeout: 10000 })
    await page.waitForTimeout(900)
    const readsAfter = await page.evaluate(() => ({ analysis: window.__PROBE__.reads.filter((r) => r.path.includes('docs/analysis')).length, case: window.__PROBE__.reads.filter((r) => r.path.includes('docs/cases')).length }))
    const m = await page.evaluate(probe)
    report[variant] = { readsBefore, readsAfter, openMs, ...m }
    await page.screenshot({ path: join(OUT, variant + '-card.png') })
    if (variant === 'real') {
      check('basis: document and section are shown', m.basis.document?.value === 'docs/OWNER-BRIEF.md' && String(m.basis.section?.value).includes('Подписи панели') && m.basis.by?.value === 'the owner', JSON.stringify(m.basis))
      check('Build comes from the run the row names, not the record newest entry', m.build !== null && m.build.inFold === false && String(m.build.value).includes('aaaaaaaaaaaa') && !String(m.build.value).includes('77f49c93'), JSON.stringify({ build: m.build, fingerprint: m.fingerprint, foldedOpen: m.foldedOpen }))
      check('fingerprint is shown as a fingerprint, not as the build', m.fingerprint !== null && m.fingerprint.value !== m.build.value, JSON.stringify({ build: m.build?.value, fingerprint: m.fingerprint?.value }))
      check('case limit comes from the case file', String(m.caseLimit.notCovered?.value).length > 30 && String(m.caseLimit.trigger?.value).length > 20, JSON.stringify({ notCovered: String(m.caseLimit.notCovered?.value).slice(0, 80), trigger: String(m.caseLimit.trigger?.value).slice(0, 60) }))
      check('card is not clipped', m.clip.cardScroll === m.clip.cardClient && m.clip.overflowsMain === false, JSON.stringify(m.clip))
      check('opening the card does not re-read the analysis record', readsAfter.analysis === readsBefore.analysis, 'analysis reads before/after: ' + readsBefore.analysis + '/' + readsAfter.analysis + '; case reads: ' + readsAfter.case)
      // second open: the case record is cached, so nothing is read again
      await page.locator('.ps-reqeditor button', { hasText: 'Collapse' }).first().click()
      await page.waitForTimeout(200)
      await row.click()
      await page.waitForTimeout(900)
      const readsSecond = await page.evaluate(() => ({ case: window.__PROBE__.reads.filter((r) => r.path.includes('docs/cases')).length }))
      check('second open reads the case file no again', readsSecond.case === readsAfter.case, 'case reads: ' + readsAfter.case + ' -> ' + readsSecond.case)
      // PLAN MODE: the same card opened from the Plan screen; the case limit must read here too.
      await page.locator('#ps-tab-plan').click()
      await page.waitForSelector('.ps-navitem', { timeout: 20000 })
      await page.locator('.ps-navitem').filter({ hasText: 'panel-owner-view' }).first().click()
      await page.waitForTimeout(600)
      await page.locator('.ps-reqrow').filter({ hasText: 'R-1' }).first().click()
      await page.waitForSelector('.ps-reqeditor', { timeout: 10000 })
      await page.waitForTimeout(1500)
      const planBasis = await page.evaluate(() => { const el = document.querySelector('.ps-reqeditor .ps-basis'); return el === null ? null : el.innerText.replace(/\n/g, ' | ') })
      const planLimit = await page.evaluate(() => { const el = document.querySelector('.ps-reqeditor .ps-caselimit'); return el === null ? null : el.innerText.replace(/\n/g, ' | ') })
      const planClip = await page.evaluate(() => { const card = document.querySelector('.ps-reqeditor'); const main = document.querySelector('.ps-planbody') ?? document.querySelector('.ps-main'); if (card === null || main === null) return null; const cr = card.getBoundingClientRect(); const mr = main.getBoundingClientRect(); return { scroll: card.scrollWidth, client: card.clientWidth, right: Math.round(cr.right), mainRight: Math.round(mr.right), overflows: cr.right > mr.right + 0.5 } })
      console.log('PLAN_BASIS ' + JSON.stringify(planBasis))
      console.log('PLAN_LIMIT ' + JSON.stringify(planLimit))

      check('Plan: the card shows the basis', planBasis !== null && /OWNER-BRIEF/.test(planBasis), String(planBasis))
      check('Plan: the card is not clipped', planClip !== null && planClip.scroll === planClip.client && planClip.overflows === false, JSON.stringify(planClip))
      check('Plan: the limit block carries case data, not a read error', planLimit !== null && /Not covered/.test(planLimit) && !/could not be read/.test(planLimit), String(planLimit))
    } else {
      check('unverified with an old accepted run shows the reason beside it', m.staleReason !== null && /does not cover/.test(m.staleReason) && /PX-AC-2/.test(m.staleReason), String(m.staleReason))
      check('the card still shows the old run and its state', m.lastRun?.value === 'mxelwu79-ywrw0-1' && m.runState?.value === 'passing', JSON.stringify({ lastRun: m.lastRun, runState: m.runState }))
    }
    await context.close()
  }
  // UNREADABLE COVERAGE: the projection cannot be read; the card must not invent a verdict.
  const offContext = await browser.newContext({ viewport: { width: 1437, height: 1084 } })
  const offPage = await offContext.newPage()
  offPage.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) report.consoleErrors.push(m.text().slice(0, 160)) })
  offPage.on('pageerror', (e) => report.pageErrors.push(String(e).slice(0, 160)))
  await offPage.route('**/read?*', async (route) => {
    const url = new URL(route.request().url())
    const path = url.searchParams.get('path') ?? ''
    if (path.endsWith('state/views/coverage.json')) return route.fulfill({ status: 500, contentType: 'text/plain', body: 'coverage unavailable' })
    if (path.endsWith('docs/analysis/panel-owner-view.json')) {
      const response = await route.fetch()
      let patched = await response.text()
      try {
        const parsed = JSON.parse(patched)
        const r3 = (parsed.requirements || []).find((r) => r.id === 'R-3')
        if (r3 !== undefined) r3.status = 'unverified'
        patched = JSON.stringify(parsed)
      } catch (error) {}
      return route.fulfill({ status: 200, contentType: 'application/json', body: patched })
    }
    return route.continue()
  })
  await offPage.goto(base, { waitUntil: 'domcontentloaded' })
  await offPage.waitForSelector('.ps-reqrow', { timeout: 40000 })
  await offPage.waitForTimeout(800)
  const offRow = offPage.locator('.ps-reqrow').filter({ hasText: 'Владелец правит требование и работает с планом' }).first()
  await offRow.click()
  await offPage.waitForSelector('.ps-reqeditor', { timeout: 10000 })
  await offPage.waitForTimeout(900)
  const off = await offPage.evaluate(() => {
    const card = document.querySelector('.ps-reqeditor')
    const main = document.querySelector('.ps-main')
    const ev = [...card.querySelectorAll('h3')].find((el) => (el.textContent || '').trim() === 'Evidence')
    const section = ev === null ? null : ev.closest('section')
    const cr = card.getBoundingClientRect()
    const mr = main.getBoundingClientRect()
    return {
      reason: card.querySelector('.ps-whyunverified') === null ? null : card.querySelector('.ps-whyunverified').textContent.trim(),
      measured: section === null ? null : ((section.textContent || '').includes('Not measured') ? (section.textContent || '').match(/Not measured[^.]*\./)?.[0] ?? 'Not measured' : null),
      clip: { scroll: card.scrollWidth, client: card.clientWidth, right: Math.round(cr.right), mainRight: Math.round(mr.right), overflows: cr.right > mr.right + 0.5 },
    }
  })
  report.coverageOff = off
  await offPage.screenshot({ path: join(OUT, 'coverage-unreadable.png') })
  check('unreadable coverage: no "does not cover" reason', off.reason === null, String(off.reason))
  check('unreadable coverage: the card says only that it is not measured', off.measured !== null && /Not measured/.test(off.measured), String(off.measured))
  check('unreadable coverage: card is not clipped', off.clip.scroll === off.clip.client && off.clip.overflows === false, JSON.stringify(off.clip))
  await offContext.close()
} finally {
  await browser.close()
  server.close()
}
writeFileSync(join(OUT, 'card.json'), JSON.stringify(report, null, 2))
console.log('PANEL ' + sha + ' console ' + JSON.stringify(report.consoleErrors) + ' page ' + JSON.stringify(report.pageErrors))
const failed = report.runs.filter((entry) => entry.pass !== true)
const summary = { metrics: { checks: report.runs.length, pass: report.runs.length - failed.length, fail: failed.length }, coveredCriterionIds: ['BASIS-1', 'BUILD-1', 'LIMIT-1', 'UNVERIFIED-1', 'PLAN-1'], artifacts: [] }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
