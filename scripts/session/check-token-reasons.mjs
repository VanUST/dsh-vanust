#!/usr/bin/env node
/**
 * PURPOSE
 *   Hold the fresh-token breakdown of `analyse-corpus.mjs` to its requirement: fresh
 *   (cache-miss) input is charged to FOUR causes — sessionStart, compaction, retry,
 *   growth — each with its own share, and each priced in dollars at the deepseek-flash
 *   tariff with peak hours applied. A report that collapses the causes into one counter
 *   still sums to the right number, so only a check that reads the four counts separately
 *   can tell the two apart; this is that check.
 *
 * INPUTS
 *   --analyse <file>   the implementation under test (default: analyse-corpus.mjs beside this file).
 *   No corpus is read from the machine: the check builds a small corpus whose four causes,
 *   peak-hour boundaries and token amounts are known in advance, so the numbers it asserts
 *   are facts about the requirement rather than a replay of one machine's history.
 *
 * OUTPUTS
 *   One `ok`/`FAIL` line per claim, then exit 0 when every claim holds and exit 1 otherwise.
 *   With CASE_SUMMARY set it also writes the driver summary the case library reads.
 *
 * KEYWORDS
 *   fresh input, cache miss, reason, share, deepseek-flash tariff, peak hours, price, check
 *
 * BEHAVIOUR ON EDGE CASES
 *   - The fixture states its own instants: Monday 02:30 UTC is peak, Saturday 02:30 UTC is
 *     off-peak, and the window edges (00:59, 01:00, 03:59, 04:00, 05:59, 06:00, 09:59, 10:00)
 *     are asserted one by one, so an off-by-one in the window cannot pass.
 *   - The check runs a COLLAPSED implementation of its own (four names over one counter) and
 *     requires its attribution claims to fail there. That control is not optional: if the
 *     substitution can no longer be applied, the check reports FAIL instead of skipping.
 *   - Chinese public holidays are not modelled anywhere in this pipeline; the check does not
 *     invent them and prices them as the report does (at the peak rate).
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const argOf = (flag, fallback) => {
  const at = argv.indexOf(flag)
  return at >= 0 && argv[at + 1] ? argv[at + 1] : fallback
}
const ANALYSE = resolve(argOf('--analyse', join(HERE, 'analyse-corpus.mjs')))
const control = String(process.env.CASE_NEGATIVE_CONTROL ?? '')

let failures = 0
const check = (ok, message) => {
  process.stdout.write(`${ok ? 'ok  ' : 'FAIL'} ${message}\n`)
  if (!ok) failures += 1
}
const near = (a, b, tol = 1e-6) => typeof a === 'number' && Math.abs(a - b) < tol

// The published deepseek-flash tariff, read 2026-11-30 from
// https://api-docs.deepseek.com/quick_start/pricing: off-peak is half the peak rate and peak
// is 01:00-04:00 plus 06:00-10:00 UTC on weekdays only.
const PER = 1_000_000
const TARIFF = { cacheHit: 0.006, cacheMiss: 0.3, output: 1.2 }
const USD = (tokens, rate, peak) => (tokens / PER) * rate * (peak ? 1 : 0.5)

const MON = Date.parse('2026-11-30T00:00:00Z') // a Monday
const PEAK_INSTANT = MON + 2.5 * 3600_000 // Monday 02:30 UTC
const OFF_INSTANT = Date.parse('2026-11-28T02:30:00Z') // Saturday 02:30 UTC
const BOUNDARIES = [
  { at: MON + 59 * 60_000, label: 'Monday 00:59 UTC' },
  { at: MON + 3600_000, label: 'Monday 01:00 UTC' },
  { at: Date.parse('2026-11-27T03:59:00Z'), label: 'Friday 03:59 UTC' },
  { at: Date.parse('2026-11-27T04:00:00Z'), label: 'Friday 04:00 UTC' },
  { at: Date.parse('2026-11-27T05:59:00Z'), label: 'Friday 05:59 UTC' },
  { at: Date.parse('2026-11-27T06:00:00Z'), label: 'Friday 06:00 UTC' },
  { at: Date.parse('2026-11-27T09:59:00Z'), label: 'Friday 09:59 UTC' },
  { at: Date.parse('2026-11-27T10:00:00Z'), label: 'Friday 10:00 UTC' },
  { at: Date.parse('2026-11-28T07:00:00Z'), label: 'Saturday 07:00 UTC' },
  { at: Date.parse('2026-11-29T02:00:00Z'), label: 'Sunday 02:00 UTC' },
]

/**
 * The fixture: two sessions that between them touch every cause, plus one single-request
 * session per peak-window boundary. The token amounts are distinct per cause, so a misrouted
 * or collapsed bucket cannot sum to the same total.
 */
function fixtureSessions() {
  const session = (id, usage, extra) => ({
    id,
    origin: extra.isSubagent ? 'subagent' : 'top',
    isSubagent: Boolean(extra.isSubagent),
    parentSession: extra.isSubagent ? 'session-a' : null,
    depth: extra.isSubagent ? 1 : 0,
    cwd: 'C:/fixture',
    createdAt: MON,
    model: 'deepseek-flash',
    requests: usage.length,
    summed: usage.reduce((a, u) => a + u.prompt, 0),
    billed: usage.reduce((a, u) => a + u.billed, 0),
    cached: usage.reduce((a, u) => a + u.cached, 0),
    output: usage.reduce((a, u) => a + u.output, 0),
    turns: usage.map((u) => ({ turn: u.turn, time: u.time, chars: 40, preview: 'fixture ask', calls: 0, steps: 1, billed: u.billed, cached: u.cached, promptSum: u.prompt, output: u.output, reasoning: 0 })),
    usage,
    calls: [],
    retryCodes: extra.retryEvents.length ? { SERVER: extra.retryEvents.length } : {},
    retries: extra.retryEvents.length,
    retryEvents: extra.retryEvents,
    compactions: extra.compactionEvents.length,
    compactionSummaries: extra.compactionEvents.length,
    compactionBilled: extra.compactionEvents.reduce((a, e) => a + e.billed, 0),
    compactionCached: extra.compactionEvents.reduce((a, e) => a + e.cached, 0),
    compactionOutput: extra.compactionEvents.reduce((a, e) => a + e.output, 0),
    compactionEvents: extra.compactionEvents,
    cacheMissSteps: 0,
    lowCacheSteps: 0,
    toolCalls: 0,
    toolErrors: 0,
    agentPreset: 'backend',
    sandboxMode: 'workspace-write',
    approvalPolicy: 'never',
    toolListSize: 10,
    stepStarts: usage.length,
  })
  const usage = (turn, step, time, billed, cached, output = 0) => ({ turn, step, time, billed, cached, prompt: billed + cached, output, reasoning: 0 })

  const startAndGrowth = session(
    'session-a',
    [
      usage(1, 1, OFF_INSTANT, 11232, 768, 100), // session start, off peak
      usage(1, 2, OFF_INSTANT, 500, 12500, 100), // ordinary growth, off peak
      usage(2, 1, PEAK_INSTANT, 2000, 18000, 100), // ordinary growth, peak
    ],
    { retryEvents: [], compactionEvents: [] },
  )
  const retryAndCompaction = session(
    'session-b',
    [
      usage(1, 1, OFF_INSTANT, 1000, 9000), // session start
      usage(2, 1, OFF_INSTANT, 30000, 5000), // the provider repeated this request
      usage(2, 2, OFF_INSTANT, 7000, 0), // ordinary growth
      usage(3, 1, OFF_INSTANT, 40000, 1000), // inside the compacted turn
    ],
    { isSubagent: true, retryEvents: [{ turn: 2, step: 1, time: OFF_INSTANT, code: 'SERVER' }], compactionEvents: [{ turn: 3, time: PEAK_INSTANT, billed: 60000, cached: 4000, output: 3000 }] },
  )
  const edgeSessions = BOUNDARIES.map((edge, index) => session(`session-edge-${index}`, [usage(1, 1, edge.at, 1000, 0)], { retryEvents: [], compactionEvents: [] }))
  return [startAndGrowth, retryAndCompaction, ...edgeSessions]
}

/** Run one implementation over the fixture corpus and return its exit code and parsed report. */
function analyse(implementation, corpusPath, jsonPath) {
  const result = spawnSync(process.execPath, [implementation, '--corpus', corpusPath, '--json', jsonPath], { cwd: HERE, encoding: 'utf8' })
  let report = null
  try {
    report = JSON.parse(result.stdout)
  } catch {
    report = null
  }
  return { status: result.status, stderr: String(result.stderr ?? '').trim(), report }
}

/** Read a dotted path out of the report; undefined when any segment is missing. */
const read = (report, path) => path.split('.').reduce((node, key) => (node === null || node === undefined ? undefined : node[key]), report)

const dir = mkdtempSync(join(tmpdir(), 'token-reasons-'))
const corpusPath = join(dir, 'corpus.json')
writeFileSync(corpusPath, JSON.stringify({ generatedAt: new Date().toISOString(), home: 'fixture', files: 0, parseErrors: [], sessions: fixtureSessions() }))

try {
  const run = analyse(ANALYSE, corpusPath, join(dir, 'analysis.json'))
  const report = run.report
  check(run.status === 0 && report !== null, `the analysis exits 0 and prints a report (exit ${run.status})${run.stderr ? ' — ' + run.stderr.slice(0, 300) : ''}`)

  if (report !== null) {
    const cost = report.cost ?? {}
    const freshInput = cost.freshInput ?? {}
    const byReason = freshInput.byReason ?? {}
    const names = Object.keys(byReason)
    const wanted = ['sessionStart', 'compaction', 'retry', 'growth']

    // A. Four causes exist as four counters.
    check(names.length === 4 && wanted.every((name) => names.includes(name)), `fresh input is reported by four reasons (${names.join(', ') || 'none'})`)

    // B. Each cause carries the tokens only it can have. The same predicate decides the negative
    //    control in step H, so the claim and its refusal cannot drift apart: a shared counter makes
    //    every cause report the grand total and this list returns all four names.
    const expectedTokens = { sessionStart: 22232, compaction: 100000, retry: 30000, growth: 9500 }
    const tokenMisses = (source) => wanted.filter((name) => source?.cost?.freshInput?.byReason?.[name]?.tokens !== expectedTokens[name])
    const tokenMissesHere = tokenMisses(report)
    for (const name of wanted) check(!tokenMissesHere.includes(name), `${name} carries ${expectedTokens[name]} fresh tokens (report: ${byReason[name]?.tokens})`)

    // C. The causes partition the total, so the shares add to 1 and match their own tokens.
    const expectedTotal = Object.values(expectedTokens).reduce((a, b) => a + b, 0)
    check(freshInput.total === expectedTotal, `the four causes sum to the fresh total ${expectedTotal} (report: ${freshInput.total})`)
    check(freshInput.total === (cost.billedTokens ?? 0) + (cost.compactionBilled ?? 0), `the fresh total equals billed steps plus compaction summary calls (${cost.billedTokens} + ${cost.compactionBilled})`)
    const shares = wanted.reduce((a, name) => a + (byReason[name]?.share ?? 0), 0)
    check(near(shares, 1, 1e-9), `the four shares add to 1 (${shares.toFixed(6)})`)
    for (const name of wanted) {
      const want = expectedTokens[name] / expectedTotal
      check(near(byReason[name]?.share, want, 1e-9), `${name} share is ${want.toFixed(6)} (report: ${(byReason[name]?.share ?? 0).toFixed(6)})`)
    }

    // D. Peak hours: the boundary sessions make each window edge visible in the tokens per band.
    check(byReason.sessionStart?.peakTokens === 4000 && byReason.sessionStart?.offPeakTokens === 18232,
      `peak-hour edges land on the right side (sessionStart peak ${byReason.sessionStart?.peakTokens}, off peak ${byReason.sessionStart?.offPeakTokens})`)
    check(cost.price?.tokens?.fresh?.peak === 66000 && cost.price?.tokens?.fresh?.offPeak === 95732,
      `fresh tokens split by band: peak ${cost.price?.tokens?.fresh?.peak}, off peak ${cost.price?.tokens?.fresh?.offPeak}`)

    // E. Each cause is priced: its own dollars, half off peak, the peak rate otherwise.
    const expectedUsd = {
      sessionStart: USD(18232, TARIFF.cacheMiss, false) + USD(4000, TARIFF.cacheMiss, true),
      compaction: USD(40000, TARIFF.cacheMiss, false) + USD(60000, TARIFF.cacheMiss, true),
      retry: USD(30000, TARIFF.cacheMiss, false),
      growth: USD(7500, TARIFF.cacheMiss, false) + USD(2000, TARIFF.cacheMiss, true),
    }
    for (const name of wanted) check(near(byReason[name]?.costUsd, expectedUsd[name]), `${name} costs $${expectedUsd[name].toFixed(6)} (report: ${byReason[name]?.costUsd})`)

    // F. The whole bill: cache reads at the cache-hit rate, output at the output rate.
    const expectedCachedUsd = USD(22000, TARIFF.cacheHit, true) + USD(28268, TARIFF.cacheHit, false)
    const expectedFreshUsd = Object.values(expectedUsd).reduce((a, b) => a + b, 0)
    const expectedOutputUsd = USD(3100, TARIFF.output, true) + USD(200, TARIFF.output, false)
    const usd = cost.price?.usd ?? {}
    check(near(usd.cached, expectedCachedUsd), `cache reads cost $${expectedCachedUsd.toFixed(6)} (report: ${usd.cached})`)
    check(near(usd.fresh, expectedFreshUsd), `fresh input costs $${expectedFreshUsd.toFixed(6)} (report: ${usd.fresh})`)
    check(near(usd.output, expectedOutputUsd), `output costs $${expectedOutputUsd.toFixed(6)} (report: ${usd.output})`)
    check(near(usd.total, expectedCachedUsd + expectedFreshUsd + expectedOutputUsd), `the total is the sum of the three (report: ${usd.total})`)
    check(cost.price?.tariff?.peak?.cacheHit === 0.006 && cost.price?.tariff?.peak?.cacheMiss === 0.3 && cost.price?.tariff?.peak?.output === 1.2,
      `the report states the tariff it priced with (${JSON.stringify(cost.price?.tariff?.peak)})`)
    check(cost.price?.tariff?.peakHours === '01:00-04:00 and 06:00-10:00 UTC, Monday to Friday', `the report states the peak window (${cost.price?.tariff?.peakHours})`)

    // G. The report keeps every key it had before the breakdown was added.
    const existing = [
      'structure.sessions', 'structure.topLevel', 'framing.asksTotal', 'framing.humanAsks',
      'effort.callsTotal', 'effort.modifyingCalls', 'recovery.retryCodes', 'rework.probeTurns',
      'delegation.subagentSessions', 'dominance.top10', 'cost.requests', 'cost.summedPromptTokens',
      'cost.cachedTokens', 'cost.billedTokens', 'cost.outputTokens', 'cost.cachedShare',
      'cost.cacheMissEventsOver10k', 'cost.compactions', 'cost.compactionBilled',
      'cost.billedWithCompaction', 'cost.topSessionsByBilled', 'notes',
    ]
    const missing = existing.filter((path) => read(report, path) === undefined)
    check(missing.length === 0, `every earlier report key is still there (missing: ${missing.join(', ') || 'none'})`)

    // H. The negative control: four names over ONE counter must fail the claims above. The copy is
    //    the real implementation with its bucket line replaced, so the collapse is a genuine wrong
    //    product rather than a relabelled one.
    //    The copy keeps the real script's directory shape and takes the shared rate card with it,
    //    so its relative import resolves and the only difference is the collapsed bucket.
    const BUCKET_LINE = 'const fresh = Object.fromEntries(FRESH_REASONS.map((reason) => [reason, emptyBucket()]))'
    const sessionLib = join(HERE, '..', 'lib', 'session')
    const LIB_MODULES = readdirSync(sessionLib).filter((name) => name.endsWith('.mjs')).map((name) => join(sessionLib, name))
    const ownerPath = [ANALYSE, ...LIB_MODULES].find((path) => readFileSync(path, 'utf8').includes(BUCKET_LINE))
    if (!ownerPath) {
      check(false, `the negative control can be built: the bucket line is present in ${ANALYSE} or its library modules`)
    } else {
      mkdirSync(join(dir, 'scripts', 'session'), { recursive: true })
      mkdirSync(join(dir, 'scripts', 'usage'), { recursive: true })
      copyFileSync(join(HERE, '..', 'usage', 'price-grid.mjs'), join(dir, 'scripts', 'usage', 'price-grid.mjs'))
      cpSync(sessionLib, join(dir, 'scripts', 'lib', 'session'), { recursive: true })
      const collapsedPath = join(dir, 'scripts', 'session', 'analyse-collapsed.mjs')
      const collapsedLine = 'const sharedBucket = emptyBucket()\nconst fresh = Object.fromEntries(FRESH_REASONS.map((reason) => [reason, sharedBucket]))'
      writeFileSync(collapsedPath, readFileSync(ANALYSE, 'utf8').replace(BUCKET_LINE, collapsedLine))
      if (ownerPath !== ANALYSE) writeFileSync(join(dir, 'scripts', 'lib', 'session', basename(ownerPath)), readFileSync(ownerPath, 'utf8').replace(BUCKET_LINE, collapsedLine))
      const collapsed = analyse(collapsedPath, corpusPath, join(dir, 'analysis-collapsed.json'))
      const collapsedTokens = Object.values(collapsed.report?.cost?.freshInput?.byReason ?? {}).map((bucket) => bucket.tokens)
      // The claim from step B, applied to the collapsed report: it must reject all four causes.
      const collapsedMisses = tokenMisses(collapsed.report)
      check(collapsedMisses.length === 4, `the check refuses a report whose four reasons share one counter (rejected: ${collapsedMisses.join(', ') || 'none'}; tokens ${collapsedTokens.join('/') || 'none'})`)
    }

    // I. Red mode for the case library: the control asks for collapsed causes, which the real
    //    product does not do, so this run must fail.
    if (control) check(names.length === 1, `negative control '${control}': the report must collapse the four causes into one counter`)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}

if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { failures, checks: failures === 0 ? 'pass' : 'fail' } }))
}
if (failures > 0) {
  process.stderr.write(`token reasons: ${failures} check(s) failed\n`)
  process.exit(1)
}
process.stdout.write('token reasons ok\n')
