/*
PROOF: --apply and install.sh write the launcher copy from the kit wrapper
Behavior: kit-update --install-launcher writes <home>/bin/dsh from the kit's
  scripts/dsh-wrapper.sh with @KIT_DIR@ baked in and mode 755, replacing a stale copy; the same
  function is called by --apply, so a convergence cannot leave an old launcher that lacks
  DSH_LOADED_PLUGINS. install.sh calls this command instead of its own sed copy.
Fails when: the installed copy keeps the placeholder, is not executable, is not overwritten by a
  second install, or the kit's launcher source is not the installed content.
Production path: scripts/kit-update.mjs (installLauncher, --install-launcher, --apply) and
  install.sh (step 7 calls --install-launcher).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installLauncher } from '../../scripts/kit-update.mjs'

const KIT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

function temp(t, prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('the launcher copy is written from the kit source, executable and replaceable', (t) => {
  const home = temp(t, 'b2-launcher-home-')
  const source = readFileSync(join(KIT, 'scripts', 'dsh-wrapper.sh'), 'utf8')
  const installed = installLauncher(home, KIT)
  assert.equal(installed, join(home, 'bin', 'dsh'))
  const text = readFileSync(installed, 'utf8')
  assert.equal(text.includes('@KIT_DIR@'), false, 'the installed copy kept the placeholder')
  assert.equal(text, source.replaceAll('@KIT_DIR@', KIT), 'the copy is not the kit wrapper')
  assert.match(text, /DSH_LOADED_PLUGINS/, 'the installed launcher does not measure the composition')
  assert.equal(statSync(installed).mode & 0o111, 0o111, 'the installed launcher is not executable')

  // A stale copy is overwritten by the next install, not left beside the new one.
  writeFileSync(installed, 'old launcher\n')
  installLauncher(home, KIT)
  assert.equal(readFileSync(installed, 'utf8'), text, 'a second install did not replace the stale copy')
})

test('the CLI used by install.sh writes the same copy, and install.sh uses it', (t) => {
  const home = temp(t, 'b2-launcher-cli-')
  const printed = execFileSync(process.execPath, [join(KIT, 'scripts', 'kit-update.mjs'), '--install-launcher', '--home', home, '--kit', KIT], { encoding: 'utf8' }).trim()
  assert.equal(printed, join(home, 'bin', 'dsh'))
  assert.equal(readFileSync(printed, 'utf8'), readFileSync(join(KIT, 'scripts', 'dsh-wrapper.sh'), 'utf8').replaceAll('@KIT_DIR@', KIT))
  const installer = readFileSync(join(KIT, 'install.sh'), 'utf8')
  assert.match(installer, /--install-launcher/, 'install.sh does not call the shared copy step')
  assert.equal(/sed .*dsh-wrapper\.sh/.test(installer), false, 'install.sh still copies the wrapper with sed')
})
