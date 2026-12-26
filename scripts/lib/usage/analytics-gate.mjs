/**
 * PURPOSE
 *   The spend gate: threshold checks and their terminal rendering.
 * INPUTS
 *   The analysis object and optional thresholds.
 * OUTPUTS
 *   Gate checks, top peak days and rendered gate lines.
 * KEYWORDS
 *   usage analytics, gate, peak share, legacy premium
 */
import { formatPercent } from './analytics-core.mjs'

/**
 * Decide whether an analysis passes the spend checks a shell gate can enforce.
 *
 * Three checks, each with a threshold the caller sets, so "the peak premium is too
 * high" becomes a command that exits non-zero instead of a sentence in a report that
 * nobody reads. The checks are independent: passing one says nothing about another,
 * and a check whose threshold is absent is reported as `skipped` rather than as a
 * pass, because an untested condition is not a satisfied one.
 *
 * @param analysis - The object `buildAnalysis` returns.
 * @param thresholds - `{maxPeakShare, maxLegacyPremiumUsd}`, each optional. A
 *   `null` threshold skips that check.
 * @returns `{ok, checks, topPeakDays}`. `ok` is false when any check fails. Each
 *   check is `{id, title, threshold, actual, usd, status}` with `status` one of
 *   `pass`, `fail`, `skipped`. `actual` is null for `skipped`.
 *
 *   `topPeakDays` is the shift plan: up to ten days carrying a peak premium,
 *   largest first, each `{day, peakPremiumUsd, peakSpendUsd, peakTokenShare,
 *   premiumUsd}`. It is empty when no day was billed in the peak window.
 *
 *   A `skipped` reconciliation check fails only if reconciliation itself failed —
 *   the report's own verdict on its numbers is always enforced, regardless of
 *   what thresholds the caller supplied.
 */
export function evaluateGate(analysis, thresholds = {}) {
  const maxPeakShare = thresholds.maxPeakShare ?? null
  const maxLegacyPremiumUsd = thresholds.maxLegacyPremiumUsd ?? null
  const checks = []

  checks.push({
    id: 'reconciliation',
    title: 'Token breakdown reconciles with the cost ledger',
    threshold: maxPeakShare === null && maxLegacyPremiumUsd === null ? null : 'always',
    actual: analysis.reconciliation.ok,
    usd: null,
    status: analysis.reconciliation.ok ? 'pass' : 'fail',
  })

  if (maxPeakShare === null) {
    checks.push({
      id: 'peak-share',
      title: 'Peak-window share of spend',
      threshold: null,
      actual: analysis.peaks.peakSpendShare,
      usd: analysis.peaks.premiumUsd,
      status: 'skipped',
    })
  } else {
    const actual = analysis.peaks.peakSpendShare ?? 0
    checks.push({
      id: 'peak-share',
      title: 'Peak-window share of spend',
      threshold: maxPeakShare,
      actual,
      usd: analysis.peaks.premiumUsd,
      status: actual <= maxPeakShare ? 'pass' : 'fail',
    })
  }

  if (maxLegacyPremiumUsd === null) {
    checks.push({
      id: 'legacy-premium',
      title: 'Premium paid for retired model names',
      threshold: null,
      actual: analysis.legacy.premiumUsd,
      usd: analysis.legacy.premiumUsd,
      status: 'skipped',
    })
  } else {
    checks.push({
      id: 'legacy-premium',
      title: 'Premium paid for retired model names',
      threshold: maxLegacyPremiumUsd,
      actual: analysis.legacy.premiumUsd,
      usd: analysis.legacy.premiumUsd,
      status: analysis.legacy.premiumUsd <= maxLegacyPremiumUsd ? 'pass' : 'fail',
    })
  }

  // Half of peak spend is the premium: peak rows were billed at exactly twice the
  // off-peak rate, so the excess over the off-peak counterfactual is peakUsd / 2.
  const topPeakDays = (analysis.daily ?? [])
    .map((day) => ({
      day: day.day,
      peakPremiumUsd: day.peakUsd / 2,
      peakSpendUsd: day.peakUsd,
      peakTokenShare: day.peakTokenShare,
      premiumUsd: day.peakUsd / 2 + day.usd - day.peakUsd,
    }))
    .filter((day) => day.peakPremiumUsd > 0)
    .sort((a, b) => b.peakPremiumUsd - a.peakPremiumUsd)
    .slice(0, 10)

  return { ok: checks.every((check) => check.status !== 'fail'), checks, topPeakDays }
}

/**
 * Render a gate result as the lines a terminal or a CI log shows.
 *
 * @param gate - The object `evaluateGate` returns.
 * @returns A string ending in a newline, listing every check with its verdict and,
 *   after a failure, the days that carried the premium.
 */
export function renderGate(gate) {
  const lines = []
  for (const check of gate.checks) {
    const label = check.status === 'pass' ? 'PASS' : check.status === 'fail' ? 'FAIL' : 'SKIP'
    const wanted = check.threshold === null ? 'no threshold given' : `limit ${formatThreshold(check)}`
    const at = check.actual === null ? 'n/a' : formatActual(check)
    lines.push(`  [${label}] ${check.title}: ${at} (${wanted})`)
  }
  lines.push(gate.ok ? 'usage gate: PASS' : 'usage gate: FAIL')
  if (!gate.ok && gate.topPeakDays.length > 0) {
    lines.push('  days carrying the peak premium (move work off-peak, or accept the premium):')
    for (const day of gate.topPeakDays) {
      lines.push(
        `    ${day.day}  premium $${day.peakPremiumUsd.toFixed(4)}  ` +
          `peak share ${formatPercent(day.peakTokenShare)}  peak spend $${day.peakSpendUsd.toFixed(4)}`,
      )
    }
  }
  return lines.join('\n') + '\n'
}

/**
 * Format a check's threshold for display, choosing the unit from the check id.
 *
 * @param check - One entry of `evaluateGate(...).checks`.
 * @returns A short string.
 */
function formatThreshold(check) {
  if (typeof check.threshold !== 'number') return String(check.threshold)
  if (check.id === 'peak-share') return formatPercent(check.threshold)
  return `$${check.threshold.toFixed(4)}`
}

/**
 * Format a check's observed value for display, choosing the unit from the check id.
 *
 * @param check - One entry of `evaluateGate(...).checks`.
 * @returns A short string.
 */
function formatActual(check) {
  if (check.id === 'peak-share') return formatPercent(check.actual)
  if (check.id === 'reconciliation') return check.actual ? 'ok' : 'failed'
  return `$${Number(check.actual).toFixed(4)}`
}
