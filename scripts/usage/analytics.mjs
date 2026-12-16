/**
 * PURPOSE
 *   Turn a classified usage export into the figures a person actually decides
 *   from: what the peak window cost above the off-peak rate, how spend splits
 *   across cached input, uncached input and output, what an hour of a running
 *   agent costs and how that differs by use case, and what the month would have
 *   cost under a cheaper but equivalent behaviour.
 *
 *   Every figure here is derived from the export's own per-token prices matched
 *   against the published rate card, and every derivation is checked against the
 *   export's independent per-day cost ledger. A figure that cannot be checked is
 *   reported as unverified rather than presented as measured.
 *
 * INPUTS
 *   `buildAnalysis({amounts, costs, usdPerCny, agentHourData, retiredRates})` takes
 *   the typed rows `readExport` returns, the CNY-per-USD rate to convert with,
 *   optionally `{byDay, total}` agent-hour data from `agent-hours.mjs`, and
 *   optionally `retiredRates` — extra `(model, bucket, price)` → `{currency,
 *   window}` cells for rows whose prices are no longer on the published card, so an
 *   old export stays analyzable. `agentHourData.total.hours` is the denominator for
 *   the per-agent-hour figures.
 *
 * OUTPUTS
 *   An `analysis` object: `{window, reconciliation, money, buckets, models,
 *   useCases, requestsByKey, peaks, cache, daily, agentHours, insights, failures}`.
 *   Every money figure is `{USD, CNY, totalUsd}`, keeping the two native
 *   currencies apart so the conversion rate is never hidden inside a total.
 *   `insights` is an array of `{id, severity, title, detail, usd}` where
 *   `severity` is `info`, `warn` or `act`.
 *   `failures` names every amount row whose price matched no rate-card cell; a
 *   non-empty `failures` means the totals exclude those rows and the caller must
 *   say so.
 *   `evaluateGate(analysis, thresholds)` returns `{ok, checks, topPeakDays}` and
 *   `renderGate(gate)` renders it, so a spend threshold can be a failing command.
 *
 * KEYWORDS
 *   cost analytics, peak overhead, cache efficiency, agent hour, use case, usd
 *
 * BEHAVIOUR ON EDGE CASES
 *   - An empty export yields zeroed figures and an empty `failures`, never a
 *     throw, so a month with no usage reports as a month with no usage.
 *   - A row whose price is absent or unclassifiable is excluded from every total
 *     and named in `failures`; it is never valued at zero, which would understate
 *     the month while looking complete.
 *   - Agent-hour figures are `null` when no agent-hour data was supplied, and the
 *     per-hour figures are `null` with them; a missing denominator is never
 *     rendered as a zero cost per hour.
 *   - A division by a zero denominator yields `null` rather than `Infinity`, and
 *     `formatNumber`/`formatPercent` render that `null` as `n/a`.
 */


export {
  BUCKET_LABELS,
  CACHE_HIT,
  CACHE_MISS,
  DEFAULT_AGENT_HOUR_KEY,
  DEFAULT_USD_PER_CNY,
  LEGACY_MODELS,
  OUTPUT,
  POLICY_MODEL,
  classifyAmounts,
  formatNumber,
  formatPercent,
  money,
  ratio,
  reconcile,
  retiredRateKey,
  summarizeFailures,
  toUsd,
} from '../lib/usage/analytics-core.mjs'
export { bucketSplit, cacheAnalysis, groupSummary, legacyPremium, peakAnalysis } from '../lib/usage/analytics-breakdown.mjs'
export { buildAnalysis, buildInsights } from '../lib/usage/analytics-insights.mjs'
export { evaluateGate, renderGate } from '../lib/usage/analytics-gate.mjs'
