import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

/**
 * THE PUBLIC SURFACE OF A CASE (ARCH-CASE-1 / W-3). A case may name only what the product
 * promises: a file of a component in ARCHITECTURE.md, a tool a preset is allowed, or a command
 * printed in GUIDE.md. Anything under a plugin's lib/test/bin, or any other implementation file,
 * is internal: it changes when the code is refactored, so a case over it measures a detail.
 *
 * One resolver serves both the write path (case_record/case_update) and the library lint.
 */
export function surfacePolicy(cwd = process.cwd()) {
  const architecture = safeRead(join(cwd, 'docs', 'ARCHITECTURE.md'))
  const guide = safeRead(join(cwd, 'docs', 'GUIDE.md'))
  const profile = safeRead(join(cwd, 'profile', 'cordis.patch.yml'))
  const components = []
  for (const line of architecture.split('\n')) {
    if (!line.startsWith('|')) continue
    for (const match of line.matchAll(/\x60([^\x60]+)\x60/g)) {
      const value = match[1].trim()
      if (value.includes('/') && !value.includes(' ') && !value.startsWith('state/')) components.push(value.replace(/\/+$/, ''))
    }
  }
  const tools = new Set()
  for (const match of profile.matchAll(/^\s*-\s+([a-z][a-z0-9_]*)\s*$/gm)) tools.add(match[1])
  const commands = new Set()
  for (const line of guide.split('\n')) {
    const trimmed = line.trim().replace(/^\$\s+/, '')
    if (/^(node|npm|npx|pnpm|yarn|make|git|bash|sh|python3?|curl)\b/.test(trimmed)) commands.add(trimmed.replace(/\s+#.*$/, ''))
  }
  return { components, tools, commands }
}

function safeRead(path) {
  try { return existsSync(path) ? readFileSync(path, 'utf8') : '' } catch { return '' }
}

/** A path is internal when it lives inside a plugin's implementation subdirectory. */
export function isInternalPath(path) {
  return /^plugins\/[^/]+\/(lib|test|bin)(\/|$)/.test(path) || /^plugins\/[^/]+\/(schema|store|mirror|client)\.(mjs|js)$/.test(path) || /^docs\/cases\/runs\//.test(path)
}

/**
 * Resolve one entry. Returns { ok: true, kind } or { ok: false, code: 'surface_internal' }.
 */
export function resolveSurface(entry, policy = surfacePolicy()) {
  const value = typeof entry === 'string' ? entry.trim() : ''
  if (value === '') return { ok: false, code: 'surface_required', message: 'a surface entry cannot be empty' }
  const command = value.startsWith('cmd:') ? value.slice(4).trim() : value
  if (value.startsWith('cmd:')) {
    return policy.commands.has(command) || [...policy.commands].some((known) => known.includes(command))
      ? { ok: true, kind: 'command' }
      : { ok: false, code: 'surface_internal', message: 'command is not printed in docs/GUIDE.md: ' + command }
  }
  const tool = value.startsWith('tool:') ? value.slice(5).trim() : value
  if (!tool.includes('/') && policy.tools.has(tool)) return { ok: true, kind: 'tool' }
  if (isInternalPath(value)) return { ok: false, code: 'surface_internal', message: 'surface is an implementation file, not a public component: ' + value }
  const exact = policy.components.find((component) => component === value)
  if (exact !== undefined) return { ok: true, kind: 'component' }
  const directory = policy.components.find((component) => !component.includes('.') && (value === component || value.startsWith(component + '/')))
  if (directory !== undefined) {
    const rest = value.slice(directory.length + 1)
    if (rest === '' || !rest.includes('/')) return { ok: true, kind: 'component' }
  }
  // An isolated test workspace may have no docs: the internal-path rule still applies, and an
  // unknown non-internal path is accepted rather than refused for the missing table.
  if (policy.components.length === 0 && policy.tools.size === 0 && policy.commands.size === 0) return { ok: true, kind: 'unresolved' }
  return { ok: false, code: 'surface_internal', message: 'surface is not a component in docs/ARCHITECTURE.md, an allowed tool, or a GUIDE command: ' + value }
}

/** Refuse the first internal surface; the caller writes nothing when this returns a refusal. */
export function assertPublicSurfaces(entries, cwd = process.cwd()) {
  const policy = surfacePolicy(cwd)
  for (const entry of Array.isArray(entries) ? entries : []) {
    const resolved = resolveSurface(entry, policy)
    if (resolved.ok !== true) return { ok: false, code: resolved.code ?? 'surface_internal', message: 'case surface refused: ' + resolved.message, path: entry }
  }
  return { ok: true }
}

/** The library lint: every case whose surface is internal, named with its case id. */
export function lintCaseSurfaces(cases, cwd = process.cwd()) {
  const policy = surfacePolicy(cwd)
  const findings = []
  for (const record of Array.isArray(cases) ? cases : []) {
    for (const entry of Array.isArray(record?.surfaceFiles) ? record.surfaceFiles : []) {
      const path = typeof entry === 'string' ? entry : entry?.path
      const resolved = resolveSurface(path, policy)
      if (resolved.ok !== true) findings.push({ caseId: record.id, path, code: resolved.code, message: resolved.message })
    }
  }
  return findings
}
