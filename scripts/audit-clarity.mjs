#!/usr/bin/env node
/**
 * PURPOSE
 *   A selective cold-reader clarity audit. It prints addresses of analysis records without the
 *   human layer plus every address the owner marked with a clarity signal. It is read-only: no
 *   requirement status, task, case or record is written.
 * INPUTS
 *   --root <kit>, --limit <n> (default 20), --all.
 * OUTPUTS
 *   One line per address, then a summary. Exit 0 even when findings exist; exit 1 only when the root cannot be read.
 * KEYWORDS
 *   clarity audit, cold reader, analysis records, human layer, read-only
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CLARITY = 'state/clarity.ndjson'

function readSignals(root) {
  const path = join(root, CLARITY)
  if (!existsSync(path)) return []
  const events = []
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (line.trim() === '') continue
    try {
      const event = JSON.parse(line)
      if (event !== null && typeof event === 'object' && typeof event.address === 'string' && typeof event.quote === 'string') events.push(event)
    } catch {
      // a damaged line is not an address; keep reading the rest
    }
  }
  return events
}

function readAnalysis(root) {
  const dir = join(root, 'docs', 'analysis')
  if (!existsSync(dir)) return []
  const records = []
  for (const name of readdirSync(dir).filter((entry) => entry.endsWith('.json')).sort()) {
    try {
      const record = JSON.parse(readFileSync(join(dir, name), 'utf8'))
      if (record !== null && typeof record === 'object') records.push({ name, record })
    } catch {
      // a damaged record is named as unreadable, not silently skipped
      records.push({ name, record: null })
    }
  }
  return records
}
/** The audit list: human_missing records first, then the signals in journal order. */
export function clarityAudit(root = KIT, { limit = 20, all = false } = {}) {
  const signals = readSignals(root)
  const missing = []
  for (const { name, record } of readAnalysis(root)) {
    if (record === null) missing.push({ address: 'docs/analysis/' + name, reason: 'unreadable' })
    else if (record.human === undefined || record.human === null) missing.push({ address: 'docs/analysis/' + name, reason: 'human_missing' })
  }
  const rows = [
    ...missing.map((row) => ({ kind: 'human_missing', address: row.address, detail: row.reason })),
    ...signals.map((event) => ({ kind: 'signalled', address: event.address, detail: event.quote, at: event.at })),
  ]
  return { signals: signals.length, humanMissing: missing.length, rows: all ? rows : rows.slice(0, Math.max(0, limit)), total: rows.length }
}
const invoked = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invoked) {
  const at = process.argv.indexOf('--root')
  const root = at >= 0 && at + 1 < process.argv.length ? resolve(process.argv[at + 1]) : KIT
  const limitAt = process.argv.indexOf('--limit')
  const limit = limitAt >= 0 && limitAt + 1 < process.argv.length ? Number.parseInt(process.argv[limitAt + 1], 10) : 20
  const report = clarityAudit(root, { limit: Number.isSafeInteger(limit) && limit >= 0 ? limit : 20, all: process.argv.includes('--all') })
  for (const row of report.rows) process.stdout.write(row.kind + ' ' + row.address + ' — ' + row.detail + '\n')
  process.stdout.write('clarity-audit: ' + report.signals + ' signal(s), ' + report.humanMissing + ' record(s) without human, showing ' + report.rows.length + ' of ' + report.total + '\n')
}
