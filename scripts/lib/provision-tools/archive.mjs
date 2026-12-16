/**
 * PURPOSE
 *   Download, verify and unpack release binaries into the kit bin directory.
 * INPUTS
 *   Asset URLs, pinned or published checksums and destination names.
 * OUTPUTS
 *   Installed executable paths, or null when an install fails.
 * KEYWORDS
 *   release archive, tar.gz, zip, checksum, download, binary install
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { binDir, checksumFor, download, run, sha256, withRetry } from './core.mjs'

/** Extract a .tar.gz with the system tar, which ships on every target OS. */
function extractTarGz(archive, into) {
  mkdirSync(into, { recursive: true })
  return run(['tar', '-xzf', archive, '-C', into])
}

/**
 * Extract a .zip. Windows has no unzip binary, so PowerShell's Expand-Archive is
 * the one extractor guaranteed to be present there.
 */
function extractZip(archive, into) {
  mkdirSync(into, { recursive: true })
  if (process.platform === 'win32') {
    return run([
      'powershell.exe',
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `Expand-Archive -LiteralPath "${archive}" -DestinationPath "${into}" -Force`,
    ])
  }
  return run(['unzip', '-q', '-o', archive, '-d', into])
}

/**
 * Find one file by name under a freshly extracted directory.
 *
 * PURPOSE
 *   Release archives wrap their binary in a versioned directory whose name changes
 *   every release (`d2-v0.9.0/bin/d2`), so the installer must discover the file
 *   instead of assuming a path.
 * INPUTS
 *   root - directory to search (string).
 *   name - basename to match, case-insensitively, e.g. 'd2.exe' (string).
 * OUTPUTS
 *   Absolute path of the first match in depth-first order, or null when the
 *   archive does not contain it (a failed or renamed release).
 * KEYWORDS
 *   archive layout, find binary, release asset, recursive search
 */
function findInTree(root, name) {
  let entries
  try {
    entries = readdirSync(root, { withFileTypes: true })
  } catch {
    return null
  }
  for (const entry of entries) {
    const candidate = join(root, entry.name)
    if (entry.isDirectory()) {
      const nested = findInTree(candidate, name)
      if (nested !== null) return nested
    } else if (entry.name.toLowerCase() === name.toLowerCase()) {
      return candidate
    }
  }
  return null
}

/**
 * Download a release archive, extract it, and install the binary it carries onto PATH.
 *
 * PURPOSE
 *   Install a tool the release publishes as a binary rather than through a package
 *   manager, without a shell pipeline, an elevation prompt, or an `install.sh`.
 * INPUTS
 *   options.url    - archive URL (string).
 *   options.binary - basename inside the archive, e.g. 'rtk.exe' (string).
 *   options.target - name to install it as, e.g. 'rtk.exe' (string).
 *   options.kind   - 'tar.gz' (default) or 'zip' (string).
 * OUTPUTS
 *   The installed absolute path (string), or null when the download, the
 *   extraction, or the copy failed; the caller reports the manual command.
 * KEYWORDS
 *   release asset, tar.gz, zip, copy, PATH, user-local install
 */
export async function installArchiveBinary({ url, binary, target, kind = 'tar.gz', sha256: pinned = null, checksumUrl = null }) {
  const stem = `${target.replaceAll(/\W/gu, '-')}-${process.pid}`
  const archive = join(tmpdir(), kind === 'zip' ? `${stem}.zip` : `${stem}.tar.gz`)
  const into = join(tmpdir(), stem)
  try {
    await download(url, archive)
  } catch {
    return null
  }
  // A downloaded artifact is verified before it is unpacked. The digest is either pinned in
  // this file (the offline, strongest case) or read from the release's published checksum
  // file; with neither, the install refuses rather than running unchecked bytes.
  if (!(await verifyDownload(archive, url, pinned, checksumUrl))) return null
  const extracted = kind === 'zip' ? extractZip(archive, into) : extractTarGz(archive, into)
  if (!extracted) return null
  const found = findInTree(into, binary)
  if (found === null) return null
  const destination = join(binDir(), target)
  try {
    copyFileSync(found, destination)
  } catch {
    return null
  }
  return destination
}

/**
 * Verify one downloaded artifact before it is used.
 *
 * PURPOSE
 *   Put the checksum gate in one place so an archive and a bare release binary
 *   cannot diverge: a pinned digest is compared directly, and a published
 *   checksum file is fetched and parsed only when no digest is pinned.
 * INPUTS
 *   file         - downloaded artifact (absolute path).
 *   url          - artifact URL, whose basename names it in the checksum file.
 *   pinned       - known sha256 hex digest, or null.
 *   checksumUrl  - URL of the release's published checksum file, or null.
 * OUTPUTS
 *   true when the digest matches; false on a mismatch, an absent digest, or a
 *   checksum file that does not name the asset. Never throws.
 * KEYWORDS
 *   checksum, sha256, supply chain, release artifact
 */
async function verifyDownload(file, url, pinned, checksumUrl) {
  const expected = typeof pinned === 'string' && pinned !== ''
    ? pinned.toLowerCase()
    : checksumUrl === null
      ? null
      : await withRetry(async () => {
        const response = await fetch(checksumUrl, { signal: AbortSignal.timeout(60_000) })
        if (!response.ok) throw new Error(`HTTP ${response.status} for ${checksumUrl}`)
        const digest = checksumFor(await response.text(), basename(url))
        if (digest === null) throw new Error(`checksum file does not name ${basename(url)}`)
        return digest
      }).catch(() => null)
  return expected !== null && sha256(file) === expected
}

/**
 * Install a release that publishes the executable as a bare file (no archive).
 *
 * PURPOSE
 *   osv-scanner publishes `osv-scanner_linux_amd64` directly. Pouring it into the
 *   archive path would need a fake archive, so the raw case gets its own small
 *   function that still verifies before copying.
 * INPUTS
 *   url, target, sha256, checksumUrl - as in installArchiveBinary.
 * OUTPUTS
 *   Installed absolute path (string), or null.
 * KEYWORDS
 *   raw binary, osv-scanner, checksum, user-local install
 */
export async function installRawBinary({ url, target, sha256: pinned = null, checksumUrl = null }) {
  const temp = join(tmpdir(), `${target.replaceAll(/\W/gu, '-')}-${process.pid}`)
  try {
    await download(url, temp)
  } catch {
    return null
  }
  if (!(await verifyDownload(temp, url, pinned, checksumUrl))) return null
  const destination = join(binDir(), target)
  try {
    copyFileSync(temp, destination)
    if (process.platform !== 'win32') execFileSync('chmod', ['0755', destination])
  } catch {
    return null
  }
  return destination
}

