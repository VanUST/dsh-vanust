/**
 * PURPOSE
 *   Spend splits across token buckets, cache analysis, peak-window and legacy-model premiums.
 * INPUTS
 *   Classified token rows and the CNY-per-USD rate.
 * OUTPUTS
 *   Bucket, cache, peak, grouped and legacy-premium summaries.
 * KEYWORDS
 *   usage analytics, buckets, cache, peak, legacy
 */
import { pricePerToken, PEAK, OFF_PEAK, TOKEN_BUCKETS } from '../../usage/price-grid.mjs'
import { BUCKET_LABELS, CACHE_HIT, CACHE_MISS, LEGACY_MODELS, OUTPUT, money, ratio, sum, toUsd } from './analytics-core.mjs'

/**
 * Split spend and tokens across the three billed buckets.
 *
 * @param tokenRows - Classified token rows.
 * @param usdPerCny - CNY per USD.
 * @returns One entry per bucket: `{bucket, label, tokens, money, usd, share}`.
 *   `share` is that bucket's fraction of total USD spend, or `null` when nothing
 *   was spent.
 */
export function bucketSplit(tokenRows, usdPerCny) {
  const totalUsd = sum(tokenRows, (row) => row.usd)
  return TOKEN_BUCKETS.map((bucket) => {
    const rows = tokenRows.filter((row) => row.type === bucket)
    const usd = sum(rows, (row) => row.usd)
    return {
      bucket,
      label: BUCKET_LABELS[bucket],
      tokens: sum(rows, (row) => row.amount),
      money: money(
        rows.map((row) => ({ currency: row.currency, amount: row.cost })),
        usdPerCny,
      ),
      usd,
      share: ratio(usd, totalUsd),
    }
  })
}

/**
 * Measure what caching saved against sending every input token uncached.
 *
 * The counterfactual is priced per row at that row's own model, currency and
 * window, so a cached token is compared with what the same token would have cost
 * uncached at the moment it was sent rather than at some blended average.
 *
 * @param tokenRows - Classified token rows.
 * @param usdPerCny - CNY per USD.
 * @returns `{hitTokens, missTokens, hitRate, actualInputUsd, allMissInputUsd,
 *   savedUsd, savedShare, effectiveInputPriceUsdPerMillion,
 *   blendedMissPriceUsdPerMillion}`. The price figures are `null` when there are
 *   no input tokens.
 */
export function cacheAnalysis(tokenRows, usdPerCny) {
  const input = tokenRows.filter((row) => row.type !== OUTPUT)
  const hitTokens = sum(
    input.filter((row) => row.type === CACHE_HIT),
    (row) => row.amount,
  )
  const missTokens = sum(
    input.filter((row) => row.type === CACHE_MISS),
    (row) => row.amount,
  )
  const inputTokens = hitTokens + missTokens
  const actualInputUsd = sum(input, (row) => row.usd)
  let allMissUsd = 0
  for (const row of input) {
    const missPrice = pricePerToken(row.model, row.currency, CACHE_MISS, row.window)
    if (missPrice === null) continue
    allMissUsd += toUsd(missPrice * row.amount, row.currency, usdPerCny)
  }
  const savedUsd = allMissUsd - actualInputUsd
  return {
    hitTokens,
    missTokens,
    hitRate: ratio(hitTokens, inputTokens),
    actualInputUsd,
    allMissInputUsd: allMissUsd,
    savedUsd,
    savedShare: ratio(savedUsd, allMissUsd),
    effectiveInputPriceUsdPerMillion: ratio(actualInputUsd * 1e6, inputTokens),
    blendedMissPriceUsdPerMillion: ratio(allMissUsd * 1e6, inputTokens),
  }
}

/**
 * Split the month into peak and off-peak, and price the peak premium.
 *
 * The premium is the difference between what the peak tokens cost and what the
 * same tokens cost at the off-peak rate — what a fully off-peak schedule would
 * have saved, assuming the work could move. Peak rows were billed at exactly
 * twice their off-peak rate, so the premium is half the peak spend.
 *
 * @param tokenRows - Classified token rows.
 * @param usdPerCny - CNY per USD.
 * @returns `{peakTokens, offPeakTokens, peakMoney, offPeakMoney, peakUsd,
 *   offPeakUsd, premiumUsd, counterfactualUsd, premiumShareOfPeak,
 *   peakSpendShare, peakTokenShare}`.
 */
export function peakAnalysis(tokenRows, usdPerCny) {
  const peakRows = tokenRows.filter((row) => row.window === PEAK)
  const offPeakRows = tokenRows.filter((row) => row.window === OFF_PEAK)
  const peakUsd = sum(peakRows, (row) => row.usd)
  const offPeakUsd = sum(offPeakRows, (row) => row.usd)
  const peakTokens = sum(peakRows, (row) => row.amount)
  const offPeakTokens = sum(offPeakRows, (row) => row.amount)
  return {
    peakTokens,
    offPeakTokens,
    peakMoney: money(
      peakRows.map((row) => ({ currency: row.currency, amount: row.cost })),
      usdPerCny,
    ),
    offPeakMoney: money(
      offPeakRows.map((row) => ({ currency: row.currency, amount: row.cost })),
      usdPerCny,
    ),
    peakUsd,
    offPeakUsd,
    premiumUsd: peakUsd / 2,
    counterfactualUsd: peakUsd / 2 + offPeakUsd,
    premiumShareOfPeak: 0.5,
    peakSpendShare: ratio(peakUsd, peakUsd + offPeakUsd),
    peakTokenShare: ratio(peakTokens, peakTokens + offPeakTokens),
  }
}

/**
 * Group rows by one key and summarise each group.
 *
 * @param rows - Classified token rows.
 * @param keyOf - Maps a row to its group key.
 * @param usdPerCny - CNY per USD.
 * @returns One `{key, tokens, inputTokens, outputTokens, usd, money, hitTokens,
 *   missTokens, hitRate, peakUsd, offPeakUsd, peakTokenShare}` per group, sorted
 *   by descending USD spend.
 */
export function groupSummary(rows, keyOf, usdPerCny) {
  const groups = new Map()
  for (const row of rows) {
    const key = keyOf(row)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }
  const summaries = []
  for (const [key, group] of groups) {
    const usd = sum(group, (row) => row.usd)
    const inputTokens = sum(
      group.filter((row) => row.type !== OUTPUT),
      (row) => row.amount,
    )
    const outputTokens = sum(
      group.filter((row) => row.type === OUTPUT),
      (row) => row.amount,
    )
    const hitTokens = sum(
      group.filter((row) => row.type === CACHE_HIT),
      (row) => row.amount,
    )
    const missTokens = sum(
      group.filter((row) => row.type === CACHE_MISS),
      (row) => row.amount,
    )
    const peakRows = group.filter((row) => row.window === PEAK)
    const peakUsd = sum(peakRows, (row) => row.usd)
    summaries.push({
      key,
      tokens: inputTokens + outputTokens,
      inputTokens,
      outputTokens,
      usd,
      money: money(
        group.map((row) => ({ currency: row.currency, amount: row.cost })),
        usdPerCny,
      ),
      hitTokens,
      missTokens,
      hitRate: ratio(hitTokens, hitTokens + missTokens),
      peakUsd,
      offPeakUsd: usd - peakUsd,
      peakTokenShare: ratio(sum(peakRows, (row) => row.amount), inputTokens + outputTokens),
    })
  }
  return summaries.sort((a, b) => b.usd - a.usd)
}

/**
 * Price the legacy-name premium: what the retired names cost above the current
 * card for the same served model.
 *
 * A legacy name is not a different model, it is an alias billed at the
 * superseded card, so the comparison is the same tokens repriced cell for cell
 * at the current model's rate for that currency and window.
 *
 * @param tokenRows - Classified token rows.
 * @param usdPerCny - CNY per USD.
 * @returns `{tokens, actualUsd, currentCardUsd, premiumUsd, share}`, all zeroed
 *   when the month billed no legacy name. `share` is the premium as a fraction of
 *   the legacy spend, or `null` when there was none.
 */
export function legacyPremium(tokenRows, usdPerCny) {
  const rows = tokenRows.filter((row) => LEGACY_MODELS.has(row.model))
  let actualUsd = 0
  let currentCardUsd = 0
  for (const row of rows) {
    actualUsd += row.usd
    const currentPrice = pricePerToken(LEGACY_MODELS.get(row.model), row.currency, row.type, row.window)
    if (currentPrice === null) continue
    currentCardUsd += toUsd(currentPrice * row.amount, row.currency, usdPerCny)
  }
  const premiumUsd = actualUsd - currentCardUsd
  return {
    tokens: sum(rows, (row) => row.amount),
    actualUsd,
    currentCardUsd,
    premiumUsd,
    share: ratio(premiumUsd, actualUsd),
  }
}
