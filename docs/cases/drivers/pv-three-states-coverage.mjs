// One run, three states, two doors: what the PANEL shows from the current client.js and what the
// client-less reading says (state/views/coverage.json + the Analysis Record + the case library's
// run verdict). States: (1) the accepted run's output file is gone; (2) a criterion changed after
// the run, so the live coverage is lost; (3) the run has no build information.
//
// Oracle: docs/analysis/panel-owner-view.json R-1/R-2 capabilities; state/views/coverage.json
// and docs/analysis/panel-owner-view.json. Expected: (1) material unavailable, not proven;
// (2) unverified and the changed criterion not covered, not proven; (3) build unknown/not measured.
// The panel is the CURRENT client.js from plugins/project-state-panel, on a static stand with
// stubbed workspaceFiles responses; the live :3080 is never used.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { homedir, tmpdir } from 'node:os'
import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const OUT = process.env.CASE_ARTIFACTS !== undefined && process.env.CASE_ARTIFACTS !== '' ? process.env.CASE_ARTIFACTS : join(ROOT, '.tmp', 'pv-three-states')
const PANEL = join(ROOT, 'plugins', 'project-state-panel', 'client.js')
const REACT = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react', 'umd', 'react.development.js')
const REACT_DOM = join(ROOT, 'plugins', 'designmap', 'node_modules', 'react-dom', 'umd', 'react-dom.development.js')
const sha = (b) => createHash('sha256').update(b).digest('hex')
const results = []
const notes = []
const check = (name, pass, detail = '') => {
  results.push({ name, passed: pass === true, detail: String(detail).slice(0, 1000) })
  console.log(`${pass === true ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ' :: ' + String(detail).slice(0, 500)}`)
}
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const summarize = (observations = {}) => {
  const failed = results.filter((entry) => entry.passed !== true)
  const summary = {
    metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length },
    coveredCriterionIds: ['PV-AC-1', 'PV-AC-2', 'PV-AC-5'],
    notes: notes.join(' | '),
    observations,
    results: results.map(({ name, passed, detail }) => ({ name, pass: passed, detail })),
  }
  console.log(JSON.stringify({ failed: failed.map((entry) => entry.name), observations, results }, null, 2))
  if (process.env.CASE_SUMMARY !== undefined && process.env.CASE_SUMMARY !== '') {
    mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
    writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
  }
  return failed.length === 0 ? 0 : 1
}
mkdirSync(OUT, { recursive: true })
if (control !== '') { check(`negative-control:${control}`, false, 'asked to break its own assertion'); process.exit(summarize()) }

// ---------- the disposable copy: record, cases, projection ----------
const TEMP = mkdtempSync(join(tmpdir(), 'pv-three-states-'))
const INITIATIVE = 'state-proof'
const NOW = new Date().toISOString()
const HASH = 'a'.repeat(64)
const criteria = (id) => [{ id, text: 'Критерий ' + id }]
const requirement = (id, status, criterion) => ({ id, kind: 'FR', text: 'Требование ' + id, acceptance: ['Принять ' + id], capability: 'Владелец видит состояние ' + id, tier: 'must', status, criteria: criteria(criterion), source: { by: 'owner', quote: 'q', kind: 'document', specHash: HASH } })
const evidence = (runId, caseId, criterion, build = { kind: 'tree', hash: HASH }) => ({ runId, caseId, coveredCriterionIds: [criterion], exitCode: 0, finishedAt: NOW, ...(build === null ? {} : { build }) })
const trace = (rid, taskId, entry) => ({ requirementId: rid, processId: 'P-1', componentId: 'C-1', contractIds: [], dataIds: [], status: 'planned', tasks: [{ taskId, role: 'BACKEND', at: NOW, evidence: entry === null ? [] : [entry] }] })
const record = {
  schemaVersion: 1, id: INITIATIVE, rev: 1, status: 'ready', createdAt: NOW, updatedAt: NOW, updatedBy: 'agent',
  title: 'Три состояния доказательства', human: { what: 'Проверка', why: 'Проверка', status: 'в работе', fromYou: 'q' },
  requirements: [
    requirement('R1', 'proven', 'R1-AC-1'), requirement('R2', 'unverified', 'R2-AC-NEW'), requirement('R3', 'proven', 'R3-AC-1'), requirement('R4', 'unverified', 'R4-AC-1'),
  ],
  process: { current: [], target: [{ id: 'P-1', name: 'Процесс', actors: ['владелец'], steps: ['шаг'] }] },
  architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'Компонент', responsibility: 'делает', owner: 'plugins/analysis/', owns: [], dependsOn: [] }] },
  businessOutcome: { problem: 'Проблема', outcome: 'Результат' }, sizing: { class: 'L1' },
  trace: [
    trace('R1', 'task-1', evidence('run-1', 'case-1', 'R1-AC-1')),
    trace('R2', 'task-2', evidence('run-2', 'case-2', 'R2-AC-OLD', { kind: 'tree', hash: 'b'.repeat(64) })),
    trace('R3', 'task-3', evidence('run-3', 'case-3', 'R3-AC-1', null)),
  ],
  history: [], fingerprint: '', decisions: [], invariants: [], data: [], contracts: [], openQuestions: [], pendingImpacts: [], goalHistory: [], goalId: '', designRef: null,
}
mkdirSync(join(TEMP, 'docs/analysis'), { recursive: true })
writeFileSync(join(TEMP, 'docs/analysis', INITIATIVE + '.json'), JSON.stringify(record, null, 2))
const caseRecord = (id, reqId, runId, covered, build) => ({
  schemaVersion: 1, id, title: id, requirement: 'Состояние', kind: 'regression', status: 'verified', source: 'agent', automated: true,
  testPath: 'test.mjs', runCommand: 'node test.mjs', human: { what: 'w', why: 'w', status: 's', fromYou: 'q' }, steps: [], expected: 'e', tags: [],
  surfaceFiles: [{ path: 'product.txt', sha256: 'c'.repeat(64) }], linkedTaskId: 'task-' + reqId.slice(1), reqId: 'R-1', criterionId: covered,
  coveredCriterionIds: [covered], analysisRef: { initiative: INITIATIVE, requirementId: reqId }, authorRole: 'orchestrator', authorPreset: 'orchestrator', purpose: 'acceptance',
  testHash: sha('test'), lastVerified: { at: NOW, command: 'node test.mjs', exitCode: 0, runId, source: 'runner', runBy: { preset: 'reviewer', sessionId: 's', taskId: 'task-' + reqId.slice(1) }, cwd: TEMP },
  runs: [{ runId, mode: 'green', exitCode: 0, passed: true, at: NOW, runBy: { preset: 'reviewer', sessionId: 's', taskId: 'task-' + reqId.slice(1) }, coveredCriterionIds: [covered], ...(build === null ? {} : { build }) }],
  redFirst: { at: NOW, runId: 'red-' + runId, exitCode: 1, control: 'forced', command: 'node test.mjs', source: 'wrong-product', cwd: '/tmp/other', head: 'red' },
  failsWhen: 'f', trigger: 't', oracle: 'o', realism: 'r', realismReviewedBy: 'human', realismReviewedAt: NOW, provenance: 'runner', revision: 1,
})
mkdirSync(join(TEMP, 'docs/cases/runs/case-1/run-1'), { recursive: true })
mkdirSync(join(TEMP, 'docs/cases/runs/case-2/run-2'), { recursive: true })
mkdirSync(join(TEMP, 'docs/cases/runs/case-3/run-3'), { recursive: true })
writeFileSync(join(TEMP, 'docs/cases/case-1.json'), JSON.stringify(caseRecord('case-1', 'R1', 'run-1', 'R1-AC-1', { kind: 'tree', hash: HASH }), null, 2))
writeFileSync(join(TEMP, 'docs/cases/case-2.json'), JSON.stringify(caseRecord('case-2', 'R2', 'run-2', 'R2-AC-OLD', { kind: 'tree', hash: 'b'.repeat(64) }), null, 2))
writeFileSync(join(TEMP, 'docs/cases/case-3.json'), JSON.stringify(caseRecord('case-3', 'R3', 'run-3', 'R3-AC-1', null), null, 2))
// State 1: the accepted run's output file is GONE. The case record and the record's trace still
// carry the run; coverage.json is built from those records, not from the artifact.
// (case-1/run-1/run.json is deliberately not written.)
writeFileSync(join(TEMP, 'docs/cases/runs/case-2/run-2/run.json'), JSON.stringify({ runId: 'run-2', at: NOW, exitCode: 0, passed: true, runBy: { preset: 'reviewer', sessionId: 's', taskId: 'task-2' }, head: 'b', coveredCriterionIds: ['R2-AC-OLD'] }, null, 2))
writeFileSync(join(TEMP, 'docs/cases/runs/case-3/run-3/run.json'), JSON.stringify({ runId: 'run-3', at: NOW, exitCode: 0, passed: true, runBy: { preset: 'reviewer', sessionId: 's', taskId: 'task-3' }, head: 'c', coveredCriterionIds: ['R3-AC-1'], noBuild: true }, null, 2))
writeFileSync(join(TEMP, 'product.txt'), 'product\n')
writeFileSync(join(TEMP, 'test.mjs'), 'test\n')
// The projection is read from the real module on this copy, then written as state/views/coverage.json.
const { collectCoverage, coverageProjection } = await import(pathToFileURL(join(ROOT, 'plugins/project-state/lib/coverage.mjs')).href)
const collected = await collectCoverage(TEMP)
const projection = coverageProjection(collected, { generatedAt: NOW })
// PV-AC-2: the projection is complete for the other rows but has no row for R4, so the card
// must read "not measured" instead of showing an empty evidence block.
projection.rows = projection.rows.filter((row) => row.requirementId !== 'R4')
// Keep the projection self-consistent: R4 is not in `requirements` either, so the panel's
// completeness check passes and only R4's card has no row (the other three keep their evidence).
projection.requirements = projection.requirements.filter((requirement) => requirement.requirementId !== 'R4')
mkdirSync(join(TEMP, 'state/views'), { recursive: true })
writeFileSync(join(TEMP, 'state/views/coverage.json'), JSON.stringify(projection, null, 2))
cpSync(join(ROOT, 'state/views/index.json'), join(TEMP, 'state/views/index.json'))
for (const name of ['counters.json', 'plan.json', 'plan.md', 'docs.json']) {
  const source = join(ROOT, 'state/views', name)
  if (existsSync(source)) cpSync(source, join(TEMP, 'state/views', name))
}
const coverage = JSON.parse(readFileSync(join(TEMP, 'state/views/coverage.json'), 'utf8'))
const rowOf = (reqId) => coverage.rows.find((row) => row.requirementId === reqId) ?? null
notes.push(`coverage rows: ${coverage.rows.map((row) => row.requirementId + '=' + row.state + '/' + row.runState + '/' + row.fingerprint).join(', ')}`)

// ---------- the real client.js on a static stand ----------
const CHROME = (() => {
  const base = join(homedir(), '.cache', 'ms-playwright')
  if (existsSync(base)) {
    const dirs = readdirSync(base).filter((name) => name.startsWith('chromium_headless_shell-') || name.startsWith('chromium-')).sort().reverse()
    for (const dir of dirs) for (const path of [join(base, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'), join(base, dir, 'chrome-linux64', 'chrome'), join(base, dir, 'chrome-linux', 'chrome')]) if (existsSync(path)) return path
  }
  for (const path of ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']) if (existsSync(path)) return path
  return undefined
})()
const html = `<!doctype html><html><head><meta charset="utf-8"><title>three states stand</title><style>html,body,#root{height:100%;margin:0}</style></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script>
<script>window.__ModuleLoader__ = { load(spec) { window.__STATES_FACTORY__ = spec.factory } }</script>
<script src="/client.js"></script>
<script>
(function () {
  const remote = {
    workspaceFiles: {
      async read(sessionId, path) { const r = await fetch('/read?path=' + encodeURIComponent(path)); if (!r.ok) return { ok: false, error: { code: 'not_found' } }; const text = await r.text(); return { ok: true, value: { text, offset: 1, lines: text === '' ? 0 : text.split('\\n').length, eof: true } } },
      async list(sessionId, dir) { const r = await fetch('/list?dir=' + encodeURIComponent(dir)); if (!r.ok) return { ok: false, error: { code: 'not_found' } }; return { ok: true, value: { entries: await r.json(), truncated: false } } },
    },
    commands: { async execute() { return { ok: true, value: { result: { kind: 'success', text: '{"ok":true}' } } } } },
  }
  const factory = window.__STATES_FACTORY__
  const plugin = factory((id) => id === 'react' ? window.React : {})
  const captured = {}
  const ctx = { slots: { inject(name, fn) { const r = fn(); if (name === 'main') captured.page = r.component; return function () {} }, register(spec, component) { return { spec, component } } }, remote, layout: { selectPanel() {}, toggleSidebar() {} }, uiWorkspace: {}, logger: { warn() {}, info() {} } }
  plugin.apply(ctx)
  const sessionsById = { s1: { id: 's1', title: 'state-proof', retainedBy: { mainView: 1 } } }
  const workspaces = [{ id: 'w1', title: 'state-proof', sessionIds: ['s1'], updatedAt: '2026-12-06T12:00:00Z' }]
  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(captured.page, { remote, layout: ctx.layout, uiWorkspace: {}, useSessions: (s) => s({ byId: sessionsById }), useWorkspaces: (s) => s({ items: workspaces }) }))
})()
</script></body></html>`
const inside = (path) => {
  const full = normalize(join(TEMP, path))
  return full === normalize(TEMP) || full.startsWith(normalize(TEMP) + sep) ? full : null
}
const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  const send = (status, type, body) => { response.writeHead(status, { 'content-type': type }); response.end(body) }
  if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', html)
  if (url.pathname === '/react.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT))
  if (url.pathname === '/react-dom.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(REACT_DOM))
  if (url.pathname === '/client.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(PANEL))
  if (url.pathname === '/read') {
    const full = inside(String(url.searchParams.get('path') ?? ''))
    if (full === null || !existsSync(full) || !statSync(full).isFile()) return send(404, 'text/plain', 'not found')
    return send(200, 'text/plain; charset=utf-8', readFileSync(full))
  }
  if (url.pathname === '/list') {
    const full = inside(String(url.searchParams.get('dir') ?? ''))
    if (full === null || !existsSync(full)) return send(404, 'text/plain', 'not found')
    return send(200, 'application/json; charset=utf-8', JSON.stringify(readdirSync(full, { withFileTypes: true }).map((entry) => ({ name: entry.name, type: entry.isDirectory() ? 'directory' : 'file' }))))
  }
  return send(404, 'text/plain', 'not found')
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const url = `http://127.0.0.1:${server.address().port}/`

// ---------- one browser pass over the three requirements ----------
const playwright = (await import(new URL('../../../.tools/node_modules/playwright-core/index.js', import.meta.url).href)).default
const pageErrors = []
const observations = {}
let browser = null
try {
  if (CHROME === undefined) throw new Error('no Chromium binary found')
  browser = await playwright.chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  const context = await browser.newContext({ viewport: { width: 1499, height: 1126 } })
  const page = await context.newPage()
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.ps-reqrow', { timeout: 20000 })
  const rows = page.locator('.ps-reqrow')
  for (const [index, reqId] of ['R1', 'R2', 'R3', 'R4'].entries()) {
    await rows.nth(index).click()
    await page.waitForSelector('.ps-reqeditor', { timeout: 10000 })
    const card = page.locator('.ps-reqeditor')
    const text = (await card.innerText()).replace(/\n+/g, ' | ')
    const status = (await card.locator('.ps-status').first().innerText().catch(() => '')).trim()
    const evidence = (await card.locator('.ps-evidence-list').first().innerText().catch(() => '')).replace(/\n+/g, ' | ')
    const criteriaText = (await card.locator('.ps-criteria-edit').innerText().catch(() => '')).replace(/\n+/g, ' | ')
    observations[reqId] = { panelStatus: status, panelEvidence: evidence, panelCriteria: criteriaText, panelText: text.slice(0, 1200), coverage: rowOf(reqId), record: record.requirements.find((r) => r.id === reqId) }
    await page.screenshot({ path: join(OUT, 'state-' + reqId + '.png') })
    await page.locator('.ps-reqrow.sel').first().click().catch(() => {})
    await page.waitForTimeout(150)
  }
  // THE CASE LIBRARY'S READING OF THE SAME RUN: it is the door that knows the output file is gone.
  try {
    const { runVerdictOf } = await import(pathToFileURL(join(ROOT, 'plugins/test-cases/lib/acceptance.mjs')).href)
    observations.libraryVerdictRun1 = runVerdictOf(TEMP, { caseId: 'case-1', runId: 'run-1', taskId: 'task-1' })
  } catch (error) {
    observations.libraryVerdictRun1 = { error: String(error?.message ?? error) }
  }
  await context.close()
} catch (error) {
  check('driver completed', false, error?.message ?? String(error))
} finally {
  try { if (browser !== null) await browser.close(); server.close(); rmSync(TEMP, { recursive: true, force: true }) } catch { /* best effort */ }
}

const R1 = observations.R1 ?? {}
const R2 = observations.R2 ?? {}
const R3 = observations.R3 ?? {}
const R4 = observations.R4 ?? {}
const r1MaterialUnavailable = /material|недоступ|unavailable/i.test(R1.panelEvidence) || /material|недоступ|unavailable/i.test(R1.panelStatus)
check('state 1 (material gone): panel says material unavailable, not proven', r1MaterialUnavailable,
  `panel status ${JSON.stringify(R1.panelStatus)}, evidence ${JSON.stringify(R1.panelEvidence)}; coverage ${JSON.stringify(R1.coverage)}`)
check('state 2 (criterion changed): panel shows unverified and the changed criterion not covered',
  /unverified|не подтверждено/i.test(R2.panelStatus) && /not covered|не покрыт/i.test(R2.panelCriteria),
  `panel status ${JSON.stringify(R2.panelStatus)}, criteria ${JSON.stringify(R2.panelCriteria)}, coverage ${JSON.stringify(R2.coverage)}`)
check('state 3 (no build): panel shows unknown build, not an invented hash',
  /unknown|неизвест/i.test(R3.panelEvidence) && !/[0-9a-f]{12}/i.test(R3.panelEvidence.replace(/unknown —[^|]*/gi, '')),
  `panel evidence ${JSON.stringify(R3.panelEvidence)}; coverage ${JSON.stringify(R3.coverage)}`)
check('PV-AC-2 (projection has no row): the card says not measured, not empty evidence',
  /not measured/i.test(R4.panelText) && /no row/i.test(R4.panelText),
  `panel status ${JSON.stringify(R4.panelStatus)}, evidence ${JSON.stringify(R4.panelEvidence)}`)
check('no page errors in the browser', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))
process.exit(summarize(observations))
