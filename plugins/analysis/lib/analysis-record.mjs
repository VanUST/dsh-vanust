import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'


/**
 * Lowercase hex sha256 of a file OR a directory tree, or null when it is absent.
 *
 * WHY A DIRECTORY IS A TREE. A case names a public component as a directory (CT-SURFACE), so a
 * drift check that read the path as a file got null and called every freshly measured run stale:
 * the close refused "measures bytes that changed before this close" for a run made seconds
 * earlier. The rule belongs to the case library (`test-cases/lib/schema.mjs` `fileHash`); this is
 * its copy and the algorithm is identical - each regular file's relative path and the sha256 of
 * its bytes in sorted order, an empty directory hashing as the empty tree, no timestamps and no
 * filesystem order.
 */
export function surfaceHashOf(cwd, path) {
  const full = resolve(cwd, path)
  try {
    if (statSync(full).isDirectory()) return directoryHashOf(full)
    return createHash('sha256').update(readFileSync(full)).digest('hex')
  } catch {
    return null
  }
}

/** sha256 of one directory: `relpath\\0filehash\\n` per file, sorted; subdirectories recurse. */
export function directoryHashOf(dir, prefix = '') {
  const hash = createHash('sha256')
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name)
    const rel = prefix === '' ? name : `${prefix}/${name}`
    let stat
    try { stat = statSync(full) } catch { continue }
    if (stat.isDirectory()) hash.update(`${rel}/\0${directoryHashOf(full, rel)}\n`)
    else if (stat.isFile()) hash.update(`${rel}\0${createHash('sha256').update(readFileSync(full)).digest('hex')}\n`)
  }
  return hash.digest('hex')
}

