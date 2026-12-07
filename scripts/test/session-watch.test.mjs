import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const KIT = dirname(dirname(dirname(fileURLToPath(import.meta.url))))
const BACKUP = join(KIT, 'scripts', 'session-backup.mjs')
const WATCH = join(KIT, 'scripts', 'session-watch.mjs')

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'dsh-watch-'))
  assert.ok(root.startsWith(tmpdir()), 'fixture root is in the OS temp directory')
  const home = join(root, 'home')
  const vault = join(root, 'vault')
  const dir = join(home, 'sessions', '--proj--', 'session-a')
  mkdirSync(dir, { recursive: true })
  const log = join(dir, 'session.v4.jsonl.zstd')
  writeFileSync(log, 'keep-me')
  const snap = spawnSync(process.execPath, [BACKUP, 'snapshot', '--home', home, '--backup', vault], { encoding: 'utf8' })
  assert.equal(snap.status, 0, snap.stderr)
  return { root, home, vault, log }
}

test('a deleted log is restored from the newest snapshot', () => {
  const f = fixture()
  try {
    assert.ok(f.log.startsWith(f.root))
    rmSync(f.log)
    const run = spawnSync(process.execPath, [WATCH, '--home', f.home, '--backup', f.vault, '--once', '--snapshot-every', '0'], { encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(readFileSync(f.log, 'utf8').trim(), 'keep-me')
  } finally {
    rmSync(f.root, { recursive: true, force: true })
  }
})

test('a live log is never overwritten by the watcher', () => {
  const f = fixture()
  try {
    writeFileSync(f.log, 'newer-live-content')
    const run = spawnSync(process.execPath, [WATCH, '--home', f.home, '--backup', f.vault, '--once', '--snapshot-every', '0'], { encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(readFileSync(f.log, 'utf8'), 'newer-live-content')
  } finally {
    rmSync(f.root, { recursive: true, force: true })
  }
})

test('the watcher does nothing when the live log is present', () => {
  const f = fixture()
  try {
    assert.ok(existsSync(f.log))
    const run = spawnSync(process.execPath, [WATCH, '--home', f.home, '--backup', f.vault, '--once', '--snapshot-every', '0'], { encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(readFileSync(f.log, 'utf8'), 'keep-me')
  } finally {
    rmSync(f.root, { recursive: true, force: true })
  }
})
