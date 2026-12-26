/*
PROOF: the case runner applies leading POSIX NAME=VALUE assignments on every platform
Behavior: parseEnvPrefix lifts a leading sequence of assignments into the child environment
  and leaves the command; spawnExec runs it with those variables set, including a command
  like CASE_COVERED=AC-1,AC-2 node script.mjs.
Fails when: cmd.exe receives the assignment as part of the command, or the variable is not
  passed to the spawned process.
Production path: scripts/ledger/test-cases/lib/runner.mjs (parseEnvPrefix, spawnExec).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseEnvPrefix, spawnExec } from '../../../scripts/ledger/test-cases/lib/runner.mjs'

test('parseEnvPrefix extracts leading NAME=VALUE assignments and keeps the command', () => {
  assert.deepEqual(parseEnvPrefix('CASE_COVERED=AC-1,AC-2 node --test file.mjs'), {
    env: { CASE_COVERED: 'AC-1,AC-2' }, command: 'node --test file.mjs',
  })
  assert.deepEqual(parseEnvPrefix('A=1 B=two node x.mjs'), { env: { A: '1', B: 'two' }, command: 'node x.mjs' })
  assert.deepEqual(parseEnvPrefix('node x.mjs'), { env: {}, command: 'node x.mjs' })
})

test('spawnExec runs a command with a POSIX env prefix and the variable reaches the process', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'runner-env-prefix-'))
  const script = join(cwd, 'env-check.mjs')
  await writeFile(script, "process.stdout.write(String(process.env.CASE_COVERED ?? ''))\n")
  const outcome = await spawnExec()('CASE_COVERED=AC-1,AC-2 node ' + JSON.stringify(script), { cwd, env: { ...process.env }, timeoutMs: 30000 })
  assert.equal(outcome.exitCode, 0, outcome.stderr)
  assert.equal(outcome.stdout.trim(), 'AC-1,AC-2')
})
