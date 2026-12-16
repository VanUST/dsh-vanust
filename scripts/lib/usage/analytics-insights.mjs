/**
 * PURPOSE
 *   Assemble the full usage analysis object and its actionable insights.
 * INPUTS
 *   Amount and cost rows, rate, optional agent-hour data and retired rates.
 * OUTPUTS
 *   The analysis object and the insights list.
 * KEYWORDS
 *   usage analytics, analysis, insights
 */
import { PEAK } from '../../usage/price-grid.mjs'
import { classifyAmounts, DEFAULT_USD_PER_CNY, formatNumber, formatPercent, LEGACY_MODELS, money, POLICY_MODEL, ratio, reconcile, summarizeFailures, sum } from './analytics-core.mjs'
import { bucketSplit, cacheAnalysis, groupSummary, legacyPremium, peakAnalysis } from './analytics-breakdown.mjs'

/**
 * Build the whole analysis from an export.
 *
 * @param input - `{amounts, costs, usdPerCny, agentHourData, agentHourKey,
 *   retiredRates}`.
 *   `agentHourKey` is the OPAQUE use-case label (`use-case-N`) the measured
 *   agent-hours belong to, already resolved from whatever name the caller was
 *   given: the local session logs are the harness's own, so its spend is the spend
 *   those hours produced and another use case's spend must not be divided by them.
 *   A label the export does not carry matches no row, which is the same outcome as
 *   naming a key the export never used.
 * @returns The `analysis` object described in this module's OUTPUTS.
 */
export function buildAnalysis({
  amounts,
  costs,
  usdPerCny = DEFAULT_USD_PER_CNY,
  agentHourData = null,
  agentHourKey = null,
  retiredRates = null,
}) {
  const { tokenRows, requestRows, failures } = classifyAmounts(amounts, usdPerCny, retiredRates)
  const reconciliation = reconcile(tokenRows, costs)
  const buckets = bucketSplit(tokenRows, usdPerCny)
  const peaks = peakAnalysis(tokenRows, usdPerCny)
  const cache = cacheAnalysis(tokenRows, usdPerCny)
  const models = groupSummary(tokenRows, (row) => row.model, usdPerCny)
  const useCases = groupSummary(tokenRows, (row) => row.useCase ?? '(unlabelled)', usdPerCny)

  const requestsByKey = new Map()
  for (const row of requestRows) {
    const key = row.useCase ?? '(unlabelled)'
    requestsByKey.set(key, (requestsByKey.get(key) ?? 0) + row.count)
  }

  const money_ = money(
    tokenRows.map((row) => ({ currency: row.currency, amount: row.cost })),
    usdPerCny,
  )
  const totalTokens = sum(tokenRows, (row) => row.amount)

  // The window is every day the export covers, not only the days that classified:
  // a month whose prices defeat the rate card still has a known span, and reporting
  // `?..?` for it would hide a parse failure behind a pricing one.
  const days = [...new Set([...tokenRows, ...requestRows].map((row) => row.day).filter(Boolean))].sort()
  const daily = days.map((day) => {
    const rows = tokenRows.filter((row) => row.day === day)
    const dayUsd = sum(rows, (row) => row.usd)
    const peakRows = rows.filter((row) => row.window === PEAK)
    const dayTokens = sum(rows, (row) => row.amount)
    const hours = agentHourData?.byDay?.get(day)?.hours ?? null
    return {
      day,
      usd: dayUsd,
      tokens: dayTokens,
      peakUsd: sum(peakRows, (row) => row.usd),
      peakTokenShare: ratio(sum(peakRows, (row) => row.amount), dayTokens),
      requests: sum(
        requestRows.filter((row) => row.day === day),
        (row) => row.count,
      ),
      agentHours: hours,
      usdPerAgentHour: hours !== null && hours > 0 ? dayUsd / hours : null,
    }
  })

  const totalAgentHours = agentHourData?.total?.hours ?? null
  const attributable = useCases.find((useCase) => useCase.key === agentHourKey) ?? null
  let agentHoursSummary = null
  if (totalAgentHours !== null) {
    // Hours are measured only where local session logs exist, so spend on a day with
    // no log has no denominator. Dividing the whole bill by these hours would charge
    // one machine's time for another machine's tokens, so the rate is computed over
    // the days the hours actually cover and the uncovered spend is reported
    // separately rather than folded into the rate.
    const coveredDays = new Set([...agentHourData.byDay.keys()].filter((key) => key !== '__total__'))
    const coveredRows = tokenRows.filter((row) => coveredDays.has(row.day))
    const keyCoveredRows = agentHourKey === null ? [] : coveredRows.filter((row) => row.useCase === agentHourKey)
    const uncoveredRows = tokenRows.filter((row) => !coveredDays.has(row.day))
    const perHour = (value, tokens) =>
      totalAgentHours > 0 ? { usd: value / totalAgentHours, tokens: tokens / totalAgentHours } : null
    agentHoursSummary = {
      hours: totalAgentHours,
      peakConcurrency: agentHourData.total.peakConcurrency,
      days: coveredDays.size,
      key: agentHourKey,
      coveredDays: [...coveredDays].sort(),
      uncoveredDays: [...new Set(uncoveredRows.map((row) => row.day).filter(Boolean))].sort(),
      uncoveredSpendUsd: sum(uncoveredRows, (row) => row.usd),
      uncoveredTokens: sum(uncoveredRows, (row) => row.amount),
      keyUsd: attributable?.usd ?? null,
      keyTokens: attributable?.tokens ?? null,
      keyUsdOnCoveredDays: sum(keyCoveredRows, (row) => row.usd),
      // The paired basis: the harness key's spend on the days the hours cover.
      perKeyAgentHour: perHour(sum(keyCoveredRows, (row) => row.usd), sum(keyCoveredRows, (row) => row.amount)),
      // The whole bill over the same covered days, for comparison.
      coveredSpendUsd: sum(coveredRows, (row) => row.usd),
      perAgentHourOnCoveredDays: perHour(sum(coveredRows, (row) => row.usd), sum(coveredRows, (row) => row.amount)),
      // Unpaired: the whole bill over locally measured hours. A bound, not a rate.
      perAgentHourWholeBill: perHour(money_.totalUsd, totalTokens),
    }
  }

  const window = {
    from: days[0] ?? null,
    to: days[days.length - 1] ?? null,
    activeDays: days.length,
    requests: sum(requestRows, (row) => row.count),
  }

  const analysis = {
    window,
    reconciliation,
    money: money_,
    tokens: totalTokens,
    buckets,
    models,
    useCases,
    requestsByKey: [...requestsByKey.entries()].map(([key, count]) => ({ key, count })),
    peaks,
    cache,
    legacy: legacyPremium(tokenRows, usdPerCny),
    daily,
    agentHours: agentHoursSummary,
    failures,
    failureSummary: summarizeFailures(failures),
  }
  analysis.insights = buildInsights(analysis)
  return analysis
}

/**
 * Derive the findings a reader should act on from the computed figures.
 *
 * @param analysis - The analysis without `insights`.
 * @returns `{id, severity, title, detail, usd}[]`, largest quantified amount
 *   first. `usd` is the amount at stake where one can be quantified and `null`
 *   otherwise.
 */
export function buildInsights(analysis) {
  const insights = []

  const offPolicy = analysis.models.filter(
    (model) => model.key !== POLICY_MODEL && !LEGACY_MODELS.has(model.key),
  )
  const offPolicySpend = sum(offPolicy, (model) => model.usd)
  if (offPolicySpend > 0) {
    insights.push({
      id: 'non-policy-model',
      severity: 'act',
      title: 'Spend on models outside the Flash class',
      detail:
        `${offPolicy.map((model) => `${model.key} $${model.usd.toFixed(4)}`).join(', ')}. ` +
        'These tokens were billed at a multiple of the Flash class rate.',
      usd: offPolicySpend,
    })
  }

  if (analysis.legacy.premiumUsd > 0) {
    insights.push({
      id: 'legacy-model-name',
      severity: 'warn',
      title: 'Retired model names were billed at the superseded card',
      detail:
        `${formatNumber(analysis.legacy.tokens, 0)} tokens billed under a retired name cost ` +
        `$${analysis.legacy.actualUsd.toFixed(4)} where the current ${POLICY_MODEL} card prices the same tokens at ` +
        `$${analysis.legacy.currentCardUsd.toFixed(4)}. The retired names are aliases for the same served model, so the ` +
        'difference is paid for the name rather than for the model.',
      usd: analysis.legacy.premiumUsd,
    })
  }

  if (analysis.peaks.premiumUsd > 0) {
    insights.push({
      id: 'peak-premium',
      severity: 'act',
      title: 'Peak-window premium',
      detail:
        `${formatPercent(analysis.peaks.peakTokenShare)} of tokens were billed in the peak window, at exactly ` +
        `twice the off-peak rate, and carried ${formatPercent(analysis.peaks.peakSpendShare)} of the spend. ` +
        'Moving that work into the off-peak window would remove the premium.',
      usd: analysis.peaks.premiumUsd,
    })
  }

  if (analysis.cache.hitRate !== null) {
    insights.push({
      id: 'cache-value',
      severity: analysis.cache.hitRate < 0.8 ? 'warn' : 'info',
      title: 'Cached input',
      detail:
        `${formatPercent(analysis.cache.hitRate)} of input tokens were cache hits, saving ` +
        `$${analysis.cache.savedUsd.toFixed(4)} against sending the same input uncached. ` +
        'A cache miss is the single most expensive thing an agent does per token.',
      usd: analysis.cache.savedUsd,
      // This figure is money already not spent, not money at risk: rendering it as
      // an amount at stake would read as a problem when it is the opposite.
      usdLabel: 'saved',
    })
  }

  if (analysis.agentHours) {
    const hours = analysis.agentHours
    insights.push({
      id: 'per-agent-hour',
      severity: 'info',
      title: 'Cost per running agent-hour',
      detail:
        `${hours.hours.toFixed(1)} agent-hours measured from local session logs over ${hours.days} days, across at ` +
        `most ${hours.peakConcurrency} concurrent agents. The \`${hours.key}\` key spent $${formatNumber(hours.perKeyAgentHour?.usd)} ` +
        `per agent-hour and moved ${formatNumber((hours.perKeyAgentHour?.tokens ?? 0) / 1e6, 1)} M tokens per agent-hour.`,
      usd: null,
    })
    if (hours.uncoveredSpendUsd > 0) {
      insights.push({
        id: 'agent-hour-coverage',
        severity: 'warn',
        title: 'Spend with no locally measured agent time',
        detail:
          `$${hours.uncoveredSpendUsd.toFixed(4)} across ${hours.uncoveredDays.length} day(s) has no session log on this ` +
          'machine, so it is excluded from the per-agent-hour rate. Those days were driven from another machine or ' +
          'another tool, and including them would charge this machine for their tokens.',
        usd: hours.uncoveredSpendUsd,
      })
    }
  } else {
    insights.push({
      id: 'per-agent-hour-missing',
      severity: 'warn',
      title: 'Cost per running agent-hour is unmeasured',
      detail:
        'No session logs were supplied, so the denominator is missing and no per-hour figure is reported.',
      usd: null,
    })
  }

  return insights
    .filter((insight) => insight.usd === null || insight.usd > 0)
    .map((insight) => ({ usdLabel: 'at stake', ...insight }))
    .sort((a, b) => (b.usd ?? 0) - (a.usd ?? 0))
}
