/*
PROOF: the running server records what it actually loaded, and the projection reports drift
Behavior: a temporary workspace runs the real state core, the real state feed and the real
  installer state builder. At readiness the feed records one start event in state/events.jsonl
  with the launcher's profile hash, the launcher's plugin composition (DSH_LOADED_PLUGINS) and
  the UTC launch time; the projection compares that run with $DSH_HOME/.dsh-kit-state.json and
  writes drift {status, count, changes, unmeasured, running, installed} into
  state/views/index.json and a DRIFT line into snapshot.md. A matching installation is in-sync
  with count 0; a measured profile or plugin difference is behind with one count per difference
  (even when the other side is unmeasured); no measured change on an incomplete comparison, or
  absent or older data, is unknown with count null, never 0. An old {} without a source and a
  launch outside the wrapper are unmeasured, not zero plugins. A start event written by another
  process is not adopted as current. debt.* keys keep the B1 shape beside the new key.
Fails when: the event omits the launcher's composition or records {} as measured, a later
  install is counted as zero, a foreign start event becomes current, the index exposes count 0
  for unmeasured data, unmeasured is not named, or the snapshot does not name the drift.
Production path: plugins/state-feed/index.mjs (readiness collector), plugins/project-state/lib/
  core.mjs (recordStart, computeDrift), lib/views.mjs (index + snapshot), scripts/dsh-wrapper.sh
  (exported launch facts) and scripts/kit-update.mjs (--profile-hash, buildState).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { createStateService } from '../../plugins/project-state/lib/core.mjs'
import { composeL2, readState } from '../../plugins/state-feed/lib/feed.mjs'
import { apply as applyFeed, launchedSurface } from '../../plugins/state-feed/index.mjs'
import { buildState } from '../../scripts/kit-update.mjs'

const KIT = join(dirname(new URL(import.meta.url).pathname), '..', '..')
const sha = (value) => createHash('sha256').update(value).digest('hex')

function temp(t, prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function installed(t, home, { profileHash, pluginVersions, appliedAt = '2026-12-02T10:00:00.000Z' } = {}) {
  writeFileSync(join(home, '.dsh-kit-state.json'), `${JSON.stringify({
    unit: 'dsh-kit-state',
    version: 1,
    appliedAt,
    ...(profileHash === undefined ? {} : { profileHash }),
    ...(pluginVersions === undefined ? {} : { pluginVersions }),
  })}\n`)
}

const indexOf = (cwd) => JSON.parse(readFileSync(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
const snapshotOf = (cwd) => readFileSync(join(cwd, 'state', 'views', 'snapshot.md'), 'utf8')

function env(t, values) {
  const saved = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]))
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
}

async function waitForEvent(file) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const lines = readFileSync(file, 'utf8').split('\n').filter((line) => line !== '' && JSON.parse(line).kind === 'start')
      if (lines.length > 0) return JSON.parse(lines[0])
    } catch {
      // the feed writes asynchronously; keep waiting
    }
    await new Promise((done) => setTimeout(done, 20))
  }
  throw new Error('no start event was written')
}

test('AC-1: readiness records one start event with the loaded profile hash, plugin versions and UTC time', async (t) => {
  const home = temp(t, 'b2-home-')
  const cwd = temp(t, 'b2-ws-')
  // The start event now resolves the ledger from the project root (ARCH-LOCATION-1), so the
  // fixture names the two project signs; only the fixture changes, the assertion does not.
  mkdirSync(join(cwd, 'profile'), { recursive: true })
  const profileHash = sha('profile-at-launch')
  installed(t, home, { profileHash, pluginVersions: { '@cc/a': '1.0.0', '@cc/b': '2.0.0' } })
  env(t, {
    DSH_LOADED_PROFILE_HASH: profileHash,
    DSH_LOADED_PLUGINS: JSON.stringify({ '@cc/a': '1.0.0', '@cc/b': '2.0.0' }),
    DSH_LAUNCH_CWD: cwd,
    DSH_LAUNCH_STARTED_AT: '2026-12-02T10:00:00.000Z',
  })

  const state = createStateService({ cwd, home })
  await state.ready
  const ready = []
  const ctx = {
    logger: { warn() {}, info() {} },
    on() {},
    get(name) {
      if (name === 'appReady') return { onReady(listener) { ready.push(listener); return () => {} } }
      // THE PRODUCT'S SHAPE, not the command the owner typed: the harness consumed `web`
      // into `--profile web` before the profile composed (D1 VERIFY), so the app sees only
      // the flags. The surface must come from the booted profile/argv, never from this.
      if (name === 'profileContext') return { name: 'web' }
      if (name === 'cmdlineArgs') return { get: () => ['--port', '3080'] }
      if (name === 'ccProjectState') return { open: () => state }
      // THE PROCESS NEVER ASKS THE LOADER: at application readiness it does not expose the
      // composition (three live attempts). A fake loader here would test a path the product
      // does not take; the launcher's env is the only measured input.
      return undefined
    },
  }
  applyFeed(ctx, {})
  assert.equal(ready.length, 1, 'the feed registers exactly one readiness listener')
  ready[0]()
  const event = await waitForEvent(join(cwd, 'state', 'events.jsonl'))
  assert.equal(event.op, 'start')
  assert.equal(event.kind, 'start')
  assert.match(String(event.id), /^[0-9a-f]{24}$/)
  assert.equal(event.profileHash, profileHash, 'the launcher hash, not a disk hash')
  assert.deepEqual(event.plugins, { '@cc/a': '1.0.0', '@cc/b': '2.0.0' }, 'the launcher-measured composition, with versions')
  assert.equal(event.pluginsSource, 'launcher', 'the event names who measured the composition')
  assert.equal(event.startedAt, '2026-12-02T10:00:00.000Z')
  assert.equal(event.pid, process.pid)
  assert.equal(typeof event.host, 'string')

  const index = indexOf(cwd)
  assert.equal(index.drift.status, 'in-sync')
  assert.equal(index.drift.count, 0)
  assert.equal(index.drift.running.runId, event.id)

  // ANOTHER PROCESS'S START IS NOT THIS RUN. The projection keeps the run it wrote.
  writeFileSync(join(cwd, 'state', 'events.jsonl'), `${JSON.stringify({
    seq: 999,
    at: '2026-12-02T11:00:00.000Z',
    op: 'start',
    kind: 'start',
    id: 'foreign-run',
    profileHash: sha('another-profile'),
    plugins: { '@cc/a': '9.9.9' },
    startedAt: '2026-12-02T11:00:00.000Z',
    pid: 1,
    host: 'another-machine',
  })}\n`, { flag: 'a' })
  await state.regenerateViews()
  const after = indexOf(cwd)
  assert.equal(after.drift.running.runId, event.id, 'the foreign start did not become current')
  assert.equal(after.drift.status, 'in-sync')
})


test('an old empty composition is unknown, and a measured profile change is still behind', async (t) => {
  const home = temp(t, 'b2-home-')
  const cwd = temp(t, 'b2-ws-')
  const runningHash = sha('old-profile')
  installed(t, home, { profileHash: runningHash, pluginVersions: { '@cc/a': '1.0.0' } })
  const state = createStateService({ cwd, home })
  await state.ready

  // THE EVENT WRITTEN BEFORE ARCH-DRIFT-2: {} and no pluginsSource. It must read as null, not
  // as "zero plugins", which is what counted 29 phantom changes on the live tree.
  await state.recordStart({ profileHash: runningHash, plugins: {}, startedAt: '2026-12-02T10:00:00.000Z' })
  const events = readFileSync(join(cwd, 'state', 'events.jsonl'), 'utf8').trim().split('\n').map((line) => JSON.parse(line)).filter((event) => event.kind === 'start')
  assert.equal(events.at(-1).plugins, null, 'an empty map without a source is not a measurement')
  assert.equal(events.at(-1).pluginsSource, null)
  let index = indexOf(cwd)
  assert.equal(index.drift.status, 'unknown', 'an unmeasured composition is unknown, not in-sync')
  assert.equal(index.drift.count, null, 'unknown carries null, never 0')
  assert.deepEqual(index.drift.unmeasured, ['plugins'])
  assert.equal(index.drift.running.pluginsSource, null)

  // A MEASURED CHANGE WINS over the incomplete comparison: the profile hash moved, and that
  // one change is real even though the composition could not be compared.
  installed(t, home, { profileHash: sha('newer-profile'), pluginVersions: { '@cc/a': '1.0.0' } })
  await state.regenerateViews()
  index = indexOf(cwd)
  assert.equal(index.drift.status, 'behind', 'one measured change is behind even with plugins unmeasured')
  assert.equal(index.drift.count, 1)
  assert.deepEqual(index.drift.unmeasured, ['plugins'])

  // A LAUNCH OUTSIDE THE WRAPPER HAS NEITHER FACT: both are unmeasured and the answer is unknown.
  await state.recordStart({ startedAt: '2026-12-02T10:05:00.000Z' })
  index = indexOf(cwd)
  assert.equal(index.drift.status, 'unknown', 'a launch without the launcher facts is unknown')
  assert.equal(index.drift.count, null)
  assert.deepEqual(index.drift.unmeasured, ['plugins', 'profile'])
})

test('the surface is read where the harness cannot rewrite it', () => {
  // The app's cmdline args lost `web`; the booted profile still carries it.
  assert.equal(launchedSurface({ get: (name) => (name === 'profileContext' ? { name: 'web' } : undefined) }), 'web')
  assert.equal(launchedSurface({ get: (name) => (name === 'profileContext' ? { name: 'desktop' } : undefined) }), 'desktop')
  // Without a profile context, this test process's argv has no `web` positional: the
  // fallback must not invent a web surface from flags or a test path.
  assert.notEqual(launchedSurface({ get: () => undefined }), 'web')
})

test('AC-2: matching is in-sync 0, every profile/plugin difference is one count, no data is unknown null', async (t) => {
  const home = temp(t, 'b2-home-')
  const cwd = temp(t, 'b2-ws-')
  const runningHash = sha('running-profile')
  installed(t, home, { profileHash: runningHash, pluginVersions: { '@cc/a': '1.0.0' } })
  const debtSource = async () => ({ ok: true, count: 7, threshold: 10, items: [{ initiative: 'x', requirementId: 'R1', text: 'debt', createdAt: '2026-01-01T00:00:00.000Z' }], lastTracedClosure: null })
  const state = createStateService({ cwd, home, debtSource })
  await state.ready
  await state.recordStart({ profileHash: runningHash, plugins: { '@cc/a': '1.0.0' }, pluginsSource: 'launcher', startedAt: '2026-12-02T10:00:00.000Z' })

  let index = indexOf(cwd)
  assert.equal(index.drift.status, 'in-sync')
  assert.equal(index.drift.count, 0)
  assert.deepEqual(index.drift.unmeasured, [], 'both sides measured, nothing unmeasured')
  // The debt projection now carries the CT-DEBT fields (status, tier, expiresAt, nextExpiry);
  // the analysis service above supplies only the old subset, so the defaults travel empty and
  // nextExpiry is null. Drift adds nothing to this object: the numbers and items are B1's.
  assert.deepEqual(index.debt, { count: 7, threshold: 10, nextExpiry: null, items: [{ initiative: 'x', requirementId: 'R1', text: 'debt', createdAt: '2026-01-01T00:00:00.000Z', status: '', tier: '' }] }, 'B1 debt data is unchanged next to drift')

  installed(t, home, { profileHash: runningHash, pluginVersions: { '@cc/a': '1.1.0' } })
  await state.regenerateViews()
  index = indexOf(cwd)
  assert.equal(index.drift.status, 'behind')
  assert.equal(index.drift.count, 1, 'one changed plugin is one count')
  assert.deepEqual(index.drift.changes, [{ kind: 'plugin', name: '@cc/a', change: 'changed', installed: '1.1.0', running: '1.0.0' }])

  installed(t, home, { profileHash: sha('installed-profile'), pluginVersions: { '@cc/a': '1.1.0', '@cc/b': '2.0.0' } })
  await state.regenerateViews()
  index = indexOf(cwd)
  assert.equal(index.drift.status, 'behind')
  assert.equal(index.drift.count, 3, 'profile + changed plugin + added plugin')
  assert.deepEqual(index.drift.changes.map((change) => change.kind === 'plugin' ? `plugin:${change.name}:${change.change}` : 'profile'), ['profile', 'plugin:@cc/a:changed', 'plugin:@cc/b:added'])

  installed(t, home, { profileHash: runningHash, pluginVersions: {} })
  await state.regenerateViews()
  assert.deepEqual(indexOf(cwd).drift.changes.map((change) => `${change.kind}:${change.name}:${change.change}`), ['plugin:@cc/a:removed'])

  rmSync(join(home, '.dsh-kit-state.json'))
  await state.regenerateViews()
  index = indexOf(cwd)
  assert.equal(index.drift.status, 'unknown', 'no install record is unknown, not zero')
  assert.equal(index.drift.count, null, 'unknown carries null, not 0')
  assert.deepEqual(index.drift.unmeasured, ['plugins', 'profile'], 'both sides are named as unmeasured')
  assert.deepEqual(index.drift.changes, [])

  installed(t, home, { appliedAt: '2026-12-01T00:00:00.000Z' })
  await state.regenerateViews()
  index = indexOf(cwd)
  assert.equal(index.drift.status, 'unknown', 'an installer record without the comparable fields is unknown')
  assert.equal(index.drift.count, null)
  assert.deepEqual(index.drift.unmeasured, ['plugins', 'profile'])

  assert.equal(index.schemaVersion, 1)
  for (const key of ['reqs', 'tasks', 'tests', 'decisions']) assert.ok(Array.isArray(index[key]), `index.${key} is an array`)
})

test('AC-3: the snapshot the feed reads names the drift, and its hash moves only when the result moves', async (t) => {
  const home = temp(t, 'b2-home-')
  const cwd = temp(t, 'b2-ws-')
  const runningHash = sha('feed-profile')
  installed(t, home, { profileHash: runningHash, pluginVersions: { '@cc/a': '1.0.0' } })
  const state = createStateService({ cwd, home })
  await state.ready
  await state.recordStart({ profileHash: runningHash, plugins: { '@cc/a': '1.0.0' }, pluginsSource: 'launcher', startedAt: '2026-12-02T10:00:00.000Z' })

  const same = readState(cwd)
  assert.equal(same.ok, true)
  assert.equal(readState(cwd).hash, same.hash, 'unchanged input keeps the feed hash, so no second message')
  assert.match(snapshotOf(cwd), /^- DRIFT: in-sync \(0 changes\)$/m)

  installed(t, home, { profileHash: runningHash, pluginVersions: { '@cc/a': '2.0.0' } })
  await state.regenerateViews()
  const moved = readState(cwd)
  assert.notEqual(moved.hash, same.hash, 'a changed drift changes the hash the feed watches')
  assert.match(snapshotOf(cwd), /^- DRIFT: behind \(1 change\)$/m)
  const delta = composeL2(moved, same.hash)
  assert.match(delta, /- DRIFT: behind \(1 change\)/, 'the one delta names the drift result')
  assert.equal(indexOf(cwd).drift.status, 'behind')
})

test('the installer writes the same comparable profile hash and the installed plugin versions', (t) => {
  const home = temp(t, 'b2-kit-home-')
  const profileDir = join(home, 'profiles', 'web')
  mkdirSync(join(profileDir, 'node_modules', '@cc', 'a'), { recursive: true })
  mkdirSync(join(profileDir, 'node_modules', '@cc', 'lib'), { recursive: true })
  // A ROW MAKES A PLUGIN: @cc/a is mounted; @cc/lib is installed but has no loader row
  // (the live @cc/dsh-work-modes case); @cc/missing is declared but not installed.
  writeFileSync(join(profileDir, 'cordis.patch.yml'), "- id: a\n  name: '@cc/a'\n")
  writeFileSync(join(profileDir, 'package.json'), `${JSON.stringify({ name: 'web', dependencies: { '@cc/a': '1.0.0', '@cc/lib': '3.0.0', '@cc/missing': '2.0.0' } })}\n`)
  writeFileSync(join(profileDir, 'node_modules', '@cc', 'lib', 'package.json'), JSON.stringify({ name: '@cc/lib', version: '3.0.0' }) + '\n')
  writeFileSync(join(profileDir, 'pnpm-workspace.yaml'), 'packages:\n  - .\n')
  writeFileSync(join(home, 'mcp-servers.json'), '{}\n')
  writeFileSync(join(profileDir, 'node_modules', '@cc', 'a', 'package.json'), `${JSON.stringify({ name: '@cc/a', version: '1.0.0' })}\n`)

  const state = buildState({ items: { profile: [], rules: [], plugins: [] }, kit: '/kit', repo: { head: 'abc123' }, harness: '0.2.2', home, profile: 'web' })
  assert.match(state.profileHash, /^[0-9a-f]{64}$/)
  assert.deepEqual(state.pluginVersions, { '@cc/a': '1.0.0' }, 'an uninstalled dependency is not loaded, and an installed library with no loader row is not a plugin')

  const cli = JSON.parse(execFileSync(process.execPath, [join(KIT, 'scripts', 'kit-update.mjs'), '--profile-hash', '--json', '--home', home, '--profile', 'web'], { encoding: 'utf8' }))
  assert.equal(cli.profileHash, state.profileHash, 'the launcher and the installer measure one fingerprint')
  assert.deepEqual(cli.pluginVersions, state.pluginVersions)

  writeFileSync(join(profileDir, 'cordis.patch.yml'), 'plugins: [changed]\n')
  const changed = buildState({ items: { profile: [], rules: [], plugins: [] }, kit: '/kit', repo: { head: 'abc123' }, harness: '0.2.2', home, profile: 'web' })
  assert.notEqual(changed.profileHash, state.profileHash, 'a profile file change moves the fingerprint')
})
