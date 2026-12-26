/**
 * PURPOSE
 *   The command line entry point for the usage analytics: read a provider usage
 *   export, measure how long the agents on this machine actually ran, and print
 *   and optionally save a report that answers what the month cost, what the peak
 *   window cost above the off-peak rate, how the spend splits across cached
 *   input, uncached input and output, and what an hour of a running agent costs
 *   by use case.
 *
 *   It is the wiring only: reading the export, measuring agent time, computing
 *   and rendering each live in their own module, so the figures can be tested
 *   without a terminal and the report can be rendered without recomputing them.
 *
 * INPUTS
 *   `--export <path>`      the usage `.zip`, or a directory holding its CSVs; when
 *                          omitted, the newest `usage_data_*.zip` is chosen.
 *   `--export-dir <dir>`   directory that search reads (default `~/Downloads`).
 *   `--agent-home <dir>`   harness home whose session logs define agent-hours;
 *                          defaults to the resolved harness home when it has a
 *                          `sessions` directory.
 *   `--no-agent-hours`     skip the session logs entirely.
 *   `--agent-key <name>`   the use case the measured hours belong to (default `dsh`).
 *   `--usd-per-cny <n>`    conversion rate (default 6.667, the provider's own
 *                          Flash-class parity between its two price lists).
 *   `--idle-gap <minutes>` silence that ends an agent interval (default 5).
 *   `--offset <minutes>`   UTC offset that defines a reporting day (default 180).
 *   `--markdown <path>`    also write the Markdown report.
 *   `--json <path>`        also write the analysis as JSON.
 *   `--html <path>`        also write the self-contained HTML report.
 *   `--out-dir <dir>`      write all three there, named `<from>_<to>.<ext>`.
 *   `--open`               open the HTML report in the default browser.
 *   `--check`              write nothing; exit 1 when the report would carry identity
 *                          material.
 *   `--gate`               exit 1 when a spend threshold is exceeded. Implies
 *                          `--max-peak-share` at the deployment default when no
 *                          threshold flag is given.
 *   `--max-peak-share <f>` peak-window share of spend (fraction, 0..1) that fails the
 *                          gate.
 *   `--max-legacy-premium <usd>`  retired-name premium that fails the gate.
 *   `--retired-rate <spec>` an extra `(model, bucket, price)` rate for rows the current
 *                          card cannot price, as `<model>=<bucket>:<price>[@<currency>]`,
 *                          repeatable; lets an export from before a model was retired
 *                          stay analyzable.
 *   `--quiet`              write no console summary.
 *
 * OUTPUTS
 *   The console summary on stdout, the requested files on disk, and exit code 0
 *   when the analysis reconciled and every requested gate check passed, 1 when it
 *   did not, so a red month cannot be piped into a green one. A usage error exits 2
 *   with the help text. The returned object also carries `paths`, `opened` and
 *   `gate`, so a caller can act on what was written and on which threshold failed
 *   without re-deriving either.
 *
 * KEYWORDS
 *   cli, usage analytics, export, agent hours, report, json, html, browser, spend
 *   gate, peak premium, retired rate
 *
 * BEHAVIOUR ON EDGE CASES
 *   - A missing or unreadable export exits 2 naming the path, rather than
 *     reporting a zero-cost month.
 *   - An export whose token breakdown does not reconcile with its own cost ledger
 *     still renders, says so first, and exits 1.
 *   - A harness home with no `sessions` directory is reported as an absent
 *     denominator; the run continues and the per-hour figures print as `n/a`.
 *   - An unreadable session log is named on stderr and the remaining logs still
 *     contribute.
 *   - `--open` without an HTML target writes nothing to open and says so on
 *     stderr, rather than reporting success for a page that does not exist.
 *   - An opener that cannot be started is a warning, not a failure: the report on
 *     disk is complete and the run's exit code reflects reconciliation alone.
 *   - An unknown flag exits 2 rather than being ignored, so a typo cannot silently
 *     change a figure.
 *   - A `--max-peak-share` outside 0..1, a negative `--max-legacy-premium` and a
 *     malformed `--retired-rate` each exit 2 rather than producing a gate whose
 *     verdict means nothing.
 *   - A check whose threshold was not given reports as `skipped` and cannot fail; an
 *     unrequested gate never changes a run's exit code, so every command that used
 *     to succeed still does.
 *   - `--check` does not evaluate the spend gate: it answers only whether the report
 *     is safe to write.
 */

import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { newestExport } from './usage/export-reader.mjs'
import { DEFAULT_AGENT_HOUR_KEY, DEFAULT_USD_PER_CNY, retiredRateKey } from './usage/analytics.mjs'
import { OFF_PEAK, TOKEN_BUCKETS } from './usage/price-grid.mjs'
import { DEFAULT_IDLE_GAP_MS, DEFAULT_OFFSET_MINUTES } from './usage/agent-hours.mjs'
import { run } from './lib/usage/analytics-run.mjs'

export { resolveAgentHome, run } from './lib/usage/analytics-run.mjs'

/** Where a downloaded usage export is looked for when no path is given. */
const DEFAULT_EXPORT_DIR = join(homedir(), 'Downloads')

/**
 * The peak-window share `--gate` fails at when no `--max-peak-share` is given.
 * A quarter of spend is the point at which the peak premium is large enough to be
 * worth moving work for, and is the threshold this kit's own September export
 * exceeds (41.6% of spend on 23.2% of tokens).
 */
export const DEFAULT_MAX_PEAK_SHARE = 0.25

const HELP = `Usage: node scripts/usage-analytics.mjs [--export <usage.zip|dir>] [options]

  --export <path>        usage export (.zip) or a directory holding its CSVs;
                         omitted, the newest usage_data_*.zip is used
  --export-dir <dir>     where that search looks (default ~/Downloads)
  --agent-home <dir>     harness home whose session logs define agent-hours
  --no-agent-hours       do not read session logs
  --agent-key <name>     use case the measured hours belong to (default ${DEFAULT_AGENT_HOUR_KEY})
  --usd-per-cny <n>      conversion rate (default ${DEFAULT_USD_PER_CNY})
  --idle-gap <minutes>   silence that ends an agent interval (default ${DEFAULT_IDLE_GAP_MS / 60000})
  --offset <minutes>     UTC offset defining a reporting day (default ${DEFAULT_OFFSET_MINUTES})
  --markdown <path>      also write the Markdown report
  --json <path>          also write the analysis as JSON
  --html <path>          also write the self-contained HTML report
  --out-dir <dir>        write .html, .md and .json there, named by the export window
  --open                 open the HTML report in the default browser
  --check                write nothing; exit 1 when the report would carry identity material
  --gate                 exit 1 when a spend threshold is exceeded (implies --max-peak-share ${DEFAULT_MAX_PEAK_SHARE})
  --max-peak-share <f>   peak-window share of spend that fails the gate (fraction, 0..1)
  --max-legacy-premium <usd>  retired-name premium that fails the gate
  --retired-rate <spec>  extra rate for a row the current card cannot price, as
                         <model>=<bucket>:<price>[@<currency>] (default currency USD)
  --quiet                write no console summary
  --help                 print this text
`

/**
 * Parse the command line into options.
 *
 * @param argv - Arguments after the script path.
 * @returns `{exportPath, exportDir, agentHome, useAgentHours, agentKey, usdPerCny, idleGapMs,
 *   offsetMinutes, markdownPath, jsonPath, htmlPath, outDir, open, quiet, help}`;
 *   `error` is set instead
 *   when a flag is unknown or a value is missing or not numeric.
 */
export function parseArgs(argv) {
  const options = {
    exportPath: null,
    exportDir: DEFAULT_EXPORT_DIR,
    agentHome: null,
    useAgentHours: true,
    agentKey: DEFAULT_AGENT_HOUR_KEY,
    usdPerCny: DEFAULT_USD_PER_CNY,
    idleGapMs: DEFAULT_IDLE_GAP_MS,
    offsetMinutes: DEFAULT_OFFSET_MINUTES,
    markdownPath: null,
    jsonPath: null,
    htmlPath: null,
    outDir: null,
    open: false,
    check: false,
    gate: false,
    maxPeakShare: null,
    maxLegacyPremiumUsd: null,
    retiredRateSpecs: [],
    retiredRates: null,
    quiet: false,
    help: false,
    error: null,
  }
  const numeric = new Set(['--usd-per-cny', '--idle-gap', '--offset', '--max-peak-share', '--max-legacy-premium'])
  const multiple = new Set(['--retired-rate'])
  const valued = new Set([
    '--export',
    '--export-dir',
    '--agent-home',
    '--agent-key',
    '--markdown',
    '--json',
    '--html',
    '--out-dir',
    ...numeric,
    ...multiple,
  ])
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index]
    if (flag === '--help' || flag === '-h') {
      options.help = true
      continue
    }
    if (flag === '--quiet') {
      options.quiet = true
      continue
    }
    if (flag === '--no-agent-hours') {
      options.useAgentHours = false
      continue
    }
    if (flag === '--open') {
      options.open = true
      continue
    }
    if (flag === '--check') {
      options.check = true
      continue
    }
    if (flag === '--gate') {
      options.gate = true
      continue
    }
    if (!flag.startsWith('--')) {
      if (options.exportPath === null) {
        options.exportPath = flag
        continue
      }
      options.error = `unexpected argument "${flag}"`
      return options
    }
    if (!valued.has(flag)) {
      options.error = `unknown flag "${flag}"`
      return options
    }
    const value = argv[index + 1]
    if (value === undefined || value.startsWith('--')) {
      options.error = `flag ${flag} needs a value`
      return options
    }
    index += 1
    if (numeric.has(flag)) {
      const parsed = Number(value)
      if (!Number.isFinite(parsed)) {
        options.error = `flag ${flag} expects a number, got "${value}"`
        return options
      }
      if (flag === '--usd-per-cny') options.usdPerCny = parsed
      if (flag === '--idle-gap') options.idleGapMs = parsed * 60_000
      if (flag === '--offset') options.offsetMinutes = parsed
      if (flag === '--max-peak-share') options.maxPeakShare = parsed
      if (flag === '--max-legacy-premium') options.maxLegacyPremiumUsd = parsed
      continue
    }
    if (multiple.has(flag)) {
      options.retiredRateSpecs.push(value)
      continue
    }
    if (flag === '--export') options.exportPath = value
    if (flag === '--export-dir') options.exportDir = value
    if (flag === '--agent-home') options.agentHome = value
    if (flag === '--agent-key') options.agentKey = value
    if (flag === '--markdown') options.markdownPath = value
    if (flag === '--json') options.jsonPath = value
    if (flag === '--html') options.htmlPath = value
    if (flag === '--out-dir') options.outDir = value
  }
  // A share is a fraction of spend: 1.5 would silently pass every possible export,
  // and a negative premium cap would silently fail every one. Both are rejected here
  // rather than producing a gate whose verdict means nothing.
  if (options.maxPeakShare !== null && (options.maxPeakShare < 0 || options.maxPeakShare > 1)) {
    options.error = `flag --max-peak-share expects a fraction between 0 and 1, got "${options.maxPeakShare}"`
    return options
  }
  if (options.maxLegacyPremiumUsd !== null && options.maxLegacyPremiumUsd < 0) {
    options.error = `flag --max-legacy-premium expects a non-negative amount, got "${options.maxLegacyPremiumUsd}"`
    return options
  }
  // Any threshold OR a bare --gate turns the gate on. Without either, the run behaves
  // exactly as before, so nothing that used to print a report now exits non-zero.
  if (options.gate || options.maxPeakShare !== null || options.maxLegacyPremiumUsd !== null) {
    options.gate = true
    if (options.maxPeakShare === null && options.maxLegacyPremiumUsd === null) {
      options.maxPeakShare = DEFAULT_MAX_PEAK_SHARE
    }
  }
  // Retired rates are parsed here so a malformed spec fails with the help text rather
  // than being dropped, which would silently leave rows unclassified.
  if (options.retiredRateSpecs.length > 0) {
    options.retiredRates = new Map()
    for (const spec of options.retiredRateSpecs) {
      try {
        const parsed = parseRetiredRate(spec)
        options.retiredRates.set(retiredRateKey(parsed.model, parsed.type, parsed.price), {
          currency: parsed.currency,
          window: parsed.window,
        })
      } catch (error) {
        options.error = String(error?.message ?? error)
        return options
      }
    }
  }
  return options
}

/**
 * Parse one `--retired-rate` spec.
 *
 * Format: `<model>=<bucket>:<price>[@<currency>]`, currency defaulting to USD.
 * The window is off-peak, because a retired card is being reconstructed to keep an
 * old export readable and the peak window is represented as the off-peak rate times
 * the peak multiplier; a retiree's peak rows are expressed by doubling the price in
 * a second spec rather than by a window suffix.
 *
 * @param spec - The raw flag value.
 * @returns `{model, type, price, currency, window}`.
 * @throws With a message naming the expected format when the spec does not parse.
 */
export function parseRetiredRate(spec) {
  const shape = 'expected <model>=<bucket>:<price>[@<currency>]'
  const eq = typeof spec === 'string' ? spec.indexOf('=') : -1
  if (eq <= 0) throw new Error(`--retired-rate "${spec}": ${shape}`)
  const model = spec.slice(0, eq).trim()
  const rest = spec.slice(eq + 1)
  const colon = rest.indexOf(':')
  if (colon <= 0) throw new Error(`--retired-rate "${spec}": ${shape}`)
  const type = rest.slice(0, colon).trim()
  const priceAndCurrency = rest.slice(colon + 1)
  const at = priceAndCurrency.indexOf('@')
  const priceText = (at >= 0 ? priceAndCurrency.slice(0, at) : priceAndCurrency).trim()
  const currency = (at >= 0 ? priceAndCurrency.slice(at + 1) : 'USD').trim().toUpperCase()
  const price = Number(priceText)
  if (model.length === 0) throw new Error(`--retired-rate "${spec}": empty model name`)
  if (!TOKEN_BUCKETS.includes(type)) {
    throw new Error(`--retired-rate "${spec}": bucket must be one of ${TOKEN_BUCKETS.join(', ')}`)
  }
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(`--retired-rate "${spec}": price must be a positive number, got "${priceText}"`)
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error(`--retired-rate "${spec}": currency must be a three-letter code, got "${currency}"`)
  }
  return { model, type, price, currency, window: OFF_PEAK }
}

/**
 * Command line entry point.
 *
 * @param argv - Arguments after the script path.
 * @returns The process exit code.
 */
export function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv)
  if (options.help) {
    process.stdout.write(HELP)
    return 0
  }
  if (options.error) {
    process.stderr.write(`${options.error}\n\n${HELP}`)
    return 2
  }
  if (options.exportPath === null) {
    const found = newestExport(options.exportDir)
    if (found === null) {
      process.stderr.write(
        `no usage_data_*.zip found in ${options.exportDir}\n` +
          'Download an export, or pass --export <path>.\n\n' +
          HELP,
      )
      return 2
    }
    options.exportPath = found
  }
  try {
    return run(options).exitCode
  } catch (error) {
    process.stderr.write(`usage analytics failed: ${String(error?.message ?? error)}\n`)
    return 2
  }
}

const invokedDirectly =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedDirectly) process.exit(main())
