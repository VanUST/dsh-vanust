/**
 * PURPOSE
 *   The one calculation behind docs/INDEX.md: parse the registry, decide whether one row is
 *   stale, and produce the projection state/views/docs.json. The check script and the state core
 *   both read this module, so the gate and the panel cannot disagree about the reason.
 *
 * STALE IS COMPUTED, NEVER STORED. One reason per row, in this order: a missing document, a
 * broken local link, a missed next-review date, a dependency changed after the review. A
 * state/views/ path is a projection, not a source of a document, so it never makes a document
 * stale.
 *
 * KEYWORDS
 *   document registry, live document, stale, projection, broken link, review date
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

export const DOCUMENT_TYPES = Object.freeze(['справочник', 'решение', 'доменный', 'проекция', 'реестр', 'эфемерное'])
export const REGISTRY_PATH = 'docs/INDEX.md'
export const DOCS_PROJECTION_PATH = 'docs.json'

/** A name that is a fact for a day, not a live document. */
export const EPHEMERAL_NAME = /^(?:plan|report|measure|snapshot|tmp|draft|wip)[-_]|\d{4}-\d{2}-\d{2}|\bTASK-\d+\b|\btask-[a-z0-9]{6,}-[a-z0-9]+\b/i

const clean = (value) => String(value ?? '').trim().replace(/^`|`$/g, '').trim()
const day = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? '').trim())
  if (match === null) return null
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}
const today = (now) => Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())

/** The row cells of the first markdown table after the header line. */
export function parseRegistry(text) {
  const lines = String(text ?? '').split('\n')
  const headerAt = lines.findIndex((line) => /^\s*\|/.test(line) && /Путь/.test(line))
  if (headerAt < 0) return { rows: [], problems: ['docs/INDEX.md has no table header with "Путь"'] }
  const cells = (line) => line.split('|').slice(1, -1).map(clean)
  const header = cells(lines[headerAt])
  const at = (name) => header.findIndex((cell) => cell === name)
  const columns = { path: at('Путь'), type: at('Тип'), owner: at('Владелец'), purpose: at('Назначение'), next: at('Срок'), reviewed: at('Дата проверки'), links: at('Ссылки') }
  const problems = []
  for (const [name, index] of Object.entries(columns)) if (index < 0) problems.push('docs/INDEX.md has no column ' + name)
  if (problems.length > 0) return { rows: [], problems }
  const rows = []
  for (let line = headerAt + 1; line < lines.length; line += 1) {
    if (!/^\s*\|/.test(lines[line])) continue
    if (/^\s*\|[\s|:-]+\|?\s*$/.test(lines[line])) continue
    const values = cells(lines[line])
    if (values.length < header.length) continue
    rows.push({
      path: values[columns.path],
      type: values[columns.type],
      owner: values[columns.owner],
      purpose: values[columns.purpose],
      nextReview: values[columns.next],
      reviewed: values[columns.reviewed],
      links: values[columns.links].split(',').map(clean).filter((entry) => entry !== ''),
    })
  }
  return { rows, problems }
}

/** A local link that can go stale; projections and URLs cannot. */
export function isSourceLink(link) {
  if (typeof link !== 'string' || link === '') return false
  if (/^(?:https?:|mailto:|#)/i.test(link)) return false
  if (link.startsWith('state/views/')) return false
  return true
}

/** The date of a source file: its last commit, else its mtime. */
export function sourceDate(root, relative) {
  try {
    const committed = execFileSync('git', ['-C', root, 'log', '-1', '--format=%cs', '--', relative], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    if (committed !== '') return committed
  } catch {
    // not a git checkout, or git is unavailable: mtime is the best date there is
  }
  try {
    return statSync(join(root, relative)).mtime.toISOString().slice(0, 10)
  } catch {
    return null
  }
}

/** The projection row for one registry row; stale is one reason or null. */
export function projectRow(root, row, now = new Date()) {
  const base = { path: row.path, type: row.type, owner: row.owner, purpose: row.purpose, nextReview: row.nextReview, reviewed: row.reviewed, links: row.links }
  if (!DOCUMENT_TYPES.includes(row.type)) return { ...base, stale: { code: 'registry_invalid', detail: 'unknown document type ' + JSON.stringify(row.type) } }
  if (row.owner === '') return { ...base, stale: { code: 'registry_invalid', detail: 'document has no owner' } }
  if (day(row.reviewed) === null) return { ...base, stale: { code: 'registry_invalid', detail: 'document has no review date' } }
  if (row.type === 'проекция' || row.type === 'эфемерное') return { ...base, stale: null }
  if (!existsSync(join(root, row.path))) return { ...base, stale: { code: 'document_missing', detail: 'document ' + row.path + ' is registered but does not exist' } }
  for (const link of row.links) {
    if (!isSourceLink(link)) continue
    if (!existsSync(join(root, link))) return { ...base, stale: { code: 'document_link_broken', detail: 'link ' + link + ' does not exist' } }
  }
  const next = day(row.nextReview)
  if (next !== null && today(now) > next) return { ...base, stale: { code: 'document_review_overdue', detail: 'next review ' + row.nextReview + ' has passed' } }
  for (const link of row.links) {
    if (!isSourceLink(link)) continue
    const date = sourceDate(root, link)
    if (date !== null && date > row.reviewed) return { ...base, stale: { code: 'document_stale', detail: 'dependency ' + link + ' changed on ' + date + ', after the review ' + row.reviewed } }
  }
  return { ...base, stale: null }
}

/** The generated projection state/views/docs.json. */
export function docsProjection(root, generatedAt = new Date().toISOString(), now = new Date()) {
  const path = join(root, REGISTRY_PATH)
  const text = existsSync(path) ? readFileSync(path, 'utf8') : ''
  const parsed = parseRegistry(text)
  const rows = parsed.rows.map((row) => projectRow(root, row, now))
  const problems = [...parsed.problems, ...rows.filter((row) => row.stale !== null && row.stale.code === 'registry_invalid').map((row) => row.path + ': ' + row.stale.detail)]
  return {
    schemaVersion: 1,
    generatedAt,
    complete: parsed.problems.length === 0 && problems.length === 0,
    rows,
    stale: rows.filter((row) => row.stale !== null).map((row) => ({ path: row.path, reason: row.stale.code, detail: row.stale.detail })),
    problems,
  }
}
