/**
 * PURPOSE
 *   The role-surface lint: promised-but-not-granted (class A), globally registered but granted
 *   nowhere (class B), and the role-tools contract findings (class C).
 * INPUTS
 *   profilePath, profileText, profileLines, families, personas and pluginsRoot.
 * OUTPUTS
 *   { code, findings, tools, retired } or { code: 2, reason }.
 * KEYWORDS
 *   audit-preset-composition, surface-lint, allow list, tool families
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, relative, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PRESETS } from './common.mjs'
import { checkPresetTools } from '../../ledger/orchestrator/role-tools.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

// Check persona promises, globally reachable tools and the services behind grants.
// Only declared names count as tools, not op names or file:line citations.

/** Every JavaScript source under a plugin tree, in path order (built output is not source). */
function sourceFiles(dir, out = []) {
  let entries = []
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) sourceFiles(path, out)
    else if (/\.(mjs|js)$/.test(entry.name)) out.push(path)
  }
  return out
}

// Only global registrations can be masked. Read literal tool names; guessing a
// dynamic name or counting agent.ctx.tools.register creates false positives.
function kitTools(dir) {
  const tools = new Map()
  // Some source modules remain for journal migration. Only packages in the kit
  // can register a tool. Standalone audit fixtures have no inventory.
  const manifest = join(dir, 'inventory.json')
  const roots = existsSync(manifest)
    ? JSON.parse(readFileSync(manifest, 'utf8')).plugins.filter(p => p.mounted).map(p => resolve(dir, '..', p.source))
    : [dir]
  for (const file of roots.flatMap(root => sourceFiles(root))) {
    let text
    try { text = readFileSync(file, 'utf8') } catch { continue }
    const global = /(?<![\w.])ctx\.tools\.register\(/.test(text)
    const pattern = /\b(?:defineTool|define)\(\{\s*name:\s*'([a-z][a-z0-9_]*)'/g
    let found
    while ((found = pattern.exec(text)) !== null) {
      const line = text.slice(0, found.index).split('\n').length
      tools.set(found[1], { name: found[1], file: relative(KIT, file), line, global })
    }
  }
  return tools
}

/** A profile line `# retired tools: a, b` — registered on purpose, outside every allow list. */
export function retiredNames(profileLines) {
  const names = new Set()
  for (const line of profileLines) {
    const found = /^\s*#\s*retired tools:\s*(.+)$/i.exec(line)
    if (found === null) continue
    for (const name of found[1].split(/[,\s]+/)) if (/^[a-z][a-z0-9_]*$/.test(name)) names.add(name)
  }
  return names
}

const grants = (patterns, name) => patterns.some((pattern) => (pattern.endsWith('*') ? name.startsWith(pattern.slice(0, -1)) : pattern === name))

/**
 * The lint's findings, and why it cannot run when it cannot.
 *
 * Exit contract: 0 clean, 1 findings, 2 refused (no profile, empty profile, no families table,
 * or a preset named by one side of the policy and not the other). A refusal is a reason on
 * stderr, never an exception: a gate that throws reads like a crash and gets skipped.
 */

export function surfaceFindings({ profilePath, profileText, families, personas, profileLines, pluginsRoot }) {
  if (!existsSync(profilePath)) return { code: 2, reason: 'no profile at ' + profilePath }
  if (profileText.trim() === '') return { code: 2, reason: 'the profile ' + profilePath + ' is empty; there is no allow list to lint' }
  const linted = Object.keys(families)
  if (linted.length === 0) return { code: 2, reason: 'no families.<preset>.allow table in ' + profilePath + '; the lint reads the allow lists' }
  const unknown = linted.filter((preset) => !PRESETS.includes(preset))
  const withoutRow = PRESETS.filter((preset) => families[preset] === undefined)
  if (unknown.length > 0 || withoutRow.length > 0) {
    return { code: 2, reason: 'the families table and PRESETS disagree: unknown ' + (unknown.join(', ') || 'none') + '; no allow row for ' + (withoutRow.join(', ') || 'none') }
  }

  const tools = kitTools(pluginsRoot)
  const retired = retiredNames(profileLines)
  const findings = []

  // Class A: a promise in a persona that the preset's allow list does not grant.
  for (const preset of PRESETS) {
    const persona = personas[preset]
    if (persona === undefined) continue
    const patterns = (families[preset]?.allow ?? []).map((entry) => entry.name)
    const globalTools = [...tools.values()].filter((tool) => tool.global).map((tool) => tool.name)
    const universe = new Set([...patterns, ...globalTools])
    const tokens = persona.text.match(/`([a-z][a-z0-9_]*)`|[a-z][a-z0-9]*(?:_[a-z0-9]+)+/g) ?? []
    const seen = new Set()
    for (const raw of tokens) {
      const token = raw.startsWith('`') ? raw.slice(1, -1) : raw
      if (seen.has(token) || !universe.has(token) || grants(patterns, token)) continue
      seen.add(token)
      findings.push({ kind: 'A', preset, token, where: 'profile:' + persona.line + ' (the ' + preset + ' persona)', reason: 'the persona names it and no allow entry of the preset grants it' })
    }
  }

  // Old names must not grant an unrelated future plugin access to a preset.
  const providers = new Map([
    ['taskboard', /^(?:task_\w+|ask|reply)$/], ['test-cases', /^case_/],
    ['analysis', /^(?:analysis_|clarity_signal$)/], ['designmap', /^map_(?:list|lint|read)$/],
    ['delegation-brief', /^delegation_brief$/], ['orchestrator', /^delegate_(?:task|review)$/],
  ])
  const names = new Set([...profileText.matchAll(/^\s*name:\s*['"]?@cc\/dsh-([\w-]+)['"]?\s*$/gm)].map(m => m[1]))
  const missing = tool => [...providers].find(([name, pattern]) => pattern.test(tool) && !names.has(name))?.[0]
  for (const finding of checkPresetTools(families)) {
    findings.push({ kind: 'C', preset: finding.role, token: finding.tool, where: 'profile families.' + finding.role + '.allow', reason: 'the role work derives this tool but the allow list does not grant it' })
  }
  for (const preset of linted) {
    for (const { name } of families[preset].allow) {
      const provider = missing(name)
      if (provider) findings.push({ kind: 'C', preset, token: name, where: 'profile families.' + preset + '.allow', reason: 'unavailable plugin: ' + provider })
    }
  }

  // Class B: a global registration no allow list names. Agent-scoped tools are not candidates.
  for (const tool of [...tools.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    if (!tool.global || retired.has(tool.name)) continue
    if (PRESETS.some((preset) => grants((families[preset]?.allow ?? []).map((entry) => entry.name), tool.name))) continue
    findings.push({ kind: 'B', preset: '(every preset)', token: tool.name, where: tool.file + ':' + tool.line, reason: 'registered globally by a kit plugin and named by no allow list, so tools.restrict masks it everywhere (dead)' })
  }

  return { code: findings.length === 0 ? 0 : 1, findings, tools, retired }
}
