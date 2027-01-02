import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

// The same parser serves the documentation check, protection and projection.
// Local modules and installed peers are both ESM. Resolve to a URL on Windows too.
const localRegistry = new URL('../../host-kit/lib/docs-registry.mjs', import.meta.url)
const { REGISTRY_PATH, parseRegistry } = await import(existsSync(localRegistry)
  ? localRegistry : import.meta.resolve('@cc/dsh-host-kit/lib/docs-registry.mjs'))

/** What a test path looks like across the ecosystems this deployment touches. */
export const DEFAULT_TEST_PATTERN = String.raw`(^|/)(__tests__|tests?|specs?)(/|$)|\.(test|spec)\.[cm]?[jt]sx?$|(^|/)test_[^/]+\.py$|_test\.go$`

/** Default markers that turn a test file into a stated claim. */
export const DEFAULT_REQUIRED = ['PROOF', 'Behavior', 'Fails when']

/** Normalize one path for comparison: forward slashes, no leading `./`. */
export function normalizePath(path) {
  return String(path).replaceAll('\\', '/').replace(/^\.\//, '')
}

/**
 * A path with every symlink resolved, or the path itself when no ancestor exists.
 *
 * WHY IT WALKS UP. The first version tried the target and then its immediate parent; a path whose
 * parent does not exist yet (a write that would CREATE directories) fell back to the lexical
 * string, so a junction at an existing ancestor (`docs/cases/jlink -> src`) was invisible and the
 * write landed in the product. The nearest EXISTING ancestor is realpath'd (which resolves the
 * junction) and the unresolved tail is appended: the result is where the bytes will actually go.
 */
function realPathOf(path) {
  let current = resolve(path)
  const tail = []
  for (let depth = 0; depth < 64; depth += 1) {
    try {
      const real = realpathSync(current)
      return tail.length === 0 ? real : resolve(real, ...tail.slice().reverse())
    } catch {
      const parent = dirname(current)
      if (parent === current) return path
      tail.push(basename(current))
      current = parent
    }
  }
  return path
}

/**
 * Resolve a tool's file path into workspace-relative form, THROUGH `..` AND SYMLINKS.
 *
 * WHY IT IS NOT A STRING COMPARISON. The first version compared the raw argument with the scope
 * prefixes, so `docs/cases/../../src/app.mjs` started with `docs/cases/` and passed: the guard
 * allowed a write the scope exists to forbid. The path is now resolved against the session
 * workspace, normalised (`.`, `..`, mixed separators), realpath'd (a symlink out of the workspace
 * is a different file than its name suggests) and only then compared.
 *
 * @returns `{ relative, inside }`: `relative` is the workspace-relative path with `/` separators,
 *   and `inside` is false for anything that resolves outside the workspace.
 */
export function resolveWithin(cwd, path) {
  const base = realPathOf(resolve(typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd()))
  // Mixed separators are normalised BEFORE the resolution, not only for display: on POSIX
  // `resolve()` treats `..\..\src` as one file name, so the documented "mixed separators" above
  // was true on Windows only and a Windows-style climb was allowed on Linux.
  const target = resolve(base, normalizePath(path))
  const real = realPathOf(target)
  const rel = relative(base, real)
  const inside = rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
  return { relative: normalizePath(rel), inside, absolute: target }
}

/**
 * A scope entry as a regular expression.
 *
 * `**` spans directories, a single `*` stays inside one, and a leading double-star-and-slash also
 * matches a path in the workspace root: the spec glob has to cover `x.spec.mjs`, or the rule
 * quietly exempts the root from what it claims to cover.
 */
function scopeRegExp(entry) {
  let source = ''
  for (let index = 0; index < entry.length; index += 1) {
    const char = entry[index]
    if (char === '*') {
      if (entry[index + 1] === '*') {
        if (entry[index + 2] === '/') {
          source += '(?:.*/)?'
          index += 2
        } else {
          source += '.*'
          index += 1
        }
      } else {
        source += '[^/]*'
      }
    } else if (char === '?') {
      source += '[^/]'
    } else {
      source += char.replace(/[.+?${}()|[\]\\]/g, '\\$&')
    }
  }
  return new RegExp(`^${source}$`)
}

/**
 * Whether a normalized path matches a scope entry.
 *
 * A prefix (`docs/cases/`) covers everything under it; an entry with a wildcard matches anywhere.
 * Both are the forms a person writes in a policy file, so both are supported rather than inventing
 * a third convention.
 */
export function matchesScope(path, pattern) {
  const target = normalizePath(path)
  const entry = normalizePath(pattern)
  if (entry === '') return false
  if (!entry.includes('*')) {
    const prefix = entry.endsWith('/') ? entry : `${entry}/`
    return target === entry.replace(/\/$/, '') || target.startsWith(prefix)
  }
  return scopeRegExp(entry).test(target)
}


// ── the documentation rule (W6-T1) ─────────────────────────────────────────
/**
 * WHO WRITES REGISTERED DOCUMENTS.
 *
 * The project has one registry of live documents (docs/INDEX.md) and one role whose job is to
 * write them. A preset that is not `docs` cannot change a
 * registered document through write/edit: the guard refuses the call before the tool runs, so a
 * backend or orchestrator agent cannot rewrite the architecture between runs. `notes/` is the
 * owner's working area and stays open to every preset, including the docs role itself.
 *
 * The documents preset writes the registered documents and nothing else: product code belongs to
 * the role that owns it, and `designmap/pages/**` is written by the owner. The registry is READ
 * from the index on every check (cached by mtime), never kept as a second list.
 */
export const NOTES_ROOT = 'notes/'
export const DESIGN_MAP_PAGES = 'designmap/pages/'
/** The one registered document whose owner is a preset other than docs. */
const ARCHITECTURE_DOCUMENT = 'docs/ARCHITECTURE.md'
/** The Analysis Record is written by the analysis service, never by write/edit. */
const ANALYSIS_RECORD_ROOT = 'docs/analysis/'

/** Is `normalized` the root itself or under it? */
export function inRoot(normalized, root) {
  return normalized === root.replace(/\/$/, '') || normalized.startsWith(root)
}

/** Whether the documents preset may write this path: a path registered in the documents' index. */
export function docsSurfaceAllows(cwd, normalized) {
  return registeredDocuments(cwd).has(normalized)
}

/** The registry cache: one entry per index file, invalidated by mtime. */
const registryCache = new Map()
// Some projects index documents by task. Only the source column of that exact
// table owns documents; a link to code, a plan or an instruction is not a grant.
function alternativeRegistryDocuments(text) {
  const lines = text.split('\n')
  const header = lines.findIndex(line => /^\s*\|\s*Задача\s*\|\s*Источник\s*\|\s*$/.test(line))
  if (header < 0 || !/^\s*\|\s*:?-+:?\s*\|\s*:?-+:?\s*\|\s*$/.test(lines[header + 1])) return []
  const documents = new Set([REGISTRY_PATH])
  for (const line of lines.slice(header + 2)) {
    if (!/^\s*\|/.test(line)) break
    const cell = line.split('|')[2] ?? ''
    for (const [, target] of cell.matchAll(/\[[^\]]*\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
      if (target === '../README.md') { documents.add('README.md'); continue }
      if (!target.endsWith('.md') || /[\\:?#]/.test(target)) continue
      if (target.split('/').some(part => !part || part.startsWith('.') ||
          /^(?:AGENTS|CLAUDE|SKILL|GEMINI)(?:\.|$)/i.test(part))) continue
      documents.add('docs/' + target)
    }
  }
  return documents
}

/**
 * The registered document paths, from the documents' own index.
 *
 * docs/INDEX.md is the single source: it is parsed by the one parser in
 * plugins/host-kit/lib/docs-registry.mjs (parseRegistry). A project may instead keep the
 * "| Задача | Источник |" table; then its local Markdown links supply the registered documents.
 * The official table always wins when both are present. A missing or unreadable index
 * means no path is registered - the rule fails open on the registry and closed on the role,
 * because guessing a document list is the one thing this rule exists to prevent.
 *
 * @param cwd - Workspace root.
 * @returns Set of normalized document paths.
 */
export function registeredDocuments(cwd) {
  const file = join(cwd, REGISTRY_PATH)
  if (!existsSync(file)) return new Set()
  let stamp
  try { stamp = statSync(file).mtimeMs } catch { return new Set() }
  const cached = registryCache.get(file)
  if (cached !== undefined && cached.stamp === stamp) return cached.documents
  const documents = new Set()
  try {
    const text = readFileSync(file, 'utf8')
    const parsed = parseRegistry(text)
    for (const row of parsed.rows) {
      if (typeof row.path === 'string' && row.path.trim() !== '') documents.add(normalizePath(row.path.trim()))
    }
    if (parsed.rows.length === 0 && parsed.problems.some((problem) => problem.includes('no table header with "Путь"'))) {
      for (const document of alternativeRegistryDocuments(text)) documents.add(document)
    }
  } catch {
    // An unreadable index registers nothing; the role rule below still governs the docs preset.
  }
  registryCache.set(file, { stamp, documents })
  return documents
}

/**
 * Why this preset may not write this path, or null when the documentation rule is silent.
 *
 * Silence is not permission: the role scope and the PROOF header remain separate gates. The one
 * rule this function owns is authorship of registered documents and of the design-map pages.
 */
export function documentationRefusal(cwd, normalized, preset) {
  if (inRoot(normalized, NOTES_ROOT)) return null
  // B1 / ARCH-BUG-2: the Analysis Record is written by the analysis service. A write/edit to
  // docs/analysis/*.json bypasses its validation and fingerprint, so the guard refuses it and
  // names the tool that owns the write.
  if (inRoot(normalized, ANALYSIS_RECORD_ROOT) && normalized.endsWith('.json')) {
    return 'ANALYSIS_OWNER: "' + normalized + '" is an Analysis Record; it is written by the analysis service. Use analysis_upsert (with expectedRev) instead of write/edit, so validation and the fingerprint stay on the record.'
  }
  if (inRoot(normalized, DESIGN_MAP_PAGES)) {
    return 'DOCS_OWNER: "' + normalized + '" is a design map page; the owner writes design maps, not a preset. Put working text under notes/ and report the map change to the owner.'
  }
  const registered = registeredDocuments(cwd).has(normalized)
  // THE ARCHITECT OWNS THE ARCHITECTURE DOCUMENT: exactly one preset on exactly one registered
  // path. Every other registered document and every other preset keeps the docs-only rule below,
  // and its refusal text is left untouched.
  if (registered && preset === 'architect' && normalized === ARCHITECTURE_DOCUMENT) return null
  if (preset !== 'docs') {
    return registered
      ? 'DOCS_OWNER: "' + normalized + '" is a registered document; only the docs preset writes registered documents. Write working notes under notes/ instead, and report the needed document change to the docs role.'
      : null
  }
  if (!docsSurfaceAllows(cwd, normalized)) {
    return 'DOCS_OWNER: the docs preset writes only registered documents (docs/INDEX.md); "' + normalized + '" is not in the registry. Product code and design-map pages belong to their owners, and notes/ is open to every preset.'
  }
  return null
}
/**
 * Build the policy from raw config.
 *
 * @param config - Raw plugin config.
 * @returns A total policy.
 */
export function normalizeConfig(config = {}) {
  const mode = config.mode === 'warn' ? 'warn' : 'deny'
  const required = Array.isArray(config.required) && config.required.length > 0
    ? config.required.filter((marker) => typeof marker === 'string' && marker.trim() !== '')
    : DEFAULT_REQUIRED
  const roles = {}
  if (config.roles !== null && typeof config.roles === 'object') {
    for (const [preset, scope] of Object.entries(config.roles)) {
      const allow = Array.isArray(scope?.allow) ? scope.allow.filter((entry) => typeof entry === 'string' && entry.trim() !== '') : []
      if (allow.length > 0) roles[preset] = { allow }
    }
  }
  return {
    mode,
    required: required.length > 0 ? required : DEFAULT_REQUIRED,
    allowPaths: Array.isArray(config.allowPaths) ? config.allowPaths.filter((path) => typeof path === 'string' && path !== '') : [],
    testPattern: typeof config.testPattern === 'string' && config.testPattern !== '' ? config.testPattern : DEFAULT_TEST_PATTERN,
    roles,
  }
}

/**
 * Whether a path names a test file.
 *
 * @param path - File path as the tool received it.
 * @param policy - Normalized policy.
 * @returns Whether the guard should inspect the call.
 */
export function isTestPath(path, policy) {
  if (typeof path !== 'string' || path === '') return false
  return new RegExp(policy.testPattern).test(path.replaceAll('\\', '/'))
}

/**
 * Whether a text states every required marker.
 *
 * @param text - New content, or an existing file's content.
 * @param policy - Normalized policy.
 * @returns Whether the header is present.
 */
export function hasProof(text, policy) {
  if (typeof text !== 'string' || text === '') return false
  return policy.required.every((marker) => new RegExp(`${escapeRegExp(marker)}\\s*:`, 'i').test(text))
}

/** Escape a literal marker for use in a regular expression. */
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Read an existing file's content, or '' when it cannot be read.
 *
 * @param path - File path from the tool args.
 * @param cwd - Session working directory, when known.
 * @returns Existing content, or ''.
 */
export function existingContent(path, cwd) {
  if (typeof path !== 'string' || path === '') return ''
  const target = isAbsolute(path) ? path : resolve(typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd(), path)
  try {
    return readFileSync(target, 'utf8')
  } catch {
    return ''
  }
}


/** Default text shown when a write is denied. */
export const DENY_HINT = 'This deployment does not write autotests. Prove behavior by running the product, or, if the human asked for a test, add a PROOF header naming `Behavior:`, `Fails when:` and `Production path:` - and make the test name real production behavior, not a restatement of the implementation.'

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'proof-guard'

/** The tool registry is required for the pre-execute waterfall. */
export const inject = ['tools']

/**
 * Register the guard.
 *
 * @param ctx - Cordis context.
 * @param config - Raw plugin config.
 */
/** The tools whose work happens outside the file tools: a shell can write anything. */
export const SHELL_TOOLS = ['bash', 'pwsh']

/** Where a violation is recorded, relative to the workspace. */
export const VIOLATION_FILE = join('.dsh', 'proof-guard-violations.json')

/** Roots the role already owns: a change under them is the role's work, not a product edit. */
const OWNED_ROOTS = ['docs/cases/', 'test/', 'tests/']

/**
 * Roots the runtime writes on its own while a shell runs: the project ledger (`state/`, whose
 * journal and view projections every task transition appends) and the session scratch directory
 * (`.dsh/`, where this guard records its own violations). They are tracked files, so without this
 * exclusion every ledger append during a scoped shell was recorded as a product edit by that
 * session and refused the row's close.
 *
 * The taskboard's close judgement mirrors this list (it reads the recorded file itself); keep the
 * two in step, and keep the exclusion to these two roots: `reports/` and `docs/` are deliverables
 * a role writes on purpose and stay in the product surface.
 */
export const RUNTIME_ROOTS = ['state/', '.dsh/']

/** Whether a path belongs to the runtime (the ledger or the session scratch directory). */
export function isRuntimePath(path) {
  const normalized = normalizePath(path)
  return RUNTIME_ROOTS.some((root) => normalized === root.replace(/\/$/, '') || normalized.startsWith(root))
}

/**
 * The product manifest of a workspace: tracked files outside the role's own roots and outside
 * the roots the runtime writes (the ledger, the session scratch directory), hashed.
 *
 * WHY GIT. The scope exists to protect the product, and 'the product' is what is under version
 * control; an untracked scratch file is not it. A workspace without git yields null, and the audit
 * then says nothing rather than guessing - a detector that cannot see must not answer 'clean'.
 */
export function productManifest(cwd) {
  let listed
  try {
    // THE INDEX BLOB IS THE CONTENT ID OF A CLEAN FILE. Git already hashed it; Node reads no bytes.
    listed = execFileSync('git', ['ls-files', '-s', '-z'], { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  } catch {
    return null
  }
  const entries = []
  for (const record of listed.split('\0')) {
    if (record === '') continue
    const tab = record.indexOf('\t')
    if (tab < 0) continue
    const fields = record.slice(0, tab).split(' ')
    const path = record.slice(tab + 1)
    if (fields.length < 3 || path === '') continue
    if (isRuntimePath(path)) continue
    if (OWNED_ROOTS.some((root) => path.replaceAll('\\', '/').startsWith(root))) continue
    entries.push({ path, hash: fields[1] })
    if (entries.length >= 4000) break
  }
  const manifest = {}
  for (const entry of entries) manifest[entry.path] = entry.hash
  let modified
  try {
    // Worktree-dirty files carry no blob id in the index; only these are hashed, by Git itself
    // (hash-object streams the file), so an already-dirty file that the shell edits still moves.
    modified = execFileSync('git', ['ls-files', '-m', '-z'], { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  } catch {
    return null
  }
  const selected = new Set(entries.map((entry) => entry.path))
  const dirty = [...new Set(modified.split('\0').filter((path) => path !== '' && selected.has(path)))]
  const present = []
  for (const path of dirty) {
    if (existsSync(join(cwd, path))) present.push(path)
    else manifest[path] = 'unreadable'
  }
  if (present.length > 0) {
    try {
      const output = execFileSync('git', ['hash-object', '--stdin-paths'], {
        cwd,
        input: `${present.join('\n')}\n`,
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
      })
      const hashes = output.split('\n').filter((line) => line !== '')
      if (hashes.length !== present.length) throw new Error('git hash-object returned a different number of hashes')
      for (let index = 0; index < present.length; index += 1) manifest[present[index]] = hashes[index]
    } catch {
      for (const path of present) manifest[path] = 'unreadable'
    }
  }
  return manifest
}

/** What changed between two manifests: paths added, removed or edited. */
export function manifestDiff(before, after) {
  if (before === null || after === null) return []
  const changed = []
  for (const path of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (before[path] !== after[path]) changed.push(path)
  }
  return changed.sort()
}

/** Record one violation, keeping the file a list so several sessions can be judged. */
export function recordViolation(cwd, entry) {
  const path = join(cwd, VIOLATION_FILE)
  let existing = []
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'))
    if (Array.isArray(parsed)) existing = parsed
  } catch {
    existing = []
  }
  existing.push(entry)
  try {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify(existing, null, 2) + '\n', 'utf8')
  } catch {
    return false
  }
  return true
}

/** The violations recorded for one session, or [] when the file is absent or unreadable. */
export function violationsFor(cwd, sessionId) {
  try {
    const parsed = JSON.parse(readFileSync(join(cwd, VIOLATION_FILE), 'utf8'))
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry) => entry !== null && typeof entry === 'object' && (sessionId === undefined || entry.sessionId === sessionId))
  } catch {
    return []
  }
}
