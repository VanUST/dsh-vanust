/**
 * PURPOSE
 *   Kit inventory, drift inputs, profile file installation and launcher copy for kit-update.
 * INPUTS
 *   Kit root, harness home, profile name and the kit inventory entries.
 * OUTPUTS
 *   Installed launcher path, kit inventory, drift facts, installed file names and parsed JSON.
 * KEYWORDS
 *   kit-update, inventory, profile, launcher, drift
 */
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { installationArchives } from '../plugin-archives.mjs'
import { hashFile, log, run, warn } from './core.mjs'

/**
 * The versions of the plugins installed in this profile, by package name. Only a package
 * whose own manifest can be read counts: a declared dependency that was never installed is
 * not a loaded plugin, and the running side will not name it either.
 */
/**
 * The plugin versions the installation actually MOUNTS. A dependency is not a plugin: the
 * profile may keep a library that no loader row names (`@cc/dsh-work-modes` was one: the row
 * is deliberately absent), and counting it made every restart report one phantom removed
 * plugin after the running side started listing its loaded plugins honestly. A package is a
 * plugin when the profile's patch names it in a row; without a readable patch every installed
 * dependency is kept, because dropping them silently would be the worse answer.
 */
/**
 * Install the launcher copy into the machine's bin. The kit's scripts/dsh-wrapper.sh is the
 * source; the installed copy is a DERIVATIVE with @KIT_DIR@ baked in. Both install.sh (first
 * install) and --apply (every convergence) call this one function, so the copy cannot lag the
 * source: an apply that rewrites the profile but not the wrapper boots an old launcher that does
 * not export DSH_LOADED_PLUGINS, and drift stays unknown forever.
 *
 * Windows uses scripts/dsh-wrapper.ps1 and writes UTF-8 WITH a BOM (PowerShell 5.1 reads a
 * BOM-less file with the ANSI code page); POSIX uses dsh and mode 755.
 *
 * @returns {string|null} the installed path, or null when the kit has no wrapper.
 */
export function installLauncher(home, kit) {
  const windows = process.platform === 'win32'
  const source = join(kit, 'scripts', windows ? 'dsh-wrapper.ps1' : 'dsh-wrapper.sh')
  if (!existsSync(source)) return null
  const destination = join(home, 'bin', windows ? 'dsh.ps1' : 'dsh')
  mkdirSync(dirname(destination), { recursive: true })
  // The wrapper carries the kit's pnpm pin too (the profile is built by that major and
  // `dsh plugin ... add` must run the same one). Read it from install.ps1, the single owner
  // of both pins, so a converged launcher gets the same substitution the installer writes.
  const installScript = readFileSync(join(kit, 'install.ps1'), 'utf8')
  const pnpmPin = installScript.match(/PNPM_VERSION\s*=\s*'([^']+)'/)?.[1] ?? '@PNPM_VERSION@'
  const text = readFileSync(source, 'utf8')
    .replaceAll('@KIT_DIR@', kit)
    .replaceAll('@PNPM_VERSION@', pnpmPin)
  // REPLACE THE LAUNCHER ATOMICALLY. A boot is running this file while its own convergence
  // rewrites it; truncating the file under the executing shell makes bash read past the new
  // end or into shifted bytes ("unexpected EOF while looking for matching", measured
  // 2026-12-07). A temp file beside it plus rename keeps the running interpreter on the old
  // inode; the next launch reads the new one.
  const staged = destination + '.tmp-' + process.pid
  writeFileSync(staged, windows ? '\uFEFF' + text : text)
  if (!windows) chmodSync(staged, 0o755)
  try {
    renameSync(staged, destination)
  } catch {
    // Windows refuses a rename onto a running .ps1; there the in-place write is the fallback.
    writeFileSync(destination, windows ? '\uFEFF' + text : text)
    if (!windows) chmodSync(destination, 0o755)
    rmSync(staged, { force: true })
  }
  if (windows) {
    // cmd.exe cannot execute .ps1: without this shim a cmd user resolves the npm global
    // dsh.cmd and bypasses the kit entirely. The shim calls the kit wrapper beside it.
    writeFileSync(join(home, 'bin', 'dsh.cmd'), '@echo off\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0dsh.ps1" %*\r\n')
  }
  return destination
}

function installedPluginVersions(home, profile) {
  const profileDir = join(home, 'profiles', profile)
  const manifest = readJson(join(profileDir, 'package.json'))
  const dependencies = manifest !== null && typeof manifest.dependencies === 'object' && manifest.dependencies !== null ? manifest.dependencies : {}
  const mounted = rowNamesOf(join(profileDir, 'cordis.patch.yml'))
  const versions = {}
  for (const name of Object.keys(dependencies).sort()) {
    if (mounted !== null && mounted.size > 0 && !mounted.has(name)) continue
    const installed = readJson(join(profileDir, 'node_modules', name, 'package.json'))
    if (installed !== null && typeof installed.version === 'string' && installed.version.trim() !== '') versions[name] = installed.version.trim()
  }
  return versions
}

/** The `name:` values of the profile patch rows, or null when the patch cannot be read. */
function rowNamesOf(path) {
  try {
    const text = readFileSync(path, 'utf8')
    const names = new Set()
    for (const match of text.matchAll(/^\s*name:\s*['"]?([^'"\s]+)['"]?\s*$/gm)) names.add(match[1])
    return names
  } catch {
    return null
  }
}

/** Filenames (sorted) directly inside a directory, or [] when it is absent. */
function listFiles(dir, suffix) {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return []
  return readdirSync(dir)
    .filter((name) => (suffix ? name.endsWith(suffix) : true))
    .sort()
}

/**
 * Read the plugin package name out of a packed tarball by letting npm unpack
 * it to stdout and pulling the first manifest it prints. Returns null when the
 * tarball cannot be read, which downgrades that tarball to "install it and let
 * pnpm decide" instead of failing the run.
 */
function tarballPackageName(tgzPath) {
  const listing = run('tar', ['-xzOf', tgzPath, 'package/package.json'])
  if (!listing) return null
  try {
    return JSON.parse(listing).name ?? null
  } catch {
    return null
  }
}

/** Read one JSON file, returning null instead of throwing on any problem. */
function readJson(path) {
  if (!existsSync(path)) return null
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

/**
 * Inventory the kit: the canonical files this machine must project. Every entry
 * carries both a hash and the source path so the applier never has to re-derive
 * either.
 *
 * Each entry's `dst` is relative to the harness home, so an entry can land either
 * inside the profile directory (`profiles/<profile>/…`) or at the home root. The
 * MCP server spec deliberately lands at the home root: it is read by a plugin that
 * is mounted for every profile, and the row it produces is written to the home patch
 * layer, so projecting it into one profile's directory would make it invisible to
 * the others.
 *
 * `rules` is the procedure document for setup, update and verification
 * (`DEPLOYMENT.md`), installed at the harness home so a machine without the kit
 * checked out can still read it.
 */
function inventoryKit(kit, profile) {
  const items = {
    profile: [
      { id: 'cordis.patch.yml', src: join(kit, 'profile', 'cordis.patch.yml'), dst: join('profiles', profile, 'cordis.patch.yml') },
      { id: 'package.json', src: join(kit, 'profile', 'package.json'), dst: join('profiles', profile, 'package.json') },
      { id: 'pnpm-workspace.yaml', src: join(kit, 'profile', 'pnpm-workspace.yaml'), dst: join('profiles', profile, 'pnpm-workspace.yaml') },
      // The MCP server spec is projected to the HARNESS HOME, not into a profile: the
      // plugin that reads it is mounted for every profile, and the row it produces is
      // written to the home patch layer so one list serves them all. A spec that only
      // existed in the kit would be readable on the machine that has the kit checked out
      // and invisible everywhere else, which is the opposite of the point.
      { id: 'mcp-servers.json', src: join(kit, 'profile', 'mcp-servers.json'), dst: 'mcp-servers.json' },
    ].map((item) => ({ ...item, hash: hashFile(item.src) })),
    rules: ['DEPLOYMENT.md'].map((id) => ({
      id,
      src: join(kit, 'rules', id),
      dst: id,
      hash: hashFile(join(kit, 'rules', id)),
    })),
    plugins: [...installationArchives(kit)].map(([id, src]) => ({
      id, src, hash: hashFile(src), package: tarballPackageName(src),
    })),
  }
  return items
}


/**
 * Report what the kit repository itself has to say: the recorded commit, the
 * current one, and which kit files differ. Read-only diagnostics for the
 * operator; drift is always decided by hashes, never by git state.
 */
function describeRepository(kit, state) {
  const head = run('git', ['-C', kit, 'rev-parse', 'HEAD'])
  if (!head) return { git: false }
  const dirty = Boolean(run('git', ['-C', kit, 'status', '--porcelain']))
  const appliedHead = state?.appliedHead ?? null
  const changedSinceApplied = appliedHead && appliedHead !== head
    ? (run('git', ['-C', kit, 'diff', '--name-only', `${appliedHead}..${head}`]) ?? '').split('\n').filter(Boolean)
    : []
  return { git: true, head, dirty, appliedHead, changedSinceApplied }
}

// ── convergence ────────────────────────────────────────────────────────────

/**
 * The `minimumReleaseAgeExclude` rows of a workspace file, as written.
 *
 * pnpm 11 verifies the WHOLE lockfile against its supply-chain window before every add or
 * remove, so a version somebody installed with a one-shot approval must stay approved or
 * every later install on the machine is refused (ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION).
 * The approval is written into the profile's `pnpm-workspace.yaml` by whoever installed the
 * version - the dsh-mobile-plugin updater records itself AND its platform binaries there
 * (`recordReleaseAgeExclusion`, `optionalDepsToExclude`) - not by this kit.
 *
 * A row may be folded over several lines (pnpm rewrites a long `name@v || name@v2` rule that
 * way, the break often landing right after `||`), so the block is read by entry, not by line,
 * and every entry is returned on one line.
 */
function readReleaseAgeExclusions(file) {
  if (!existsSync(file)) return []
  const lines = readFileSync(file, 'utf8').split('\n')
  const at = lines.findIndex((line) => /^minimumReleaseAgeExclude\s*:/.test(line))
  if (at === -1) return []
  const inline = lines[at].replace(/^minimumReleaseAgeExclude\s*:/, '').trim()
  const unquote = (value) => value.trim().replace(/^['"]|['"]$/g, '')
  if (inline.startsWith('[')) {
    // Flow form: read it, never rewrite it - reformatting a file the kit does not own is the
    // more expensive mistake (same rule the plugin's own recorder follows).
    return inline.replace(/^\[|\]$/g, '').split(',').map(unquote).filter(Boolean)
  }
  const entries = []
  for (let i = at + 1; i < lines.length; i += 1) {
    const line = lines[i]
    if (line.trim() === '' || !/^\s/.test(line)) break
    if (line.trim().startsWith('#')) continue
    const item = line.match(/^\s*-\s*(.*)$/)
    if (item) entries.push(unquote(item[1]))
    else if (entries.length) entries[entries.length - 1] += ` ${line.trim()}`
  }
  return entries.filter(Boolean)
}

/**
 * Append rows to a workspace file's `minimumReleaseAgeExclude` block, on one line each.
 *
 * A flow-form block (`minimumReleaseAgeExclude: [a, b]`) is left as it is: appending to it
 * would mean rewriting the machine's file shape, and the kit's copy of the file is block form.
 */
function withReleaseAgeExclusions(text, rows) {
  if (rows.length === 0) return text
  const lines = text.split('\n')
  const at = lines.findIndex((line) => /^minimumReleaseAgeExclude\s*:/.test(line))
  if (at === -1) {
    return `${text.replace(/\s*$/, '')}\nminimumReleaseAgeExclude:\n${rows.map((row) => `  - ${row}`).join('\n')}\n`
  }
  const inline = lines[at].replace(/^minimumReleaseAgeExclude\s*:/, '').trim()
  if (inline !== '' && !inline.startsWith('#')) return text
  let end = at
  for (let i = at + 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '' || !/^\s/.test(lines[i])) break
    end = i
  }
  lines.splice(end + 1, 0, ...rows.map((row) => `  - ${row}`))
  return lines.join('\n')
}

/**
 * Copy the canonical profile files and global rules into DSH_HOME. Returns the
 * list of items written; a missing kit file is skipped and warned about rather
 * than aborting, so one damaged file cannot block the rest of the update.
 */
function installFiles({ items, home, profile }) {
  const written = []
  for (const item of [...items.profile, ...items.rules]) {
    if (!item.hash) { warn(`kit file missing, skipped: ${item.src}`); continue }
    // THE PROFILE MANIFEST BELONGS TO PNPM, NOT TO THE KIT. The kit's `profile/package.json`
    // declares no dependencies; copying it over the profile's own manifest erases the installed
    // plugin set, so the drift check that follows sees an empty profile and every apply widens to
    // all plugins. pnpm writes this file itself when it adds or removes a package.
    // item.dst is a host path: on Windows join() writes backslashes, so the separator must
    // accept both forms or the profile manifest is overwritten and the installed pins are lost.
    if (/(^|[\\/])package\.json$/.test(item.dst)) {
      log('files.manifest-kept', { path: item.dst, reason: 'pnpm owns the profile manifest' })
      continue
    }
    const dst = join(home, item.dst)
    mkdirSync(dirname(dst), { recursive: true })
    // THE SUPPLY-CHAIN APPROVALS IN THE WORKSPACE FILE ARE THE MACHINE'S, NOT THE KIT'S.
    // A plugin that installs itself inside pnpm's release-age window records that approval in
    // the profile's `pnpm-workspace.yaml`; the kit's copy names only the plugins the KIT installs.
    // Copying it over the machine's file erased those approvals, and the next convergence was
    // refused for a version the machine had already trusted - measured 2026-12-19: pnpm refused
    // the lockfile (dsh-mobile-tailcat-*@1.1.14), the plugin install fell back to wiping
    // node_modules and the profile re-downloaded its whole tree over the network.
    if (/(^|\/)pnpm-workspace\.yaml$/.test(item.dst)) {
      const kitRows = readReleaseAgeExclusions(item.src)
      const machineRows = readReleaseAgeExclusions(dst)
      const carried = machineRows.filter((row) => !kitRows.includes(row))
      writeFileSync(dst, withReleaseAgeExclusions(readFileSync(item.src, 'utf8'), carried))
      if (carried.length > 0) log('files.release-age-kept', { path: dst, entries: carried })
      written.push(item.id)
      continue
    }
    copyFileSync(item.src, dst)
    written.push(item.id)
  }
  return written
}

/**
 * The installed `agent-default-model` row, verbatim, or null.
 *
 * The row is a top-level patch entry: it starts at `- id: agent-default-model`
 * and ends before the next top-level `- ` entry. A boot-time convergence keeps
 * this row from the machine, so an automatic kit update can never change the
 * provider, the model or the reasoning effort - a cost decision, not a kit
 * artefact.
 */
function readPatchRowText(patchPath, id) {
  if (!existsSync(patchPath)) return null
  const lines = readFileSync(patchPath, 'utf8').split('\n')
  const start = lines.findIndex((line) => line === `- id: ${id}`)
  if (start === -1) return null
  let end = start + 1
  while (end < lines.length && !/^- /.test(lines[end])) end += 1
  while (end > start + 1 && lines[end - 1].trim() === '') end -= 1
  return lines.slice(start, end).join('\n')
}

function readModelConfigRow(patchPath) {
  return readPatchRowText(patchPath, 'agent-default-model')
}


export { installedPluginVersions, rowNamesOf, listFiles, tarballPackageName, readJson, inventoryKit, describeRepository, installFiles, readPatchRowText, readModelConfigRow }
