/**
 * PURPOSE
 *   Make the no-autotest ruling mechanical at the point a test file is written - and make the
 *   TESTER role's write surface mechanical too.
 *
 *   The rule is not "no tests ever"; it is "no pointless tests". The guard cannot judge quality,
 *   so it requires the writer to state the production behavior and the failure the test prevents
 *   in a `PROOF:` header. A trivial test can still fake the header; human review remains the real
 *   check. This is friction in the right place, not proof by itself.
 *
 *   ROLE SCOPES (P1). The independent acceptance tester must not be able to "fix" what it is
 *   testing: with no write scope it could edit the product and then find it green. A role listed
 *   in `roles` may write ONLY paths matching its `allow` patterns; anything else is refused with
 *   `WRITE_SCOPE` before the tool runs. A path that IS a test still needs its PROOF header, so the
 *   scope and the header are two gates, not one.
 *
 * INPUTS
 *   Config (all optional):
 *     mode          "deny" (default) or "warn".
 *     required      header markers. Default PROOF, Behavior, "Fails when".
 *     allowPaths    absolute or workspace-relative path prefixes to leave alone.
 *     testPattern   override the built-in test-path regular expression.
 *     roles         { <preset>: { allow: [<path prefix or glob>] } }: the write scope of a role.
 *
 * OUTPUTS
 *   One `tools/pre-execute` waterfall listener. It calls `next()` for every allowed call, so later
 *   listeners keep their say. A denied write returns the registry's `{ kind: 'deny', reason }`
 *   decision and never reaches the tool.
 *
 * KEYWORDS
 *   no autotests, proof, test guard, tools/pre-execute, write, edit, PROOF header, write scope,
 *   tester role
 *
 * BEHAVIOUR ON EDGE CASES
 *   - Only `write` and `edit` are inspected. A shell command that creates a file is outside this
 *     seam (and the TESTER's shell is a documented caveat: the scope is a write/edit guard).
 *   - An edit to a test file that already carries the header is allowed, so legacy files are not
 *     trapped.
 *   - A path outside a session workspace is read only to check its existing header; a read failure
 *     is treated as "no header", never as a crash. For a scoped role a path outside the workspace
 *     is OUTSIDE the scope and is refused.
 *   - `mode: "warn"` logs and allows, so a team can trial the rule before it can block work.
 *   - A non-test path, or a call with no file path, passes through untouched for an unscoped role.
 */

import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
const { presetOf } = hostKit

/** What a test path looks like across the ecosystems this deployment touches. */
export const DEFAULT_TEST_PATTERN = String.raw`(^|/)(__tests__|tests?|specs?)(/|$)|\.(test|spec)\.[cm]?[jt]sx?$|(^|/)test_[^/]+\.py$|_test\.go$`

/** Default markers that turn a test file into a stated claim. */
export const DEFAULT_REQUIRED = ['PROOF', 'Behavior', 'Fails when']

/** Normalize one path for comparison: forward slashes, no leading `./`. */
function normalizePath(path) {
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
 * The project has one registry of live documents (docs/INDEX.md, or docs/docs.json when it
 * exists) and one role whose job is to write them. A preset that is not `docs` cannot change a
 * registered document through write/edit: the guard refuses the call before the tool runs, so a
 * backend or orchestrator agent cannot rewrite the architecture between runs. `notes/` is the
 * owner's working area and stays open to every preset, including the docs role itself.
 *
 * The documents preset writes the D7 surface from PLAN.md - `docs/**` except the analysis records
 * and the case library, plus `rules/**`, `README.md` and `AGENTS.md` - and nothing else: product
 * code belongs to the role that owns it, and `designmap/pages/**` is written by the owner. The
 * registry is READ from the index on every check (cached by mtime), never kept as a second list.
 */
export const DOCS_SURFACE = ['docs/**', 'rules/**', 'README.md', 'AGENTS.md']
export const DOCS_DATA_ROOTS = ['docs/analysis/', 'docs/cases/']
export const NOTES_ROOT = 'notes/'
export const DESIGN_MAP_PAGES = 'designmap/pages/'
/** The one registered document whose owner is a preset other than docs. */
const ARCHITECTURE_DOCUMENT = 'docs/ARCHITECTURE.md'

/** Is `normalized` the root itself or under it? */
function inRoot(normalized, root) {
  return normalized === root.replace(/\/$/, '') || normalized.startsWith(root)
}

/** Whether the documents preset may write this path (D7 plus notes/, minus the data roots and maps). */
export function docsSurfaceAllows(normalized) {
  if (DOCS_DATA_ROOTS.some((root) => inRoot(normalized, root))) return false
  if (inRoot(normalized, DESIGN_MAP_PAGES)) return false
  return DOCS_SURFACE.some((pattern) => matchesScope(normalized, pattern)) || inRoot(normalized, NOTES_ROOT)
}

/** The registry cache: one entry per index file, invalidated by mtime. */
const registryCache = new Map()

/**
 * The registered document paths, from the documents' own index.
 *
 * docs/docs.json wins when it exists (an array of paths or of {path} rows); otherwise docs/INDEX.md
 * is parsed: the first cell of every table row that names a document path. A missing or unreadable
 * index means no path is registered - the rule fails open on the registry and closed on the role,
 * because guessing a document list is the one thing this rule exists to prevent.
 *
 * @param cwd - Workspace root.
 * @returns Set of normalized document paths.
 */
export function registeredDocuments(cwd) {
  const json = join(cwd, 'docs', 'docs.json')
  const markdown = join(cwd, 'docs', 'INDEX.md')
  const file = existsSync(json) ? json : existsSync(markdown) ? markdown : null
  if (file === null) return new Set()
  let stamp
  try { stamp = statSync(file).mtimeMs } catch { return new Set() }
  const cached = registryCache.get(file)
  if (cached !== undefined && cached.stamp === stamp) return cached.documents
  const documents = new Set()
  try {
    const text = readFileSync(file, 'utf8')
    if (file === json) {
      const parsed = JSON.parse(text)
      const rows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.documents) ? parsed.documents : [])
      for (const row of rows) {
        const path = typeof row === 'string' ? row : (row !== null && typeof row === 'object' ? row.path : null)
        if (typeof path === 'string' && path.trim() !== '') documents.add(normalizePath(path.trim()))
      }
    } else {
      for (const line of text.split('\n')) {
        const match = line.match(/^\|\s*([^|]+?)\s*\|/)
        if (match === null) continue
        const cell = match[1].trim()
        if (cell === 'Путь' || cell === 'Path') continue
        if (/^(?:[\w.-]+\/)*[\w.-]+\.(?:md|json|ya?ml|txt)$/i.test(cell)) documents.add(normalizePath(cell))
      }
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
  if (!docsSurfaceAllows(normalized)) {
    return 'DOCS_OWNER: the docs preset writes registered documents under docs/ (except docs/analysis and docs/cases), rules/**, README.md and AGENTS.md; "' + normalized + '" is outside that set. Product code and design-map pages belong to their owners, and notes/ is open to every preset.'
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
function existingContent(path, cwd) {
  if (typeof path !== 'string' || path === '') return ''
  const target = isAbsolute(path) ? path : resolve(typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd(), path)
  try {
    return readFileSync(target, 'utf8')
  } catch {
    return ''
  }
}


/** Default text shown when a write is denied. */
const DENY_HINT = 'This deployment does not write autotests. Prove behavior by running the product, or, if the human asked for a test, add a PROOF header naming `Behavior:`, `Fails when:` and `Production path:` - and make the test name real production behavior, not a restatement of the implementation.'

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
    listed = execFileSync('git', ['ls-files', '-z'], { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  } catch {
    return null
  }
  const files = listed
    .split('\0')
    .filter((path) => path !== '')
    .filter((path) => !isRuntimePath(path))
    .filter((path) => !OWNED_ROOTS.some((root) => path.replaceAll('\\', '/').startsWith(root)))
  const manifest = {}
  for (const path of files.slice(0, 4000)) {
    try {
      manifest[path] = createHash('sha256').update(readFileSync(join(cwd, path))).digest('hex')
    } catch {
      manifest[path] = 'unreadable'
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

/**
 * PURPOSE
 *   Register the guard: the write/edit gate on test files, role scopes and documents, and the shell audit.
 * INPUTS
 *   ctx - Cordis context; config - mode, required markers, roles, testPattern, allowPaths.
 * OUTPUTS
 *   None; one pre-execute gate and one post-execute audit listener.
 * KEYWORDS
 *   proof guard, write scope, documents, shell audit, pre-execute
 */
export function apply(ctx, config = {}) {
  const policy = normalizeConfig(config)
  const pattern = new RegExp(policy.testPattern)
  // SHELL AUDIT (a DETECTOR, not a sandbox): a scoped role's shell can write the product, and the
  // write/edit guard never sees it. The manifest is taken before the call and compared after; a
  // difference is recorded, and the taskboard refuses to close the row it belongs to. Nothing here
  // prevents the write - a detector that claimed to be a sandbox would be a lie.
  const shellEnabled = config === null || typeof config !== 'object' || config.shellAudit !== false
  const manifests = new Map()
  // WHO LAST WROTE EACH PATH THROUGH write/edit, and when. A shell window sees every change on
  // disk, including another session's own guarded write; only the unexplained diff is the shell's.
  // Keyed by workspace and normalized path; an absent or unknown writer is never excluded.
  const lastWriters = new Map()
  const writerKey = (cwd, path) => cwd + '\0' + normalizePath(path)
  const sessionOf = (agent) => agent?.session?.header?.id ?? agent?.id ?? 'unknown'
  const rememberWriter = (cwd, path, sessionId) => {
    if (typeof cwd !== 'string' || cwd === '' || sessionId === 'unknown') return
    lastWriters.set(writerKey(cwd, path), { sessionId, at: Date.now() })
    if (lastWriters.size > 5000) lastWriters.delete(lastWriters.keys().next().value)
  }

  ctx.on('tools/pre-execute', async (exec, next) => {
    if (!shellEnabled || !SHELL_TOOLS.includes(exec?.name)) return next()
    const cwd = exec.agent?.session?.header?.cwd
    if (policy.roles[presetOf(exec.agent, ctx)] === undefined || typeof cwd !== 'string' || cwd === '') return next()
    const manifest = productManifest(cwd)
    if (manifest !== null) manifests.set(exec, { cwd, manifest, at: Date.now() })
    return next()
  })

  ctx.on('tools/post-execute', async (exec, result, next) => {
    const before = manifests.get(exec)
    if (before === undefined) return next()
    manifests.delete(exec)
    const after = productManifest(before.cwd)
    const changed = manifestDiff(before.manifest, after)
    if (changed.length === 0) return next()
    const sessionId = sessionOf(exec.agent)
    // ONLY THE UNEXPLAINED CHANGE IS THE SHELL'S. A file another session last wrote through
    // write/edit inside this window is that session's guarded write, not this shell's. A write by
    // THIS session, a writer from before the window, and an unknown writer stay in the diff.
    const unexplained = changed.filter((file) => {
      const writer = lastWriters.get(writerKey(before.cwd, file))
      if (writer === undefined || writer.sessionId === 'unknown' || sessionId === 'unknown') return true
      if (writer.sessionId === sessionId) return true
      return writer.at < before.at
    })
    if (unexplained.length === 0) return next()
    // THE RECORD KEEPS THE HASH THE COMMAND LEFT, not just the path: the audit window is the
    // command, not the author, so a file another process wrote in that window is recorded here
    // too. The close refuses only while the file still carries exactly this content; a file
    // reverted to HEAD stops matching and stops refusing (proof-guard-resolution AC-1).
    const hashes = {}
    for (const file of unexplained) {
      if (after !== null && typeof after[file] === 'string') hashes[file] = after[file]
    }
    recordViolation(before.cwd, { at: new Date().toISOString(), sessionId, preset: presetOf(exec.agent, ctx), tool: exec.name, files: unexplained, hashes })
    ctx.logger.warn('proof-guard: the ' + presetOf(exec.agent, ctx) + ' shell changed ' + unexplained.length + ' product file(s): ' + unexplained.slice(0, 5).join(', ') + ' (recorded, not blocked)')
    return next()
  })

  ctx.on('tools/pre-execute', async (exec, next) => {
    if (exec?.name !== 'write' && exec?.name !== 'edit') return next()
    const args = exec.arguments
    const path = args?.file_path ?? args?.path ?? args?.filePath
    if (typeof path !== 'string' || path === '') return next()
    const cwd = exec.agent?.session?.header?.cwd
    // The path is resolved THROUGH `..` and symlinks before it is compared with a scope: the raw
    // string is what an allow-list would otherwise match by prefix.
    const resolved = resolveWithin(cwd, path)
    const normalized = resolved.relative === '' ? normalizePath(path) : resolved.relative

    // THE DOCUMENTATION RULE RUNS BEFORE THE ROLE SCOPE (W6-T1): a preset that is not `docs` learns
    // that the path is a registered document, and the docs preset learns that product code or a
    // design-map page is outside its surface. notes/ is the one working area open to every preset.
    const preset = presetOf(exec.agent, ctx)
    if (inRoot(normalized, NOTES_ROOT)) return next()
    const docsRefusal = documentationRefusal(cwd, normalized, preset)
    if (docsRefusal !== null) {
      if (policy.mode === 'warn') {
        ctx.logger.warn(`proof-guard: ${normalized} is a registered document or design-map page (warn mode; allowing)`)
      } else {
        ctx.logger.warn(`proof-guard: denied ${exec.name} to ${normalized} (documentation ownership)`)
        return { kind: 'deny', reason: docsRefusal }
      }
    }

    // THE ROLE SCOPE COMES FIRST: a scoped role that writes outside its allowed roots is refused
    // before the content is even read. A path outside the workspace is outside every scope.
    const scope = policy.roles[presetOf(exec.agent, ctx)]
    if (scope !== undefined) {
      // B2: A HARD LINK IS THE SAME FILE UNDER ANOTHER NAME. A path under an allowed root whose
      // inode already has another name (`docs/cases/link.mjs` linked to the product) is the product,
      // and writing through it edits what the scope forbids. One link is a file that exists once.
      let hardLinked = false
      if (resolved.inside && scope.allow.some((entry) => matchesScope(normalized, entry))) {
        try {
          if (statSync(resolved.absolute).nlink > 1) hardLinked = true
        } catch {
          // The file is about to be created: a new name cannot be a second link to an existing one.
        }
      }
      const allowed = resolved.inside && !hardLinked && scope.allow.some((entry) => matchesScope(normalized, entry))
      if (!allowed) {
        const where = !resolved.inside
          ? `"${normalizePath(path)}" (outside the workspace)`
          : hardLinked
            ? `"${normalized}" (a hard link: the file already has another name)`
            : `"${normalized}"`
        const reason = `WRITE_SCOPE: the ${presetOf(exec.agent, ctx)} role writes only cases, drivers and tests (${scope.allow.join(', ')}); ${where} is outside that scope. Report the defect and let the owning role change the product.`
        if (policy.mode === 'warn') {
          ctx.logger.warn(`proof-guard: ${normalized} is outside the role scope (warn mode; allowing)`)
        } else {
          ctx.logger.warn(`proof-guard: denied ${exec.name} to ${normalized} (outside the role write scope)`)
          return { kind: 'deny', reason }
        }
      }
    }

    // A WRITE THE GUARD ALLOWS IS REMEMBERED WITH ITS SESSION, whether or not the path is a test:
    // the shell audit later needs to know that another session, not the shell, changed this file.
    const allow = () => {
      rememberWriter(cwd, normalized, sessionOf(exec.agent))
      return next()
    }
    if (!pattern.test(normalized)) return allow()
    if (policy.allowPaths.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))) return allow()

    const nextContent = exec.name === 'write' ? args?.content : args?.new_string
    const existing = existingContent(path, cwd)
    if (hasProof(typeof nextContent === 'string' ? nextContent : '', policy) || hasProof(existing, policy)) {
      return allow()
    }

    const reason = `${DENY_HINT}\nFile: ${path}`
    if (policy.mode === 'warn') {
      ctx.logger.warn(`proof-guard: ${path} has no PROOF header (warn mode; allowing)`)
      return allow()
    }
    ctx.logger.warn(`proof-guard: denied ${exec.name} to ${path} (no PROOF header)`)
    return { kind: 'deny', reason }
  })
}
