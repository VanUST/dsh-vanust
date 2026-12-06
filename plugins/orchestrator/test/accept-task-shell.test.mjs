/*
PROOF: accept-task can carry the area-owner resolution when the installed board requires a preset
Behavior: --resolve-shell <reason> reads the row's product-shell violation, derives the owner from
  the violation paths (plugins/ -> backend), passes shellResolution to the board close, and the
  row reaches done; without the flag the same row is refused product_shell_violation.
Fails when: the flag is ignored, the wrong owner is derived, or the resolution does not reach
  board.close.
Production path: scripts/accept-task.mjs with the taskboard service (close, shellFilesForTask,
  shellAreaOwner).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deriveRoleTools } from '../role-tools.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const AT = '2026-01-05T00:00:00.000Z'

function workspace() {
  const dir = mkdtempSync(join(tmpdir(), 'accept-task-shell-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  mkdirSync(join(dir, 'plugins'), { recursive: true })
  writeFileSync(join(dir, 'plugins', 'x.mjs'), 'export const x = 1\n')
  const hash = createHash('sha256').update(readFileSync(join(dir, 'plugins', 'x.mjs'))).digest('hex')
  writeFileSync(join(dir, '.dsh', 'proof-guard-violations.json'), JSON.stringify([{ sessionId: 'sess-1', files: ['plugins/x.mjs'], hashes: { 'plugins/x.mjs': hash } }]))
  const row = { id: 'task-1', revision: 1, title: 'work', status: 'review', verification: 'proof', priority: 'normal', chatId: 'chat-1', parentSessionId: 'sess-1', result: { summary: 'done', evidence: ['proof'] }, caseIds: [], childSessionIds: [], createdAt: AT, updatedAt: AT }
  writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [row] }, null, 2) + '\n')
  return dir
}

// Windows refuses a directory symbolic link unless the process holds the symlink privilege
// (Administrator or Developer Mode): EPERM. A junction needs no privilege, and copying the
// directory needs even less, so the installed profile is built either way.
function linkDir(target, path) {
  try {
    symlinkSync(target, path, 'dir')
    return
  } catch (error) {
    if (!['EPERM', 'EACCES', 'ENOSYS', 'UNKNOWN'].includes(error.code)) throw error
  }
  try {
    symlinkSync(target, path, 'junction')
  } catch {
    cpSync(target, path, { recursive: true })
  }
}

function installedHome() {
  const home = mkdtempSync(join(tmpdir(), 'accept-task-home-'))
  const cc = join(home, 'profiles', 'web', 'node_modules', '@cc')
  mkdirSync(cc, { recursive: true })
  linkDir(join(ROOT, 'plugins', 'taskboard'), join(cc, 'dsh-taskboard'))
  linkDir(join(ROOT, 'plugins', 'analysis'), join(cc, 'dsh-analysis'))
  linkDir(join(ROOT, 'plugins', 'orchestrator'), join(cc, 'dsh-orchestrator'))
  return home
}

function run(args) {
  try {
    const stdout = execFileSync(process.execPath, [join(ROOT, 'scripts', 'accept-task.mjs'), ...args], { encoding: 'utf8' })
    return { code: 0, stdout, stderr: '' }
  } catch (error) {
    return { code: error.status ?? 1, stdout: String(error.stdout ?? ''), stderr: String(error.stderr ?? '') }
  }
}

test('the BACKEND role derives task_close and the profile allow list grants it', () => {
  const plan = deriveRoleTools('backend', { taskboard: 'yes' })
  assert.ok(plan.tools.includes('task_close'), JSON.stringify(plan))
  const profile = readFileSync(join(ROOT, 'profile', 'cordis.patch.yml'), 'utf8')
  const start = profile.indexOf('          backend:\n            allow:')
  assert.ok(start >= 0, 'the profile has no backend allow block')
  const block = profile.slice(start, profile.indexOf('          reviewer:', start))
  assert.match(block, /- task_close/, 'the BACKEND preset does not allow task_close')
})

test('accept-task --resolve-shell derives the area owner and closes the row', (t) => {
  const cwd = workspace()
  const home = installedHome()
  t.after(() => {
    for (const dir of [cwd, home]) rmSync(dir, { recursive: true, force: true })
  })
  const before = run(['--home', home, '--profile', 'web', '--cwd', cwd, '--id', 'task-1'])
  assert.notEqual(before.code, 0, 'without a resolution the shell gate must refuse')
  assert.match(before.stderr, /product_shell_violation/)

  const after = run(['--home', home, '--profile', 'web', '--cwd', cwd, '--id', 'task-1', '--resolve-shell', 'plugins/x.mjs is BACKEND product work, kept'])
  assert.equal(after.code, 0, after.stderr || after.stdout)
  const row = JSON.parse(readFileSync(join(cwd, '.dsh', 'taskboard.json'), 'utf8')).tasks[0]
  assert.equal(row.status, 'done')
  assert.equal(row.shellResolution.by, 'backend')
  assert.deepEqual(row.shellResolution.files, ['plugins/x.mjs'])
  assert.match(row.shellResolution.reason, /BACKEND product work/)
})
