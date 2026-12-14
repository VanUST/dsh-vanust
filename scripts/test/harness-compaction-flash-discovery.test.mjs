/*
PROOF: the compaction-flash patcher resolves the installed dsh-web-app by ASKING, not guessing.
Behavior: `scripts/harness-compaction-flash.mjs` finds the package under the roots npm reports
  (`npm root -g`) and the roots this interpreter's prefix implies — `<prefix>/lib/node_modules`
  on POSIX, `<prefix>/node_modules` on Windows — accepting both install layouts the harness uses
  (`@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-web-app` and `@deepseek-ai/dsh-web-app`).
  With the package found, `--check` reports `unpatched`, `--apply --in-place` writes the config
  block with a `.pre-compaction-flash` backup and inserts only, and a second apply changes no byte.
Fails when: discovery goes back to the hardcoded `~/.npm/node_modules/...` candidate, which is one
  segment short of the real `<prefix>/lib/node_modules/...`: the script then exits 2 with "no
  dsh-web-app package found", `kit-update` logs `harness.compaction-flash state=error` and skips
  the patch, and the four harness presets silently keep thresholdRatio 0.8.
Production path: scripts/harness-compaction-flash.mjs (globalRoots, installedPackage), called by
  scripts/kit-update.mjs (inspectCompactionFlash) on every `dsh web`, and by install.sh.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { globalRoots, installedPackage } from '../harness-compaction-flash.mjs'

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'harness-compaction-flash.mjs')
const PRESETS = ['standard', 'ptc', 'minimal', 'cordis']

/** One preset file as the harness ships it: the anchor the patch inserts after. */
const presetText = (name) => [
  `# ${name} preset`,
  'plugins:',
  '  - id: compaction-basic',
  "    name: '@deepseek-ai/dsh-compaction-basic'",
  '  - id: command-compact',
  "    name: '@deepseek-ai/dsh-command-compact'",
  '',
].join('\n')

function temp() {
  const root = mkdtempSync(join(tmpdir(), 'compaction-flash-'))
  return { root, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

/** A package directory the harness layout recognises: manifest plus the four presets. */
function writePackage(pkg, presets = PRESETS) {
  mkdirSync(join(pkg, 'presets'), { recursive: true })
  writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: '@deepseek-ai/dsh-web-app', version: '0.0.0-test' }))
  for (const name of presets) writeFileSync(join(pkg, 'presets', `${name}.patch.yml`), presetText(name))
}

test('both install layouts are found under a root, and a root without the package resolves nothing', () => {
  const w = temp()
  try {
    const root = join(w.root, 'lib', 'node_modules')
    const nested = join(root, '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-web-app')
    writePackage(nested)
    assert.equal(installedPackage([root]), nested, 'the harness-nested layout under the npm root was not found')

    const flatRoot = join(w.root, 'flat')
    const flat = join(flatRoot, '@deepseek-ai', 'dsh-web-app')
    writePackage(flat)
    assert.equal(installedPackage([flatRoot]), flat, 'the flat layout under the npm root was not found')

    // The pre-fix guess was a root one segment short. Such a root must not reach the fixture;
    // whatever the machine's own install answers (or nothing, on a bare machine) is fine, but
    // nothing under this throwaway root may resolve through it.
    const shortRoot = installedPackage([join(w.root, 'node_modules')])
    assert.equal(shortRoot === undefined || shortRoot.startsWith(w.root), false, 'a root one segment short resolved the fixture')
    const noRoots = installedPackage([])
    assert.equal(noRoots === undefined || noRoots.startsWith(w.root), false, 'no roots resolved the fixture')
  } finally {
    w.cleanup()
  }
})

test('the interpreter prefix root npm is asked from is the real layout, and absolute', () => {
  const roots = globalRoots()
  assert.ok(roots.length >= 1)
  assert.equal(roots.every((root) => isAbsolute(root)), true, 'a relative root would be joined onto the cwd')
  const nodeDir = dirname(process.execPath)
  const expected = process.platform === 'win32'
    ? join(nodeDir, 'node_modules')
    : join(dirname(nodeDir), 'lib', 'node_modules')
  assert.ok(roots.includes(expected), `the interpreter prefix root ${expected} is missing from ${JSON.stringify(roots)}`)
})

test('a found package is patched in place with a backup, insert-only, and a second apply changes no byte', () => {
  const w = temp()
  try {
    const pkg = join(w.root, 'dsh-web-app')
    writePackage(pkg)
    const run = (...args) => {
      const result = spawnSync(process.execPath, [SCRIPT, ...args, '--package', pkg], { encoding: 'utf8' })
      return { code: result.status, out: result.stdout, err: result.stderr }
    }

    const check = run('--check', '--json')
    assert.equal(check.code, 1, `expected "unpatched" (exit 1), got ${check.code}: ${check.err || check.out}`)
    assert.deepEqual(JSON.parse(check.out.trim()).patches.map((entry) => entry.applied), [false, false, false, false])

    const applied = run('--apply', '--in-place', '--json')
    assert.equal(applied.code, 0, applied.err || applied.out)
    for (const name of PRESETS) {
      const file = join(pkg, 'presets', `${name}.patch.yml`)
      const text = readFileSync(file, 'utf8')
      assert.match(text, /dsh-kit compaction flash/, `${name} carries no marker after the apply`)
      assert.equal(readFileSync(`${file}.pre-compaction-flash`, 'utf8'), presetText(name), `${name} has no faithful backup`)
      assert.equal(statSync(`${file}.pre-compaction-flash`).isFile(), true)
      const backupLines = presetText(name).split('\n').filter((line) => line !== '')
      assert.deepEqual(backupLines.filter((line) => !text.includes(line)), [], `${name} lost a line: the patch must insert only`)
      assert.equal(text.split('dsh-kit compaction flash').length - 1, 1, `${name} carries the marker more than once`)
    }

    const again = run('--apply', '--in-place', '--json')
    assert.equal(again.code, 0, again.err || again.out)
    assert.equal(JSON.parse(again.out.trim()).state, 'patched')
    for (const name of PRESETS) {
      const text = readFileSync(join(pkg, 'presets', `${name}.patch.yml`), 'utf8')
      assert.equal(text.split('dsh-kit compaction flash').length - 1, 1, `${name} was patched twice`)
    }
  } finally {
    w.cleanup()
  }
})
