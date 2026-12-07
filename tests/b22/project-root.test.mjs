/*
PROOF: the project root comes from three named sources, so a launch from elsewhere writes the project ledger.
Behavior: DSH_PROJECT_ROOT wins; otherwise the nearest ancestor with state/ + profile/; otherwise
  projectRoot in .dsh-kit-state.json; no source returns null (the caller says the journal is
  unavailable). A state service opened in a child directory records its start event in the project,
  and two project roots keep two separate journals.
Fails when: the ledger follows the launch directory, an invalid root is guessed, or two projects
  share one journal.
Production path: plugins/project-state/lib/core.mjs (resolveProjectRoot, createStateService) and
  plugins/state-feed/index.mjs (start event).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService, resolveProjectRoot } from '../../plugins/project-state/lib/core.mjs'
import { apply as applyState } from '../../plugins/project-state/index.mjs'
import { apply as applyFeed } from '../../plugins/state-feed/index.mjs'

function project() {
  const root = mkdtempSync(join(tmpdir(), 'b22-project-'))
  mkdirSync(join(root, 'state'), { recursive: true })
  mkdirSync(join(root, 'profile'), { recursive: true })
  mkdirSync(join(root, 'nested', 'deep'), { recursive: true })
  return root
}
const saved = process.env.DSH_PROJECT_ROOT
const setEnv = (value) => { if (value === undefined) delete process.env.DSH_PROJECT_ROOT; else process.env.DSH_PROJECT_ROOT = value }

test('an ancestor with state/ and profile/ is the root; an empty world has none', () => {
  const root = project()
  setEnv(undefined)
  assert.equal(resolveProjectRoot(join(root, 'nested', 'deep'), { env: {}, home: join(root, 'home') }), root)
  const empty = mkdtempSync(join(tmpdir(), 'b22-empty-'))
  assert.equal(resolveProjectRoot(join(empty, 'a', 'b'), { env: {}, home: join(empty, 'home') }), null)
  setEnv(saved)
})

test('DSH_PROJECT_ROOT wins over the directory', () => {
  const root = project()
  const other = project()
  assert.equal(resolveProjectRoot(other, { env: { DSH_PROJECT_ROOT: root }, home: other }), root)
  assert.equal(resolveProjectRoot(root, { env: { DSH_PROJECT_ROOT: join(other, 'missing') }, home: other }), null)
})

test('projectRoot in .dsh-kit-state.json is the third source', () => {
  const root = project()
  const home = mkdtempSync(join(tmpdir(), 'b22-home-'))
  writeFileSync(join(home, '.dsh-kit-state.json'), JSON.stringify({ projectRoot: root }) + '\n')
  const away = mkdtempSync(join(tmpdir(), 'b22-away-'))
  assert.equal(resolveProjectRoot(away, { env: {}, home }), root)
})

test('a child directory writes the start event into the project journal, and two roots stay apart', async () => {
  const rootA = project()
  const rootB = project()
  setEnv(undefined)
  const child = join(rootA, 'nested', 'deep')
  const resolved = resolveProjectRoot(child, { env: {}, home: join(rootA, 'home') })
  const a = createStateService({ cwd: resolved, home: join(rootA, 'home') })
  const started = await a.recordStart({ profileHash: 'a'.repeat(64), pluginsSource: 'launcher', plugins: { p: '1' } })
  assert.equal(started.ok, true, JSON.stringify(started))
  assert.equal(existsSync(join(rootA, 'state', 'events.jsonl')), true)
  assert.equal(existsSync(join(child, 'state', 'events.jsonl')), false)

  const b = createStateService({ cwd: rootB, home: join(rootB, 'home') })
  await b.recordStart({})
  assert.equal(existsSync(join(rootB, 'state', 'events.jsonl')), true)
  assert.notEqual(join(rootA, 'state', 'events.jsonl'), join(rootB, 'state', 'events.jsonl'))
  setEnv(saved)
})

test('state-feed uses the published projectRoot and writes the start event into the project', async () => {
  const root = project()
  const child = join(root, 'nested', 'deep')
  const home = mkdtempSync(join(tmpdir(), 'b22-feed-home-'))
  const previous = { home: process.env.DSH_HOME, cwd: process.env.DSH_LAUNCH_CWD, surface: process.env.DSH_LAUNCH_SURFACE, project: process.env.DSH_PROJECT_ROOT }
  process.env.DSH_HOME = home
  process.env.DSH_LAUNCH_CWD = child
  process.env.DSH_LAUNCH_SURFACE = 'web'
  delete process.env.DSH_PROJECT_ROOT
  try {
    const state = applyState({ logger: { warn() {} }, provide: () => {}, effect: (fn) => fn() }, {})
    let ready = null
    const ctx = {
      logger: { warn() {}, info() {} },
      get(name) { return name === 'appReady' ? { onReady(fn) { ready = fn } } : name === 'ccProjectState' ? state : undefined },
      on() {},
    }
    applyFeed(ctx)
    assert.equal(typeof ready, 'function')
    ready()
    for (let attempt = 0; attempt < 60; attempt += 1) {
      if (existsSync(join(root, 'state', 'events.jsonl'))) break
      await new Promise((done) => setTimeout(done, 20))
    }
    assert.equal(existsSync(join(root, 'state', 'events.jsonl')), true, 'start event is in the project journal')
    assert.equal(existsSync(join(child, 'state', 'events.jsonl')), false, 'start event is not in the launch directory')
  } finally {
    if (previous.home === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = previous.home
    if (previous.cwd === undefined) delete process.env.DSH_LAUNCH_CWD; else process.env.DSH_LAUNCH_CWD = previous.cwd
    if (previous.surface === undefined) delete process.env.DSH_LAUNCH_SURFACE; else process.env.DSH_LAUNCH_SURFACE = previous.surface
    if (previous.project === undefined) delete process.env.DSH_PROJECT_ROOT; else process.env.DSH_PROJECT_ROOT = previous.project
  }
})

test('the launcher defaults to the live home ~/.dsh, not the old ~/.npm/dsh', () => {
  const home = mkdtempSync(join(tmpdir(), 'b22-launcher-home-'))
  const run = spawnSync('bash', ['-x', join(process.cwd(), 'scripts/dsh-wrapper.sh'), '--version'], {
    encoding: 'utf8',
    env: { HOME: home, PATH: process.env.PATH, DSH_KIT_BOOT: '0' },
  })
  assert.match(run.stderr, new RegExp('HOME_DIR=' + home.replace(/[.*+?^$()|[\]\\]/g, '\\$&') + '/\\.dsh'), run.stderr)
})

test('start.sh runs the installed launcher, not dsh from PATH', () => {
  const home = mkdtempSync(join(tmpdir(), 'b22-start-home-'))
  mkdirSync(join(home, 'profiles', 'web'), { recursive: true })
  writeFileSync(join(home, 'profiles', 'web', 'cordis.patch.yml'), 'plugins: []\n')
  const binDir = mkdtempSync(join(tmpdir(), 'b22-bin-'))
  const fake = join(binDir, 'dsh')
  const argsFile = join(binDir, 'args.txt')
  writeFileSync(fake, '#!/bin/sh\nprintf \'%s \' "$@" > "$ARGS_FILE"\n')
  chmodSync(fake, 0o755)
  const run = spawnSync('bash', [join(process.cwd(), 'start.sh')], {
    encoding: 'utf8',
    env: { ...process.env, DSH_HOME: home, DSH_BIN: fake, ARGS_FILE: argsFile, KIT_UPDATE: '0', SESSION_STORE: '0', OPEN: '0', PORT: '3999' },
  })
  assert.equal(run.status, 0, run.stderr)
  const args = readFileSync(argsFile, 'utf8').trim()
  assert.equal(args, 'web --no-open --port 3999')
})
