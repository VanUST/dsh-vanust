/*
PURPOSE
  H01 baseline measurement of the running dsh-kit deployment: UI launch (cold in a fresh
  browser context and repeated with a warm cache), opening a short and a long chat, stages from
  list to first text, input readiness and the project-state panel, network and rendering, plus
  the workflow measures of accepted results, queues, duplicated build commands, model requests
  and tokens from the project's own records. Writes one JSON measurement record.
INPUTS
  --label <name>        record label (baseline, repeat, after); default baseline
  --out <file>          destination JSON (required; the caller decides the path)
  --long-session <id>   root session of the current task chat (default from the task brief)
  --baseline <file>     previous record for the comparison section (default for label repeat)
  --short-session <id>  existing short chat to open (reused; no chat or turn is created)
OUTPUTS
  One JSON file at --out and a short sanitized summary on stdout. No token, message text,
  credential or session body is printed.
KEYWORDS  H01, baseline, measurement, cold launch, repeat launch, short chat, long chat, stages
BEHAVIOUR ON EDGE CASES
  A stage that was not observed is written as null and named in `missing` with its reason; it is
  never replaced by zero. A section that throws is recorded as missing and the run continues.
*/
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve, dirname } from 'node:path'
import { cpus, totalmem, platform, release, hostname, homedir } from 'node:os'
import { decodeSession, usageSeries } from '../../../scripts/session/session-log.mjs'

const ROOT = resolve(process.cwd())
const argv = process.argv.slice(2)
const argOf = (flag, fallback) => {
  const i = argv.indexOf(flag)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
}
const DSH_HOME = process.env.DSH_HOME || join(homedir(), '.npm', 'dsh')
const LABEL = argOf('--label', 'baseline')
const OUT = argOf('--out', '')
const LONG_SESSION = argOf('--long-session', 'session-b86acbce-592a-4804-b898-5c21eb0e1b33')
const BASELINE = argOf('--baseline', '')
const SELF_SESSION = argOf('--self-session', '')
const SHORT_SESSION = argOf('--short-session', 'session-41301f86-f9b4-4a80-a240-753be15d0cf1')
const WS_BUCKET = '--' + ROOT.replace(/^\/+/, '').replace(/\//g, '-') + '--'
const BASE_URL = 'http://127.0.0.1:3080/'
const sha256 = (value) => createHash('sha256').update(value).digest('hex')

const record = {
  schemaVersion: 1,
  kind: 'h01-baseline-measurement',
  label: LABEL,
  capturedAt: new Date().toISOString(),
  taskId: 'task-mxq74937-725mb1',
  requirementIds: ['R-H01', 'R-H21'],
  method: {
    id: 'h01-baseline-v1',
    driver: 'docs/cases/h01-baseline/driver.mjs',
    driverSha256: sha256(readFileSync(join(ROOT, 'docs/cases/h01-baseline/driver.mjs'))),
    command: 'node docs/cases/h01-baseline/driver.mjs --label <label> --out <file> --long-session <id> --self-session <id> --short-session <id>',
    volume: 'workspace dsh-kit on this machine; deployment http://127.0.0.1:3080; the measured list is fixed: the current task chat (long), one existing short chat (session-41301f86-f9b4-4a80-a240-753be15d0cf1), the tasks whose state/task row reached done on the run date, the workspace ledger counts and the recorded owner sessions; the background count of all workspace sessions is observed separately and is not part of the measured list',
    coldDefinition: 'a fresh browser context (empty HTTP cache and cookies) navigates the token login URL printed by the running server',
    repeatDefinition: 'the same browser context reloads the application at http://127.0.0.1:3080/ (warm cache, authenticated)',
    shortChatDefinition: 'opening an existing short chat (session-41301f86-f9b4-4a80-a240-753be15d0cf1) through its session row or the session search; no chat and no turn is created by the driver',
    longChatDefinition: 'opening the root chat of the current task (session-b86acbce-592a-4804-b898-5c21eb0e1b33) through the session search; history, first text, input readiness and the project-state panel are timed',
    timingSource: 'in-page performance.now() and PerformanceObserver (paint, largest-contentful-paint, longtask, layout-shift) read by Playwright; navigation/resource timing from performance.getEntriesByType',
    parallelRule: { wallClockOnly: true, stagesSummed: false, note: 'Full time is the wall-clock interval from the same start; parallel stages share that interval and are never added into a total.' },
    missingRule: 'A stage that was not observed is null and named in missing with a reason; never zero. Chat completeness means the rendered node count covers the stored message-node count (rendered >= stored).',
    comparison: 'The repeat run uses the same driver version, same command, same volume and same environment. Every comparable metric is compared by absolute and relative delta; timing deltas are descriptive and have no pass threshold.',
    afterMethod: 'After an optimisation, run this driver with --label after and --out <file> in the same environment and volume; it writes a comparison against baseline-2026-12-16.json with the same comparable metrics. Compare the same stage metrics one by one, keep null for unobserved stages, and do not compare across build versions or environments.',
  },
  environment: {},
  deployment: {},
  volume: {},
  launches: {},
  chats: {},
  workflow: {},
  savings: {
    isMeasurement: false,
    formula: '(N - 1) * preparationMs',
    preparationMs: null,
    exampleN: 3,
    potentialMs: null,
    note: 'Potential saving for N compatible checks that share one preparation; named separately and never reported as a measured result.',
  },
  comparison: null,
  missing: {},
  limitations: [],
}
const miss = (path, reason) => { record.missing[path] = reason }
const set = (obj, path, value) => { obj[path] = value }

function run(cmd, args, opts = {}) {
  try { return { ok: true, text: execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], ...opts }) } }
  catch (e) { return { ok: false, text: '' } }
}

function deploymentFacts() {
  const d = {}
  const listeners = run('ss', ['-ltnp'])
  const line = listeners.text.split('\n').find((l) => /:3080\s/.test(l))
  d.port = 3080
  d.pid = line ? Number(/pid=(\d+)/.exec(line)?.[1] ?? null) : null
  if (d.pid) {
    try {
      const stat = readFileSync(`/proc/${d.pid}/stat`, 'utf8')
      const after = stat.slice(stat.lastIndexOf(')') + 2).trim().split(/\s+/)
      const ticks = Number(after[19])
      const btime = Number(/^btime\s+(\d+)$/m.exec(readFileSync('/proc/stat', 'utf8'))?.[1])
      d.startedAt = Number.isFinite(ticks) && Number.isFinite(btime) ? new Date((btime + ticks / 100) * 1000).toISOString() : null
      d.cmdline = readFileSync(`/proc/${d.pid}/cmdline`, 'utf8').split('\0').filter(Boolean).join(' ')
    } catch { d.startedAt = d.startedAt ?? null }
  }
  if (d.pid === null) miss('deployment.pid', 'the listener on 127.0.0.1:3080 was not found by ss -ltnp')
  const pkgPath = '/home/iustimov/.npm/node/lib/node_modules/@deepseek-ai/dsh/package.json'
  try { d.dshVersion = JSON.parse(readFileSync(pkgPath, 'utf8')).version; d.dshPackage = pkgPath }
  catch { d.dshVersion = null; miss('deployment.dshVersion', 'the global dsh package.json was not readable') }
  const profilePath = join(DSH_HOME, 'profiles/web/cordis.patch.yml')
  try {
    d.profileSha256 = sha256(readFileSync(profilePath))
    d.profilePath = profilePath
  } catch { d.profileSha256 = null; miss('deployment.profileSha256', 'the installed profile patch was not readable') }
  try {
    const repoProfile = join(ROOT, 'profile/cordis.patch.yml')
    d.repoProfileSha256 = sha256(readFileSync(repoProfile))
    d.profileMatchesRepo = d.profileSha256 === d.repoProfileSha256
  } catch { d.repoProfileSha256 = null }
  try {
    const pkg = JSON.parse(readFileSync(join(DSH_HOME, 'profiles/web/package.json'), 'utf8'))
    const deps = {}
    for (const name of Object.keys(pkg.dependencies ?? {}).filter((n) => n.startsWith('@cc/')).sort()) {
      try { deps[name] = JSON.parse(readFileSync(join(DSH_HOME, 'profiles/web/node_modules', name, 'package.json'), 'utf8')).version }
      catch { deps[name] = null }
    }
    d.pluginCount = Object.keys(deps).length
    d.pluginsSha256 = sha256(JSON.stringify(deps))
    d.plugins = deps
  } catch { d.pluginCount = null; miss('deployment.plugins', 'the installed profile package.json was not readable') }
  try { d.webUrlFile = join(DSH_HOME, 'web-url.txt'); d.webUrlMtime = statSync(d.webUrlFile).mtime.toISOString(); d.loginUrlPresent = readFileSync(d.webUrlFile, 'utf8').includes('token=') }
  catch { d.loginUrlPresent = false; d.webUrlFile = null; miss('deployment.loginUrlPresent', 'the server login URL file was not present; the web UI could not be authenticated') }
  d.url = BASE_URL
  d.projectRoot = process.env.DSH_PROJECT_ROOT || null
  return d
}

function environmentFacts() {
  return {
    host: hostname(), platform: platform(), release: release(), cpus: cpus().length,
    totalMemMB: Math.round(totalmem() / 1024 / 1024), node: process.version,
    date: new Date().toISOString(), dshHome: DSH_HOME,
    gitHead: run('git', ['rev-parse', 'HEAD']).text.trim() || null,
    gitDirtyFiles: Number(run('git', ['status', '--porcelain'], { cwd: ROOT }).text.split('\n').filter(Boolean).length),
    viewport: '1440x900',
    locale: 'browser default',
    concurrency: 'shared live deployment; other sessions and processes may run during the measurement',
  }
}

function sessionPathFor(id) {
  const base = join(DSH_HOME, 'sessions')
  if (!existsSync(base)) return null
  for (const bucket of readdirSync(base)) {
    const dir = join(base, bucket, id)
    if (existsSync(dir)) {
      const file = readdirSync(dir).find((f) => f.startsWith('session.') && f.endsWith('.zstd'))
      if (file) return join(dir, file)
    }
  }
  return null
}

function parseSession(file) {
  const text = decodeSession(readFileSync(file))
  const counts = {}
  const stepStarts = new Map()
  const stepDurations = []
  let title = null, sessionCreatedAt = null, first = null, last = null, userMessages = 0, assistantMessages = 0, toolCalls = 0
  const commandMatches = []
  const BUILD = /(?:make\s+(?:verify|test|cases|build|provision\S*)|node\s+--test\s+[^\s'"`]+|node\s+scripts\/[A-Za-z0-9_./-]+|node\s+tests\/[A-Za-z0-9_./-]+|npm\s+(?:test|ci|run\s+[A-Za-z0-9_:-]+)|pnpm\s+(?:test|run\s+[A-Za-z0-9_:-]+))/g
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    let r
    try { r = JSON.parse(line) } catch { continue }
    counts[r.type] = (counts[r.type] || 0) + 1
    if (r.type === 'session/title' && r.data?.title) title = r.data.title
    if (r.type === 'session') sessionCreatedAt = r.createdAt ?? null
    if (typeof r.time === 'number') { if (first === null || r.time < first) first = r.time; if (last === null || r.time > last) last = r.time }
    if (r.type === 'user/message' && r.data?.source?.kind === 'user') userMessages += 1
    if (r.type === 'assistant/message') assistantMessages += 1
    if (r.type === 'tool/call') {
      toolCalls += 1
      const args = typeof r.data?.arguments === 'string' ? r.data.arguments : JSON.stringify(r.data?.arguments ?? '')
      for (const m of args.matchAll(BUILD)) commandMatches.push(m[0].replace(/\s+/g, ' ').slice(0, 200))
    }
    if (r.type === 'step/start') stepStarts.set(`${r.data?.turn}:${r.data?.step}`, r.time)
    if (r.type === 'step/end') { const s = stepStarts.get(`${r.data?.turn}:${r.data?.step}`); if (typeof s === 'number' && typeof r.time === 'number') stepDurations.push(r.time - s) }
  }
  const usage = usageSeries(text)
  const sorted = stepDurations.slice().sort((a, b) => a - b)
  return {
    title, sessionCreatedAt, messageCounts: { userMessages, assistantMessages, toolCalls }, recordCounts: counts,
    requests: usage.length,
    tokens: {
      billed: usage.reduce((a, u) => a + (u.billed || 0), 0), cached: usage.reduce((a, u) => a + (u.cached || 0), 0),
      prompt: usage.reduce((a, u) => a + (u.prompt || 0), 0), output: usage.reduce((a, u) => a + (u.output || 0), 0),
      reasoning: usage.reduce((a, u) => a + (u.reasoning || 0), 0),
    },
    firstRecordAt: first === null ? null : new Date(first).toISOString(),
    lastRecordAt: last === null ? null : new Date(last).toISOString(),
    wallMs: first === null || last === null ? null : last - first,
    stepCount: stepStarts.size,
    stepMedianMs: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null,
    commandMatches,
  }
}

function frontmatter(text) {
  const out = {}
  for (const key of ['id', 'title', 'status', 'createdAt', 'updatedAt', 'preset', 'role']) {
    const m = new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(text)
    if (m) out[key] = m[1].trim().replace(/^"|"$/g, '')
  }
  return out
}

function taskEvents() {
  const eventsFile = join(ROOT, 'state/events.jsonl')
  if (!existsSync(eventsFile)) return null
  const wanted = new Set()
  const rows = []
  for (const name of readdirSync(join(ROOT, 'state/task'))) {
    if (!/^TASK-\d+\.md$/.test(name)) continue
    const text = readFileSync(join(ROOT, 'state/task', name), 'utf8')
    const fm = frontmatter(text)
    if (fm.status === 'done' && (fm.updatedAt ?? '').startsWith(record.capturedAt.slice(0, 10))) {
      rows.push({ ...fm, sessionIds: [...new Set(text.match(/sessionId:\s*([0-9a-f-]{36})/g)?.map((s) => s.split(':')[1].trim()) ?? [])] })
      wanted.add(fm.id)
    }
  }
  const states = {}
  for (const line of readFileSync(eventsFile, 'utf8').split('\n')) {
    if (!line.trim()) continue
    let e
    try { e = JSON.parse(line) } catch { continue }
    const id = e.id
    if (!wanted.has(id)) continue
    states[id] = states[id] || {}
    const status = e.record?.status ?? (e.kind === 'task' ? e.to : null)
    if (status && !states[id][status]) states[id][status] = e.at
  }
  const tasks = rows.map((task) => {
    const s = states[task.id] ?? {}
    const ms = (a, b) => (a && b ? Date.parse(b) - Date.parse(a) : null)
    return {
      id: task.id, title: task.title, status: task.status,
      stagesMs: {
        open_to_active: ms(s.open ?? task.createdAt, s.active),
        active_to_review: ms(s.active, s.review),
        review_to_done: ms(s.review, s.done),
        created_to_done: ms(task.createdAt, s.done),
      },
      acceptedAt: s.done ?? null,
      sessionIds: task.sessionIds,
    }
  })
  return { tasks, wanted: [...wanted], states }
}

function workflowFacts() {
  const wf = { volume: 'the three tasks closed today (status done) in state/task and their recorded owner sessions, plus the current task sessions' }
  let te = null
  try { te = taskEvents() } catch (e) { miss('workflow.completedTasks', 'state/events.jsonl could not be read: ' + e.message) }
  if (te === null) {
    wf.completedTasks = null
  } else {
    wf.completedTasks = te.tasks
    if (te.tasks.length === 0) miss('workflow.completedTasks', 'no task reached done on the run date')
    for (const t of te.tasks) for (const [k, v] of Object.entries(t.stagesMs)) if (v === null) miss(`workflow.completedTasks.${t.id}.${k}`, 'the corresponding status event is absent from the ledger')
  }
  const sessionIds = new Set()
  for (const t of te?.tasks ?? []) for (const id of t.sessionIds) sessionIds.add(id)
  const longPath = sessionPathFor(LONG_SESSION)
  if (longPath) sessionIds.add(LONG_SESSION)
  else miss('workflow.longSession', 'the current task root session file was not found under the harness home')
  if (SELF_SESSION && sessionPathFor(SELF_SESSION)) sessionIds.add(SELF_SESSION)
  const bucket = join(DSH_HOME, 'sessions', WS_BUCKET)
  let selfId = null
  try {
    let newest = 0
    for (const id of readdirSync(bucket)) {
      const file = sessionPathFor(id)
      if (!file) continue
      const m = statSync(file).mtimeMs
      if (m > newest) { newest = m; selfId = id }
    }
    if (!SELF_SESSION && selfId && Date.now() - newest < 10 * 60 * 1000) sessionIds.add(selfId)
  } catch { /* a missing bucket is reported by the missing long session above */ }
  wf.sessions = []
  const seen = new Set()
  const allCommands = []
  for (const id of sessionIds) {
    if (seen.has(id)) continue
    seen.add(id)
    const file = sessionPathFor(id)
    if (!file) {
      wf.sessions.push({ sessionId: id, missing: 'session file not found under the harness home' })
      continue
    }
    try {
      const parsed = parseSession(file)
      allCommands.push(...parsed.commandMatches)
      wf.sessions.push({
        sessionId: id, title: parsed.title, requests: parsed.requests, tokens: parsed.tokens,
        messageCounts: parsed.messageCounts, stepCount: parsed.stepCount, stepMedianMs: parsed.stepMedianMs,
        firstRecordAt: parsed.firstRecordAt, lastRecordAt: parsed.lastRecordAt, wallMs: parsed.wallMs,
        buildCommands: parsed.commandMatches.length,
      })
      if (parsed.requests === 0) miss(`workflow.sessions.${id}.requests`, 'the session log carries no assistant usage record')
    } catch (e) {
      wf.sessions.push({ sessionId: id, missing: 'session log could not be decoded: ' + e.message })
    }
  }
  const commandCounts = new Map()
  for (const c of allCommands) commandCounts.set(c, (commandCounts.get(c) || 0) + 1)
  const duplicated = [...commandCounts.entries()].filter(([, n]) => n > 1)
  wf.duplicateBuilds = {
    measured: allCommands.length > 0,
    toolCallsScanned: wf.sessions.reduce((a, s) => a + (s.messageCounts?.toolCalls ?? 0), 0),
    buildCommandOccurrences: allCommands.length,
    distinctBuildCommands: commandCounts.size,
    duplicatedCommands: duplicated.map(([command, occurrences]) => ({ commandSha256: sha256(command), occurrences })),
    duplicateExtraOccurrences: duplicated.reduce((a, [, n]) => a + (n - 1), 0),
    note: 'Build and verification command matches inside recorded tool calls of the scanned sessions; command text is stored as a hash only.',
  }
  if (!wf.duplicateBuilds.measured) miss('workflow.duplicateBuilds', 'no build-like command was found in the scanned tool calls')
  return wf
}

function volumeFacts() {
  const count = (dir, re) => { try { return readdirSync(join(ROOT, dir)).filter((f) => re.test(f)).length } catch { return null } }
  const size = (dir) => {
    let total = 0
    const walk = (p) => { for (const e of readdirSync(p, { withFileTypes: true })) { const q = join(p, e.name); if (e.isDirectory()) walk(q); else total += statSync(q).size } }
    try { walk(join(ROOT, dir)) } catch { return null }
    return total
  }
  let sessions = null
  try { sessions = readdirSync(join(DSH_HOME, 'sessions', WS_BUCKET)).length } catch { /* missing bucket */ }
  return {
    workspace: ROOT,
    reqRecords: count('state/req', /^REQ-\d+\.md$/), taskRecords: count('state/task', /^TASK-\d+\.md$/),
    testRecords: count('state/test', /^TEST-\d+\.md$/), analysisRecords: count('docs/analysis', /\.json$/),
    caseRecords: count('docs/cases', /\.json$/), stateBytes: size('state'), sessionsInWorkspace: sessions,
    longSessionId: LONG_SESSION,
    shortSessionId: SHORT_SESSION,
    measuredSessions: { long: LONG_SESSION, short: SHORT_SESSION },
    measuredTaskIds: (() => { try { return readdirSync(join(ROOT, 'state/task')).filter((f) => /^TASK-\d+\.md$/.test(f)).map((f) => frontmatter(readFileSync(join(ROOT, 'state/task', f), 'utf8'))).filter((fm) => fm.status === 'done' && (fm.updatedAt ?? '').startsWith(record.capturedAt.slice(0, 10))).map((fm) => fm.id).filter(Boolean).sort() } catch { return null } })(),
    sessionsInWorkspaceNote: 'observed background count; the application itself creates an empty default session on a cold browser load, so this count is not part of the measured list and is not compared',
    ledgerNote: 'workspace file counts and the background session count are observed at run time and are not the measured list; the measured list is measuredSessions, measuredTaskIds and the sessions in workflow.sessions',
  }
}

const INIT_SCRIPT = `(() => {
  const state = { marks: {}, paint: {}, longtasks: [], lcp: null, cls: 0 }
  window.__h01 = state
  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
  const composer = () => { const el = document.querySelector('[data-composer-input][contenteditable="true"], [data-composer-input] [contenteditable="true"]'); return visible(el) && el.getAttribute('aria-disabled') !== 'true' ? el : null }
  const chatText = () => { for (const el of document.querySelectorAll('[data-chat-node-key]')) if ((el.innerText || '').trim().length > 0) return true; return false }
  const conds = {
    first_visible_text: () => { try { return document.body && document.body.innerText.trim().length > 0 } catch { return false } },
    list_ready: () => document.querySelectorAll('button[aria-label^="Session actions for"]').length > 0,
    composer_ready: () => !!composer(),
    chat_node: () => document.querySelectorAll('[data-chat-node-key]').length > 0,
    chat_text: chatText,
    panel: () => { const p = document.getElementById('ps-panel'); return !!(p && (p.innerText || '').trim().length > 0) },
    rightbar: () => { const p = document.querySelector('[data-sidebar-right-panel]'); return !!(p && (p.innerText || '').trim().length > 0) },
  }
  const mark = (name) => { if (state.marks[name] == null) state.marks[name] = performance.now() }
  const tick = () => { for (const [k, fn] of Object.entries(conds)) if (state.marks[k] == null) { try { if (fn()) mark(k) } catch {} } requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) state.paint[e.name] = e.startTime }).observe({ type: 'paint', buffered: true }) } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) state.lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true }) } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) state.longtasks.push({ start: e.startTime, duration: e.duration }) }).observe({ type: 'longtask', buffered: true }) } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) state.cls += e.value }).observe({ type: 'layout-shift', buffered: true }) } catch {}
  window.__h01Now = () => performance.now()
  window.__h01Wait = (name, timeoutMs = 30000) => new Promise((resolve, reject) => {
    const t0 = performance.now()
    const check = () => { try { if (conds[name]()) return resolve(performance.now()) } catch {} if (performance.now() - t0 > timeoutMs) return reject(new Error('timeout:' + name)); requestAnimationFrame(check) }
    check()
  })
  window.__h01WaitTurn = (timeoutMs = 120000) => new Promise((resolve, reject) => {
    const t0 = performance.now(); let first = null; let lastLen = -1; let stableSince = 0
    const tickTurn = () => {
      const nodes = Array.from(document.querySelectorAll('[data-chat-node-key]'))
      const text = nodes.map((n) => n.innerText || '').join('')
      if (first === null && text.trim().length > 0) first = performance.now()
      const running = document.querySelectorAll('[data-chat-running]').length > 0
      if (first !== null && !running && text.length > 0) {
        if (text.length === lastLen) { if (stableSince && performance.now() - stableSince >= 700) return resolve({ first_text_ms: first, result_ms: performance.now(), nodes: nodes.length, chars: text.length }) }
        else { lastLen = text.length; stableSince = performance.now() }
      } else { lastLen = text.length; stableSince = 0 }
      if (performance.now() - t0 > timeoutMs) return reject(new Error('turn timeout'))
      requestAnimationFrame(tickTurn)
    }
    tickTurn()
  })
})()`

function sanitizePath(url) {
  try { const u = new URL(url); return u.pathname + (u.search ? '?<query>' : '') } catch { return '?' }
}

async function uiMeasurements() {
  const require = createRequire(join(ROOT, '.tools', 'index.js'))
  const { chromium } = require('playwright-core')
  let browser
  try { browser = await chromium.launch({ headless: true }) }
  catch { browser = await chromium.launch({ channel: 'chrome' }) }
  record.environment.browser = browser.version()
  const loginRaw = readFileSync(join(DSH_HOME, 'web-url.txt'), 'utf8').trim()
  const loginUrl = new URL(loginRaw)
  const viewport = { width: 1440, height: 900 }
  const ctx = await browser.newContext({ viewport })
  await ctx.addInitScript({ content: INIT_SCRIPT })
  const page = await ctx.newPage()
  let net = { requests: 0, failed: 0, errors: 0, api: 0, paths: {} }
  page.on('request', (r) => { net.requests += 1; const p = sanitizePath(r.url()); if (p.startsWith('/api/') || p.startsWith('/sidebar/api/')) net.api += 1; net.paths[p] = (net.paths[p] || 0) + 1 })
  page.on('requestfailed', () => { net.failed += 1 })
  page.on('response', (r) => { if (r.status() >= 400) net.errors += 1 })
  page.on('pageerror', () => { net.errors += 1 })

  const collect = async () => page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const res = performance.getEntriesByType('resource')
    const byType = {}
    for (const e of res) { const k = e.initiatorType || 'other'; byType[k] = byType[k] || { count: 0, transfer: 0, encoded: 0 }; byType[k].count += 1; byType[k].transfer += e.transferSize || 0; byType[k].encoded += e.encodedBodySize || 0 }
    return {
      marks: window.__h01.marks, paint: window.__h01.paint, lcp: window.__h01.lcp, cls: window.__h01.cls,
      longtasks: window.__h01.longtasks,
      navigation: nav ? { ttfb_ms: nav.responseStart, domContentLoaded_ms: nav.domContentLoadedEventEnd, load_ms: nav.loadEventEnd, transferSize: nav.transferSize, encodedBodySize: nav.encodedBodySize } : null,
      resources: { count: res.length, transfer: res.reduce((a, e) => a + (e.transferSize || 0), 0), encoded: res.reduce((a, e) => a + (e.encodedBodySize || 0), 0), byType },
    }
  })
  const launchFrom = async (url, thisNet) => {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.evaluate(() => window.__h01Wait('list_ready', 30000)).catch(() => null)
    await page.evaluate(() => window.__h01Wait('composer_ready', 30000)).catch(() => null)
    await page.waitForTimeout(1200)
    const raw = await collect()
    const marks = raw.marks
    return {
      stages: {
        first_visible_text_ms: marks.first_visible_text ?? null,
        list_ready_ms: marks.list_ready ?? null,
        composer_ready_ms: marks.composer_ready ?? null,
      },
      rendering: {
        fcp_ms: raw.paint['first-contentful-paint'] ?? null,
        lcp_ms: raw.lcp ?? null,
        layout_shift: raw.cls,
        long_tasks: raw.longtasks.length,
        long_tasks_total_ms: raw.longtasks.reduce((a, l) => a + l.duration, 0),
        long_tasks_max_ms: raw.longtasks.reduce((a, l) => Math.max(a, l.duration), 0),
      },
      navigation: raw.navigation,
      network: { requests: thisNet.requests, api_requests: thisNet.api, failed: thisNet.failed, http_or_page_errors: thisNet.errors, resources: raw.resources, requestPaths: thisNet.paths },
      console_errors: thisNet.errors,
    }
  }

  // Cold: fresh context, token login, empty cache.
  net = { requests: 0, failed: 0, errors: 0, api: 0, paths: {} }
  try { record.launches.cold = await launchFrom(loginUrl.href, net) }
  catch (e) { record.launches.cold = null; miss('launches.cold', 'cold navigation failed: ' + e.message) }

  // Repeat: same context, warm cache and session cookie.
  net = { requests: 0, failed: 0, errors: 0, api: 0, paths: {} }
  try { record.launches.repeat = await launchFrom(BASE_URL, net) }
  catch (e) { record.launches.repeat = null; miss('launches.repeat', 'repeat navigation failed: ' + e.message) }
  for (const key of ['cold', 'repeat']) {
    const l = record.launches[key]
    if (l) for (const [k, v] of Object.entries(l.stages)) if (v === null) miss(`launches.${key}.stages.${k}`, 'the stage was not observed by the in-page observer')
  }

  await page.waitForTimeout(1500)

  // Long chat: open the task's root chat through the session search.
  const long = { sessionId: LONG_SESSION }
  try {
    const longMeta = parseSession(sessionPathFor(LONG_SESSION))
    long.stored = {
      title: longMeta.title, messageCounts: longMeta.messageCounts, requests: longMeta.requests, tokens: longMeta.tokens,
      stepCount: longMeta.stepCount, stepMedianMs: longMeta.stepMedianMs, firstRecordAt: longMeta.firstRecordAt, lastRecordAt: longMeta.lastRecordAt, wallMs: longMeta.wallMs,
    }
    const expectedNodes = (longMeta.recordCounts['assistant/message'] || 0) + (longMeta.recordCounts['tool/call'] || 0) + (longMeta.recordCounts['user/message'] || 0) + (longMeta.recordCounts['command/run'] || 0)
    long.expectedUiNodes = expectedNodes
    net = { requests: 0, failed: 0, errors: 0, api: 0, paths: {} }
    await page.getByRole('button', { name: 'Search sessions' }).first().click()
    await page.waitForTimeout(300)
    const search = page.locator('input[placeholder="Search session names"]').first()
    await search.fill(longMeta.title)
    await page.waitForTimeout(900)
    const target = page.getByText(longMeta.title, { exact: false }).first()
    const clickStart = await page.evaluate(() => window.__h01Now())
    await target.click({ timeout: 10000 })
    const nodeAt = await page.evaluate(() => window.__h01Wait('chat_node', 30000)).catch(() => null)
    const textAt = await page.evaluate(() => window.__h01Wait('chat_text', 30000)).catch(() => null)
    const inputAt = await page.evaluate(() => window.__h01Wait('composer_ready', 30000)).catch(() => null)
    await page.waitForTimeout(600)
    const uiState = await page.evaluate(() => ({ nodes: document.querySelectorAll('[data-chat-node-key]').length, turns: document.querySelectorAll('[data-chat-turn]').length, running: document.querySelectorAll('[data-chat-running]').length > 0 }))
    const snap1 = parseSession(sessionPathFor(LONG_SESSION))
    await page.waitForTimeout(500)
    const snap2 = parseSession(sessionPathFor(LONG_SESSION))
    const stable = JSON.stringify(snap1.recordCounts) === JSON.stringify(snap2.recordCounts)
    const nodesAfter = await page.evaluate(() => document.querySelectorAll('[data-chat-node-key]').length)
    const expectedAfter = (snap2.recordCounts['assistant/message'] || 0) + (snap2.recordCounts['tool/call'] || 0) + (snap2.recordCounts['user/message'] || 0) + (snap2.recordCounts['command/run'] || 0)
    long.stored = {
      title: snap2.title, messageCounts: snap2.messageCounts, requests: snap2.requests, tokens: snap2.tokens,
      stepCount: snap2.stepCount, stepMedianMs: snap2.stepMedianMs, firstRecordAt: snap2.firstRecordAt, lastRecordAt: snap2.lastRecordAt, wallMs: snap2.wallMs,
    }
    long.expectedUiNodes = expectedAfter
    long.ui = {
      history_ms: nodeAt === null ? null : nodeAt - clickStart,
      first_text_ms: textAt === null ? null : textAt - clickStart,
      input_ready_ms: inputAt === null ? null : inputAt - clickStart,
      nodes_rendered: nodesAfter, turns_rendered: uiState.turns,
      completeness: stable && expectedAfter > 0 && nodesAfter >= expectedAfter ? true : null,
      storedStable: stable,
    }
    long.network = { requests: net.requests, api_requests: net.api, failed: net.failed, http_or_page_errors: net.errors }
    if (long.ui.history_ms === null) miss('chats.long.ui.history_ms', 'no chat node appeared after opening the session')
    if (long.ui.first_text_ms === null) miss('chats.long.ui.first_text_ms', 'no chat text appeared after opening the session')
    if (long.ui.input_ready_ms === null) miss('chats.long.ui.input_ready_ms', 'the composer did not become editable')
    if (long.ui.completeness === null) miss('chats.long.ui.completeness', `the rendered node count (${nodesAfter}) does not cover the stored node count (${expectedAfter}) or the session changed during the measurement`)
    // Panel: project-state panel trigger, fallback to the right-sidebar Tasks panel.
    const triggerCount = await page.locator('button[aria-label]').evaluateAll((els) => els.filter((e) => /Unfinished tasks|Requirements that owe proof|Counts unavailable/.test(e.getAttribute('aria-label') || '')).length)
    if (triggerCount > 0) {
      const panelButton = page.locator('button[aria-label*="Unfinished tasks"], button[aria-label*="Requirements that owe proof"], button[aria-label*="Counts unavailable"]').first()
      const t = await page.evaluate(() => window.__h01Now())
      await panelButton.click()
      const panelAt = await page.evaluate(() => window.__h01Wait('panel', 15000)).catch(() => null)
      long.panel = { kind: 'project-state-panel', ready_ms: panelAt === null ? null : panelAt - t }
      if (panelAt === null) miss('chats.long.panel.ready_ms', 'the project-state panel did not show content after the trigger click')
    } else {
      try {
        await page.getByRole('button', { name: 'Open right sidebar' }).first().click()
        await page.waitForTimeout(400)
        const tasksTab = page.getByRole('button', { name: /^Tasks\b/ }).first()
        const t = await page.evaluate(() => window.__h01Now())
        await tasksTab.click()
        const at = await page.evaluate(() => window.__h01Wait('rightbar', 15000)).catch(() => null)
        long.panel = { kind: 'right-sidebar-tasks', ready_ms: at === null ? null : at - t }
        if (at === null) miss('chats.long.panel.ready_ms', 'the right-sidebar Tasks panel did not show content')
      } catch (e) {
        long.panel = null
        miss('chats.long.panel', 'neither the project-state trigger nor the right-sidebar Tasks tab was reachable: ' + e.message)
      }
    }
    long.snapshotStable = true
  } catch (e) {
    long.error = e.message
    miss('chats.long', 'the long chat could not be measured: ' + e.message)
  }
  record.chats.long = long

  // Short chat: reuse an existing short chat; no chat and no turn is created.
  const short = { sessionId: SHORT_SESSION }
  try {
    const shortFile = sessionPathFor(SHORT_SESSION)
    if (!shortFile) throw new Error('the existing short chat session file was not found')
    const meta = parseSession(shortFile)
    short.stored = {
      title: meta.title, messageCounts: meta.messageCounts, requests: meta.requests, tokens: meta.tokens,
      firstRecordAt: meta.firstRecordAt, lastRecordAt: meta.lastRecordAt,
    }
    net = { requests: 0, failed: 0, errors: 0, api: 0, paths: {} }
    const row = page.locator(`[data-testid="session:${SHORT_SESSION}"]`)
    let clickStart
    if (await row.count() && await row.isVisible().catch(() => false)) {
      clickStart = await page.evaluate(() => window.__h01Now())
      await row.click({ timeout: 10000 })
    } else {
      await page.getByRole('button', { name: 'Search sessions' }).first().click()
      await page.waitForTimeout(300)
      await page.locator('input[placeholder="Search session names"]').first().fill(meta.title)
      await page.waitForTimeout(900)
      clickStart = await page.evaluate(() => window.__h01Now())
      await page.getByText(meta.title, { exact: false }).first().click({ timeout: 10000 })
    }
    const nodeAt = await page.evaluate(() => window.__h01Wait('chat_node', 30000)).catch(() => null)
    const textAt = await page.evaluate(() => window.__h01Wait('chat_text', 30000)).catch(() => null)
    const inputAt = await page.evaluate(() => window.__h01Wait('composer_ready', 30000)).catch(() => null)
    await page.waitForTimeout(600)
    const snap1 = parseSession(shortFile)
    await page.waitForTimeout(400)
    const snap2 = parseSession(shortFile)
    const stable = JSON.stringify(snap1.recordCounts) === JSON.stringify(snap2.recordCounts)
    const uiState = await page.evaluate(() => ({ nodes: document.querySelectorAll('[data-chat-node-key]').length, turns: document.querySelectorAll('[data-chat-turn]').length }))
    const expected = (snap2.recordCounts['assistant/message'] || 0) + (snap2.recordCounts['tool/call'] || 0) + (snap2.recordCounts['user/message'] || 0) + (snap2.recordCounts['command/run'] || 0)
    short.expectedUiNodes = expected
    short.ui = {
      history_ms: nodeAt === null ? null : nodeAt - clickStart,
      first_text_ms: textAt === null ? null : textAt - clickStart,
      input_ready_ms: inputAt === null ? null : inputAt - clickStart,
      nodes_rendered: uiState.nodes, turns_rendered: uiState.turns,
      completeness: stable && expected > 0 && uiState.nodes >= expected ? true : null,
      storedStable: stable,
    }
    short.network = { requests: net.requests, api_requests: net.api, failed: net.failed, http_or_page_errors: net.errors, requestPaths: net.paths }
    if (short.ui.history_ms === null) miss('chats.short.ui.history_ms', 'no chat node appeared after opening the existing short chat')
    if (short.ui.first_text_ms === null) miss('chats.short.ui.first_text_ms', 'no chat text appeared after opening the existing short chat')
    if (short.ui.input_ready_ms === null) miss('chats.short.ui.input_ready_ms', 'the composer did not become editable')
    if (short.ui.completeness === null) miss('chats.short.ui.completeness', `the rendered node count (${uiState.nodes}) does not cover the stored node count (${expected}) or the session changed during the measurement`)
    if (meta.messageCounts.assistantMessages === 0) miss('chats.short.stored.messageCounts.assistantMessages', 'the existing short chat has no assistant message')
    if (meta.requests === 0) miss('chats.short.stored.requests', 'the existing short chat has no usage record')
  } catch (e) {
    short.error = e.message
    miss('chats.short', 'the existing short chat could not be measured: ' + e.message)
  }
  record.chats.short = short

  await ctx.close()
  await browser.close()
}

function comparableMetrics() {
  const l = (key) => {
    const v = record.launches[key]
    if (!v) return {}
    return {
      [`launches.${key}.stages.first_visible_text_ms`]: v.stages.first_visible_text_ms,
      [`launches.${key}.stages.list_ready_ms`]: v.stages.list_ready_ms,
      [`launches.${key}.stages.composer_ready_ms`]: v.stages.composer_ready_ms,
      [`launches.${key}.navigation.ttfb_ms`]: v.navigation?.ttfb_ms ?? null,
      [`launches.${key}.navigation.domContentLoaded_ms`]: v.navigation?.domContentLoaded_ms ?? null,
      [`launches.${key}.navigation.load_ms`]: v.navigation?.load_ms ?? null,
      [`launches.${key}.rendering.fcp_ms`]: v.rendering.fcp_ms,
      [`launches.${key}.rendering.lcp_ms`]: v.rendering.lcp_ms,
      [`launches.${key}.rendering.long_tasks_total_ms`]: v.rendering.long_tasks_total_ms,
      [`launches.${key}.network.requests`]: v.network.requests,
      [`launches.${key}.network.api_requests`]: v.network.api_requests,
      [`launches.${key}.network.resources.transfer`]: v.network.resources.transfer,
    }
  }
  const c = {
    'chats.short.ui.history_ms': record.chats.short?.ui?.history_ms ?? null,
    'chats.short.ui.first_text_ms': record.chats.short?.ui?.first_text_ms ?? null,
    'chats.short.ui.input_ready_ms': record.chats.short?.ui?.input_ready_ms ?? null,
    'chats.short.stored.requests': record.chats.short?.stored?.requests ?? null,
    'chats.short.stored.tokens.billed': record.chats.short?.stored?.tokens?.billed ?? null,
    'chats.long.ui.history_ms': record.chats.long?.ui?.history_ms ?? null,
    'chats.long.ui.first_text_ms': record.chats.long?.ui?.first_text_ms ?? null,
    'chats.long.ui.input_ready_ms': record.chats.long?.ui?.input_ready_ms ?? null,
    'chats.long.panel.ready_ms': record.chats.long?.panel?.ready_ms ?? null,
    'chats.long.stored.requests': record.chats.long?.stored?.requests ?? null,
    'chats.long.stored.tokens.billed': record.chats.long?.stored?.tokens?.billed ?? null,
  }
  return { ...l('cold'), ...l('repeat'), ...c }
}

function compare(baselinePath) {
  const file = baselinePath || join(ROOT, 'docs/cases/h01-baseline/baseline-2026-12-16.json')
  if (!existsSync(file)) { miss('comparison', `the previous record ${file} was not found`); return }
  const prev = JSON.parse(readFileSync(file, 'utf8'))
  if (prev.method?.id !== record.method.id || prev.method?.driverSha256 !== record.method.driverSha256) {
    miss('comparison', 'the previous record was produced by another method or driver version')
    return
  }
  const now = comparableMetrics()
  const then = {}
  const flat = (obj, prefix = '') => { for (const [k, v] of Object.entries(obj)) { if (v !== null && typeof v === 'object' && !Array.isArray(v)) flat(v, prefix + k + '.'); else then[prefix + k] = v } }
  flat(prev.launches ?? {}, 'launches.'); flat(prev.chats ?? {}, 'chats.')
  const metrics = {}
  for (const [key, value] of Object.entries(now)) {
    const old = key.startsWith('launches.') || key.startsWith('chats.') ? then[key] : undefined
    if (typeof value !== 'number' || typeof old !== 'number') continue
    metrics[key] = { baseline: old, repeat: value, delta: +(value - old).toFixed(2), deltaPct: old === 0 ? null : +(((value - old) / old) * 100).toFixed(1) }
  }
  record.comparison = {
    baselineFile: file.replace(ROOT + '/', ''), baselineLabel: prev.label, baselineCapturedAt: prev.capturedAt,
    sameMethod: true, sameDriver: true,
    environmentSame: prev.deployment?.pid === record.deployment?.pid && prev.deployment?.startedAt === record.deployment?.startedAt && prev.deployment?.profileSha256 === record.deployment?.profileSha256 && prev.environment?.dshVersion === record.environment?.dshVersion,
    metrics,
    note: 'Descriptive timing deltas of the same method; no threshold. Missing values are skipped, never zero.',
  }
}

async function main() {
  if (!OUT) { process.stderr.write('h01-baseline/driver: --out <file> is required\n'); process.exit(2) }
  try { record.deployment = deploymentFacts() } catch (e) { record.deployment.error = e.message }
  try { record.environment = { ...environmentFacts(), ...{ deployment: record.deployment } } } catch (e) { miss('environment', e.message) }
  try { record.volume = volumeFacts() } catch (e) { record.volume = null; miss('volume', e.message) }
  try { await uiMeasurements() } catch (e) { miss('launches', 'browser measurement failed: ' + e.message); if (!record.launches.cold) miss('launches.cold', 'browser measurement failed'); if (!record.launches.repeat) miss('launches.repeat', 'browser measurement failed') }
  try { record.workflow = workflowFacts() } catch (e) { record.workflow = null; miss('workflow', 'workflow measurement failed: ' + e.message) }
  // The preparation time is the measured wall-clock to open the long chat to input readiness.
  const prep = record.chats.long?.ui?.input_ready_ms ?? record.chats.short?.ui?.input_ready_ms ?? null
  record.savings.preparationMs = prep
  if (prep === null) miss('savings.preparationMs', 'no measured preparation interval was available')
  else record.savings.potentialMs = (record.savings.exampleN - 1) * prep
  record.limitations.push(
    'The running harness process was not restarted, so process cold start was not measured; the cold figure is a fresh browser context against the running deployment.',
    'Timings were taken on the shared live deployment; concurrent sessions and processes can add noise and were not isolated.',
    'A chat answer is not a task acceptance; the accepted-result measure comes from the tasks closed today in the state ledger, not from the chat turns.',
    'No optimisation was applied; these are baseline numbers only.',
  )
  if (LABEL !== 'baseline') {
    try { compare(BASELINE || join(ROOT, 'docs/cases/h01-baseline/baseline-2026-12-16.json')) } catch (e) { miss('comparison', 'comparison failed: ' + e.message) }
  }
  mkdirSync(dirname(resolve(OUT)), { recursive: true })
  writeFileSync(resolve(OUT), JSON.stringify(record, null, 2) + '\n')
  const summary = {
    label: record.label, out: OUT, capturedAt: record.capturedAt,
    dshVersion: record.deployment.dshVersion, profileSha256: record.deployment.profileSha256,
    cold: record.launches.cold?.stages ?? null, repeat: record.launches.repeat?.stages ?? null,
    short: record.chats.short?.ui ?? null, long: record.chats.long?.ui ?? null,
    longPanel: record.chats.long?.panel ?? null,
    missing: Object.keys(record.missing).length, comparisonMetrics: Object.keys(record.comparison?.metrics ?? {}).length,
  }
  process.stdout.write(JSON.stringify(summary, null, 2) + '\n')
}

await main()
