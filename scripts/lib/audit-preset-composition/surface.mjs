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
import { checkPresetTools, validateRoleTools } from '../../../plugins/orchestrator/role-tools.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

// ── surface lint: promised vs granted, registered vs reachable ───────────────
// A role's surface is the allow list of its preset; tools.restrict removes every global tool
// that list does not name. The lint asks two questions about that surface and nothing else:
//   class A  does a persona promise a tool the preset's surface does not grant?
//   class B  does a kit plugin register a GLOBAL tool that NO allow list grants?
// A tool is a name, and prose is full of words that look like names, so both questions first
// intersect the token with a universe: class A counts only a global kit tool or a name this
// preset's allow list carries, and class B counts only registered globals. That is what keeps
// an op name (`workflow`) or a citation format (file:line) from opening a finding.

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

/**
 * The tools the kit's own plugins declare: name -> { file, line, global }.
 *
 * The scope is read from the declaring module's registration call. A bare
 * `ctx.tools.register(` is a GLOBAL registration, which `tools.restrict` can mask; an
 * `agent.ctx.tools.register(` registration is agent-scoped and survives the mask, which is
 * why `delegate_review` is visible although no allow list names it. The name is read from the
 * two declaration shapes the kit uses: `defineTool({ name: 'x' })` and `define({ name: 'x' })`.
 * A name built at run time (`name: spec.name`) is not read; it is not a global tool in this
 * kit today, and a scanner that guessed would be the false positive the lint exists to avoid.
 */
function kitTools(dir) {
  const tools = new Map()
  for (const file of sourceFiles(dir)) {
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

  // Class C: a role's work derives a tool that no preset allow list grants, or a keyed tool
  // whose service is not mounted in this profile (ARCH-TOOLS-1).
  for (const finding of checkPresetTools(families)) {
    findings.push({ kind: 'C', preset: finding.role, token: finding.tool, where: 'profile families.' + finding.role + '.allow', reason: 'the role work derives this tool but the allow list does not grant it' })
  }
  const mountedKeys = {
    taskboard: profileText.includes("name: '@cc/dsh-taskboard'") ? 'profile' : '',
    'test-cases': profileText.includes("name: '@cc/dsh-test-cases'") ? 'profile' : '',
    DSH_WEB_KEY: 'profile',
  }
  for (const finding of validateRoleTools(Object.keys(families), mountedKeys)) {
    findings.push({ kind: 'C', preset: finding.role, token: finding.tool, where: 'profile (key ' + finding.key + ')', reason: 'the role declares this tool but its key/service is not available, so it cannot mount' })
  }

  // Class B: a global registration no allow list names. Agent-scoped tools are not candidates.
  for (const tool of [...tools.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    if (!tool.global || retired.has(tool.name)) continue
    if (PRESETS.some((preset) => grants((families[preset]?.allow ?? []).map((entry) => entry.name), tool.name))) continue
    findings.push({ kind: 'B', preset: '(every preset)', token: tool.name, where: tool.file + ':' + tool.line, reason: 'registered globally by a kit plugin and named by no allow list, so tools.restrict masks it everywhere (dead)' })
  }

  return { code: findings.length === 0 ? 0 : 1, findings, tools, retired }
}
