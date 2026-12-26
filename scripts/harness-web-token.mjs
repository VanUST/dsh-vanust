/**
 * PURPOSE
 *   Make the pinned web app leave its launch URL for the phone, so the phone can authenticate when the server started outside the kit launcher.
 * INPUTS
 *   --check   report patched/unpatched (exit 3 when unpatched)
 *   --apply   write the patch (idempotent)
 *   --json    one JSON object on stdout
 * OUTPUTS
 *   A patched web app that exposes the launch URL for the phone; exit 1 on failure.
 * KEYWORDS
 *   web token, phone, launch URL, panel, authentication
 *
 * WHY
 *   The panel token exists only in the server process. A server started outside the kit
 *   launcher leaves no URL, and a phone without its cookie gets "authentication required".
 *   The web app knows the URL when it prints it, so the kit patches that print to write
 *   (process.env.DSH_HOME || ~/.dsh)/web-url.txt as well. kit-update re-applies it after
 *   every harness upgrade; no token is logged.
 *
 *   harness-web-token.mjs -- make the pinned web app leave its launch URL for the phone.
 */
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const MARKER = '// dsh-kit: write the launch token URL for the phone'
const PATTERN = /^(\s*)if \(config\.printUrl\) console\.log\(.*\);$/m
const has = (argv, flag) => argv.includes(flag)
function candidates() {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const root = (spawnSync(npm, ['root', '-g'], { encoding: 'utf8', shell: process.platform === 'win32' }).stdout ?? '').trim()
  if (root === '') return []
  return [
    join(root, '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-web-app', 'lib', 'index.js'),
    join(root, '@deepseek-ai', 'dsh-web-app', 'lib', 'index.js'),
  ].filter((path) => existsSync(path))
}
function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}
function main(argv) {
  const apply = has(argv, '--apply')
  const target = candidates()[0]
  if (target === undefined) {
    process.stdout.write(JSON.stringify({ state: 'absent', detail: 'dsh-web-app/lib/index.js not found' }) + '\n')
    return 0
  }
  const text = readFileSync(target, 'utf8')
  if (text.includes(MARKER)) {
    process.stdout.write(JSON.stringify({ state: 'patched', path: target, sha256: sha256(target) }) + '\n')
    return 0
  }
  if (!PATTERN.test(text)) {
    process.stdout.write(JSON.stringify({ state: 'unpatched', path: target, detail: 'print line shape changed' }) + '\n')
    return 3
  }
  if (!apply) {
    process.stdout.write(JSON.stringify({ state: 'unpatched', path: target }) + '\n')
    return 3
  }
  const replacement = (indent) => [
    indent + 'if (config.printUrl) {',
    indent + '  console.log("dsh web: " + authenticatedUrl);',
    indent + '  ' + MARKER,
    indent + '  try {',
    indent + '    const fs = process.getBuiltinModule("node:fs");',
    indent + '    const os = process.getBuiltinModule("node:os");',
    indent + '    const path = process.getBuiltinModule("node:path");',
    indent + '    const home = process.env.DSH_HOME || path.join(os.homedir(), ".dsh");',
    indent + '    fs.writeFileSync(path.join(home, "web-url.txt"), authenticatedUrl);',
    indent + '  } catch {}',
    indent + '}',
  ].join('\n')
  writeFileSync(target, text.replace(PATTERN, (_match, indent) => replacement(indent)))
  process.stdout.write(JSON.stringify({ state: 'patched', path: target, sha256: sha256(target) }) + '\n')
  return 0
}
process.exitCode = main(process.argv.slice(2))
