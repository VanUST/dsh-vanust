/**
 * PURPOSE
 *   Cost, fresh-input, rework, dominance sections and final result of analyse-corpus.mjs.
 * INPUTS
 *   corpus, corpusPath, sessions, top and the early sections from analysis-structure.mjs.
 * OUTPUTS
 *   The result object printed and written by the CLI.
 * KEYWORDS
 *   corpus analysis, cost, fresh input, rework, dominance
 */
import { PEAK, PEAK_MULTIPLIER, pricePerMillion } from '../../usage/price-grid.mjs'
import { rate, median, PLAN_REF, MODIFY_TOOLS, recovery_note } from './analysis-shared.mjs'

export function buildResult({ corpus, corpusPath, sessions, top, structure, framing, effort, recovery, delegation }) {
// ---------------------------------------------------------------- cost
const totalSummed = sessions.reduce((a, s) => a + (s.summed ?? 0), 0)
const totalBilled = sessions.reduce((a, s) => a + (s.billed ?? 0), 0)
const totalCached = sessions.reduce((a, s) => a + (s.cached ?? 0), 0)
const totalOutput = sessions.reduce((a, s) => a + (s.output ?? 0), 0)
const totalRequests = sessions.reduce((a, s) => a + (s.requests ?? 0), 0)
const totalCompactionSummaries = sessions.reduce((a, s) => a + (s.compactionSummaries ?? 0), 0)
const totalCompactionBilled = sessions.reduce((a, s) => a + (s.compactionBilled ?? 0), 0)
const totalCompactionCached = sessions.reduce((a, s) => a + (s.compactionCached ?? 0), 0)
const totalCompactionOutput = sessions.reduce((a, s) => a + (s.compactionOutput ?? 0), 0)
// A cache miss is a step whose prompt was NOT read from cache: both providers report
// ~1.8K cached tokens for the fixed prefix and then nothing. `billed > 10K` (the old
// test) also counted ordinary context growth, so it overstated misses.
const isCacheMiss = (u) => (u.prompt ?? 0) > 10_000 && (u.cached ?? 0) <= 2_000
const missEvents = sessions.flatMap((s) => (s.usage ?? []).filter(isCacheMiss).map((u) => ({ id: s.id, turn: u.turn, step: u.step, billed: u.billed, prompt: u.prompt, cached: u.cached })))
const over50k = missEvents.filter((e) => e.billed > 50_000)
const biggestContext = sessions.map((s) => ({ id: s.id, isSubagent: s.isSubagent, cwd: s.cwd, promptMax: s.promptMax ?? 0, requests: s.requests ?? 0 })).sort((a, b) => b.promptMax - a.promptMax).slice(0, 15)

// ---------------------------------------------------------------- fresh input by reason
// Fresh (uncached) input is the expensive half of the prompt: it is billed at the cache-miss
// rate, and a large prompt bills a lot of it. Every fresh token is charged to exactly one
// cause, first matching rule wins, so the four reasons partition the total instead of
// overlapping:
//   sessionStart — the session's first request: nothing was cached yet, so its whole prompt is fresh
//   compaction   — a request inside a turn whose history was compacted, and the compaction
//                  summary call itself, whose prompt is the history being summarized
//   retry        — a request the provider had to repeat (an llm/retry record names its turn and step)
//   growth       — the ordinary new context every other request appends
// A request can match two rules (a retried step inside a compaction turn); it is counted once
// and the precedence above decides where, which is why the report names the precedence rather
// than leaving it implicit.
const FRESH_REASONS = ['sessionStart', 'compaction', 'retry', 'growth']
// The rates are the deployment's one rate card (scripts/usage/price-grid.mjs holds the
// off-peak deepseek-flash cells read 2026-11-30 from
// https://api-docs.deepseek.com/quick_start/pricing, and peak is its multiplier);
// the hours are the page's own wording, and 01:00-04:00 plus 06:00-10:00 UTC on
// weekdays is what the peak multiplier applies to.
const TARIFF = {
  model: 'deepseek-flash',
  currency: 'USD',
  per: 1_000_000,
  peak: {
    cacheHit: pricePerMillion('deepseek-flash', 'USD', 'input_cache_hit_tokens', PEAK),
    cacheMiss: pricePerMillion('deepseek-flash', 'USD', 'input_cache_miss_tokens', PEAK),
    output: pricePerMillion('deepseek-flash', 'USD', 'output_tokens', PEAK),
  },
  offPeakFactor: 1 / PEAK_MULTIPLIER,
  peakHours: '01:00-04:00 and 06:00-10:00 UTC, Monday to Friday',
  source: 'https://api-docs.deepseek.com/quick_start/pricing',
  rateCard: 'scripts/usage/price-grid.mjs',
  readAt: '2026-11-30',
}
const usd = (n) => Math.round(n * 1e6) / 1e6
/**
 * Whether an epoch-millisecond instant is inside the provider's peak window.
 *
 * @returns true (peak), false (off-peak), or null when the instant is unknown. Chinese public
 *   holidays are not modelled: they are not derivable from the logs, so a weekday holiday is
 *   billed here at the peak rate and the estimate errs HIGH, never low.
 */
const isPeakHour = (time) => {
  if (!Number.isFinite(time)) return null
  const at = new Date(time)
  const day = at.getUTCDay()
  if (day === 0 || day === 6) return false
  const hour = at.getUTCHours()
  return (hour >= 1 && hour < 4) || (hour >= 6 && hour < 10)
}
const emptyBucket = () => ({ tokens: 0, events: 0, peakTokens: 0, offPeakTokens: 0, untimedTokens: 0, costUsd: 0 })
const fresh = Object.fromEntries(FRESH_REASONS.map((reason) => [reason, emptyBucket()]))
const pricedTokens = { cacheHit: { peak: 0, offPeak: 0, untimed: 0 }, fresh: { peak: 0, offPeak: 0, untimed: 0 }, output: { peak: 0, offPeak: 0, untimed: 0 } }
const bill = { peakUsd: 0, offPeakUsd: 0, cachedUsd: 0, freshUsd: 0, outputUsd: 0 }
const freshEvents = []
let pricedRequests = 0
let peakRequests = 0

/** Price one request at the band its timestamp falls in and add it to the running bill. */
const charge = (billed, cached, output, time) => {
  const peak = isPeakHour(time)
  const factor = peak === false ? TARIFF.offPeakFactor : 1
  const band = peak === null ? 'untimed' : peak ? 'peak' : 'offPeak'
  const cachedUsd = (cached / TARIFF.per) * TARIFF.peak.cacheHit * factor
  const freshUsd = (billed / TARIFF.per) * TARIFF.peak.cacheMiss * factor
  const outputUsd = (output / TARIFF.per) * TARIFF.peak.output * factor
  pricedRequests += 1
  if (peak === true) peakRequests += 1
  pricedTokens.cacheHit[band] += cached
  pricedTokens.fresh[band] += billed
  pricedTokens.output[band] += output
  bill.cachedUsd += cachedUsd
  bill.freshUsd += freshUsd
  bill.outputUsd += outputUsd
  if (peak === true) bill.peakUsd += cachedUsd + freshUsd + outputUsd
  else if (peak === false) bill.offPeakUsd += cachedUsd + freshUsd + outputUsd
  return { band, freshUsd }
}

/** Add one request's fresh tokens to the reason it is charged to. */
const attribute = (reason, billed, cached, output, time) => {
  const { band, freshUsd } = charge(billed, cached, output, time)
  const bucket = fresh[reason]
  bucket.tokens += billed
  bucket.events += 1
  bucket.costUsd += freshUsd
  if (band === 'peak') bucket.peakTokens += billed
  else if (band === 'offPeak') bucket.offPeakTokens += billed
  else bucket.untimedTokens += billed
}

for (const s of sessions) {
  const compactionTurns = new Set((s.compactionEvents ?? []).map((e) => e.turn).filter((t) => t !== null && t !== undefined))
  const retriedSteps = new Set((s.retryEvents ?? []).map((e) => `${e.turn}:${e.step}`))
  const firstRequest = (s.usage ?? [])[0] ?? null
  /** The instant a request was billed at: the record's own time, else its turn's. */
  const instantOf = (u) => (Number.isFinite(u.time) ? u.time : (s.turns ?? []).find((t) => t.turn === u.turn && Number.isFinite(t.time))?.time ?? null)

  for (const u of s.usage ?? []) {
    const reason = u === firstRequest
      ? 'sessionStart'
      : compactionTurns.has(u.turn) ? 'compaction'
        : retriedSteps.has(`${u.turn}:${u.step}`) ? 'retry'
          : 'growth'
    const time = instantOf(u)
    attribute(reason, u.billed ?? 0, u.cached ?? 0, u.output ?? 0, time)
    if ((u.billed ?? 0) > 0) freshEvents.push({ id: s.id, isSubagent: s.isSubagent, turn: u.turn, step: u.step, reason, billed: u.billed, cached: u.cached ?? 0, peak: isPeakHour(time) })
  }
  // A compaction summary call is its own request over the history it summarizes: its fresh
  // tokens belong to the same cause, and its cache-read and output to the same bill.
  for (const e of s.compactionEvents ?? []) {
    attribute('compaction', e.billed ?? 0, e.cached ?? 0, e.output ?? 0, Number.isFinite(e.time) ? e.time : null)
    if ((e.billed ?? 0) > 0) freshEvents.push({ id: s.id, isSubagent: s.isSubagent, turn: e.turn ?? null, step: null, reason: 'compaction', billed: e.billed, cached: e.cached ?? 0, peak: isPeakHour(Number.isFinite(e.time) ? e.time : null) })
  }
}

const freshTotal = FRESH_REASONS.reduce((a, reason) => a + fresh[reason].tokens, 0)
const freshInput = {
  total: freshTotal,
  reasons: FRESH_REASONS,
  byReason: Object.fromEntries(
    FRESH_REASONS.map((reason) => [
      reason,
      {
        tokens: fresh[reason].tokens,
        share: rate(fresh[reason].tokens, freshTotal),
        events: fresh[reason].events,
        costUsd: usd(fresh[reason].costUsd),
        peakTokens: fresh[reason].peakTokens,
        offPeakTokens: fresh[reason].offPeakTokens,
        untimedTokens: fresh[reason].untimedTokens,
      },
    ]),
  ),
  largestReason: FRESH_REASONS.reduce((best, reason) => (fresh[reason].tokens > fresh[best].tokens ? reason : best), FRESH_REASONS[0]),
  topFreshEvents: freshEvents.sort((a, b) => b.billed - a.billed).slice(0, 15),
}
const price = {
  tariff: TARIFF,
  requests: pricedRequests,
  peakRequests,
  peakRequestShare: rate(peakRequests, pricedRequests),
  tokens: pricedTokens,
  usd: {
    cached: usd(bill.cachedUsd),
    fresh: usd(bill.freshUsd),
    output: usd(bill.outputUsd),
    total: usd(bill.cachedUsd + bill.freshUsd + bill.outputUsd),
    peak: usd(bill.peakUsd),
    offPeak: usd(bill.offPeakUsd),
  },
}

const cost = {
  requests: totalRequests,
  summedPromptTokens: totalSummed,
  cachedTokens: totalCached,
  billedTokens: totalBilled,
  outputTokens: totalOutput,
  cachedShare: rate(totalCached, totalSummed),
  billedShare: rate(totalBilled, totalSummed),
  billedPerRequestMean: rate(totalBilled, totalRequests),
  cacheMissEventsOver10k: missEvents.length,
  cacheMissEventsOver50k: over50k.length,
  cacheMissEventsPerRequest: rate(missEvents.length, totalRequests),
  billedInMissEventsOver10k: missEvents.reduce((a, e) => a + e.billed, 0),
  shareOfBilledInMissEvents: rate(missEvents.reduce((a, e) => a + e.billed, 0), totalBilled),
  topMissEvents: missEvents.sort((a, b) => b.billed - a.billed).slice(0, 15),
  compactions: sessions.reduce((a, s) => a + (s.compactions ?? 0), 0),
  // A compaction summary is a model call over the context it summarizes. It never
  // appears in the per-step usage series, so it used to be absent from every figure
  // above; these are the tokens it actually billed.
  compactionSummaries: totalCompactionSummaries,
  compactionBilled: totalCompactionBilled,
  compactionCached: totalCompactionCached,
  compactionOutput: totalCompactionOutput,
  billedWithCompaction: totalBilled + totalCompactionBilled,
  compactionShareOfBilled: rate(totalCompactionBilled, totalBilled + totalCompactionBilled),
  biggestContexts: biggestContext,
  outputPerBilled: rate(totalOutput, totalBilled),
  topSessionsByBilled: sessions.map((s) => ({ id: s.id, isSubagent: s.isSubagent, billed: s.billed ?? 0, requests: s.requests ?? 0, worstMiss: s.worstMiss ?? 0, missSteps: s.cacheMissSteps ?? 0, cwd: s.cwd })).sort((a, b) => b.billed - a.billed).slice(0, 15),
  missStepsPerSession: sessions.filter((s) => (s.cacheMissSteps ?? 0) > 0).length,
  // Where the fresh (cache-miss) input went, and what the whole corpus cost at the
  // deepseek-flash tariff. `billedTokens` above stays the per-step series only; the
  // figure below also counts the compaction summary calls, which the step series never sees.
  freshInput,
  price,
}

// ---------------------------------------------------------------- rework
// A "probe" turn changes nothing: every call reads, lists or runs. Those turns are
// where understanding is bought, and their share of output and requests is the
// honest measure of how much of the work was spent before/around any change.
const probeTurns = []
const changeTurns = []
for (const s of top) {
  const perTurnCalls = new Map()
  for (const c of s.calls ?? []) perTurnCalls.set(c.turn, (perTurnCalls.get(c.turn) ?? 0) + 1)
  for (const t of s.turns ?? []) {
    const n = perTurnCalls.get(t.turn) ?? 0
    if (n === 0) continue
    const row = { id: s.id, turn: t.turn, calls: n, steps: t.steps ?? 0, output: t.output ?? 0, requests: t.steps ?? 0, chars: t.chars ?? 0 }
    const hasModify = (s.calls ?? []).some((c) => c.turn === t.turn && MODIFY_TOOLS.has(c.name))
    if (hasModify) changeTurns.push(row)
    else probeTurns.push(row)
  }
}
const rework = {
  probeTurns: probeTurns.length,
  changeTurns: changeTurns.length,
  probeShareOfTurns: rate(probeTurns.length, probeTurns.length + changeTurns.length),
  probeShareOfOutput: rate(probeTurns.reduce((a, t) => a + t.output, 0), probeTurns.reduce((a, t) => a + t.output, 0) + changeTurns.reduce((a, t) => a + t.output, 0)),
  probeMedianSteps: median(probeTurns.map((t) => t.steps)),
  probeMedianCalls: median(probeTurns.map((t) => t.calls)),
  changeMedianSteps: median(changeTurns.map((t) => t.steps)),
  changeMedianCalls: median(changeTurns.map((t) => t.calls)),
  probeMedianAskChars: median(probeTurns.filter((t) => t.chars > 0).map((t) => t.chars)),
  changeMedianAskChars: median(changeTurns.filter((t) => t.chars > 0).map((t) => t.chars)),
  biggestProbeTurns: [...probeTurns].sort((a, b) => b.steps - a.steps).slice(0, 15),
  planReferenceEffect: (() => {
    const withRef = []
    const without = []
    for (const s of top) {
      const first = (s.turns ?? []).find((t) => t.chars > 0)
      if (!first) continue
      const hit = PLAN_REF.test(first.preview ?? '')
      const row = { steps: s.stepStarts ?? 0, output: s.output ?? 0, billed: s.billed ?? 0, requests: s.requests ?? 0 }
      if (hit) withRef.push(row)
      else without.push(row)
    }
    const mean = (rows, k) => (rows.length ? rows.reduce((a, r) => a + r[k], 0) / rows.length : null)
    return {
      sessionsCitingAPlan: withRef.length,
      sessionsNotCiting: without.length,
      meanStepsWithRef: mean(withRef, 'steps'),
      meanStepsWithout: mean(without, 'steps'),
      meanOutputWithRef: mean(withRef, 'output'),
      meanOutputWithout: mean(without, 'output'),
      meanBilledWithRef: mean(withRef, 'billed'),
      meanBilledWithout: mean(without, 'billed'),
    }
  })(),
}

// ---------------------------------------------------------------- dominance
const share = (list) => rate(list.reduce((a, s) => a + (s.summed ?? 0), 0), totalSummed)
const ranked = [...sessions].sort((a, b) => (b.summed ?? 0) - (a.summed ?? 0))
const cumulative = (n) => {
  const slice = ranked.slice(0, n)
  return { sessions: n, shareTokens: share(slice), shareBilled: rate(slice.reduce((a, s) => a + (s.billed ?? 0), 0), totalBilled), shareRequests: rate(slice.reduce((a, s) => a + (s.requests ?? 0), 0), totalRequests) }
}
const dominance = {
  top10: cumulative(10),
  top50: cumulative(50),
  top100: cumulative(100),
  topSessionsBySummed: ranked.slice(0, 20).map((s) => ({ id: s.id, isSubagent: s.isSubagent, depth: s.depth, cwd: s.cwd, summed: s.summed, billed: s.billed, requests: s.requests, promptMax: s.promptMax, createdAt: s.createdAt })),
  biggestByRequests: [...sessions].sort((a, b) => (b.requests ?? 0) - (a.requests ?? 0)).slice(0, 10).map((s) => ({ id: s.id, isSubagent: s.isSubagent, requests: s.requests, summed: s.summed, promptMax: s.promptMax, steps: s.stepStarts })),
}

const result = {
  generatedAt: new Date().toISOString(),
  corpus: { path: corpusPath, generatedAt: corpus.generatedAt, files: corpus.files },
  structure,
  framing,
  effort,
  recovery,
  rework,
  delegation,
  cost,
  dominance,
  notes: [
    'framing.* uses regex classifiers over a 240-character ask preview, so each field is a lower bound: a checkable command named later in a long ask is not seen.',
    'effort.verification uses bash/edit/write call arguments only (not tool results), so "verifyAfterFirstModify" means a verification-shaped command was ISSUED after a write, not that it succeeded.',
    recovery_note(),
    'cost.freshInput charges each fresh (cache-miss) input token to exactly one reason, first matching rule wins: sessionStart (the first request of a session) > compaction (a turn whose history was compacted, plus the compaction summary call itself) > retry (a turn/step the provider had to repeat) > growth (everything else). A retried step inside a compaction turn counts as compaction.',
    'cost.price prices every request at the band its own timestamp falls in, from the deepseek-flash rate card in scripts/usage/price-grid.mjs (read 2026-11-30): cache hit $0.006/1M, cache miss $0.30/1M, output $1.20/1M at peak, half of that off peak; peak is 01:00-04:00 and 06:00-10:00 UTC Monday to Friday. Chinese public holidays are not derivable from the logs and are not modelled, so a weekday holiday is billed at the peak rate and the estimate errs high, never low.',
  ],
}
  return result
}
