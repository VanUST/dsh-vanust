/**
 * PURPOSE
 *   Run the usage analytics end to end: read the export, measure agent-hours, build the
 *   analysis, evaluate gates and write the requested reports.
 * INPUTS
 *   Parsed options from parseArgs.
 * OUTPUTS
 *   { exitCode, summary, analysis, gate, paths, opened }; writes reports and stderr warnings.
 * KEYWORDS
 *   usage analytics, run, reports, redaction gate, spend gate
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { readExport, exportWindow } from '../../usage/export-reader.mjs'
import { renderMarkdown, renderConsole } from '../../usage/report.mjs'
import { renderHtml } from '../../usage/report-html.mjs'
import { openInBrowser } from '../../usage/open-browser.mjs'
import { findLeaks } from '../../usage/redaction.mjs'
import { agentHours, collectIntervals, summarizeByDay } from '../../usage/agent-hours.mjs'
import { resolveHome as resolveSessionHome } from '../../session/session-log.mjs'
import { buildAnalysis } from './analytics-insights.mjs'
import { evaluateGate, renderGate } from './analytics-gate.mjs'

/**
 * Resolve which harness home supplies the agent-hours, or none.
 *
 * @param options - Parsed options.
 * @returns `{home, reason}`; `home` is `null` when agent-hours are disabled or no
 *   home holds a `sessions` directory, and `reason` says which.
 */
export function resolveAgentHome(options) {
  if (!options.useAgentHours) return { home: null, reason: 'disabled with --no-agent-hours' }
  const home = options.agentHome === null ? resolveSessionHome() : resolve(options.agentHome)
  if (!existsSync(resolve(home, 'sessions'))) {
    return { home: null, reason: `no sessions directory under ${home}` }
  }
  return { home, reason: null }
}

/**
 * Write text to a path, creating the parent directory when it is missing.
 *
 * @param path - Destination path.
 * @param text - Content to write.
 * @returns The resolved absolute path written.
 */
function writeOutput(path, text) {
  const target = resolve(path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, text, 'utf8')
  return target
}

/**
 * Run the analytics end to end.
 *
 * @param options - Parsed options from `parseArgs`.
 * @returns `{exitCode, summary, analysis}`; `exitCode` is 1 when the export did
 *   not reconcile.
 * @throws When the export path is absent or unreadable.
 */
export function run(options) {
  const exportPath = resolve(options.exportPath)
  const exported = readExport(exportPath)

  const { home, reason } = resolveAgentHome(options)
  // The denominator must cover the same window as the numerator, so the export's
  // own row intervals bound the records considered rather than the calendar.
  const exportBounds = exportWindow(exported.amounts, exported.costs, options.offsetMinutes)
  let agentHourData = null
  const warnings = []
  if (home === null) {
    warnings.push(`agent-hours not measured: ${reason}`)
  } else {
    const collected = collectIntervals(home, {
      idleGapMs: options.idleGapMs,
      windowStartMs: exportBounds.startMs,
      windowEndMs: exportBounds.endMs,
      sinceMs: exportBounds.startMs,
    })
    for (const failure of collected.unreadable) {
      warnings.push(`unreadable session log ${failure.path}: ${failure.reason}`)
    }
    const byDay = agentHours(summarizeByDay(collected.intervals, options.offsetMinutes))
    agentHourData = {
      byDay,
      total: byDay.get('__total__'),
      sessions: collected.sessions,
      considered: collected.considered,
    }
  }

  const analysis = buildAnalysis({
    amounts: exported.amounts,
    costs: exported.costs,
    usdPerCny: options.usdPerCny,
    agentHourData,
    // The caller names a USE CASE; the rows carry an opaque label. Resolving here keeps
    // the name out of every artifact: a name the export does not carry stays a literal
    // that matches no row, which is what naming an unused key has always meant.
    agentHourKey: exported.useCases.label(options.agentKey),
    retiredRates: options.retiredRates ?? null,
  })

  const meta = {
    source: exportPath,
    usdPerCny: options.usdPerCny,
    agentHome: home,
    idleGapMs: home === null ? null : options.idleGapMs,
    offsetMinutes: options.offsetMinutes,
    generatedAt: new Date().toISOString(),
  }

  const markdown = renderMarkdown(analysis, meta)
  const summary = renderConsole(analysis, meta)

  // The spend gate answers a different question from the redaction gate below: not
  // "is this report safe to write" but "is this month's bill acceptable". It is
  // evaluated before anything is written so a failing gate cannot leave a report
  // behind that a caller mistakes for an accepted run. `--gate` only turns the check
  // on; it never changes a figure.
  const gate = options.gate
    ? evaluateGate(analysis, {
        maxPeakShare: options.maxPeakShare,
        maxLegacyPremiumUsd: options.maxLegacyPremiumUsd,
      })
    : null

  // THE GATE. The reader drops the identity columns, but a report can still carry
  // identity material through a value that was never one of those columns — a key-shaped
  // model name, an account id echoed from a filename. So the FINISHED report is scanned,
  // every format, and a leaking report is refused rather than written. `--check` is the
  // same scan without producing anything, which is what makes "the report is redacted" a
  // command a shell gate can run instead of a claim about the templates.
  const html = renderHtml(analysis, meta)
  const json = JSON.stringify({ meta, analysis, agentHourSessions: agentHourData?.sessions ?? null }, null, 2) + '\n'
  const leaks = [
    ...findLeaks(markdown).map((finding) => ({ ...finding, format: 'markdown' })),
    ...findLeaks(html).map((finding) => ({ ...finding, format: 'html' })),
    ...findLeaks(json).map((finding) => ({ ...finding, format: 'json' })),
  ]

  if (options.check) {
    if (leaks.length > 0) {
      process.stderr.write(
        `usage analysis FAILED: identity material in the report\n  ${leaks.map((f) => `${f.format}/${f.id} — ${f.why} [${f.sample}]`).join('\n  ')}\n`,
      )
      return { exitCode: 1, summary, analysis, leaks, paths: { markdownPath: null, jsonPath: null, htmlPath: null }, opened: null }
    }
    process.stdout.write(
      `usage analysis ok\n  ${analysis.models.length} model(s), ${String(exported.useCases.size)} use case(s), ` +
        `${exported.dropped.length} identity column(s) dropped at parse\n`,
    )
    return { exitCode: 0, summary, analysis, leaks: [], paths: { markdownPath: null, jsonPath: null, htmlPath: null }, opened: null }
  }
  if (leaks.length > 0) {
    process.stderr.write(
      `usage-analytics: refusing to write a report carrying identity material: ${leaks.map((f) => `${f.format}/${f.id}`).join(', ')}\n`,
    )
    return { exitCode: 1, summary, analysis, leaks, paths: { markdownPath: null, jsonPath: null, htmlPath: null }, opened: null }
  }

  if (!options.quiet) process.stdout.write(summary)
  for (const warning of warnings) process.stderr.write(`warning: ${warning}\n`)
  if (gate) process.stdout.write(renderGate(gate))

  // `--out-dir` names the three artifacts after the window the export covers, so a
  // month's reports sit side by side under one name rather than under whatever the
  // caller remembered to type. An explicit path still wins for that one format.
  const stem = `${analysis.window.from ?? 'unknown'}_${analysis.window.to ?? 'unknown'}`
  const namedPath = (format, explicit) =>
    explicit ?? (options.outDir === null ? null : join(options.outDir, `${stem}.${format}`))

  const markdownPath = namedPath('md', options.markdownPath)
  const jsonPath = namedPath('json', options.jsonPath)
  const htmlPath = namedPath('html', options.htmlPath)

  if (markdownPath) {
    const written = writeOutput(markdownPath, markdown)
    if (!options.quiet) process.stdout.write(`\nmarkdown report: ${written}\n`)
  }
  if (jsonPath) {
    const written = writeOutput(jsonPath, json)
    if (!options.quiet) process.stdout.write(`json: ${written}\n`)
  }

  let opened = null
  if (htmlPath) {
    const written = writeOutput(htmlPath, html)
    if (!options.quiet) process.stdout.write(`html report: ${written}\n`)
    if (options.open) {
      opened = openInBrowser(written)
      if (!options.quiet) {
        process.stdout.write(
          opened.opened ? `opened in browser: ${written}\n` : `warning: ${opened.guidance}\n`,
        )
      }
    }
  } else if (options.open) {
    // Opening nothing would look like it worked; a report must exist to open one.
    process.stderr.write('warning: --open needs an HTML report; pass --html <path> or --out-dir <dir>\n')
  }

  return {
    exitCode: analysis.reconciliation.ok && (gate === null || gate.ok) ? 0 : 1,
    summary,
    analysis,
    gate,
    paths: { markdownPath, jsonPath, htmlPath },
    opened,
  }
}
