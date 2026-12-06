// Acceptance driver: the opening history snapshot of a long chat is bounded in bytes, keeps the
// newest messages and loses no drawn record; a short chat's snapshot is untouched.
//
// Oracle: docs/analysis/panel-performance.json — R-1 (REQ-351) and its acceptance ("клиент читает и
// рисует только то, что показывает", "чат с длинной историей без многосекундной задержки") plus
// P-AC-1..3; the ceiling, the newest-six rule and the no-loss rule come from that contract. The
// fixture numbers come from the machine: the largest session log under the live home (about 12.9 MB
// of JSONL) and a short session log.
//
// Public input: the session controller's history() builder, as the panel calls it (client request
// maxMessages / turnWindow, older pages by beforeSeq). The driver imports it twice: from the patched
// package copy (the candidate) and from the installed package (what the owner runs today), and reads
// the logs; it starts no server and writes nothing outside its own temporary decompression.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const CEILING_BYTES = 512 * 1024
const OPENING_REQUEST = { maxMessages: 500, turnWindow: { minMessages: 50, minTurns: 2 } }
const MESSAGE = new Set(['user/message', 'assistant/message'])
const DRAWN = new Set(['user/message', 'assistant/message', 'tool/call', 'tool/result'])
const WORK = join(ROOT, '.tmp', 'history-budget')

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail: String(detail).slice(0, 900) })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

// ── where the two packages and the logs are ────────────────────────────────────────────────────
function installedPackage() {
  const candidates = [
    process.env.HB_INSTALLED,
    process.env.APPDATA === undefined ? undefined : join(process.env.APPDATA, 'npm', 'node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-api-session-controller'),
    join(homedir(), 'AppData', 'Roaming', 'npm', 'node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-api-session-controller'),
    '/usr/local/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-api-session-controller',
    '/usr/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-api-session-controller',
  ].filter((entry) => typeof entry === 'string')
  return candidates.find((dir) => existsSync(join(dir, 'package.json'))) ?? ''
}

function decompress(file, dir) {
  const out = join(dir, `${Date.now()}-${file.split(/[\\/]/).pop()}.jsonl`)
  execFileSync('zstd', ['-d', '-q', '-f', file, '-o', out], { stdio: ['ignore', 'ignore', 'pipe'] })
  return out
}

function fixtureLogs(dir) {
  const big = join(dir, 'session-cd756e68-f983-4cd0-83c2-2fe7d1ab84df.jsonl')
  const short = join(dir, 'short-37074e0b.jsonl')
  if (existsSync(big) && existsSync(short)) return { big, short, from: 'decompressed logs' }
  // Fallback: decompress the largest and the smallest session log of the live home, read-only.
  const sessions = join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'sessions')
  if (!existsSync(sessions)) return { big: '', short: '', from: `no logs at ${dir} and no ${sessions}` }
  const files = []
  const walk = (path) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const next = join(path, entry.name)
      if (entry.isDirectory()) walk(next)
      else if (entry.name.endsWith('.jsonl.zstd')) files.push(next)
    }
  }
  walk(sessions)
  files.sort((a, b) => readFileSync(b).length - readFileSync(a).length)
  if (files.length === 0) return { big: '', short: '', from: `no session logs under ${sessions}` }
  const bigFile = decompress(files[0], dir)
  const shortFile = decompress(files[files.length - 1], dir)
  return { big: bigFile, short: shortFile, from: `decompressed ${files[0]} and ${files[files.length - 1]}` }
}

// ── the client's request against a package's history() ─────────────────────────────────────────
async function builder(dir) {
  const { history } = await import(pathToFileURL(join(dir, 'lib', 'types', 'history', 'controller.js')).href)
  return history
}

function readLog(file) {
  const lines = readFileSync(file, 'utf8').split('\n').filter((line) => line.length > 0)
  const header = JSON.parse(lines[0])
  const events = lines.slice(1).map((line) => JSON.parse(line))
  return { header, events, cursor: events[events.length - 1].seq }
}

const sizeOf = (records) => ({ records: records.length, bytes: Buffer.byteLength(JSON.stringify(records)) })
const meta = (record) => ({ seq: record?.event?.seq, type: record?.event?.type })
const drawnSeq = (records) => records.filter((record) => DRAWN.has(record.event.type)).map((record) => record.event.seq)
const messageSeq = (records) => records.filter((record) => MESSAGE.has(record.event.type)).map((record) => record.event.seq)

function openingOf(history, log) {
  return history({ cursor: log.cursor, events: log.events, header: { cwd: log.header.cwd }, inheritedEventCount: 0 }, { address: { kind: 'session', sessionId: log.header.id }, ...OPENING_REQUEST })
}

function scrollAll(history, log) {
  const pages = [openingOf(history, log)]
  while (pages[pages.length - 1].hasMore && pages.length < 500) {
    const before = pages[pages.length - 1].records[0].event.seq
    pages.push(history({ cursor: log.cursor, events: log.events, header: { cwd: log.header.cwd }, inheritedEventCount: 0 }, { address: { kind: 'session', sessionId: log.header.id }, beforeSeq: before, ...OPENING_REQUEST }))
  }
  const seen = new Set()
  let duplicates = 0
  for (const page of pages) for (const seq of page.records.map((record) => record.event.seq)) {
    if (seen.has(seq)) duplicates += 1
    seen.add(seq)
  }
  const missing = []
  for (let seq = 0; seq <= log.cursor; seq += 1) if (!seen.has(seq)) missing.push(seq)
  return { pages: pages.length, seen, duplicates, missing, complete: pages[pages.length - 1].hasMore !== true, oldestSeq: pages[pages.length - 1].records[0]?.event?.seq, lastHasMore: pages[pages.length - 1].hasMore }
}

const patchedDir = join(WORK, 'patched', 'dsh-api-session-controller')
const installedDir = installedPackage()
let historyPatched = null
let historyInstalled = null
try {
  if (!existsSync(join(patchedDir, 'package.json'))) throw new Error(`no patched package at ${patchedDir}`)
  historyPatched = await builder(patchedDir)
} catch (error) {
  check('patched-package-loads', false, error?.message ?? String(error))
}
try {
  if (installedDir === '') throw new Error('the installed package is not installed where the driver looks')
  historyInstalled = await builder(installedDir)
  check('installed-package-loads', true, installedDir)
} catch (error) {
  check('installed-package-loads', false, error?.message ?? String(error))
}

let logs = { big: '', short: '', from: '' }
const tempDir = mkdtempSync(join(tmpdir(), 'hb-opening-'))
try {
  logs = fixtureLogs(join(WORK, 'logs'))
  check('long-session-log-present', logs.big !== '' && existsSync(logs.big), logs.big === '' ? logs.from : `${logs.big} (${readFileSync(logs.big).length} bytes)`)
  check('short-session-log-present', logs.short !== '' && existsSync(logs.short), logs.short === '' ? logs.from : `${logs.short} (${readFileSync(logs.short).length} bytes)`)

  if (historyPatched !== null && historyInstalled !== null && logs.big !== '' && logs.short !== '') {
    const long = readLog(logs.big)
    const short = readLog(logs.short)

    // ── the candidate: bounded opening snapshot on the largest log ─────────────────────────────
    const opening = openingOf(historyPatched, long)
    const openingSize = sizeOf(opening.records)
    check('opening-snapshot-is-bounded-in-bytes', openingSize.bytes <= CEILING_BYTES, `${openingSize.bytes} bytes / ${openingSize.records} records, ceiling ${CEILING_BYTES}`)
    check('bounded-opening-still-has-older-pages', opening.hasMore === true, JSON.stringify(opening.hasMore))
    const lastSix = messageSeq(long.events.filter((event) => MESSAGE.has(event.type)).map((event) => ({ event }))).slice(-6)
    const openingMessages = new Set(messageSeq(opening.records))
    check('newest-six-messages-are-in-the-opening', lastSix.length === 6 && lastSix.every((seq) => openingMessages.has(seq)), JSON.stringify({ lastSix, inOpening: [...openingMessages] }))
    check('opening-shows-messages-at-all', openingMessages.size > 0, `${openingMessages.size} message record(s)`)

    // What the owner's package shows today, for the two comparisons that need a baseline.
    const installedOpening = openingOf(historyInstalled, long)
    const installedSize = sizeOf(installedOpening.records)
    check('the-ceiling-check-is-not-vacuous', installedSize.bytes > CEILING_BYTES, `installed package opening ${installedSize.bytes} bytes / ${installedSize.records} records`)
    check('the-patched-opening-is-smaller-than-the-installed-one', openingSize.bytes < installedSize.bytes, `${openingSize.bytes} < ${installedSize.bytes}`)

    // ── scroll to the beginning: the oldest page is there, no duplicates ───────────────────────
    const scroll = scrollAll(historyPatched, long)
    check('scroll-reaches-the-beginning', scroll.complete === true && scroll.oldestSeq === 0 && scroll.duplicates === 0, `pages ${scroll.pages}, last hasMore ${scroll.lastHasMore}, oldest seq ${scroll.oldestSeq}, duplicates ${scroll.duplicates}`)
    check('scroll-has-no-duplicates', scroll.duplicates === 0, `${scroll.duplicates} duplicate seq(s)`)
    const drawnInLog = long.events.filter((event) => DRAWN.has(event.type)).map((event) => event.seq)
    const drawnMissing = drawnInLog.filter((seq) => !scroll.seen.has(seq))
    check('scroll-covers-every-drawn-record', drawnMissing.length === 0, `${drawnMissing.length} of ${drawnInLog.length} drawn record(s) unreachable: ${JSON.stringify(drawnMissing.slice(0, 10))}`)

    // ── the opening snapshot carries no record the panel cannot draw ───────────────────────────
    const undrawable = new Set(['job/registered', 'job/settled', 'session-log-deepseek/delivery-accepted'])
    const undrawableInOpening = opening.records.filter((record) => undrawable.has(record.event.type))
    check('opening-has-no-undrawable-record', undrawableInOpening.length === 0, `${undrawableInOpening.length} undrawable record(s)`)

    // ── no drawn record of the installed opening is lost from the patched view ────────────────
    const lost = drawnSeq(installedOpening.records).filter((seq) => !scroll.seen.has(seq))
    check('no-drawn-record-is-lost', lost.length === 0, `${lost.length} drawn record(s) of the installed opening are not reachable: ${JSON.stringify(lost.slice(0, 10))}`)

    // ── a short chat renders exactly as before ────────────────────────────────────────────────
    const shortPatched = openingOf(historyPatched, short)
    const shortInstalled = openingOf(historyInstalled, short)
    check('short-chat-snapshot-unchanged', sizeOf(shortPatched.records).bytes === sizeOf(shortInstalled.records).bytes && JSON.stringify(shortPatched.records.map(meta)) === JSON.stringify(shortInstalled.records.map(meta)), JSON.stringify({ patched: sizeOf(shortPatched.records), installed: sizeOf(shortInstalled.records) }))
  }
} finally {
  try { rmSync(tempDir, { recursive: true, force: true }) } catch { /* best effort */ }
}

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const failed = results.filter((entry) => !entry.pass)
const summary = {
  metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length },
  coveredCriterionIds: ['P-AC-1', 'P-AC-2', 'P-AC-3'],
  results: results.map(({ name, pass, detail }) => ({ name, pass, detail })),
}
console.log(JSON.stringify({ root: ROOT, patched: patchedDir, installed: installedDir, logs, results, failed: failed.map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
