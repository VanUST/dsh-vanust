/*
PROOF: the project root comes from three named sources, so a launch from elsewhere writes the project ledger.
Behavior: explicit root, nearest project and recorded installation are tried in order.
  A child records its start in its project. Separate projects keep separate journals.
Fails when: the launch directory wins, an invalid root is guessed or projects share a journal.
Production path: scripts/ledger/project-state/lib/core.mjs (resolveProjectRoot, createStateService).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService, resolveProjectRoot } from '../../scripts/ledger/project-state/lib/core.mjs'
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

// Git Bash translates Windows HOME to a POSIX path. WSL cannot use Windows script paths.
const gitBash = join(process.env.ProgramFiles || '', 'Git', 'bin', 'bash.exe')
const bash = process.platform === 'win32' && existsSync(gitBash) ? gitBash : 'bash'
test('the launcher defaults to the live home ~/.dsh, not the old ~/.npm/dsh', () => {
  const home = mkdtempSync(join(tmpdir(), 'b22-launcher-home-'))
  const env = { HOME: home, PATH: process.env.PATH, DSH_KIT_BOOT: '0' }
  const shellHome = execFileSync(bash, ['-c', 'printf %s "$HOME"'], { encoding: 'utf8', env })
  const run = spawnSync(bash, ['-x', join(process.cwd(), 'scripts/dsh-wrapper.sh'), '--version'], {
    encoding: 'utf8', env,
  })
  assert.match(run.stderr, new RegExp('HOME_DIR=' + shellHome.replace(/[.*+?^$()|[\]\\]/g, '\\$&') + '/\\.dsh'), run.stderr)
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
  const run = spawnSync(bash, [join(process.cwd(), 'start.sh')], {
    encoding: 'utf8',
    env: { ...process.env, DSH_HOME: home, DSH_BIN: fake, ARGS_FILE: argsFile, KIT_UPDATE: '0', SESSION_STORE: '0', OPEN: '0', PORT: '3999' },
  })
  assert.equal(run.status, 0, run.stderr)
  const args = readFileSync(argsFile, 'utf8').trim()
  assert.equal(args, 'web --no-open --port 3999')
})
