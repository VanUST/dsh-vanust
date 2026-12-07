/*
PROOF: a plain 'dsh web' installs the harness the kit pins before it boots
Behavior: the installed launcher asks kit-update --check (the only owner of the version
  comparison) and, when the plan names install-harness, runs the convergence WITHOUT
  --no-harness, so the pinned harness is installed before the harness is exec'd. A plan
  without install-harness keeps the fast path (--no-harness). A pin mismatch with no other
  drift converges too, before the exec. A live server with drift is still refused and no
  apply runs.
Fails when: a pin bump is applied with --no-harness, the launcher execs before the pin is
  installed, a clean-drift pin mismatch skips the convergence, or the refusal starts an apply.
Production path: scripts/dsh-wrapper.sh (the check's plan field, apply_kit, converge, the
  harness-pin block), installed into <home>/bin/dsh by kit-update --install-launcher.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { installLauncher } from '../../scripts/kit-update.mjs'

const KIT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

function temp(t, prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

// A kit whose only executable is a kit-update stand-in: it prints the scenario's check
// document, records every --apply invocation, and answers the launcher's other reads.
function fakeKit(root, scenario) {
  const kit = join(root, 'kit')
  mkdirSync(join(kit, 'scripts'), { recursive: true })
  writeFileSync(join(root, 'scenario.json'), JSON.stringify(scenario))
  const source = "import { appendFileSync, readFileSync } from 'node:fs';" +
    " const a = process.argv.slice(2);" +
    " if (a.includes('--check')) process.stdout.write(readFileSync(process.env.FAKE_KIT_SCENARIO, 'utf8'));" +
    " else if (a.includes('--apply')) appendFileSync(process.env.FAKE_KIT_APPLY_LOG, JSON.stringify(a) + String.fromCharCode(10));" +
    " else if (a.includes('--profile-hash')) process.stdout.write('{\"profileHash\":\"fake\",\"pluginVersions\":{}}');" +
    ' process.exit(0)'
  writeFileSync(join(kit, 'scripts', 'kit-update.mjs'), source)
  return kit
}

// A harness entry that records the boot and exits, so the launcher's exec is observable.
function fakeHarness(root) {
  const home = join(root, 'fakehome')
  const bin = join(home, '.npm', 'node', 'bin')
  mkdirSync(bin, { recursive: true })
  const node = process.execPath
  const entry = join(root, 'entry.mjs')
  writeFileSync(entry, "import { appendFileSync } from 'node:fs'" + String.fromCharCode(10) +
    "appendFileSync(process.env.FAKE_KIT_EXEC_LOG, JSON.stringify(process.argv.slice(2)) + String.fromCharCode(10))" + String.fromCharCode(10))
  // The launcher resolves the harness as readlink -f of the 'dsh' shim beside node, so the
  // fake shims are real symlinks, exactly like npm's: a shell script here would be exec'd
  // through node and fail to parse.
  symlinkSync(node, join(bin, 'node'))
  symlinkSync(entry, join(bin, 'dsh'))
  return home
}

function launch(t, scenario) {
  const root = temp(t, 'b2-pin-')
  const kit = fakeKit(root, scenario)
  const home = join(root, 'home')
  const fakehome = fakeHarness(root)
  const launcher = installLauncher(home, KIT)
  const applyLog = join(root, 'apply.log')
  const execLog = join(root, 'exec.log')
  const env = {
    ...process.env,
    HOME: fakehome,
    DSH_HOME: home,
    DSH_KIT_DIR: kit,
    FAKE_KIT_SCENARIO: join(root, 'scenario.json'),
    FAKE_KIT_APPLY_LOG: applyLog,
    FAKE_KIT_EXEC_LOG: execLog,
  }
  const run = spawnSync(launcher, ['web', '--port', '3911'], { env, encoding: 'utf8', timeout: 30000 })
  const lines = (file) => existsSync(file) ? readFileSync(file, 'utf8').split(String.fromCharCode(10)).filter(Boolean) : []
  return { run, applies: lines(applyLog).map((line) => JSON.parse(line)), execs: lines(execLog).map((line) => JSON.parse(line)) }
}

const drift = { reason: 'kit-changed', profileFiles: ['cordis.patch.yml'], plugins: [], rules: false, installedPlugins: [] }
const pin = [{ action: 'install-harness', items: ['@deepseek-ai/dsh@0.2.2-rc.5'], have: '0.2.2-rc.3' }]
const server = { running: false, port: 3911, pids: [] }

test('a harness pin bump converges the pin without --no-harness, then boots', (t) => {
  const { run, applies, execs } = launch(t, { drift, plan: pin, server })
  assert.equal(run.status, 0, run.stderr)
  assert.equal(applies.length, 1, 'expected exactly one convergence')
  assert.equal(applies[0].includes('--no-harness'), false, 'the pin bump was applied with --no-harness')
  assert.equal(applies[0].includes('--home'), true, 'the apply did not name the home')
  assert.deepEqual(execs, [['web', '--port', '3911']], 'the harness did not boot after the convergence')
})

test('a plan without install-harness keeps the fast path', (t) => {
  const { run, applies } = launch(t, { drift, plan: [{ action: 'write-profile-files' }], server })
  assert.equal(run.status, 0, run.stderr)
  assert.equal(applies.length, 1)
  assert.equal(applies[0].includes('--no-harness'), true, 'a profile-only drift skipped the fast path')
})

test('a clean kit with a pin mismatch still installs the pin before the exec', (t) => {
  const { run, applies, execs } = launch(t, { drift: null, plan: pin, server })
  assert.equal(run.status, 0, run.stderr)
  assert.equal(applies.length, 1, 'a clean-drift pin mismatch did not converge')
  assert.equal(applies[0].includes('--no-harness'), false)
  assert.equal(execs.length, 1, 'the harness did not boot')
})

test('a live server with drift is still refused and nothing is applied', (t) => {
  const { run, applies } = launch(t, { drift, plan: pin, server: { running: true, port: 3911, pids: [4242] } })
  assert.notEqual(run.status, 0, 'the launcher booted next to a live server')
  assert.match(run.stderr, /--restart/)
  assert.equal(applies.length, 0, 'a refused launch ran an apply')
})
