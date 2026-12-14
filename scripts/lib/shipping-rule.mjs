/**
 * W2-T4: ONE SHIPPING RULE, STATED ONCE.
 *
 * A plugin ships exactly what its package.json `files` lists, as LITERAL paths:
 *   - the entry module named by `main` or `exports["."]`;
 *   - every module the entry reaches through a relative import (its closure);
 *   - the build outputs a bundled package declares (`dist/`, `client.js`, `client.frame.js`);
 *   - `README.md`. `package.json` is always in an npm archive and needs no entry.
 * A directory entry such as `lib` ships everything under it. Sources that only the build or
 * the tests read (`src/`, `client/`, `build-client.mjs`, a bundled package's `index.js`), plus
 * `test/`, `proof/` and `bench/`, stay in the tree. A glob in `files` is not a rule: npm's
 * expansion is not a list this check can compare with the disk. This module is the rule in
 * executable form; scripts/check-portability.mjs imports it instead of restating it.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'

/** The rule in one sentence, for a report or a refusal note. */
export const SHIPPING_RULE = 'files lists literal paths covering the entry, its relative import closure, the declared build outputs and README.md; sources and tests stay in the tree; package.json is always archived'

const covered = (files, relativePath) => files.some((entry) => {
  const base = entry.replace(/\/$/, '')
  return base === relativePath || relativePath.startsWith(base + '/')
})

const importsOf = (source) => {
  const specifiers = []
  for (const match of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) specifiers.push(match[1])
  for (const match of source.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) specifiers.push(match[1])
  for (const match of source.matchAll(/\bimport\s+['"]([^'"]+)['"]/g)) specifiers.push(match[1])
  return specifiers.filter((specifier) => specifier.startsWith('.'))
}

const resolveRelative = (from, specifier) => {
  const base = resolve(dirname(from), specifier)
  for (const candidate of [base, base + '.mjs', base + '.js', join(base, 'index.mjs'), join(base, 'index.js')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

/** The entry's import closure, as plugin-relative paths: every file the shipped entry needs. */
function closureOf(entryPath, dir) {
  const seen = new Set()
  const queue = [entryPath]
  while (queue.length > 0) {
    const file = queue.pop()
    const relativePath = relative(dir, file).split(sep).join('/')
    if (seen.has(relativePath)) continue
    seen.add(relativePath)
    let text
    try { text = readFileSync(file, 'utf8') } catch { continue }
    for (const specifier of importsOf(text)) {
      const next = resolveRelative(file, specifier)
      if (next !== null && next.startsWith(dir + sep)) {
        const nextRelative = relative(dir, next).split(sep).join('/')
        if (!seen.has(nextRelative)) queue.push(next)
      }
    }
  }
  return seen
}

/**
 * Every plugin's files list against the rule and the disk.
 *
 * @param kit - Kit root; the plugins live under `kit/plugins`.
 * @returns Problems naming the plugin, the file and what the rule says; empty when every list
 *   is literal, exists and covers its entry's closure.
 */
export function shippingProblems(kit) {
  const problems = []
  const root = join(kit, 'plugins')
  for (const name of readdirSync(root).sort()) {
    const dir = join(root, name)
    if (!statSync(dir).isDirectory()) continue
    const manifestPath = join(dir, 'package.json')
    if (!existsSync(manifestPath)) continue
    let manifest
    try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) } catch { problems.push(name + ': package.json is unreadable'); continue }
    const files = Array.isArray(manifest.files) ? manifest.files : []
    if (files.length === 0) { problems.push(name + ': package.json lists no files'); continue }
    for (const entry of files) {
      if (typeof entry !== 'string' || entry.trim() === '') { problems.push(name + ': files has a non-string entry'); continue }
      if (entry.includes('*')) { problems.push(name + ': files entry "' + entry + '" is a glob; the rule wants literal paths'); continue }
      if (!existsSync(join(dir, entry))) problems.push(name + ': files entry "' + entry + '" is not on disk')
    }
    const main = typeof manifest.main === 'string'
      ? manifest.main
      : (manifest.exports !== null && typeof manifest.exports === 'object' && typeof manifest.exports['.'] === 'string' ? manifest.exports['.'] : null)
    if (main === null) { problems.push(name + ': package.json names no entry (main or exports["."])'); continue }
    const entryPath = join(dir, main)
    if (!existsSync(entryPath)) { problems.push(name + ': entry "' + main + '" is not on disk'); continue }
    if (!covered(files, main.replace(/^\.\//, ''))) problems.push(name + ': entry "' + main + '" is not covered by files')
    for (const dependency of closureOf(entryPath, dir)) {
      if (!covered(files, dependency)) problems.push(name + ': entry import "' + dependency + '" is not covered by files')
    }
  }
  return problems
}
