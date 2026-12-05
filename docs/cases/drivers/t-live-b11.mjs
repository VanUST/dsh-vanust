/*
 * B11 / REQ-015 acceptance: the coverage matrix of the state panel.
 *
 * THE STAND (no harness). A Node process runs the measured tree's state core
 * (plugins/project-state/lib/core.mjs) over a temporary copy of state/docs/cases, serves the
 * generated projections and the real panel client to a browser, and exposes the one command the
 * page uses: `/state {"op":"regenerate"}` calls the real service.regenerateViews({skipIfFresh:true}).
 * The real page registers in the main slot via window.__ModuleLoader__.load -> factory(require)
 * -> apply(ctx); the adapter implements exactly the Remote forms the page calls:
 * workspaceFiles.read(sessionId, path, {offset, limit}, signal) -> {ok, value:{text, offset,
 * lines, eof}}, workspaceFiles.list(sessionId, dir, signal) -> {ok, value:{entries:[{name,type}]}},
 * commands.execute(sessionId, command, args) -> the command result. The page runs on the real
 * React 18 UMD and the real client.js bytes; no panel byte is edited.
 *
 * ONE RUN MEASURES ALL FOUR CRITERIA of REQ-015 (state/req/REQ-015.md:12), each as its own line:
 * C01 every (initiative, requirementId) pair has a matrix row, including a requirement without a
 * mirror; a requirement whose only cases are deprecated/superseded is still uncovered and both
 * cases stay visible as history. C02 a unique old direct link and a normal mirror link bind to
 * the exact analysis pair; a second mirror of the same pair is not ambiguous; no-link, unknown
 * and ambiguous cases are in the unresolved section with separate reasons and are not counted in
 * any requirement row. C03 lastVerified is an old success and runs[-1] a measured refusal: the
 * last ID is shown and the accepted evidence separately; a saved build wins over files; a tree
 * fingerprint is sha256(JSON.stringify({testHash, surfaceFiles: sorted})) from runs[-1] only
 * (incomplete -> unknown, never the case-level fallback); control and wrong-product are distinct;
 * a pre-run refusal is absent from the saved snapshot; analysis/case bytes are unchanged by the
 * read and the regenerate (except the new input). C04 Refresh views calls the real regenerate,
 * the new case appears without a reload, the journal bytes are unchanged; a missing or truncated
 * coverage.json reads as unavailable, never as zero cases. Waits are state-based, no timer.
 *
 * SETUP (outside the workspace): wrong product = git worktree at d83fa9be, this driver copied to
 * docs/cases/drivers/ with the same bytes, `.tools/node_modules` link, commit ONLY the driver
 * (parent d83fa9be), marker .b11-stand.json {"sourceCommit":"d83fa9be…","wrongProduct":true};
 * stand deps: npm install --prefix /tmp/b11-stand react@18.3.1 react-dom@18.3.1. 3080 untouched.
 * Run: cd <tree> && node docs/cases/drivers/t-live-b11.mjs
 * CASE_NEGATIVE_CONTROL=b11-matrix-missing forces the matrix checks to fail on purpose.
 */
import { readFileSync, writeFileSync, existsSync, rmSync, mkdtempSync, cpSync, readdirSync, statSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, normalize, sep } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'node:http'
import { execFileSync } from 'node:child_process'

const CWD = process.cwd()
const STAND = process.env.B11_STAND ?? '/tmp/b11-stand'
const NEGATIVE_CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''
const CRITERIA = ['REQ-015-C01', 'REQ-015-C02', 'REQ-015-C03', 'REQ-015-C04']
const results = []
const check = (name, passed, detail = '') => {
  results.push({ name, passed: Boolean(passed), detail: String(detail).slice(0, 700) })
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ` :: ${String(detail).slice(0, 320)}`}`)
}
const sha = (path) => { try { return createHash('sha256').update(readFileSync(path)).digest('hex') } catch { return null } }
const shaText = (text) => createHash('sha256').update(text).digest('hex')
const json = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return null } }
const versionOf = (dir) => json(join(dir, 'package.json'))?.version ?? null
const archMember = (tgz, member) => { try { return execFileSync('tar', ['-xOzf', tgz, member], { encoding: 'buffer', stdio: ['ignore', 'pipe', 'ignore'] }) } catch { return null } }

const panelDir = join(CWD, 'plugins/project-state-panel')
const coreDir = join(CWD, 'plugins/project-state')
const panelVersion = versionOf(panelDir)
const coreVersion = versionOf(coreDir)
const treePanelSha = sha(join(panelDir, 'client.js'))
const treeCoreSha = sha(join(coreDir, 'lib/core.mjs'))
const panelArchive = archMember(join(CWD, 'plugins', `cc-dsh-project-state-panel-${panelVersion}.tgz`), 'package/client.js')
const coreArchive = archMember(join(CWD, 'plugins', `cc-dsh-project-state-${coreVersion}.tgz`), 'package/lib/core.mjs')
const archivePanelSha = panelArchive === null ? null : createHash('sha256').update(panelArchive).digest('hex')
const archiveCoreSha = coreArchive === null ? null : createHash('sha256').update(coreArchive).digest('hex')
// THE EXECUTED AND SERVED BYTES COME FROM THE ARCHIVES. The core module is imported from the
// unpacked project-state archive and the browser is served the client from the unpacked panel
// archive; both files are then compared with the tree bytes. The tree copies are only the
// expected side of that comparison.
const ARCH = mkdtempSync(join(tmpdir(), 'b11-archives-'))
const unpack = (tgz, name) => {
  const dir = join(ARCH, name)
  mkdirSync(dir, { recursive: true })
  execFileSync('tar', ['-xzf', tgz, '-C', dir], { stdio: ['ignore', 'ignore', 'ignore'] })
  return dir
}
let archiveError = null
let archiveCoreFile = null
let archivePanelFile = null
try {
  archiveCoreFile = join(unpack(join(CWD, 'plugins', `cc-dsh-project-state-${coreVersion}.tgz`), 'core'), 'package/lib/core.mjs')
  archivePanelFile = join(unpack(join(CWD, 'plugins', `cc-dsh-project-state-panel-${panelVersion}.tgz`), 'panel'), 'package/client.js')
} catch (error) {
  archiveError = error.message
}
const fingerprints = {
  sourceCommit: json(join(CWD, '.b11-stand.json'))?.sourceCommit ?? null,
  panel: { version: panelVersion, tree: treePanelSha, archive: archivePanelSha, archivePath: `plugins/cc-dsh-project-state-panel-${panelVersion}.tgz`, loaded: archivePanelFile === null ? null : sha(archivePanelFile) },
  core: { version: coreVersion, tree: treeCoreSha, archive: archiveCoreSha, archivePath: `plugins/cc-dsh-project-state-${coreVersion}.tgz`, loaded: archiveCoreFile === null ? null : sha(archiveCoreFile) },
  git: { head: null, parent: null, paths: [] },
}
console.log('FINGERPRINTS-ARCHIVE ' + JSON.stringify(fingerprints))

// ---------- the temporary tree the measured core works on ----------
const TEMP = mkdtempSync(join(tmpdir(), 'b11-stand-tree-'))
cpSync(join(CWD, 'state'), join(TEMP, 'state'), { recursive: true })
cpSync(join(CWD, 'docs'), join(TEMP, 'docs'), { recursive: true })

// ---------- fixtures: requirements, mirrors and cases for every condition ----------
const fixtureRequirement = { id: 'B11-NOCASE', kind: 'FR', text: 'A requirement with no active case must be visible as uncovered.', acceptance: ['the row is present and reads uncovered'], status: 'planned', capability: 'The owner can see which requirements have no active case.' }
const duplicateRequirement = { id: 'W-1', kind: 'FR', text: 'The same analysis requirement id in another record is a different pair.', acceptance: ['two pairs share the id W-1'], status: 'planned', capability: 'The owner sees both pairs separately.' }
const initPath = join(TEMP, 'docs/analysis/init-wave3.json')
const initRecord = json(initPath)
if (initRecord !== null && Array.isArray(initRecord.requirements) && !initRecord.requirements.some((row) => row.id === fixtureRequirement.id)) {
  initRecord.requirements.push(fixtureRequirement)
  writeFileSync(initPath, JSON.stringify(initRecord, null, 2) + '\n')
}
const duplicateRecord = JSON.parse(JSON.stringify(initRecord ?? { schemaVersion: 1, id: 'b11-dup', status: 'ready', title: 'B11 fixture: the same requirement id in another record', requirements: [], trace: [] }))
duplicateRecord.id = 'b11-dup'
duplicateRecord.title = 'B11 fixture: the same requirement id in another record'
duplicateRecord.requirements = [duplicateRequirement]
duplicateRecord.trace = []
duplicateRecord.history = []
writeFileSync(join(TEMP, 'docs/analysis/b11-dup.json'), JSON.stringify(duplicateRecord, null, 2) + '\n')
// Mirrors: REQ-008 init-wave3/W-1 and REQ-900 a SECOND mirror of the same pair (not ambiguous);
// REQ-009 init-wave3/W-2; REQ-901 b11-dup/W-1 (the other pair of the id W-1).
const writeMirror = (id, initiative, requirementId, title) => writeFileSync(join(TEMP, 'state/req', `${id}.md`), `---\nid: ${id}\nkind: req\ntitle: "${title}"\nstatus: proposed\nrevision: 1\nanalysisRef:\n  initiative: ${initiative}\n  requirementId: ${requirementId}\ncriteria: ["${title}"]\n---\n\n${title}\n`)
writeMirror('REQ-008', 'init-wave3', 'W-1', 'B11 fixture: mirror of init-wave3/W-1')
writeMirror('REQ-900', 'init-wave3', 'W-1', 'B11 fixture: second mirror of init-wave3/W-1 (same pair)')
writeMirror('REQ-009', 'init-wave3', 'W-2', 'B11 fixture: mirror of init-wave3/W-2')
writeMirror('REQ-901', 'b11-dup', 'W-1', 'B11 fixture: mirror of b11-dup/W-1')

const baseCase = json(join(CWD, 'docs/cases/stroka-zadachi-neset-klass-tyazhest-i-classby-v-proektsii.json'))
const bare = { status: 'unverified', runs: [], lastVerified: undefined, redFirst: undefined, testHash: undefined, surfaceFiles: [] }
const writeCase = (id, patch) => {
  if (baseCase === null) return
  const fixture = { ...baseCase, ...patch, id, title: patch.title ?? `B11 fixture: ${id}` }
  delete fixture.history
  writeFileSync(join(TEMP, 'docs/cases', id + '.json'), JSON.stringify(fixture, null, 2) + '\n')
}
writeCase('b11-no-link', { ...bare, reqId: undefined, title: 'B11 fixture: a case without a requirement link' })
writeCase('b11-unknown-link', { ...bare, reqId: 'B11-UNKNOWN', title: 'B11 fixture: a case with an unknown requirement link' })
writeCase('b11-ambiguous-link', { ...bare, reqId: 'W-1', title: 'B11 fixture: a case whose old direct link is ambiguous' })
writeCase('b11-unique-old', { ...bare, reqId: 'W-2', title: 'B11 fixture: a unique old direct link' })
writeCase('b11-unique-mirror', { ...bare, reqId: 'REQ-009', title: 'B11 fixture: a normal mirror link' })
writeCase('b11-second-mirror', { ...bare, reqId: 'REQ-900', title: 'B11 fixture: a case linked through the second mirror of the same pair' })
writeCase('b11-deprecated', { ...bare, reqId: 'B11-NOCASE', status: 'deprecated', title: 'B11 fixture: a deprecated case of the no-case requirement' })
writeCase('b11-superseded', { ...bare, reqId: 'B11-NOCASE', status: 'superseded', title: 'B11 fixture: a superseded case of the no-case requirement' })
const runText = '1111111111111111111111111111111111111111111111111111111111111111'
const treeSurfaces = [{ path: 'b.json', sha256: '2'.repeat(64) }, { path: 'a.json', sha256: '1'.repeat(64) }]
const caseTreeSurfaces = [{ path: 'case.json', sha256: '9'.repeat(64) }]
const expectedTreeHash = shaText(JSON.stringify({ testHash: runText, surfaceFiles: [...treeSurfaces].sort((l, r) => l.path.localeCompare(r.path)) }))
const fallbackTreeHash = shaText(JSON.stringify([...caseTreeSurfaces].sort((l, r) => l.path.localeCompare(r.path))))
const buildWinsHash = 'b'.repeat(64)
writeCase('b11-tree-from-run', { status: 'verified', reqId: 'W-2', runs: [{ runId: 'b11-tree-run', at: '2026-12-02T00:00:00Z', mode: 'green', passed: true, exitCode: 0, testHash: runText, surfaceFiles: treeSurfaces }], testHash: '8'.repeat(64), surfaceFiles: caseTreeSurfaces })
writeCase('b11-build-wins', { status: 'verified', reqId: 'W-2', runs: [{ runId: 'b11-build-run', at: '2026-12-02T00:00:00Z', mode: 'green', passed: true, exitCode: 0, build: { kind: 'build', hash: buildWinsHash }, testHash: runText, surfaceFiles: treeSurfaces }], testHash: '8'.repeat(64), surfaceFiles: caseTreeSurfaces })
writeCase('b11-incomplete-run', { status: 'verified', reqId: 'W-2', runs: [{ runId: 'b11-incomplete-run', at: '2026-12-02T00:00:00Z', mode: 'green', passed: true, exitCode: 0, testHash: runText, surfaceFiles: [{ path: 'a.json', sha256: '1'.repeat(64) }, { path: 'b.json' }] }], testHash: '8'.repeat(64), surfaceFiles: caseTreeSurfaces })
writeCase('b11-last-fail', { status: 'verified', reqId: 'W-2', runs: [{ runId: 'b11-accepted-old', at: '2026-12-01T00:00:00Z', mode: 'green', passed: true, exitCode: 0 }, { runId: 'b11-last-fail', at: '2026-12-02T00:00:00Z', mode: 'red', passed: false, redSource: 'wrong-product' }], lastVerified: { runId: 'b11-accepted-old', at: '2026-12-01T00:00:00Z', exitCode: 0 } })
writeCase('b11-prerun-refused', { status: 'verified', reqId: 'W-2', runs: [{ runId: 'b11-prerun-real', at: '2026-12-02T00:00:00Z', mode: 'green', passed: true, exitCode: 0, testHash: runText, surfaceFiles: treeSurfaces }, { runId: 'b11-prerun-refused', at: '2026-12-03T00:00:00Z', mode: 'refused', refused: true }], lastVerified: { runId: 'b11-prerun-real', at: '2026-12-02T00:00:00Z', exitCode: 0 } })
writeCase('b11-control-negative', { status: 'verified', reqId: 'W-2', runs: [{ runId: 'b11-control-negative-run', at: '2026-12-02T00:00:00Z', mode: 'red', passed: false, redSource: 'negative-control' }], lastVerified: undefined })
writeCase('b11-control-wrong', { status: 'verified', reqId: 'W-2', runs: [{ runId: 'b11-control-wrong-run', at: '2026-12-02T00:00:00Z', mode: 'red', passed: false, redSource: 'wrong-product' }], lastVerified: undefined })

// ---------- bytes before generation ----------
const hashTree = (dirs) => {
  const out = {}
  for (const rel of dirs) {
    const full = join(TEMP, rel)
    if (!existsSync(full)) continue
    for (const name of readdirSync(full)) if (name.endsWith('.json') || name.endsWith('.ndjson')) out[`${rel}/${name}`] = sha(join(full, name))
  }
  return out
}
const bytesBefore = hashTree(['docs/analysis', 'docs/cases'])

// ---------- the measured core generates the projections ----------
let coreFailure = null
let coveragePresent = false
let service = null
try {
  const coreEntry = archiveCoreFile ?? join(coreDir, 'lib/core.mjs')
  const core = await import('file://' + coreEntry.replaceAll(sep, '/'))
  service = core.createStateService({ cwd: TEMP })
  if (service?.ready !== undefined) await service.ready
  else await service.regenerateViews()
  coveragePresent = existsSync(join(TEMP, 'state/views/coverage.json'))
} catch (error) {
  coreFailure = error.message
}
check('stand: the measured core generated the projections', coreFailure === null, coreFailure ?? 'core ok')
check('stand: the executed core is the archive bytes', archiveCoreFile !== null && sha(archiveCoreFile) === treeCoreSha, archiveCoreFile === null ? (archiveError ?? 'no archive') : `${String(sha(archiveCoreFile)).slice(0, 16)} vs tree ${String(treeCoreSha).slice(0, 16)}`)
check('stand: the browser client is the archive bytes', archivePanelFile !== null && sha(archivePanelFile) === treePanelSha, archivePanelFile === null ? (archiveError ?? 'no archive') : `${String(sha(archivePanelFile)).slice(0, 16)} vs tree ${String(treePanelSha).slice(0, 16)}`)
check('packaging: the panel archive carries the tree bytes', archivePanelSha !== null && archivePanelSha === treePanelSha, `${panelVersion}: tree ${String(treePanelSha).slice(0, 16)} archive ${String(archivePanelSha).slice(0, 16)}`)
check('packaging: the core archive carries the tree bytes', archiveCoreSha !== null && archiveCoreSha === treeCoreSha, `${coreVersion}: tree ${String(treeCoreSha).slice(0, 16)} archive ${String(archiveCoreSha).slice(0, 16)}`)
const marker = json(join(CWD, '.b11-stand.json'))
if (marker?.wrongProduct === true) {
  const git = (args) => { try { return execFileSync('git', ['-C', CWD, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return null } }
  fingerprints.git = { head: git(['rev-parse', 'HEAD']), parent: git(['rev-parse', 'HEAD^']), paths: (git(['diff', '--name-only', 'HEAD^', 'HEAD']) ?? '').split('\n').filter(Boolean), sourceCommit: marker.sourceCommit }
  check('stand: the naming commit adds only the driver on top of the source version', fingerprints.git.parent === marker.sourceCommit && fingerprints.git.paths.length === 1 && fingerprints.git.paths[0] === 'docs/cases/drivers/t-live-b11.mjs', JSON.stringify({ parent: fingerprints.git.parent, paths: fingerprints.git.paths }))
}

// ---------- the stand server ----------
const reactJs = join(STAND, 'node_modules/react/umd/react.development.js')
const reactDomJs = join(STAND, 'node_modules/react-dom/umd/react-dom.development.js')
let hideCoverage = false
let commandCalls = 0
let coverageReads = 0
let servedClientSha = null
const inside = (path) => { const full = normalize(join(TEMP, path)); return full === normalize(TEMP) || full.startsWith(normalize(TEMP) + sep) ? full : null }
const html = `<!doctype html><html><head><meta charset="utf-8"><title>B11 stand</title></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script>
<script>window.__ModuleLoader__ = { load(spec) { window.__B11_FACTORY__ = spec.factory } }</script>
<script src="/client.js"></script>
<script>
  (function () {
    const remote = {
      workspaceFiles: {
        async read(sessionId, path, options, signal) {
          const response = await fetch('/read?path=' + encodeURIComponent(path))
          if (!response.ok) return { ok: false, error: { code: 'not_found' } }
          const text = await response.text()
          const lines = text === '' ? 0 : text.split('\\n').length
          return { ok: true, value: { text, offset: 1, lines, eof: true } }
        },
        async list(sessionId, dir, signal) {
          const response = await fetch('/list?dir=' + encodeURIComponent(dir))
          if (!response.ok) return { ok: false, error: { code: 'not_found' } }
          return { ok: true, value: { entries: await response.json(), truncated: false } }
        },
      },
      commands: {
        async execute(sessionId, command, args) {
          const response = await fetch('/command', { method: 'POST', body: String(command), headers: { 'content-type': 'text/plain' } })
          if (!response.ok) return { ok: false, error: { code: 'command_failed' } }
          return await response.json()
        },
      },
    }
    const pluginFactory = window.__B11_FACTORY__
    if (typeof pluginFactory !== 'function') { document.getElementById('root').textContent = 'stand: the panel factory did not load'; return }
    const plugin = pluginFactory(function require(id) { if (id === 'react') return window.React; if (id === '@cc/dsh-designmap') return {}; return {} })
    const captured = {}
    const ctx = {
      slots: {
        inject(name, fn) { const registered = fn(); if (name === 'main') captured.page = registered.component; return function () {} },
        register(spec, component) { return { spec, component } },
      },
      remote,
      layout: { selectPanel() {}, toggleSidebar() {} },
      uiWorkspace: {},
      logger: { warn() {}, info() {} },
    }
    plugin.apply(ctx)
    if (typeof captured.page !== 'function') { document.getElementById('root').textContent = 'stand: the panel page did not register in the main slot'; return }
    const sessionsById = { s1: { id: 's1', title: 'b11', retainedBy: { mainView: 1 } } }
    const workspaces = [{ id: 'w1', title: 'b11', sessionIds: ['s1'], updatedAt: '2026-12-04T12:00:00Z' }]
    ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(captured.page, {
      remote,
      layout: ctx.layout,
      uiWorkspace: {},
      useSessions: (selector) => selector({ byId: sessionsById }),
      useWorkspaces: (selector) => selector({ items: workspaces }),
    }))
  })()
</script></body></html>`
const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1')
  const send = (status, type, body) => { response.writeHead(status, { 'content-type': type }); response.end(body) }
  if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', html)
  if (url.pathname === '/favicon.ico') return send(204, 'text/plain', '')
  if (url.pathname === '/react.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(reactJs))
  if (url.pathname === '/react-dom.js') return send(200, 'text/javascript; charset=utf-8', readFileSync(reactDomJs))
  if (url.pathname === '/client.js') { const bytes = readFileSync(archivePanelFile ?? join(panelDir, 'client.js')); servedClientSha = createHash('sha256').update(bytes).digest('hex'); return send(200, 'text/javascript; charset=utf-8', bytes) }
  if (url.pathname === '/read') {
    const path = String(url.searchParams.get('path') ?? '')
    if (path === 'state/views/coverage.json') coverageReads += 1
    if (hideCoverage && path === 'state/views/coverage.json') return send(404, 'text/plain', 'hidden for the unavailable-projection check')
    const full = inside(path)
    if (full === null || !existsSync(full) || !statSync(full).isFile()) return send(404, 'text/plain', 'not found')
    return send(200, 'text/plain; charset=utf-8', readFileSync(full))
  }
  if (url.pathname === '/list') {
    const dir = String(url.searchParams.get('dir') ?? '')
    const full = inside(dir)
    if (full === null || !existsSync(full)) return send(404, 'text/plain', 'not found')
    const entries = readdirSync(full, { withFileTypes: true }).map((entry) => ({ name: entry.name, type: entry.isDirectory() ? 'directory' : 'file' }))
      .filter((entry) => !(hideCoverage && dir === 'state/views' && entry.name === 'coverage.json'))
    return send(200, 'application/json; charset=utf-8', JSON.stringify(entries))
  }
  if (url.pathname === '/command') {
    let body = ''
    for await (const chunk of request) body += chunk
    if (body.startsWith('/state ') && service !== null) {
      let op = null
      try { op = JSON.parse(body.slice('/state '.length)) } catch { op = null }
      if (op?.op === 'regenerate') {
        commandCalls += 1
        const result = await service.regenerateViews({ skipIfFresh: true })
        return send(200, 'application/json; charset=utf-8', JSON.stringify({ ok: true, value: { result: { kind: 'success', text: JSON.stringify({ ok: true, generatedAt: new Date().toISOString(), lag: 0, files: result?.files ?? [] }) } } }))
      }
    }
    return send(200, 'application/json; charset=utf-8', JSON.stringify({ ok: false, error: { code: 'read_only' } }))
  }
  return send(404, 'text/plain', 'not found')
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const port = server.address().port

// ---------- the browser ----------
const playwright = (await import(new URL('../../../.tools/node_modules/playwright-core/index.js', import.meta.url).href)).default
const { chromium } = playwright
let browser = null
let page = null
const pageErrors = []
// Snapshot of the REAL accepted evidence: the analysis record's status and trace. The case
// library's lastVerified is NOT the accepted evidence of the record and the UI need not show it.
const realRecord = json(join(TEMP, 'docs/analysis/init-wave3.json'))
const realEvidenceBefore = shaText(JSON.stringify({ status: realRecord?.status ?? null, trace: realRecord?.trace ?? null }))
const rowsOf = (region) => page.evaluate((name) => [...document.querySelectorAll(`[data-region="${name}"] [role="row"]`)].map((row) => {
  const out = {}
  for (const cell of row.querySelectorAll('[role="cell"]')) out[cell.getAttribute('data-field') ?? ''] = (cell.innerText ?? '').trim()
  return out
}), region)
const matrixText = () => page.evaluate(() => document.querySelector('[data-region="coverage-matrix"]')?.innerText ?? null)
const pairRows = async (initiative, requirementId) => (await rowsOf('coverage-matrix')).filter((row) => row.initiative === initiative && row.requirement === requirementId)
const caseRow = async (initiative, requirementId, caseId) => (await pairRows(initiative, requirementId)).find((row) => (row.case ?? '') === caseId) ?? null
const unresolvedRows = () => rowsOf('unresolved-links')
const unresolvedFor = async (caseId) => (await unresolvedRows()).find((row) => (row.case ?? '') === caseId) ?? null
const clickTrace = async () => {
  await page.waitForSelector('.ps-mode', { state: 'visible', timeout: 20000 })
  await page.locator('.ps-mode', { hasText: 'Tests & trace' }).first().click()
  await page.waitForFunction(() => /Tests and traceability|REQUIREMENT\s+TASKS|COVERAGE/i.test(document.querySelector('.ps-root')?.innerText ?? ''), null, { timeout: 15000 })
  const subview = page.locator('button', { hasText: /coverage matrix|trace matrix/i }).first()
  if (await subview.count() > 0 && (await subview.getAttribute('aria-pressed')) !== 'true') {
    await subview.click()
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((button) => /coverage matrix|trace matrix/i.test(button.innerText ?? '') && button.getAttribute('aria-pressed') === 'true'), null, { timeout: 10000 })
  }
}
try {
  browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  page.on('console', (message) => { if (message.type() === 'error') pageErrors.push(message.text()) })
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' })
  const readsBeforeOpen = coverageReads
  check('initial: coverage.json is not read before Tests & trace is opened', readsBeforeOpen === 0, `reads ${readsBeforeOpen}`)
  await clickTrace()
  const readsAfterOpen = coverageReads
  check('C04: the Tests & trace section reads the coverage projection after it opens', readsAfterOpen > readsBeforeOpen, `${readsBeforeOpen} -> ${readsAfterOpen}`)
  let observable = true
  try { await page.waitForFunction(() => document.querySelector('[data-region="coverage-matrix"]') !== null || document.querySelector('[data-region="unresolved-links"]') !== null || /unavailable|not available/i.test(document.querySelector('.ps-root')?.innerText ?? ''), null, { timeout: 6000 }) } catch { observable = false }
  check('initial: Tests & trace reaches an observable state', observable, observable ? 'matrix/unresolved/unavailable' : 'no matrix region, no unresolved region, no unavailable message after a bounded 6s wait')
  const modeSelected = await page.evaluate(() => document.querySelector('.ps-mode[aria-selected="true"]')?.innerText?.trim() ?? null)
  check('Tests & trace section loaded', /Tests & trace/i.test(String(modeSelected)), modeSelected ?? 'no selected mode')
  check('stand: the served panel bytes are the measured tree bytes', servedClientSha !== null && servedClientSha === treePanelSha, `${String(servedClientSha).slice(0, 16)} vs ${String(treePanelSha).slice(0, 16)}`)

  // ---------- C01: named regions, exact pair cells, explicit state cells ----------
  const matrixPresent = (await matrixText()) !== null
  check('C01: the named coverage-matrix region exists', matrixPresent, matrixPresent ? 'region present' : 'no [data-region="coverage-matrix"]')
  const analysisPairs = []
  for (const name of readdirSync(join(TEMP, 'docs/analysis')).filter((entry) => entry.endsWith('.json'))) {
    const analysis = json(join(TEMP, 'docs/analysis', name))
    const initiative = typeof analysis?.id === 'string' ? analysis.id : ''
    for (const row of Array.isArray(analysis?.requirements) ? analysis.requirements : []) if (typeof row?.id === 'string' && row.id !== '') analysisPairs.push({ initiative, requirementId: row.id })
  }
  const missingPairs = []
  for (const pair of analysisPairs) if ((await pairRows(pair.initiative, pair.requirementId)).length === 0) missingPairs.push(`${pair.initiative}/${pair.requirementId}`)
  check('C01: every (initiative, requirementId) pair has one row with both exact cells', missingPairs.length === 0, missingPairs.length > 0 ? `missing: ${missingPairs.join(', ')}` : `${analysisPairs.length} pairs`)
  const noCaseRows = await pairRows('init-wave3', fixtureRequirement.id)
  const noCaseState = noCaseRows.find((row) => /uncovered|not covered|no (active )?case/i.test(row.state ?? '')) ?? null
  check('C01: a requirement without a mirror or an active case has an explicit uncovered state cell', noCaseState !== null, noCaseState === null ? `no uncovered state cell in ${noCaseRows.length} row(s)` : `state ${noCaseState.state}`)
  const deprecatedRow = await caseRow('init-wave3', fixtureRequirement.id, 'b11-deprecated')
  const supersededRow = await caseRow('init-wave3', fixtureRequirement.id, 'b11-superseded')
  check('C01: deprecated and superseded cases are history under the same pair', deprecatedRow !== null && supersededRow !== null && /history|deprecated|retired|superseded/i.test(deprecatedRow.state ?? '') && /history|superseded|retired/i.test(supersededRow.state ?? ''), JSON.stringify({ deprecated: deprecatedRow?.state ?? null, superseded: supersededRow?.state ?? null }))
  if (NEGATIVE_CONTROL === 'b11-matrix-missing') check('C01: negative control forces the matrix check to fail', false, 'CASE_NEGATIVE_CONTROL=b11-matrix-missing')

  // ---------- C02: exact case-to-pair links and the unresolved section ----------
  const uniqueOldRow = await caseRow('init-wave3', 'W-2', 'b11-unique-old')
  const uniqueMirrorRow = await caseRow('init-wave3', 'W-2', 'b11-unique-mirror')
  check('C02: a unique old direct link has a case row of the exact pair', uniqueOldRow !== null, uniqueOldRow === null ? 'no b11-unique-old row for init-wave3/W-2' : 'row present')
  check('C02: a normal mirror link has a case row of the exact pair', uniqueMirrorRow !== null, uniqueMirrorRow === null ? 'no b11-unique-mirror row for init-wave3/W-2' : 'row present')
  const unresolvedNo = await unresolvedFor('b11-no-link')
  const unresolvedUnknown = await unresolvedFor('b11-unknown-link')
  const unresolvedAmbiguous = await unresolvedFor('b11-ambiguous-link')
  check('C02: no-link, unknown and ambiguous cases are in the named unresolved region with separate reason cells', unresolvedNo !== null && unresolvedUnknown !== null && unresolvedAmbiguous !== null && /no link|unlinked|without (a )?link/i.test(unresolvedNo.reason ?? '') && /unknown/i.test(unresolvedUnknown.reason ?? '') && /ambiguous|multiple|two pairs/i.test(unresolvedAmbiguous.reason ?? '') && unresolvedNo.reason !== 'b11-no-link', JSON.stringify({ noLink: unresolvedNo?.reason ?? null, unknown: unresolvedUnknown?.reason ?? null, ambiguous: unresolvedAmbiguous?.reason ?? null }))
  const matrixCaseCells = (await rowsOf('coverage-matrix')).map((row) => row.case ?? '')
  const counted = ['b11-no-link', 'b11-unknown-link', 'b11-ambiguous-link'].filter((id) => matrixCaseCells.includes(id))
  check('C02: unresolved cases are not case cells of any matrix row', matrixCaseCells.length > 0 && counted.length === 0, matrixCaseCells.length === 0 ? 'no matrix case rows' : (counted.length > 0 ? `counted: ${counted.join(', ')}` : 'none counted'))
  const secondMirrorRow = await caseRow('init-wave3', 'W-1', 'b11-second-mirror')
  check('C02: a second mirror of the same pair is not ambiguous', secondMirrorRow !== null && (await unresolvedFor('b11-second-mirror')) === null, secondMirrorRow === null ? 'no b11-second-mirror row for init-wave3/W-1' : 'bound through REQ-900')

  // ---------- C03: exact run/fingerprint/state cells, real evidence ----------
  const lastFail = await caseRow('init-wave3', 'W-2', 'b11-last-fail')
  check('C03: the last-run cell holds the exact new ID', lastFail !== null && (lastFail.run ?? '') === 'b11-last-fail' && (lastFail.run ?? '') !== 'b11-accepted-old', lastFail === null ? 'no b11-last-fail row' : `run ${lastFail.run}`)
  check('C03: the failure type is read from the run-state cell, not the run ID', lastFail !== null && /wrong.?product|product|refus|fail/i.test(lastFail.runState ?? '') && !/control|negative/i.test(lastFail.runState ?? ''), lastFail === null ? 'no row' : `runState ${lastFail.runState}`)
  const buildRow = await caseRow('init-wave3', 'W-2', 'b11-build-wins')
  check('C03: a saved build is the fingerprint (full 64 hex)', buildRow !== null && (buildRow.fingerprint ?? '') === buildWinsHash, buildRow === null ? 'no b11-build-wins row' : `fingerprint ${String(buildRow.fingerprint).slice(0, 16)}…`)
  const treeRow = await caseRow('init-wave3', 'W-2', 'b11-tree-from-run')
  check('C03: the tree fingerprint is the full sha256({testHash, sorted surfaceFiles}) of runs[-1]', treeRow !== null && (treeRow.fingerprint ?? '') === expectedTreeHash, treeRow === null ? 'no b11-tree-from-run row' : `fingerprint ${String(treeRow.fingerprint).slice(0, 16)}…`)
  check('C03: the case-level surface fallback is not used for the matrix', treeRow !== null && (treeRow.fingerprint ?? '') !== fallbackTreeHash, treeRow === null ? 'no tree row' : 'run measurement wins')
  const incompleteRow = await caseRow('init-wave3', 'W-2', 'b11-incomplete-run')
  check('C03: an incomplete run measurement is unknown in the fingerprint cell', incompleteRow !== null && /^unknown$/i.test(incompleteRow.fingerprint ?? '') && !/[0-9a-f]{64}/i.test(incompleteRow.fingerprint ?? ''), incompleteRow === null ? 'no b11-incomplete-run row' : `fingerprint ${incompleteRow.fingerprint}`)
  const negativeRow = await caseRow('init-wave3', 'W-2', 'b11-control-negative')
  const wrongRow = await caseRow('init-wave3', 'W-2', 'b11-control-wrong')
  check('C03: negative control and wrong-product are distinct run-state cells', negativeRow !== null && wrongRow !== null && /control|negative/i.test(negativeRow.runState ?? '') && !/wrong.?product/i.test(negativeRow.runState ?? '') && /wrong.?product/i.test(wrongRow.runState ?? '') && !/control|negative/i.test(wrongRow.runState ?? ''), JSON.stringify({ negative: negativeRow?.runState ?? null, wrong: wrongRow?.runState ?? null }))
  const prerunRow = await caseRow('init-wave3', 'W-2', 'b11-prerun-refused')
  check('C03: a pre-run refusal is skipped and the real last run is shown', prerunRow !== null && (prerunRow.run ?? '') === 'b11-prerun-real' && (prerunRow.run ?? '') !== 'b11-prerun-refused' && /passed|green|ok|success/i.test(prerunRow.runState ?? ''), prerunRow === null ? 'no b11-prerun-refused row' : `run ${prerunRow.run}, state ${prerunRow.runState}`)
  const realEvidenceAfter = shaText(JSON.stringify({ status: json(join(TEMP, 'docs/analysis/init-wave3.json'))?.status ?? null, trace: json(join(TEMP, 'docs/analysis/init-wave3.json'))?.trace ?? null }))
  check('C03: the real accepted evidence (record status and trace) is unchanged; lastVerified is not used', realEvidenceAfter === realEvidenceBefore, 'analysis record status + trace')
  const bytesAfterRead = hashTree(['docs/analysis', 'docs/cases'])
  check('C03: analysis and case bytes are unchanged by the read', JSON.stringify(bytesAfterRead) === JSON.stringify(bytesBefore), 'docs/analysis + docs/cases')
  check('no page errors in the browser', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '))

  // ---------- C04: Refresh through the real regenerate; missing and truncated projection ----------
  const journalBefore = sha(join(TEMP, 'state/events.jsonl'))
  const caseJournalBefore = sha(join(TEMP, 'docs/cases/journal.ndjson'))
  const callsBefore = commandCalls
  writeCase('b11-late', { ...bare, reqId: 'W-2', title: 'B11 fixture: a case added without a journal event' })
  const refresh = page.locator('button', { hasText: 'Refresh views' }).first()
  check('C04: the panel offers Refresh views', (await refresh.count()) > 0, 'button')
  if (await refresh.count() > 0) {
    await refresh.click()
    let appeared = true
    try { await page.waitForFunction(() => [...document.querySelectorAll('[data-region="coverage-matrix"] [role="row"]')].some((row) => { const cell = (field) => row.querySelector(`[role="cell"][data-field="${field}"]`)?.innerText?.trim() ?? ''; return cell('initiative') === 'init-wave3' && cell('requirement') === 'W-2' && cell('case') === 'b11-late' }), null, { timeout: 10000 }) } catch { appeared = false }
    check('C04: a changed input appears in the pair row after Refresh views without a reload', appeared, appeared ? 'b11-late row present' : 'b11-late row absent')
    check('C04: the Refresh views call reached the real regenerate', commandCalls > callsBefore, `commandCalls ${callsBefore} -> ${commandCalls}`)
  } else {
    check('C04: a changed input appears in the pair row after Refresh views without a reload', false, 'no Refresh views button')
    check('C04: the Refresh views call reached the real regenerate', false, 'no Refresh views button')
  }
  const journalAfter = sha(join(TEMP, 'state/events.jsonl'))
  const caseJournalAfter = sha(join(TEMP, 'docs/cases/journal.ndjson'))
  check('C04: the regenerate leaves the journal bytes unchanged', journalBefore === journalAfter && caseJournalBefore === caseJournalAfter, JSON.stringify({ state: journalBefore === journalAfter, cases: caseJournalBefore === caseJournalAfter }))
  const bytesAfterRefresh = hashTree(['docs/analysis', 'docs/cases'])
  const expectedAfterRefresh = { ...bytesBefore, 'docs/cases/b11-late.json': sha(join(TEMP, 'docs/cases/b11-late.json')) }
  const norm = (object) => Object.fromEntries(Object.entries(object).sort(([left], [right]) => left.localeCompare(right)))
  check('C03: analysis and case bytes after the regenerate differ only by the new input', JSON.stringify(norm(bytesAfterRefresh)) === JSON.stringify(norm(expectedAfterRefresh)), 'docs/analysis + docs/cases, except b11-late.json')

  hideCoverage = true
  const readsBefore = coverageReads
  await page.reload({ waitUntil: 'domcontentloaded' })
  await clickTrace()
  let missingReady = true
  try { await page.waitForFunction(() => { const region = document.querySelector('[data-region="coverage-matrix"]'); return region !== null && /unavailable|not available|cannot be read/i.test(region.innerText ?? '') }, null, { timeout: 8000 }) } catch { missingReady = false }
  const missingRegion = await matrixText()
  const missingRows = (await rowsOf('coverage-matrix')).length
  const missingRead = coverageReads > readsBefore
  const missingZero = missingRegion !== null && /(^|\n)\s*(0|no) (cases|requirements)/i.test(missingRegion)
  check('C04: a missing coverage projection is unavailable in the matrix region, not zero cases', missingReady && missingRead && missingRows === 0 && !missingZero, JSON.stringify({ region: missingRegion === null ? null : 'present', read: missingRead, rows: missingRows, zero: missingZero }))
  hideCoverage = false
  const coveragePath = join(TEMP, 'state/views/coverage.json')
  const coverageBackup = existsSync(coveragePath) ? readFileSync(coveragePath) : null
  writeFileSync(coveragePath, '{"schemaVersion":1,"rows":[')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await clickTrace()
  let truncatedReady = true
  try { await page.waitForFunction(() => { const region = document.querySelector('[data-region="coverage-matrix"]'); return region !== null && /unavailable|not available|cannot be read|incomplete|invalid/i.test(region.innerText ?? '') }, null, { timeout: 8000 }) } catch { truncatedReady = false }
  const truncatedRegion = await matrixText()
  const truncatedRows = (await rowsOf('coverage-matrix')).length
  const truncatedZero = truncatedRegion !== null && /(^|\n)\s*(0|no) (cases|requirements)/i.test(truncatedRegion)
  check('C04: a truncated coverage projection is unavailable in the matrix region, not an empty result', truncatedReady && truncatedRows === 0 && !truncatedZero, JSON.stringify({ region: truncatedRegion === null ? null : 'present', rows: truncatedRows, zero: truncatedZero }))
  writeFileSync(coveragePath, JSON.stringify({ schemaVersion: 1 }) + '\n')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await clickTrace()
  let incompleteReady = true
  try { await page.waitForFunction(() => { const region = document.querySelector('[data-region="coverage-matrix"]'); return region !== null && /unavailable|not available|cannot be read|incomplete|invalid|missing rows/i.test(region.innerText ?? '') }, null, { timeout: 8000 }) } catch { incompleteReady = false }
  const incompleteRegion = await matrixText()
  const incompleteRows = (await rowsOf('coverage-matrix')).length
  const incompleteZero = incompleteRegion !== null && /(^|\n)\s*(0|no) (cases|requirements)/i.test(incompleteRegion)
  check('C04: a syntactically valid incomplete projection (no rows) is unavailable, not an empty result', incompleteReady && incompleteRows === 0 && !incompleteZero, JSON.stringify({ region: incompleteRegion === null ? null : 'present', rows: incompleteRows, zero: incompleteZero }))
  if (coverageBackup !== null) writeFileSync(coveragePath, coverageBackup)
  else rmSync(coveragePath, { force: true })
} catch (error) {
  check('driver completed', false, error.message)
} finally {
  try {
    if (browser !== null) await browser.close()
    server.close()
    rmSync(TEMP, { recursive: true, force: true })
    rmSync(ARCH, { recursive: true, force: true })
  } catch { /* best effort */ }
}

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const pass = results.filter((entry) => entry.passed).length
const summary = { metrics: { checks: results.length, pass, fail: results.length - pass }, coveredCriterionIds: CRITERIA, artifacts: [], fingerprints, coveragePresent }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
