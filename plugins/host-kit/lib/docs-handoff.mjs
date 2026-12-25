/**
 * Shared document handoff rules: the one owner of the allowed document list, path checks,
 * secret redaction and the static Overview. The /docs service reads without writing; the
 * designmap file export is a separate consumer of the same rules.
 */
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep, win32 } from 'node:path'
import { createHash } from 'node:crypto'
import { docsProjection } from './docs-registry.mjs'

const escapeHtml = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
const SECRET_PATH = /(^|\/)(\.env(\..*)?|\.credentials.*|credentials\.ya?ml|secrets?(\..*)?|id_(rsa|ed25519)(\..*)?|.*\.(pem|key|p12|pfx))$/i
const SECRET_LINE = /(api[_-]?key|access[_-]?token|secret|password|passwd|authorization|bearer)\s*[:=]\s*\S+/i
const PRIVATE_KEY = /-----BEGIN [A-Z ]*PRIVATE KEY-----/
const EXCLUDED_DOC_PREFIXES = ['docs/analysis', 'docs/cases']

export function renderOverview({ title = 'Overview', sections = [] } = {}) {
  const rows = Array.isArray(sections) ? sections : []
  const text = rows.map((section) => {
    const heading = String(section?.heading ?? '')
    const body = String(section?.body ?? '')
    return (heading === '' ? '' : heading + '\n' + '='.repeat(heading.length) + '\n') + body
  }).join('\n\n')
  const html = '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + escapeHtml(title) + '</title>' +
    '<style>body{font:15px/1.55 system-ui,sans-serif;max-width:72rem;margin:2rem auto;padding:0 1rem;color:#111;background:#fff}h1{font-size:1.8rem}h2{font-size:1.25rem;margin-top:2rem}pre{white-space:pre-wrap;font:inherit}</style>' +
    '</head><body><h1>' + escapeHtml(title) + '</h1>' +
    rows.map((section) => '<section><h2>' + escapeHtml(section?.heading ?? '') + '</h2><pre>' + escapeHtml(section?.body ?? '') + '</pre></section>').join('') +
    '</body></html>\n'
  return { html, text }
}

// A document selection can come from another OS. Normalize both separators
// before deduplication and before checking the registry and excluded paths.
function documentName(value) {
  const name = String(value)
  if (win32.parse(name).root) return name
  return win32.normalize(name).split(win32.sep).join('/')
}

const outside = rel => rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)

function allowedPaths(workspace) {
  try {
    const projection = docsProjection(workspace, new Date().toISOString())
    return projection.rows.map((row) => String(row.path ?? '').trim()).filter((path) => path !== '' && !path.startsWith('/') && !path.split('/').includes('..'))
  } catch {
    return []
  }
}

function safePath(workspace, rel) {
  const root = resolve(workspace)
  const candidate = resolve(root, rel)
  const lexical = relative(root, candidate)
  if (outside(lexical) || !lexical || win32.parse(rel).root) return { ok: false, reason: 'outside_workspace' }
  if (!existsSync(candidate)) return { ok: false, reason: 'missing' }
  let real
  try { real = realpathSync(candidate) } catch { return { ok: false, reason: 'missing' } }
  const realRoot = realpathSync(root)
  const inside = relative(realRoot, real)
  if (outside(inside) || !inside) return { ok: false, reason: 'symlink_outside' }
  try { if (lstatSync(real).isDirectory()) return { ok: false, reason: 'directory' } } catch { return { ok: false, reason: 'missing' } }
  return { ok: true, path: real, relative: inside.split(sep).join('/') }
}

function readDocument(workspace, rel) {
  const safe = safePath(workspace, rel)
  if (!safe.ok) return safe
  for (const name of [rel, safe.relative]) {
    if (SECRET_PATH.test(name)) return { ok: false, reason: 'secret_path' }
    if (EXCLUDED_DOC_PREFIXES.some(prefix => name === prefix || name.startsWith(prefix + '/'))) {
      return { ok: false, reason: 'record_not_document' }
    }
  }
  let bytes
  try { bytes = readFileSync(safe.path) } catch { return { ok: false, reason: 'unreadable' } }
  if (bytes.includes(0)) return { ok: false, reason: 'binary' }
  let text
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { return { ok: false, reason: 'binary' } }
  if (PRIVATE_KEY.test(text)) return { ok: false, reason: 'secret_content' }
  let redactedLines = 0
  const lines = text.split('\n').map((line) => {
    if (!SECRET_LINE.test(line)) return line
    redactedLines += 1
    return '[строка скрыта: возможный секрет]'
  })
  return { ok: true, path: safe.relative, text: lines.join('\n'), bytes: Buffer.byteLength(lines.join('\n'), 'utf8'), redactedLines }
}

/** Prepare the clipboard text in memory. It writes no file, journal or chat. */
export function clipboardDocuments({ workspace, scope = 'all', selected = [] } = {}) {
  if (typeof workspace !== 'string' || workspace === '') return { ok: false, code: 'workspace_required', message: 'a workspace directory is required' }
  const allowed = allowedPaths(workspace)
  const allowedSet = new Set(allowed)
  const requested = scope === 'selected' ? (Array.isArray(selected) ? selected.map(documentName) : []) : allowed
  const copied = []
  const skipped = []
  const bodies = []
  let redactedLines = 0
  for (const rel of [...new Set(requested)]) {
    if (!allowedSet.has(rel)) { skipped.push({ path: rel, reason: 'not_allowed' }); continue }
    const read = readDocument(workspace, rel)
    if (!read.ok) { skipped.push({ path: rel, reason: read.reason }); continue }
    copied.push({ path: read.path, bytes: read.bytes })
    bodies.push('# ' + read.path + '\n\n' + read.text)
    redactedLines += read.redactedLines
  }
  const text = bodies.join('\n\n---\n\n')
  return { ok: true, text, copied, skipped, totalBytes: Buffer.byteLength(text, 'utf8'), redactedLines }
}

/** Build the safe Overview from the registry's project materials; missing inputs are named. */
export function overviewDocuments({ workspace } = {}) {
  if (typeof workspace !== 'string' || workspace === '') return { ok: false, code: 'workspace_required', message: 'a workspace directory is required' }
  const allowed = allowedPaths(workspace)
  const sections = []
  const sources = []
  const missing = []
  for (const rel of allowed) {
    const read = readDocument(workspace, rel)
    if (!read.ok) { missing.push({ path: rel, reason: read.reason }); continue }
    sources.push(read.path)
    sections.push({ heading: read.path, body: read.text })
  }
  const view = renderOverview({ title: 'Overview', sections })
  return { ok: true, html: sections.length === 0 ? null : view.html, text: view.text, sources, missing }
}

/**
 * File export for designmap: same rules, a separate consumer that writes its own handoff
 * directory. The /docs service never calls this writer.
 */
export function copyDocuments({ workspace, destination, selected, allowed = ['docs'] } = {}) {
  if (typeof workspace !== 'string' || workspace === '') throw new Error('a workspace directory is required')
  const root = resolve(workspace)
  const requested = Array.isArray(selected) && selected.length > 0 ? selected : allowed.flatMap((prefix) => {
    const base = resolve(root, documentName(prefix))
    if (outside(relative(root, base))) throw new Error('the document directory leaves the workspace')
    if (!existsSync(base)) return []
    if (outside(relative(realpathSync(root), realpathSync(base)))) throw new Error('the document directory leaves the workspace')
    const files = []
    const walk = (dir, rel) => {
      for (const name of readdirSync(dir, { withFileTypes: true })) {
        const nextRel = rel === '' ? name.name : rel + '/' + name.name
        const full = join(dir, name.name)
        if (name.isDirectory()) walk(full, nextRel)
        else if (name.isFile()) files.push(nextRel)
      }
    }
    walk(base, documentName(prefix))
    return files.sort()
  })
  const dest = destination === undefined || destination === '' ? join(root, 'designmap', 'out', 'handoff') : resolve(root, String(destination))
  const inside = relative(root, dest)
  if (outside(inside) || !inside) throw new Error('the handoff destination must be inside the workspace')
  const copied = []
  const skipped = []
  let totalBytes = 0
  for (const rel of new Set(requested.map(documentName))) {
    const read = readDocument(root, rel)
    if (!read.ok) { skipped.push({ path: rel, reason: read.reason }); continue }
    const target = join(dest, read.path)
    // Never follow a pre-existing link to write outside the export directory.
    let next = root
    for (const component of relative(root, target).split(sep)) {
      next = join(next, component)
      const entry = lstatSync(next, { throwIfNoEntry: false })
      if (!entry) break
      if (entry.isSymbolicLink() || (next === target && (entry.nlink !== 1 || !entry.isFile()))) {
        throw new Error('the handoff destination must not use links or special files')
      }
    }
    if (target === resolve(root, read.path)) throw new Error('cannot export over the source document')
    mkdirSync(join(target, '..'), { recursive: true })
    writeFileSync(target, read.text, 'utf8')
    totalBytes += read.bytes
    copied.push({ path: read.path, bytes: read.bytes, sha256: createHash('sha256').update(read.text).digest('hex'), ...(read.redactedLines === 0 ? {} : { redactedLines: read.redactedLines }) })
  }
  return { ok: true, destination: inside.split(sep).join('/'), copied, skipped, totalBytes, selected: Array.isArray(selected) && selected.length > 0 ? selected : 'all_allowed' }
}
