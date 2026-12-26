/*
PROOF: a destructive tool call aimed at the harness home is refused before the tool body runs
Behavior: the monotonic tools.guard() in plugins/orchestrator/destructive-guard.mjs returns a
  denial reason for a shell, run_code, write or edit call whose target is the harness home, its
  sessions/storages/credentials, the snapshot vault, or an ancestor of them; it leaves a call
  alone when the target is a literal path elsewhere (workspace build output, node_modules, the
  workspace .tmp or the OS temp directory).
Fails when: a call that removes or overwrites the home/credentials/registry/vault is allowed (the
  2026-12-06 failure: Remove-Item $home ran against the user profile because $home is the
  automatic $HOME), or an ordinary build-directory deletion is refused.
Production path: plugins/orchestrator/destructive-guard.mjs, registered by
  agent.ctx.tools.guard(destructiveToolDenial) in plugins/orchestrator/orchestrator.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { destructiveToolDenial, touchesProtected } from '../destructive-guard.mjs'

const call = (name, args) => ({ name, args })
const deny = (name, args) => assert.equal(typeof destructiveToolDenial(call(name, args)), 'string', name + ' must be denied')
const allow = (name, args) => assert.equal(destructiveToolDenial(call(name, args)), undefined, name + ' must be allowed')
// The guard's home root (protectedRoots() in plugins/orchestrator/destructive-guard.mjs):
// DSH_HOME when it is absolute, else ~/.dsh. Both sides name the same root.
const home = process.env.DSH_HOME && isAbsolute(process.env.DSH_HOME)
  ? resolve(process.env.DSH_HOME)
  : join(homedir(), '.dsh')

test('the automatic $home trap is refused', () => {
  deny('pwsh', { command: 'Remove-Item $home -Recurse -Force' })
  deny('pwsh', { command: 'Remove-Item -Recurse -Force (Join-Path $env:USERPROFILE ".dsh")' })
  deny('bash', { command: 'rm -rf ~/.dsh' })
  deny('bash', { command: 'rm -rf $HOME' })
})

test('an ancestor of the home is refused', () => {
  deny('pwsh', { command: 'Remove-Item -Recurse -Force ' + JSON.stringify(dirname(home)) })
  deny('bash', { command: 'rm -rf ' + JSON.stringify(dirname(home)) })
})

test('the live home, sessions, storages and vault are refused', () => {
  deny('pwsh', { command: 'Remove-Item -Recurse -Force ' + JSON.stringify(join(home, 'sessions')) })
  deny('pwsh', { command: 'Remove-Item -Recurse -Force ' + JSON.stringify(join(home, 'storages', 'workspace.json')) })
  deny('bash', { command: 'rm -rf ' + JSON.stringify(join(home, '.credentials.yaml')) })
  deny('bash', { command: 'rm -rf /home/user/.dsh-session-backups' })
  assert.equal(touchesProtected(join(home, 'sessions', 'x', 'session.v4.jsonl.zstd')), true)
  assert.equal(touchesProtected(join(process.cwd(), 'plugins')), false)
})

test('run_code cannot remove or overwrite the home', () => {
  deny('run_code', { code: "import { rmSync } from 'node:fs'; rmSync(process.env.HOME + '/.dsh', { recursive: true })" })
  deny('run_code', { code: "import { rmSync } from 'node:fs'; rmSync('" + join(home, 'storages').replace(/\\/g, '\\\\') + "', { recursive: true })" })
  deny('run_code', { code: "import { writeFileSync } from 'node:fs'; writeFileSync('" + join(home, 'storages', 'workspace.json').replace(/\\/g, '\\\\') + "', '{}')" })
  deny('run_code', { code: "import { execSync } from 'node:child_process'; execSync('rm -rf ~/.dsh')" })
})

test('write and edit of home data are refused', () => {
  deny('write', { file_path: join(home, 'storages', 'workspace.json'), content: '{}' })
  deny('edit', { file_path: join(home, 'sessions', 'x', 'session.v4.jsonl.zstd'), old_string: 'a', new_string: 'b' })
})

test('git clean with effect flags is refused, dry run is allowed', () => {
  deny('bash', { command: 'git clean -fdx' })
  allow('bash', { command: 'git clean -n' })
})

test('a literal temp path and ordinary build output are allowed', () => {
  allow('pwsh', { command: "Remove-Item -Recurse -Force 'C:\\dsh-kit\\.tmp\\fixture'" })
  allow('bash', { command: 'rm -rf node_modules dist' })
  allow('bash', { command: 'rm -rf .tmp/fixture' })
  allow('run_code', { code: "import { rmSync } from 'node:fs'; rmSync('C:/dsh-kit/.tmp/fixture', { recursive: true, force: true })" })
  allow('write', { file_path: 'C:/dsh-kit/state/events.jsonl', content: 'x' })
})
