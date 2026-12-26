/**
 * PURPOSE
 *   Derive the rule excerpt of a delegation brief from docs/ARCHITECTURE.md section 7: its one
 *   intro line plus the table rows whose owner, caller or check path overlaps the task's scope.
 *
 * WHY READ THE TABLE AT RENDER TIME
 *   Section 7 is the one carrier of implementation rules. Copying its rows into a prompt or a
 *   constant would create a second copy that drifts; the excerpt is built from the document and
 *   the task's normalized scope paths, so equal scopes give the same bytes.
 *
 * INPUTS / OUTPUTS
 *   ruleExcerpt(paths, root) takes normalized scope claims (scopeClaim in
 *   plugins/orchestrator/lib/orch-brief.mjs), reads docs/ARCHITECTURE.md under root and returns
 *   the excerpt (starting with a blank line), or '' when no rule matches or the document or
 *   section is absent. The whole excerpt stays within RULE_EXCERPT_BYTES UTF-8 bytes; no row is
 *   cut in half.
 *
 * KEYWORDS
 *   rule excerpt, section 7, delegation brief, scope paths, byte budget
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const RULE_EXCERPT_BYTES = 1200

/** Whether two normalized paths name one file: equal, or one is a directory containing the other. */
function pathOverlap(left, right) {
  if (left === '' || right === '') return false
  return left === right || left.startsWith(right + '/') || right.startsWith(left + '/')
}

/** The section 7 intro line and the rule rows from docs/ARCHITECTURE.md, or null. */
function section7Rules(root) {
  let text
  try {
    text = readFileSync(join(root, 'docs', 'ARCHITECTURE.md'), 'utf8')
  } catch {
    return null
  }
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const start = lines.findIndex((line) => line.startsWith('## 7.'))
  if (start < 0) return null
  const preambleAt = lines.findIndex((line, at) => at > start && line.trim() !== '')
  if (preambleAt < 0 || lines[preambleAt].trim().startsWith('|')) return null
  const preamble = lines[preambleAt].trim()
  let at = preambleAt + 1
  while (at < lines.length && !lines[at].trim().startsWith('|')) at++
  if (at >= lines.length - 1) return null
  at += 2
  const rows = []
  for (; at < lines.length; at++) {
    const line = lines[at].trim()
    if (!line.startsWith('|')) break
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
    if (cells.length >= 5) rows.push({ line, cells })
  }
  return { preamble, rows }
}

/** The paths and plugin names a section 7 row owns, calls or checks. */
function rowClaims(row) {
  const claims = []
  for (const cell of row.cells) {
    for (const match of cell.matchAll(/`([^`]+)`/g)) {
      for (const token of match[1].split(/\s+/)) {
        if (/^[A-Za-z0-9_@.+-]+(?:\/[A-Za-z0-9_@.+-]+)+\/?$/.test(token)) claims.push(token.replace(/\/+$/, ''))
      }
    }
  }
  for (const name of (row.cells[3] ?? '').split(',').map((cell) => cell.trim())) {
    if (/^[a-z][a-z0-9-]*$/.test(name)) claims.push('plugins/' + name)
  }
  return claims
}

/**
 * The rule excerpt for one task's normalized scope paths.
 *
 * @param paths - Normalized scope paths (for example from scopeClaim).
 * @param root - The workspace root holding docs/ARCHITECTURE.md.
 * @returns The excerpt text starting with a blank line, or '' when no rule matches.
 */
export function ruleExcerpt(paths, root = process.env.DSH_PROJECT_ROOT || process.cwd()) {
  const claims = (Array.isArray(paths) ? paths : []).filter((path) => typeof path === 'string' && path !== '')
  if (claims.length === 0) return ''
  const rules = section7Rules(root)
  if (rules === null) return ''
  const matched = rules.rows.filter((row) => rowClaims(row).some((claim) => claims.some((path) => pathOverlap(path, claim))))
  if (matched.length === 0) return ''
  const lines = ['', '## Rules for your scope (docs/ARCHITECTURE.md §7)', rules.preamble]
  let bytes = Buffer.byteLength(lines.join('\n') + '\n', 'utf8')
  let added = 0
  for (const row of matched) {
    const line = '- ' + row.line
    const size = Buffer.byteLength(line + '\n', 'utf8')
    if (bytes + size > RULE_EXCERPT_BYTES) break
    lines.push(line)
    bytes += size
    added += 1
  }
  if (added === 0) return ''
  return lines.join('\n') + '\n'
}
