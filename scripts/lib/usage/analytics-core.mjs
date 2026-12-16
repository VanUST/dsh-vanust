/**
 * PURPOSE
 *   Money helpers, rate-card classification and reconciliation for usage analytics.
 * INPUTS
 *   Amount rows from readExport, CNY-per-USD rate, and optional retired rates.
 * OUTPUTS
 *   Native/USD money sums, ratios, classified token rows, failures and reconciliation.
 * KEYWORDS
 *   usage analytics, classify, money, reconcile, format
 */
import { classifyPrice, TOKEN_BUCKETS } from '../../usage/price-grid.mjs'

/** CNY per USD, from the provider's own paired rate card for `deepseek-flash`. */
export const DEFAULT_USD_PER_CNY = 6.667

/**
 * The NAME of the use case the locally measured agent-hours belong to: the
 * harness's own key. Session logs exist only for the harness on this machine, so
 * only this key's spend may be divided by those hours.
 *
 * It is a name, not the opaque label {@link buildAnalysis} takes: the entry point
 * resolves it through the export's own label mapping, and a name the export does
 * not carry stays a literal that matches no row — the same outcome as before the
 * labels existed, and it keeps a name that never appeared in the export out of the
 * report's grouping.
 */
export const DEFAULT_AGENT_HOUR_KEY = 'dsh'

/** The reference model the cost figures are computed against; anything else is reported. */
export const POLICY_MODEL = 'deepseek-flash'

/** Model names the export bills but which the current card has superseded. */
export const LEGACY_MODELS = new Map([
  ['deepseek-v4-flash', POLICY_MODEL],
  ['deepseek-v4-flash-vision-exp', POLICY_MODEL],
])

/** Human labels for the three billed token buckets. */
export const BUCKET_LABELS = {
  input_cache_hit_tokens: 'cached input',
  input_cache_miss_tokens: 'uncached input',
  output_tokens: 'output',
}

/** The key a token bucket is billed under, in reporting order. */
export const CACHE_HIT = 'input_cache_hit_tokens'

export const CACHE_MISS = 'input_cache_miss_tokens'

export const OUTPUT = 'output_tokens'

/**
 * Convert one native amount to USD at the reporting rate.
 *
 * @param amount - An amount in `currency`.
 * @param currency - `USD` or `CNY`.
 * @param usdPerCny - CNY per USD.
 * @returns The USD value; 0 for an unknown currency, and 0 rather than
 *   `Infinity` when the rate is not positive.
 */
export function toUsd(amount, currency, usdPerCny) {
  if (currency === 'USD') return amount
  if (currency === 'CNY' && usdPerCny > 0) return amount / usdPerCny
  return 0
}

/**
 * Sum native-currency amounts, keeping the currencies apart and adding a USD total.
 *
 * @param entries - `{currency, amount}[]`.
 * @param usdPerCny - CNY per USD.
 * @returns `{USD, CNY, totalUsd}`; a currency with no entries sums to 0.
 */
export function money(entries, usdPerCny) {
  let usd = 0
  let cny = 0
  for (const entry of entries) {
    if (entry.currency === 'USD') usd += entry.amount
    else if (entry.currency === 'CNY') cny += entry.amount
  }
  return { USD: usd, CNY: cny, totalUsd: usd + (usdPerCny > 0 ? cny / usdPerCny : 0) }
}

/**
 * Divide two numbers, reporting an undefined ratio as `null`.
 *
 * @param numerator - The top of the fraction.
 * @param denominator - The bottom of the fraction.
 * @returns The quotient, or `null` when the denominator is zero or either value
 *   is not finite.
 */
export function ratio(numerator, denominator) {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return null
  return numerator / denominator
}

/**
 * Sum one property over a set of rows.
 *
 * @param rows - The rows to reduce.
 * @param select - Reads the numeric value from a row.
 * @returns The total; 0 for an empty set.
 */
export function sum(rows, select) {
  let total = 0
  for (const row of rows) total += select(row)
  return total
}

/**
 * Classify every amount row against the rate card.
 *
 * Token rows gain `{day, currency, window, listPricePerToken, cost, usd}`;
 * `request_count` rows are kept separately because they carry no price and must
 * not be valued.
 *
 * A row whose price matches no card cell is retried against `retiredRates` before
 * it is called a failure. That fallback exists because the card is the CURRENT
 * published one and a retired model's cell is removed when the model is retired,
 * which would silently make an export from that period unanalyzable. A supplied
 * rate is still a fact about a past invoice, not a guess: an absent one leaves the
 * row in `failures`, which the caller must report.
 *
 * @param amounts - Rows from `readExport`.
 * @param usdPerCny - CNY per USD.
 * @param retiredRates - Optional `Map` from a `model|type|price` key to
 *   `{currency, window}`. Keys are built by `retiredRateKey`.
 * @returns `{tokenRows, requestRows, failures}`.
 */
export function classifyAmounts(amounts, usdPerCny, retiredRates = null) {
  const tokenRows = []
  const requestRows = []
  const failures = []
  for (const row of amounts) {
    const day = row.day ?? null
    if (row.type === 'request_count') {
      requestRows.push({ ...row, day, count: row.amount })
      continue
    }
    if (!TOKEN_BUCKETS.includes(row.type)) {
      failures.push({ row, reason: `unknown token bucket "${row.type}"` })
      continue
    }
    const classified = row.price === null ? null : classifyPrice(row.model, row.type, row.price)
    const supplied = classified ?? retiredRates?.get(retiredRateKey(row.model, row.type, row.price)) ?? null
    if (!supplied) {
      failures.push({
        row,
        reason:
          row.price === null
            ? 'a token row carries no price'
            : `price ${row.price} matches no ${row.model} ${row.type} rate-card cell and no supplied retired rate`,
      })
      continue
    }
    const cost = row.price * row.amount
    tokenRows.push({
      ...row,
      day,
      currency: supplied.currency,
      window: supplied.window,
      // A card match reports the card's own price, which may differ from the
      // export's by the matching tolerance; a supplied retired rate has no card
      // value, so the invoice's own price stands.
      listPricePerToken: supplied.listPricePerToken ?? row.price,
      cost,
      usd: toUsd(cost, supplied.currency, usdPerCny),
    })
  }
  return { tokenRows, requestRows, failures }
}

/**
 * Build the `model|type|price` key a retired-rate lookup uses.
 *
 * @param model - Model name as the export spells it.
 * @param type - Token bucket name.
 * @param price - The per-token price the export recorded, as a number.
 * @returns A string key, or `null` when the price is not a finite number.
 */
export function retiredRateKey(model, type, price) {
  if (typeof price !== 'number' || !Number.isFinite(price)) return null
  return `${model}|${type}|${price}`
}

/**
 * Group unclassified rows into the distinct prices that defeated the rate card.
 *
 * A month priced off a card this tool does not hold produces one failure per row,
 * which is unreadable and hides the shape of the gap. Reduced to distinct
 * `(model, bucket, price)` triples, the same failures name exactly the cells
 * missing from the card, and each row count says how much of the month they carry.
 *
 * @param failures - The `{row, reason}` list `classifyAmounts` returns.
 * @returns `{model, type, price, rows, tokens, reason}[]`, largest token count
 *   first, and empty when nothing failed.
 */
export function summarizeFailures(failures) {
  const groups = new Map()
  for (const failure of failures) {
    const { row } = failure
    const key = `${row.model}|${row.type}|${row.price}`
    if (!groups.has(key)) {
      groups.set(key, { model: row.model, type: row.type, price: row.price, rows: 0, tokens: 0, reason: failure.reason })
    }
    const group = groups.get(key)
    group.rows += 1
    group.tokens += row.amount
  }
  return [...groups.values()].sort((a, b) => b.tokens - a.tokens)
}

/**
 * Check the classified tokens against the export's own per-day cost ledger.
 *
 * The ledger is billed independently of the token breakdown, so agreement is real
 * evidence that the classification — currency and window included — is right, and
 * disagreement is the signal that it is not.
 *
 * @param tokenRows - Classified token rows.
 * @param costs - Cost rows from `readExport`.
 * @returns `{checked, mismatches, missingLedger, ok}`. A mismatch carries
 *   `{key, computed, billed, difference}`; an absent ledger row is listed in
 *   `missingLedger` rather than silently passing.
 */
export function reconcile(tokenRows, costs) {
  const computed = new Map()
  for (const row of tokenRows) {
    const key = `${row.day}|${row.model}|${row.currency}`
    computed.set(key, (computed.get(key) ?? 0) + row.cost)
  }
  const billed = new Map()
  for (const row of costs) {
    const day = row.day ?? null
    const key = `${day}|${row.model}|${row.currency}`
    billed.set(key, (billed.get(key) ?? 0) + row.cost)
  }
  const mismatches = []
  const missingLedger = []
  let checked = 0
  for (const [key, value] of computed) {
    if (!billed.has(key)) {
      missingLedger.push(key)
      continue
    }
    checked += 1
    const difference = value - billed.get(key)
    if (Math.abs(difference) > 1e-6) {
      mismatches.push({ key, computed: value, billed: billed.get(key), difference })
    }
  }
  for (const key of billed.keys()) {
    if (!computed.has(key)) missingLedger.push(key)
  }
  return { checked, mismatches, missingLedger, ok: mismatches.length === 0 && missingLedger.length === 0 }
}

/**
 * Format a fraction as a percentage.
 *
 * @param value - A fraction, or `null`.
 * @returns A percentage string, or `n/a` when the value is `null` or not finite.
 */
export function formatPercent(value) {
  if (value === null || !Number.isFinite(value)) return 'n/a'
  return `${(value * 100).toFixed(1)}%`
}

/**
 * Format a number for a report, tolerating `null`.
 *
 * @param value - A number, or `null`.
 * @param digits - Decimal places.
 * @returns The formatted number, or `n/a` when the value is `null` or not finite.
 */
export function formatNumber(value, digits = 2) {
  if (value === null || !Number.isFinite(value)) return 'n/a'
  return value.toFixed(digits)
}
