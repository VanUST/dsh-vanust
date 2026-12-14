/*
PROOF: a session log the harness home no longer holds is reported and comes back from a snapshot
Behavior: `scripts/session-backup.mjs snapshot` copies every `session.v<N>.jsonl[.zstd]` under
  <home>/sessions into a snapshot OUTSIDE the home, keeps one snapshot per distinct store state
  (hard-linking the logs that did not change), and prunes to --keep. `check` compares the live
  store with the newest snapshot and names every log the live home lacks, exiting 0 (a launch
  guard must not block the harness) unless --strict is given. `restore <stamp> --apply` copies
  back only the missing logs and never overwrites a log that exists.
Fails when: the chats that a replaced home lost cannot be named (the 2026-12-06 failure: three
  chats failed on ENOENT because the server's home did not contain their logs, and nothing on the
  machine could say which logs were missing or put them back), an unchanged store adds another
  snapshot every launch, an unchanged log is copied instead of shared, restore overwrites a live
  log, or pruning deletes the newest snapshot instead of the oldest.
Production path: scripts/session-backup.mjs, called by the launcher wrapper
  (scripts/dsh-wrapper.ps1: check then snapshot before the harness starts) and by hand as
  `node scripts/session-backup.mjs restore <stamp> --apply`.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SCRIPT = join(import.meta.dirname, '..', 'session-backup.mjs')
const BUCKET = '--C-demo--'

/** A throwaway harness home plus a throwaway backup root, both outside the kit. */
function world() {
  const root = mkdtempSync(join(tmpdir(), 'session-backup-'))
  const home = join(root, 'home')
  const backup = join(root, 'backup')
  mkdirSync(join(home, 'sessions'), { recursive: true })
  return {
    root,
    home,
    backup,
    sessionPath(id) {
      return join(home, 'sessions', BUCKET, 'session-' + id, 'session.v4.jsonl.zstd')
    },
    log(id, text) {
      const path = this.sessionPath(id)
      mkdirSync(join(path, '..'), { recursive: true })
      writeFileSync(path, text)
      return path
    },
    forget(id) {
      rmSync(join(home, 'sessions', BUCKET, 'session-' + id), { recursive: true, force: true })
    },
    run(...args) {
      const result = spawnSync(process.execPath, [SCRIPT, ...args, '--home', home, '--backup', backup], { encoding: 'utf8' })
      return { code: result.status, out: result.stdout, err: result.stderr }
    },
    cleanup() {
      rmSync(root, { recursive: true, force: true })
    },
  }
}

const snapshots = (backup) => (existsSync(backup) ? readdirSync(backup).sort() : [])
const inode = (path) => statSync(path).ino
const read = (path) => readFileSync(path, 'utf8')

test('a snapshot copies every log and an unchanged store adds none', () => {
  const w = world()
  try {
    w.log('aaaa', 'header-a')
    w.log('bbbb', 'header-b')

    const first = w.run('snapshot')
    assert.equal(first.code, 0, first.err)
    assert.equal(snapshots(w.backup).length, 1)
    const stamp = snapshots(w.backup)[0]
    const list = JSON.parse(readFileSync(join(w.backup, stamp, 'files.json'), 'utf8'))
    assert.deepEqual(list.files.map((f) => f.path.replace(/\\/g, '/')).sort(), [
      `${BUCKET}/session-aaaa/session.v4.jsonl.zstd`,
      `${BUCKET}/session-bbbb/session.v4.jsonl.zstd`,
    ])
    assert.equal(read(join(w.backup, stamp, BUCKET, 'session-aaaa', 'session.v4.jsonl.zstd')), 'header-a')

    const again = w.run('snapshot')
    assert.equal(again.code, 0, again.err)
    assert.equal(snapshots(w.backup).length, 1, 'an unchanged store must not add a snapshot')
    assert.match(again.out, /unchanged/)
  } finally {
    w.cleanup()
  }
})

test('an unchanged log is hard-linked into the next snapshot, a changed one is copied', () => {
  const w = world()
  try {
    w.log('aaaa', 'header-a')
    const drifting = w.log('bbbb', 'header-b')
    w.run('snapshot')
    const first = snapshots(w.backup)[0]

    writeFileSync(drifting, 'header-b plus a turn')
    const second = w.run('snapshot')
    assert.equal(second.code, 0, second.err)
    const stamps = snapshots(w.backup)
    assert.equal(stamps.length, 2)
    assert.equal(
      inode(join(w.backup, stamps[1], BUCKET, 'session-aaaa', 'session.v4.jsonl.zstd')),
      inode(join(w.backup, first, BUCKET, 'session-aaaa', 'session.v4.jsonl.zstd')),
      'the log that did not change is shared, not copied',
    )
    assert.notEqual(
      inode(join(w.backup, stamps[1], BUCKET, 'session-bbbb', 'session.v4.jsonl.zstd')),
      inode(join(w.backup, first, BUCKET, 'session-bbbb', 'session.v4.jsonl.zstd')),
      'the log that changed is its own file',
    )
  } finally {
    w.cleanup()
  }
})

test('a log rewritten with the same size and mtime is copied, never shared', () => {
  const w = world()
  try {
    const hidden = w.log('cccc', 'turn-one')
    const forcing = w.log('dddd', 'header-d')
    w.run('snapshot')
    const first = snapshots(w.backup)[0]
    const before = statSync(hidden)

    // One log grows so a new snapshot is taken at all; another is rewritten in a way that keeps
    // BOTH its size and its mtime — exactly the change size and mtime cannot see. Sharing that
    // inode would leave the new snapshot holding the OLD bytes, so it must be copied instead.
    writeFileSync(forcing, 'header-d plus a turn')
    writeFileSync(hidden, 'turn-two')
    utimesSync(hidden, before.atime, before.mtime)

    const second = w.run('snapshot')
    assert.equal(second.code, 0, second.err)
    const stamps = snapshots(w.backup)
    assert.equal(stamps.length, 2, 'the grown log did not force a snapshot')
    const shared = join(w.backup, stamps[1], BUCKET, 'session-cccc', 'session.v4.jsonl.zstd')
    assert.notEqual(inode(shared), inode(join(w.backup, first, BUCKET, 'session-cccc', 'session.v4.jsonl.zstd')), 'a rewritten log was shared with the old snapshot')
    assert.equal(read(shared), 'turn-two', 'the snapshot kept the bytes the log had before the rewrite')
  } finally {
    w.cleanup()
  }
})

test('check names every log the live home lost and --strict turns that into a failure', () => {
  const w = world()
  try {
    w.log('aaaa', 'header-a')
    w.log('bbbb', 'header-b')
    w.run('snapshot')
    w.forget('bbbb')

    const lenient = w.run('check')
    assert.equal(lenient.code, 0, 'a launch guard must not block the harness')
    assert.match(lenient.out, /WARNING/)
    assert.match(lenient.out, /session-bbbb/)
    assert.doesNotMatch(lenient.out, /session-aaaa/)
    assert.match(lenient.out, /restore .* --apply/)

    assert.equal(w.run('check', '--strict').code, 1)
  } finally {
    w.cleanup()
  }
})

test('restore brings back only the lost log and leaves a live one untouched', () => {
  const w = world()
  try {
    w.log('aaaa', 'header-a')
    w.log('bbbb', 'header-b')
    w.run('snapshot')
    const stamp = snapshots(w.backup)[0]

    w.forget('aaaa')
    w.forget('bbbb')
    w.log('bbbb', 'a turn written after the loss')

    const plan = w.run('restore', stamp)
    assert.equal(plan.code, 0, plan.err)
    assert.match(plan.out, /would add 1 log/)
    assert.equal(existsSync(w.sessionPath('aaaa')), false, 'a plan writes nothing')

    const applied = w.run('restore', stamp, '--apply')
    assert.equal(applied.code, 0, applied.err)
    assert.equal(read(w.sessionPath('aaaa')), 'header-a', 'the lost log is back')
    assert.equal(read(w.sessionPath('bbbb')), 'a turn written after the loss', 'the live log wins')
  } finally {
    w.cleanup()
  }
})

test('pruning keeps the newest snapshots, never the oldest', () => {
  const w = world()
  try {
    for (const id of ['aaaa', 'bbbb', 'cccc']) {
      w.log(id, 'header-' + id)
      w.run('snapshot', '--keep', '2')
      w.forget(id)
    }
    const kept = snapshots(w.backup)
    assert.equal(kept.length, 2)
    const lastId = JSON.parse(readFileSync(join(w.backup, kept[1], 'files.json'), 'utf8')).files[0].path
    assert.match(lastId, /session-cccc/, 'the newest state survives pruning')
  } finally {
    w.cleanup()
  }
})

test('an empty store writes no snapshot and says so', () => {
  const w = world()
  try {
    const result = w.run('snapshot')
    assert.equal(result.code, 0, result.err)
    assert.match(result.out, /empty/)
    assert.equal(snapshots(w.backup).length, 0)
  } finally {
    w.cleanup()
  }
})

test('restore-latest returns every missing log without a stamp', () => {
  const w = world()
  try {
    w.log('aaaa', 'one')
    w.log('bbbb', 'two')
    assert.equal(w.run('snapshot').code, 0)

    w.forget('aaaa')
    w.forget('bbbb')
    const restored = w.run('restore-latest')
    assert.equal(restored.code, 0, restored.err)
    assert.equal(read(w.sessionPath('aaaa')), 'one')
    assert.equal(read(w.sessionPath('bbbb')), 'two')

    const again = w.run('restore-latest')
    assert.equal(again.code, 0, again.err)
    assert.match(again.out, /every log/)

    writeFileSync(w.sessionPath('aaaa'), 'live-content')
    w.run('restore-latest')
    assert.equal(read(w.sessionPath('aaaa')), 'live-content')
  } finally {
    w.cleanup()
  }
})
