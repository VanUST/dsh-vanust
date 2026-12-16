// Helpers shared by the three parts of the portability check.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

export const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/**
 * Is `name` a versioned tarball of the package whose tarball prefix is `prefix`?
 *
 * The character after the prefix separator must be a version digit. A plain
 * `startsWith(prefix + '-')` also claims a SIBLING package whose name happens to extend the
 * prefix — `cc-dsh-project-state-panel-0.1.1.tgz` under `cc-dsh-project-state` — and then the
 * inventory reports two versions of the shorter package and cannot find one version of the
 * longer one. The tarball name has carried the version directly after the prefix since the
 * first pack, so the digit is the discriminator, not a guess.
 */
export const isVersionOf = (name, prefix) =>
  name.endsWith('.tgz') && name.startsWith(`${prefix}-`) && /^\d/.test(name.slice(prefix.length + 1))

/**
 * The patch with its whole-line comments removed.
 *
 * A commented-out row is not a mounted row: `# - id: ghost` used to satisfy the inventory's
 * "declared mounted" claim because the check searched the file's raw text for `id: ghost`. The
 * same file is read for the generated-id collision check, where a comment naming an id is not an
 * author of that id either. Both search this text, never the raw bytes.
 */
export const withoutComments = (text) => text.split('\n').filter((line) => !/^\s*#/.test(line)).join('\n')

/**
 * Does this patch mount a loader row with exactly this id?
 *
 * A row with `disabled: true` is not mounted: the profile keeps the row so the
 * decision is visible, but the loader skips it. Counting it as mounted let
 * `flash-guard` report `mounted: true` beside its disabled row and pass.
 */
export const mountedInPatch = (patchText, id) => {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const idLine = new RegExp(`^(\\s*)(-\\s*)?id:\\s*['"]?${escaped}['"]?\\s*$`)
  const lines = patchText.split('\n')
  const rowIndex = lines.findIndex((line) => idLine.test(line))
  if (rowIndex === -1) return false
  const [, lead, dash = ''] = lines[rowIndex].match(idLine)
  const indent = lead.length + dash.length
  const belongs = (line) => {
    if (line.trim() === '') return true
    const own = line.match(/^\s*/)[0].length
    return own > indent || (own === indent && !/^\s*-/.test(line))
  }
  let end = rowIndex + 1
  while (end < lines.length && belongs(lines[end])) end++
  const row = lines.slice(rowIndex, end)
  const disabled = new RegExp(`^ {${indent}}disabled:\\s*true\\s*(?:#.*)?$`)
  return !row.some((line) => disabled.test(line))
}

/**
 * What an inventory with no plugin rows fails on, if anything.
 *
 * An empty inventory made every packaging check pass over nothing and print "0 plugin rows agree
 * with the tarballs" — a sentence that is true and worth nothing. Kept as its own function so the
 * negative control below runs the SAME rule against the empty input the real run refuses.
 */
export const inventoryCoverageProblems = (rows) => (rows.length === 0
  ? ['plugins/inventory.json declares no plugin rows, so the tarball, source and mount checks below had nothing to compare']
  : [])

/**
 * One check: what it looks for, why it matters, and where it may look.
 *
 * `paths` are kit-relative. `allow` lists kit-relative files exempt from the
 * pattern, and each exemption carries its justification in `allowReason` — an
 * unexplained exemption is how a rule quietly stops applying.
 */
export const CHECKS = [
  {
    id: 'no-absolute-windows-paths',
    pattern: /["'`][A-Za-z]:[\\/]/,
    why: 'an absolute Windows path in shipped source cannot resolve on Linux',
    // Every plugin that ships a hardcoded path is scanned: the
    // godot-mcp plugin's whole purpose is resolving a launcher and a project on the
    // machine that runs it, so a `C:\…` literal there is the exact defect this check
    // exists to catch.
    paths: ['plugins/godot-mcp', 'plugins/notify', 'plugins/work-modes'],
    allow: [],
  },
  {
    id: 'no-backslash-path-splitting',
    pattern: /\.replace\(\/\\\\\/g,\s*['"]\/['"]\)/,
    why: 'splitting on a backslash is a no-op on Linux and hides a real separator assumption',
    paths: ['plugins'],
    allow: ['plugins/designmap/client.frame.js'],
    allowReason:
      'the vendored Excalidraw frame is generated minified code; the matched sequence is inside a Vite env string constant, not a separator assumption in kit source',
  },
  {
    id: 'no-windows-only-env-vars',
    pattern: /process\.env\.(APPDATA|USERPROFILE|LOCALAPPDATA|ProgramFiles)/,
    why: 'these are unset on Linux, so any use must be one candidate among several',
    paths: ['plugins'],
    allow: [],
  },
  {
    id: 'no-raw-path-in-dynamic-import',
    pattern: /\bimport\(\s*(?:[A-Za-z_$][\w$]*\s*\)|['"][A-Za-z]:[\\/]|['"]\/)/,
    why: 'a dynamic import takes a URL: a filesystem path is read as a scheme and rejected on Windows (ERR_UNSUPPORTED_ESM_URL_SCHEME), so wrap it in pathToFileURL(...).href',
    // Every shipped and tooling root, because the failure this caught lived in a
    // verification script: a dynamic import of a bare path variable holding a `C:\…` path
    // made the panel render check crash on Windows while passing on the platform it was
    // written on.
    paths: ['plugins', 'scripts'],
    allow: [],
  },
  {
    id: 'no-url-pathname-as-path',
    // `.pathname` on a Windows file URL is `/C:/…`, which `path.join` cannot walk up from:
    // the derived root addresses nothing and every check over it passes over an empty tree.
    // The pattern requires the match to begin a non-comment line — a leading `//` or `*`
    // makes it a comment, and the three places that DOCUMENT this hazard are comments.
    pattern: /^(?:(?!\/\/|\*)[\s\S])*?\.pathname\b/,
    why: 'a filesystem path derived from a file URL\'s pathname property is `/C:/…` on Windows, so use fileURLToPath(new URL(...)); the kit has read an empty tree this way four times',
    paths: ['plugins', 'scripts'],
    allow: [],
  },
  {
    id: 'no-hand-built-file-url',
    // A dynamic import takes a URL, and the kit used to build one by hand:
    // `file:///${PLUGIN.replace(/\\/g, '/')}/x.mjs` — three literal slashes plus an absolute
    // path, whose leading separator makes FOUR on POSIX. `new URL('file:////home/x/y.mjs')`
    // has the pathname `//home/x/y.mjs` (measured), which Linux tolerates rather than
    // intends, and the shape was only ever executed on Windows. `pathToFileURL(p).href` is
    // the API whose contract covers both platforms, so the hand-built form is banned.
    pattern: /file:\/\//,
    why: 'a hand-built file URL is a path idiom that has to hold on both platforms at once; use pathToFileURL(...).href, whose Windows and POSIX behaviour is the API contract rather than a reasoned guess',
    paths: ['plugins', 'scripts'],
    // Two exemptions, each with its reason rather than a pattern that quietly stopped
    // matching: one is prose in a comment, the other is the check that OWNS this rule.
    allow: ['scripts/check-portability.mjs', 'scripts/lib/portability/common.mjs', 'scripts/lib/portability/source.mjs'],
    allowReason:
      'check-portability.mjs must be able to name and execute the platform-API round trip it requires of every other file',
  },
  {
    id: 'no-shell-dependent-spawns',
    // A spawn whose FIRST argument is a bare binary name. A prose mention of the
    // pattern inside a comment is not a defect, which is why this requires the
    // call to start at a statement and the string to be the first argument.
    pattern: /^\s*(?:const|let|var|[A-Za-z_$][\w$]*\s*=)?\s*[^/*]*execFileSync\(\s*['"](npm|pnpm|bash|sh|git)['"]/,
    why: 'a bare binary name is not resolvable by execFileSync; resolve the CLI entry instead',
    paths: ['scripts'],
    // Exempt because these two spawns are deliberate: git is a prerequisite for having a checkout
    // at all, so it cannot be "unavailable on Linux" the way npm is unresolvable on Windows.
    // check-documentation reads `git ls-files` for one purpose: a plugin whose source is not
    // committed yet (another chat's working-tree row) must not move the count the documents
    // state. Same prerequisite as here - git is what makes a checkout a checkout.
    allow: ['scripts/check-portability.mjs', 'scripts/lib/portability/source.mjs', 'scripts/lib/portability/packages.mjs', 'scripts/check-documentation.mjs', 'scripts/independent-verification-proof.mjs', 'scripts/state-merge-proof.mjs'],
    allowReason:
      'git is required to have a checkout at all, so it cannot be "unavailable on Linux" the way npm is unresolvable on Windows; unlike npm it is on PATH everywhere the kit runs. The P1 proof commits the wrong-product tree so its HEAD can be named (W1), which only git can do',
  },
  {
    id: 'no-crlf-in-sources',
    pattern: /\r/,
    why: 'a CRLF in a shipped .mjs or .sh breaks a POSIX shebang and dirties every diff',
    // `scripts` is included because it is shipped source too: an untracked file written
    // by a Windows editing pass keeps its CRLF in the working tree. The root shell entry
    // points are here for the same reason — a CRLF
    // `install.sh` is a script that does not start on Linux, and the git-attribute check
    // below cannot see the working-tree bytes. `.tgz` and other binaries are skipped by
    // the extension filter, and the `.ps1` files are CRLF by policy.
    paths: ['plugins', 'scripts', 'install.sh', 'start.sh'],
    allow: [],
    raw: true,
  },
]

/**
 * Additional `.sh` files, whose line endings matter most and whose working tree
 * differs by design depending on the platform the kit was checked out on.
 *
 * This kit is authored on Windows, where `core.autocrlf=true` leaves CRLF in the
 * working tree for files git normalises to LF in the repository. `git check-attr`
 * is what decides whether that is a defect: a file the repository stores with LF is
 * correct on disk at either setting, because git restores it on the way in. Only a
 * file with NO eol attribute is at the mercy of the checkout, and a `.sh` file in
 * that state is a shebang that fails on Linux — so the check asks git rather than
 * guessing from the bytes.
 */
export const SHELL_SCRIPTS = ['install.sh', 'start.sh']

/** Every file under a kit-relative path, recursively, excluding node_modules. */
export function filesUnder(target) {
  const absolute = join(KIT, target)
  if (!existsSync(absolute)) return null
  const stats = statSync(absolute)
  if (stats.isFile()) return [target.replace(/\\/g, '/')]
  const found = []
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === 'node_modules') continue
      const full = join(directory, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile()) found.push(relative(KIT, full).replace(/\\/g, '/'))
    }
  }
  walk(absolute)
  return found
}

/**
 * PURPOSE
 *   Enumerate every shipped plugin's own source files, so a rule about what a
 *   shipped plugin may register is checked over the whole suite instead of over
 *   one path somebody remembered to edit.
 *
 * INPUTS
 *   None. The plugin roots are discovered by listing `plugins/` on disk; no
 *   plugin or module path is hard-coded.
 *
 * OUTPUTS
 *   Sorted kit-relative paths of every `.mjs`, `.js` and `.cjs` file under a
 *   `plugins/<name>/` directory, excluding `node_modules` and build/packed-output
 *   directories. Returns `null` when `plugins/` cannot be listed, so the caller
 *   reports "I could not look" rather than an empty list that passes.
 *
 * KEYWORDS
 *   plugins, discovery, shipped source, tool registration, build artefacts
 */
export const BUILD_DIRECTORIES = new Set(['node_modules', 'dist', 'build', 'out', 'coverage'])
export function shippedPluginSourceFiles() {
  const root = join(KIT, 'plugins')
  let entries
  try {
    entries = readdirSync(root, { withFileTypes: true })
  } catch {
    return null
  }
  const found = []
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (BUILD_DIRECTORIES.has(entry.name)) continue
      const full = join(directory, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile() && /\.(mjs|cjs|js)$/.test(entry.name)) {
        found.push(relative(KIT, full).replace(/\\/g, '/'))
      }
    }
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (BUILD_DIRECTORIES.has(entry.name)) continue
    walk(join(root, entry.name))
  }
  return found.sort()
}

/**
 * Read the regular-file entries of a gzipped tar as a `name -> bytes` map.
 *
 * A tarball is read in pure Node rather than by spawning `tar`: this module is the
 * one that forbids a bare-binary spawn, and Windows ships `tar.exe` only from build
 * 17063 while the archive format here is a fixed ustar layout.
 *
 * The reader is deliberately partial. It returns null — never a partial map — when
 * the archive cannot be parsed, so a caller reports an unreadable tarball instead of
 * treating "no entries compared" as agreement. Directory entries, GNU long names
 * (type `L`) and PAX extended headers (type `x`) are skipped; their bodies are still
 * sized correctly, so a later entry is not misread. A PAX `path=` override is not
 * applied, which would surface as a packed file missing from the source tree — a
 * loud failure rather than a silent pass.
 *
 * @param archive - absolute path to a `.tgz`.
 * @returns `Map<string, Buffer>` keyed by the path inside the archive (`package/…`),
 *   or null when it cannot be read or parsed.
 */
export function readTarball(archive) {
  let raw
  try {
    raw = gunzipSync(readFileSync(archive))
  } catch {
    return null
  }
  const entries = new Map()
  let offset = 0
  while (offset + 512 <= raw.length) {
    const header = raw.subarray(offset, offset + 512)
    // A zero block ends the archive; trailing padding is otherwise all zeroes.
    if (header.every((byte) => byte === 0)) break
    const field = (start, length) => header.subarray(start, start + length).toString('utf8').replace(/\0[\s\S]*$/, '')
    const name = field(0, 100)
    const prefix = field(345, 155)
    const size = parseInt(field(124, 12).trim(), 8)
    const type = String.fromCharCode(header[156])
    if (name === '' || !Number.isFinite(size) || size < 0) return null
    offset += 512
    if (type === '0' || type === '\0') {
      entries.set(prefix === '' ? name : `${prefix}/${name}`, raw.subarray(offset, offset + size))
    }
    offset += Math.ceil(size / 512) * 512
  }
  return entries.size > 0 ? entries : null
}

/** JSON with object keys in a fixed order, so two equal documents compare equal. */
export function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  if (value !== null && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

/** The dependency maps a packer may rewrite while leaving every other field alone. */
export const DEPENDENCY_MAPS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']

/**
 * A manifest in comparable form.
 *
 * `relaxDependencyVersions` drops each dependency map to its sorted key list. It is
 * set for a `snapshot` row, whose tarball is produced by a packer that resolves
 * `workspace:` protocol ranges to concrete versions and may reorder the map — the
 * dependency NAMES are still compared, so a dependency added on one side only is
 * still caught.
 */
export function comparableManifest(manifest, relaxDependencyVersions) {
  const copy = JSON.parse(JSON.stringify(manifest))
  if (relaxDependencyVersions) {
    for (const key of DEPENDENCY_MAPS) {
      if (copy[key] !== null && typeof copy[key] === 'object') copy[key] = Object.keys(copy[key]).sort()
    }
  }
  return stableStringify(copy)
}

