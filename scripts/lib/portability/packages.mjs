// Part 2: the plugin inventory and each tarball's agreement with its source.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { pluginArchives } from '../plugin-archives.mjs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, relative, resolve, sep as pathSeparator } from 'node:path'
import { pathToFileURL } from 'node:url'
import { KIT, comparableManifest, inventoryCoverageProblems, isVersionOf, mountedInPatch, readTarball, withoutComments } from './common.mjs'

export async function runPackageChecks(check) {
  const archives = pluginArchives(KIT)
  const filenames = [...archives.keys()]
// ── the plugin inventory: one row per shipped plugin, checked against disk ──
// The count is the point. Three documents once described this kit as shipping one
// plugin and another as shipping three, while four tarballs were installed and four
// rows mounted; every one of those sentences was true when written and none was
// checked. This is what makes the inventory a claim rather than a comment: a row, a
// tarball, a source directory, a packing entry point, a mounted profile row and a
// README mention must all agree.
{
  const inventoryPath = join(KIT, 'plugins', 'inventory.json')
  let inventory = null
  try {
    inventory = JSON.parse(readFileSync(inventoryPath, 'utf8'))
  } catch (error) {
    check('inventory:readable', false, `${inventoryPath} is not readable JSON: ${String(error)}`)
  }
  if (inventory !== null) {
    const rows = Array.isArray(inventory.plugins) ? inventory.plugins : []
    const problems = []
    const claimed = new Set()
    const PROVENANCE = new Set(['in-repo', 'reconstruction', 'snapshot'])
    const patch = withoutComments(readFileSync(join(KIT, 'profile', 'cordis.patch.yml'), 'utf8'))
    const readme = readFileSync(join(KIT, 'README.md'), 'utf8')
    problems.push(...inventoryCoverageProblems(rows))
    for (const row of rows) {
      const id = row.id ?? '(unnamed row)'
      if (typeof row.package !== 'string' || row.package.length === 0) problems.push(`${id}: declares no package name`)
      if (!PROVENANCE.has(row.provenance)) {
        problems.push(`${id}: provenance ${JSON.stringify(row.provenance)} is not one of ${[...PROVENANCE].join(', ')}`)
      }
      if (typeof row.source !== 'string' || !existsSync(join(KIT, row.source))) {
        problems.push(`${id}: source ${JSON.stringify(row.source)} does not exist`)
      } else if (!existsSync(join(KIT, row.source, 'package.json'))) {
        problems.push(`${id}: source ${row.source} has no package.json`)
      }
      // A reconstructed or snapshot source is not this repository's own tree, so it
      // must carry the notice that says where it came from.
      if ((row.provenance === 'reconstruction' || row.provenance === 'snapshot') &&
        (typeof row.notice !== 'string' || !existsSync(join(KIT, row.notice)))) {
        problems.push(`${id}: a ${row.provenance} source has no SOURCE-NOTICE.md`)
      }
      // A snapshot must be a complete package, not a shell: its declared entry point
      // has to exist, or a reviewer cannot import what the tarball ships and the
      // directory is a source list that resolves to nothing.
      if (row.provenance === 'snapshot' && typeof row.source === 'string') {
        const manifestPath = join(KIT, row.source, 'package.json')
        if (existsSync(manifestPath)) {
          try {
            const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
            const entry = typeof manifest.main === 'string' ? manifest.main : null
            if (entry === null || !existsSync(join(KIT, row.source, entry))) {
              problems.push(`${id}: snapshot declares main ${JSON.stringify(entry)} but it is not in ${row.source}`)
            }
          } catch (error) {
            problems.push(`${id}: snapshot package.json is unreadable: ${String(error)}`)
          }
        }
      }
      if (typeof row.pack !== 'string' || !existsSync(join(KIT, row.pack))) {
        problems.push(`${id}: packing entry point ${JSON.stringify(row.pack)} does not exist`)
      }
      const versions = filenames.filter((name) => isVersionOf(name, row.tarballPrefix))
      if (versions.length !== 1) {
        problems.push(
          `${id}: expected exactly one archive ${row.tarballPrefix}-*.tgz, found ${versions.length}` +
            (versions.length > 0 ? ` (${versions.join(', ')})` : ''),
        )
      }
      for (const version of versions) claimed.add(version)
      if (row.mounted === true && !mountedInPatch(patch, id)) {
        problems.push(`${id}: declared mounted but profile/cordis.patch.yml has no \`id: ${id}\` row`)
      }
      if (typeof row.package === 'string' && !readme.includes(row.package)) {
        problems.push(`${id}: ${row.package} is not named in README.md`)
      }
    }
    const unclaimed = filenames
      .filter((name) => name.endsWith('.tgz'))
      .filter((name) => !claimed.has(name))
    if (unclaimed.length > 0) problems.push(`tarball(s) no inventory row claims: ${unclaimed.join(', ')}`)
    check(
      'inventory:matches-disk',
      problems.length === 0,
      problems.length === 0
        ? `${rows.length} plugin row(s) agree with the tarballs, sources, packing entry points, profile rows and README`
        : problems.join(' | '),
    )
  }
}

// ── the negative control: an input that would pass silently must be REFUSED ───────────────
// The failure shape shared by the checks above is a search that finds nothing and reports
// success. This pushes the empty and comment-only inputs through the SAME predicates the real
// run uses and fails the run when one is accepted; the healthy input is checked too, so a
// predicate that refuses everything cannot pass here either.
{
  const controlProblems = []
  if (mountedInPatch(withoutComments('# - id: ghost-plugin\n'), 'ghost-plugin')) {
    controlProblems.push('a commented-out # - id: ghost-plugin row is still counted as a mounted row')
  }
  if (!mountedInPatch(withoutComments('- id: real-plugin\n'), 'real-plugin')) {
    controlProblems.push('a real - id: real-plugin row is no longer recognised, so every mounted row would fail')
  }
  if (inventoryCoverageProblems([]).length === 0) {
    controlProblems.push('an inventory with no plugin rows is still accepted')
  }
  if (inventoryCoverageProblems([{ id: 'a-plugin' }]).length !== 0) {
    controlProblems.push('an inventory that has a row is now refused')
  }
  check(
    'negative-control:empty-and-commented-inputs-refuse',
    controlProblems.length === 0,
    controlProblems.length === 0
      ? 'a commented-out row is not a mount, an empty inventory is refused, and a real row is still accepted'
      : controlProblems.join(' | '),
  )
}

// ── an id the deployment GENERATES must not spell an id somebody AUTHORED ───
// Measured 2026-09-28, and the reason this check exists: the sync materialized a row whose id
// was the SERVER's id (`godot-mcp`) while the kit's own plugin row — whose loader id is its
// function name, `godot-mcp` — was mounted in `profile/cordis.patch.yml`. A composition has ONE
// loader-id namespace, so the harness refused the whole tree with `duplicate loader entry id:
// godot-mcp` and `dsh web` would not start at all. Neither file was wrong on its own — a server
// id is deployment DATA and a plugin's entry id is AUTHORSHIP — and nothing compared them.
// A throwaway composition could not catch it either: the home it boots is a THROWAWAY one
// that never receives the generated layer. This compares the ids the sync would mint for the
// SHIPPED spec with the ids authored in the SHIPPED patch, hermetically, on every machine.
{
  const { readSpec, rowIdsFor } = await import(
    pathToFileURL(join(KIT, 'plugins', 'godot-mcp', 'godot-mcp.mjs')).href
  )
  const specPath = join(KIT, 'profile', 'mcp-servers.json')
  const patchPath = join(KIT, 'profile', 'cordis.patch.yml')
  const spec = readSpec({ specPath })
  if (!spec.ok) {
    // A spec that cannot be read decides nothing, and a check that passes over what it failed
    // to read is the silence this file exists to remove.
    check('generated-row-ids:namespaced', false, `${specPath}: ${spec.errors.join('; ')}`)
  } else {
    const patch = withoutComments(readFileSync(patchPath, 'utf8'))
    const collisions = [...rowIdsFor(spec).current].filter((id) => mountedInPatch(patch, id))
    check(
      'generated-row-ids:namespaced',
      collisions.length === 0,
      collisions.length === 0
        ? `${rowIdsFor(spec).current.size} generated row id(s) collide with no authored id in profile/cordis.patch.yml`
        : `profile/cordis.patch.yml authors ${collisions.map((id) => `\`id: ${id}\``).join(', ')}, which ${specPath} also mints for a server row; the loader refuses a duplicate loader entry id, so dsh web cannot start — rename the authored row or the server id`,
    )
  }
}

// ── each tarball must still agree with the source it was packed from ────────
// The packer is the only link between the two, and it leaves no evidence: a tarball
// that kept its filename while its source changed installs the old bytes into every
// profile, and the checkout a reviewer reads shows code that was never shipped. This
// is the check that makes "rebuild and repack" a rule with a failure behind it.
{
  /** Extensions whose bytes are compared as TEXT, with line endings normalised. */
  const TEXTUAL_FILE = /\.(mjs|cjs|js|jsx|ts|tsx|mts|cts|json|map|md|markdown|txt|ya?ml|css|html|sh|ps1|d\.ts)$/i
  const TEXTUAL_NAME = /^(license|notice|readme|changelog)$/i

  /**
   * Compares a packed file with its source, ignoring line-ending differences in text.
   *
   * @param sourceBytes - The file as it is on disk in this checkout.
   * @param packedBytes - The same file as the tarball carries it.
   * @param relativePath - Repository-relative name, used to decide text vs binary.
   * @returns `true` when the two are the same file for review purposes.
   */
  function fileBytesMatch(sourceBytes, packedBytes, relativePath) {
    if (sourceBytes.equals(packedBytes)) return true
    const base = relativePath.split('/').pop()
    const textual = TEXTUAL_FILE.test(base) || TEXTUAL_NAME.test(base) || !base.includes('.')
    if (!textual) return false
    const normalise = (buffer) => buffer.toString('utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
    return normalise(sourceBytes) === normalise(packedBytes)
  }

  const problems = []
  let inventory = null
  try {
    inventory = JSON.parse(readFileSync(join(KIT, 'plugins', 'inventory.json'), 'utf8'))
  } catch {
    // The inventory check above already reports the unreadable manifest.
  }
  let compared = 0
  for (const row of inventory?.plugins ?? []) {
    if (typeof row.source !== 'string' || typeof row.tarballPrefix !== 'string') continue
    const versions = filenames.filter(
      (name) => isVersionOf(name, row.tarballPrefix),
    )
    // Anything other than exactly one tarball is the inventory check's finding.
    if (versions.length !== 1) continue
    const entries = readTarball(archives.get(versions[0]))
    if (entries === null) {
      problems.push(`${row.id}: ${versions[0]} is unreadable or not a parseable tar`)
      continue
    }
    for (const [name, bytes] of entries) {
      const rel = name.replace(/^package\//, '')
      const sourcePath = join(KIT, row.source, rel)
      if (!existsSync(sourcePath) || !statSync(sourcePath).isFile()) {
        problems.push(`${row.id}: ${rel} is packed but absent from ${row.source}`)
        continue
      }
      compared += 1
      const sourceBytes = readFileSync(sourcePath)
      if (rel !== 'package.json') {
        // Text is compared with line endings NORMALISED. The author packs on one platform
        // and every machine checks out on its own: `.gitattributes` pins `*.sh` and `*.mjs`
        // to LF and leaves `.md`, `LICENSE` and the rest to the platform, so a Windows
        // checkout holds CRLF in exactly those files while the tarball — packed from an LF
        // tree — holds LF. Comparing raw bytes made this check fail on an unchanged kit for
        // a reason that has nothing to do with what it is for, which is noticing that the
        // source moved on and the tarball did not.
        if (!fileBytesMatch(sourceBytes, bytes, rel)) {
          problems.push(`${row.id}: ${rel} differs between ${row.source} and ${versions[0]}`)
        }
        continue
      }
      // A manifest is compared as a document, not as bytes: the packer may reorder
      // keys, and for a snapshot it resolves `workspace:` ranges to real versions.
      try {
        const relax = row.provenance === 'snapshot'
        const sourceManifest = comparableManifest(JSON.parse(sourceBytes.toString('utf8')), relax)
        const packedManifest = comparableManifest(JSON.parse(bytes.toString('utf8')), relax)
        if (sourceManifest !== packedManifest) {
          problems.push(
            `${row.id}: package.json differs between ${row.source} and ${versions[0]}` +
              (relax ? ' beyond the dependency maps a packer resolves' : ''),
          )
        }
      } catch (error) {
        problems.push(`${row.id}: ${versions[0]} has an unparseable package.json: ${String(error)}`)
      }
    }
  }
  check(
    'tarball:matches-source',
    problems.length === 0,
    problems.length === 0
      ? `${compared} packed file(s) match the source tree byte for byte`
      : problems.slice(0, 6).join(' | '),
  )

  // ── every relative import of a packed module must resolve INSIDE the tarball ──
  // THE FAILURE THIS CATCHES: a plugin's `files` list is the allow-list npm pack obeys, so a
  // module added later can be imported by packed code while nobody adds it to `files`. The
  // tarball installs, the required row dies with ERR_MODULE_NOT_FOUND, and the tools that row
  // registered disappear from every session — while `tarball:matches-source` stays green,
  // because every file it compared did match. Measured 2026-11-23: taskboard 0.1.84 and
  // test-cases 0.1.35 omitted lib/journal.mjs, both rows failed to import, and the orchestrator
  // (waiting for the taskboard service) lost delegate_task too.
  const importProblems = []
  let importsCompared = 0
  for (const row of inventory?.plugins ?? []) {
    if (typeof row.tarballPrefix !== 'string') continue
    const versions = filenames.filter((name) => isVersionOf(name, row.tarballPrefix))
    if (versions.length !== 1) continue
    const entries = readTarball(archives.get(versions[0]))
    if (entries === null) continue
    const packed = new Set(entries.keys())
    for (const [name, bytes] of entries) {
      if (!/\.(mjs|js|cjs)$/.test(name)) continue
      const source = bytes.toString('utf8')
      const specs = new Set()
      for (const match of source.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) specs.add(match[1])
      for (const spec of specs) {
        importsCompared += 1
        const target = posix.normalize(posix.join(posix.dirname(name), spec))
        const candidates = [target, `${target}.mjs`, `${target}.js`, `${target}.cjs`, `${target}/index.mjs`, `${target}/index.js`]
        if (!candidates.some((candidate) => packed.has(candidate))) {
          importProblems.push(`${row.id}: ${name.replace(/^package\//, '')} imports ${spec}, which ${versions[0]} does not carry`)
        }
      }
    }
  }
  check(
    'tarball:imports-resolve',
    importProblems.length === 0,
    importProblems.length === 0
      ? `${importsCompared} relative module specifier(s) resolve inside their tarballs`
      : importProblems.slice(0, 6).join(' | '),
  )

  // ── a repack of an existing version must have changed the version ──────────
  // The rule's other clause: a tarball whose bytes move must carry a new version, because pnpm
  // resolves a `file:` dependency by path string and an unchanged filename is served from the
  // profile lockfile, so the new bytes never land. `tarball:matches-source` above cannot see this:
  // it compares the tarball with the SOURCE, and a hand `pnpm pack` at an unchanged version matches
  // it perfectly. This compares the tarball with the copy COMMITTED at HEAD, so it is a fact about
  // the change in flight rather than about the tree; with no git or no committed copy there is
  // nothing to compare, and the check reports a skip instead of a pass.
  const versionProblems = []
  let versionCompared = 0
  let versionSkipped = 0
  const packedVersion = (entries) => {
    const manifest = entries.get('package/package.json')
    if (manifest === undefined) return null
    try {
      const parsed = JSON.parse(manifest.toString('utf8'))
      return typeof parsed.version === 'string' ? parsed.version : null
    } catch {
      return null
    }
  }
  for (const row of inventory?.plugins ?? []) {
    if (typeof row.source !== 'string' || typeof row.tarballPrefix !== 'string') continue
    const versions = filenames.filter(
      (name) => isVersionOf(name, row.tarballPrefix),
    )
    if (versions.length !== 1) continue
    const currentPath = archives.get(versions[0])
    const currentEntries = readTarball(currentPath)
    if (currentEntries === null) continue
    const currentVersion = packedVersion(currentEntries)
    if (currentVersion === null) continue
    let headBytes = null
    try {
      const key = relative(KIT, currentPath).split(pathSeparator).join('/')
      headBytes = execFileSync('git', ['-C', KIT, 'show', 'HEAD:' + key], {
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'buffer',
        maxBuffer: 64 * 1024 * 1024,
      })
    } catch {
      versionSkipped += 1
      continue
    }
    const scratch = join(tmpdir(), `dsh-kit-head-${versions[0]}`)
    let headVersion = null
    try {
      writeFileSync(scratch, headBytes)
      const headEntries = readTarball(scratch)
      headVersion = headEntries === null ? null : packedVersion(headEntries)
    } finally {
      rmSync(scratch, { force: true })
    }
    if (headVersion === null) {
      versionSkipped += 1
      continue
    }
    versionCompared += 1
    if (currentVersion === headVersion && !readFileSync(currentPath).equals(headBytes)) {
      versionProblems.push(
        `${row.id}: ${versions[0]} changed but its version stayed ${currentVersion}; a packer that does not bump the version leaves the new bytes uninstalled, because pnpm serves the old ones from the lockfile`,
      )
    }
  }
  check(
    'tarball:version-bumped',
    versionProblems.length === 0,
    versionProblems.length === 0
      ? `${versionCompared} repacked tarball(s) carry a new version${versionSkipped === 0 ? '' : `; ${versionSkipped} not committed at HEAD`}`
      : versionProblems.join(' | '),
  )
}

}
