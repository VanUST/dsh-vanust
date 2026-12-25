/*
PROOF: every B4 case drives the real board writers on a one-time copy of the product tree
Behavior: a test makes a throwaway copy of the taskboard and case-gate code (plus the C1
  reproducers) under mkdtemp, points the reproducer at that copy, and writes all board data in
  another mkdtemp workspace. The live `.dsh/` and `state/` of the running server are never read
  or written.
Fails when: the test writes into the live checkout, uses the live board, or cannot isolate the
  copy (no node_modules resolution, a path that still points at the checkout).
Production path: plugins/taskboard/taskboard.mjs (board write, export, lock, rows projection),
  plugins/taskboard/lib/store.mjs (journal) and plugins/test-cases/bin/cases.mjs (the case gate
  that reads the export), driven by reports/c1/repro-export-loss.mjs and
  reports/c1/repro-panel-projection.mjs.
*/

import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The checkout this test file belongs to; its working tree is the product under test. */
export function repoRoot() {
  return fileURLToPath(new URL('../..', import.meta.url))
}

/** The one product tree a scenario exercises, copied once into mkdtemp. */
export function kitCopy(t) {
  const root = repoRoot()
  const kit = mkdtempSync(join(tmpdir(), 'b4-kit-'))
  for (const dir of ['plugins/taskboard', 'plugins/test-cases', 'plugins/project-state', 'plugins/host-kit', 'reports/c1']) {
    cpSync(join(root, dir), join(kit, dir), { recursive: true })
  }
  symlinkSync(realpathSync(join(root, 'node_modules')), join(kit, 'node_modules'), 'dir')
  t.after(() => rmSync(kit, { recursive: true, force: true }))
  return kit
}

/** A throwaway board workspace; the scenario writes only here. */
export function boardWorkspace(t, prefix = 'b4-board-') {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

/** Run one C1 reproducer against a copied kit and a throwaway workspace. */
export function runRepro(kit, script, dir, args = []) {
  const result = spawnSync(process.execPath, [join(kit, 'reports', 'c1', script), '--kit', kit, '--dir', dir, ...args], {
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 8 * 1024 * 1024,
  })
  return { status: result.status, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}

/** The reproducers print one pretty JSON object, then their REPRODUCED verdict line. */
export function jsonOf(stdout) {
  const start = stdout.indexOf('{')
  const end = stdout.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error(`no JSON in the reproducer output:\n${stdout}`)
  return JSON.parse(stdout.slice(start, end + 1))
}

export const lockPath = (dir) => join(dir, '.dsh', 'taskboard.json.lock')

/** Sleep without a timer, so a poll loop cannot be starved by the event loop. */
export const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

/**
 * Reproduce the dead-owner lock state: run a real writer and SIGKILL it while its lock
 * directory exists, so the lock it held is left behind by a process that is now gone.
 *
 * The lock is held for microseconds around one board write, so the poll may miss it between
 * two writes; each attempt runs on a fresh workspace and the first attempt that leaves the
 * lock behind is the one the test measures.
 */
export async function killWriterHoldingLock(kit, dir, t) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    rmSync(dir, { recursive: true, force: true })
    mkdirSync(join(dir, '.dsh'), { recursive: true })
    const writer = spawn(process.execPath, [
      join(kit, 'reports', 'c1', 'flood-writer.mjs'),
      '--kit', kit, '--dir', dir, '--prefix', 'k', '--count', '400', '--bytes', '4000',
    ], { stdio: 'ignore' })
    const closed = new Promise((done) => writer.on('close', done))
    const deadline = Date.now() + 5000
    let sawLock = false
    while (Date.now() < deadline) {
      if (existsSync(lockPath(dir))) { sawLock = true; break }
      pause(1)
    }
    writer.kill('SIGKILL')
    await closed
    if (sawLock && existsSync(lockPath(dir))) return true
  }
  return false
}

/** One ordinary write through the plugin's default lock settings, timed. */
export function oneWrite(kit, dir) {
  const started = Date.now()
  const result = spawnSync(process.execPath, [join(kit, 'reports', 'c1', 'one-write.mjs'), '--kit', kit, '--dir', dir], {
    encoding: 'utf8',
    timeout: 60000,
  })
  return { status: result.status, elapsedMs: Date.now() - started, stdout: result.stdout ?? '', stderr: result.stderr ?? '' }
}
