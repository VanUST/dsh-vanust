import { readFileSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * THE PUBLIC SURFACE OF A CASE (ARCH-CASE-1 / W-3). A case may name only what the product
 * promises: a component of the §2 table in ARCHITECTURE.md, a tool a preset is allowed, or a
 * command printed in GUIDE.md. Anything under a plugin's lib/test/bin, or any other implementation file,
 * is internal: it changes when the code is refactored, so a case over it measures a detail.
 *
 * A COMPONENT HAS TWO NAMES THE OWNER USES (2026-12-09): the id - the path in the table row, the
 * value a case is hashed against - and the words before that path (`Панель состояния`). The
 * owner writes the words; the resolver used to accept only the id, so a case over a described
 * component was refused. Both spellings now resolve to the same path, folded for case, and a case
 * written by name is STORED by path: the surface hash has to cover the component's tree, and a
 * name has no tree to hash.
 *
 * One resolver serves both the write path (case_record/case_update) and the library lint.
 */
export function surfacePolicy(cwd = process.cwd()) {
  const architecture = safeRead(join(cwd, 'docs', 'ARCHITECTURE.md'))
  const guide = safeRead(join(cwd, 'docs', 'GUIDE.md'))
  const profile = safeRead(join(cwd, 'profile', 'cordis.patch.yml'))
  const components = []
  const names = new Map()
  for (const row of componentRows(architecture)) {
    const cell = firstCell(row)
    const own = componentPaths(cell)
    // AN ID IS A COMPONENT EVEN WITHOUT A SLASH. Another workspace writes its components as
    // `db-ui` (порт 14084): the row names no path, so the id is the surface itself. Reading only
    // values with a slash found CAS objects/ and silently refused db-ui.
    const first = firstToken(cell)
    if (first !== '' && !own.includes(first)) own.push(first)
    for (const path of own) components.push(path)
    const label = componentLabel(cell)
    if (label === '' || own.length === 0) continue
    const key = foldName(label)
    const known = names.get(key)
    names.set(key, { label: known?.label ?? label, paths: [...new Set([...(known?.paths ?? []), ...own])] })
  }
  const tools = new Set()
  for (const match of profile.matchAll(/^\s*-\s+([a-z][a-z0-9_]*)\s*$/gm)) tools.add(match[1])
  const commands = new Set()
  for (const line of guide.split('\n')) {
    const trimmed = line.trim().replace(/^\$\s+/, '')
    if (/^(node|npm|npx|pnpm|yarn|make|git|bash|sh|python3?|curl)\b/.test(trimmed)) commands.add(trimmed.replace(/\s+#.*$/, ''))
  }
  return { components, names, tools, commands, root: cwd }
}

/**
 * The rows of the component table: the first table under the second-level heading that names
 * components, up to the blank line that ends it. The kit numbers it "## 2. Компоненты, владельцы,
 * контракты", another workspace writes "## Компоненты и владельцы": the word is the anchor, not the
 * number. The document has other tables - harness calls, invariant checks - whose cells cite test
 * files and calls with a slash in them. Read as components, those were offered as legal surfaces
 * and the refusal grew to three kilobytes of paths nothing promises. A minimal fixture with no such
 * section has only one table, so its first table is the component table.
 */
function componentRows(architecture) {
  const lines = architecture.split('\n')
  const start = lines.findIndex((line) => /^##\s+.*компоненты/i.test(line))
  const rows = []
  let inTable = false
  for (const line of lines.slice(start + 1)) {
    if (start !== -1 && line.startsWith('## ')) break
    if (!line.startsWith('|')) {
      if (inTable) break
      continue
    }
    inTable = true
    rows.push(line)
  }
  return rows
}

/** The first cell of a markdown table row. */
function firstCell(line) {
  const end = line.indexOf('|', 1)
  return line.slice(1, end === -1 ? undefined : end)
}

/** The first backticked value of a cell: the component id, with or without a path. */
function firstToken(cell) {
  const match = cell.match(/`([^`]+)`/)
  return match === null ? '' : match[1].trim().replace(/\/+$/, '')
}

/** Every path in a cell: a backticked value with a slash, without its trailing slash. */
function componentPaths(line) {
  const paths = []
  for (const match of line.matchAll(/`([^`]+)`/g)) {
    const value = match[1].trim()
    if (value.includes('/') && !value.includes(' ') && !value.startsWith('state/')) paths.push(value.replace(/\/+$/, ''))
  }
  return paths
}

/**
 * The component name of a table row: the words before its first path. A sentence that happens to
 * cite a path is not a component name, so a label with a clause mark or a long one is dropped.
 */
function componentLabel(cell) {
  const at = cell.indexOf('`')
  if (at === -1) return ''
  const label = cell.slice(0, at).replace(/[\s\u2014\u2013-]+$/, '').trim()
  if (label === '' || label.length > 64 || /[:;\u2192]/.test(label)) return ''
  return label
}

/** Fold a component name the way the owner types it: case and spacing do not matter. */
function foldName(value) {
  return String(value).toLowerCase().replace(/\s+/g, ' ').trim()
}

function safeRead(path) {
  try { return existsSync(path) ? readFileSync(path, 'utf8') : '' } catch { return '' }
}

/** A path is internal when it lives inside a plugin's implementation subdirectory. */
export function isInternalPath(path) {
  return /^plugins\/[^/]+\/(lib|test|bin)(\/|$)/.test(path) || /^plugins\/[^/]+\/(schema|store|mirror|client)\.(mjs|js)$/.test(path) || /^docs\/cases\/runs\//.test(path)
}

/**
 * A REPOSITORY FILE OUTSIDE THE COMPONENT TABLE IS A SURFACE (owner review F4, 2026-12-11).
 *
 * A compose file that sets a default the product ships is not an implementation detail: a case
 * over a behaviour the compose file turns on must go stale when that default changes. The resolver
 * used to accept only a component, a tool or a GUIDE command, so the file was refused as
 * `surface_internal` and the case had no surface at all - the change stayed invisible.
 *
 * The boundary is unchanged where it matters: anything under a plugin is still implementation
 * (a plugin's own files change when the code is refactored), and so is the library's run output.
 * A file that does not exist is not a surface either - it could never be hashed.
 */
function repositoryFile(value, root) {
  if (typeof value !== 'string' || value === '') return false
  if (value.startsWith('/') || value.split('/').includes('..')) return false
  if (value.startsWith('plugins/') || value.startsWith('state/') || value.startsWith('docs/cases/')) return false
  if (isInternalPath(value)) return false
  try {
    return statSync(join(root, value)).isFile()
  } catch {
    return false
  }
}

/**
 * Resolve one entry. Returns { ok: true, kind, path } - path is the value a case stores and hashes,
 * which is the component's id when the entry named the component by its words - or
 * { ok: false, code: 'surface_internal', message }.
 */
export function resolveSurface(entry, policy = surfacePolicy()) {
  const value = typeof entry === 'string' ? entry.trim() : ''
  if (value === '') return { ok: false, code: 'surface_required', message: 'a surface entry cannot be empty' }
  const command = value.startsWith('cmd:') ? value.slice(4).trim() : value
  if (value.startsWith('cmd:')) {
    return policy.commands.has(command) || [...policy.commands].some((known) => known.includes(command))
      ? { ok: true, kind: 'command', path: value }
      : { ok: false, code: 'surface_internal', message: 'command is not printed in docs/GUIDE.md: ' + command }
  }
  const tool = value.startsWith('tool:') ? value.slice(5).trim() : value
  if (!tool.includes('/') && policy.tools.has(tool)) return { ok: true, kind: 'tool', path: value }
  if (isInternalPath(value)) return { ok: false, code: 'surface_internal', message: 'surface is an implementation file, not a public component: ' + value }
  // The id is a path, so its case is folded only to find the component: the stored value is the id
  // from the document, which is the path that exists on disk and can be hashed.
  const foldedValue = foldName(value).replace(/\/+$/, '')
  const exact = policy.components.find((component) => component === value) ?? policy.components.find((component) => foldName(component) === foldedValue)
  if (exact !== undefined) return { ok: true, kind: 'component', path: exact }
  const directory = policy.components.find((component) => !component.includes('.') && (value === component || value.startsWith(component + '/')))
  if (directory !== undefined) {
    const rest = value.slice(directory.length + 1)
    // One component, one id: a directory written with its trailing slash is stored without it, so
    // the two spellings of one component hash and drift as the same surface.
    if (rest === '' || !rest.includes('/')) return { ok: true, kind: 'component', path: rest === '' ? directory : value }
  }
  // THE COMPONENT BY THE WORDS THE OWNER READS. A name covering two paths is refused with both:
  // storing one of them would pin the case to a component the author did not choose.
  const named = policy.names?.get(foldName(value))
  if (named !== undefined && named.paths.length > 1) return { ok: false, code: 'surface_internal', message: 'component "' + value + '" covers several paths: ' + named.paths.join(', ') + '; name one of them' }
  if (named !== undefined) return { ok: true, kind: 'component', path: named.paths[0] }
  // An isolated test workspace may have no docs: the internal-path rule still applies, and an
  // unknown non-internal path is accepted rather than refused for the missing table.
  if (policy.components.length === 0 && policy.tools.size === 0 && policy.commands.size === 0) return { ok: true, kind: 'unresolved', path: value }
  if (repositoryFile(value, policy.root ?? process.cwd())) return { ok: true, kind: 'file', path: value }
  return { ok: false, code: 'surface_internal', message: 'surface is not a component in docs/ARCHITECTURE.md, an allowed tool, a GUIDE command or a repository file: ' + value }
}

/**
 * WHAT THE AUTHOR MAY WRITE INSTEAD. The refusal used to say only that the value was wrong, and the
 * owner had no way to find a legal surface without reading three documents; the list is the three
 * sources the resolver reads, components by name and by id, tools and GUIDE commands.
 */
function catalogue(policy) {
  const names = new Map()
  for (const { label, paths } of policy.names?.values() ?? []) for (const path of paths) if (!names.has(path)) names.set(path, label)
  const components = []
  const seen = new Set()
  for (const path of policy.components) {
    if (seen.has(path)) continue
    seen.add(path)
    const name = names.get(path)
    components.push(name === undefined || name === foldName(path) ? path : name + ' (' + path + ')')
  }
  const groups = [
    components.length === 0 ? '' : 'components: ' + components.join(', '),
    policy.tools.size === 0 ? '' : 'tools: ' + [...policy.tools].sort().join(', '),
    policy.commands.size === 0 ? '' : 'GUIDE commands: ' + [...policy.commands].sort().join(', '),
    'any other file in the checkout outside a plugin (a compose file, a Makefile, README.md)',
  ].filter((group) => group !== '')
  return groups.length === 0 ? 'nothing is allowed here: the workspace has no docs/ARCHITECTURE.md, profile allow list or docs/GUIDE.md' : 'The allowed surfaces are - ' + groups.join('; ')
}

/**
 * Every entry resolved to the value a case stores: a component named by its words becomes the
 * component's id, so the surface hash covers the component's tree. Refuses the first bad entry.
 */
export function canonicalSurfaces(entries, cwd = process.cwd()) {
  const policy = surfacePolicy(cwd)
  const paths = []
  for (const entry of Array.isArray(entries) ? entries : []) {
    const resolved = resolveSurface(entry, policy)
    // THE REFUSAL NAMES WHAT MAY BE WRITTEN INSTEAD. The catalogue belongs to the write path only:
    // the library lint reports 100+ historical names, and the list there would bury the finding.
    if (resolved.ok !== true) return { ok: false, code: resolved.code ?? 'surface_internal', message: 'case surface refused: ' + resolved.message + '. ' + catalogue(policy), path: entry }
    if (!paths.includes(resolved.path)) paths.push(resolved.path)
  }
  return { ok: true, paths }
}

/** Refuse the first internal surface; the caller writes nothing when this returns a refusal. */
export function assertPublicSurfaces(entries, cwd = process.cwd()) {
  const resolved = canonicalSurfaces(entries, cwd)
  return resolved.ok === true ? { ok: true } : resolved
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
