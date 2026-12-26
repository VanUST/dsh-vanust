/*
PROOF: a case is measured against a break in a disposable copy, and the projection counts it
Behavior: runMutation copies the workspace, applies the mutation there, runs the case command, and
  returns caught=true only when the command failed; a green command is caught=false. The working
  tree is untouched. mutationProjection counts measured cases and cases whose last break was missed.
Fails when: the mutation runs in the working tree, a green case is called caught, or the projection
  reports an opinion instead of the stored measurement.
Production path: scripts/ledger/test-cases/lib/mutation.mjs (runMutation); scripts/ledger/test-cases/lib/acceptance.mjs
  (case_mutate); scripts/ledger/project-state/lib/views.mjs (mutationProjection, index.mutation).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runMutation } from '../../scripts/ledger/test-cases/lib/mutation.mjs'
import { mutationProjection, renderIndex } from '../../scripts/ledger/project-state/lib/views.mjs'

function workspace() {
  const dir = mkdtempSync(join(tmpdir(), 'e4-ws-'))
  writeFileSync(join(dir, 'value.txt'), 'ok\n')
  writeFileSync(join(dir, 'check.mjs'), "import { readFileSync } from 'node:fs'\nprocess.exit(readFileSync('value.txt', 'utf8').trim() === 'ok' ? 0 : 1)\n")
  return dir
}

test('a case that fails on the break caught it; a green case did not', () => {
  const dir = workspace()
  const caught = runMutation({ workspace: dir, runCommand: 'node check.mjs', mutation: 'printf bad > value.txt' })
  assert.equal(caught.applied, true, JSON.stringify(caught))
  assert.equal(caught.caught, true)
  assert.equal(caught.exitCode, 1)
  const missed = runMutation({ workspace: dir, runCommand: 'true', mutation: 'printf bad > value.txt' })
  assert.equal(missed.caught, false)
  assert.equal(missed.exitCode, 0)
  assert.equal(readFileSync(join(dir, 'value.txt'), 'utf8').trim(), 'ok', 'the working tree is untouched')
  assert.equal(existsSync(caught.copy), false, 'the disposable copy is removed')
})

test('the projection counts measured cases and missed breaks as stored measurements', () => {
  const rows = [
    { id: 'caught', mutations: [{ caught: true, mutation: 'm1', exitCode: 1, at: '2026-01-01T00:00:00.000Z' }] },
    { id: 'missed', mutations: [{ caught: true }, { caught: false, mutation: 'm2', at: '2026-01-02T00:00:00.000Z' }] },
    { id: 'unmeasured' },
  ]
  assert.deepEqual(mutationProjection(rows), { measured: 2, missed: 1 })
  const index = JSON.parse(renderIndex({ reqs: [], tasks: [], tests: [], decisions: [] }, { cases: rows }))
  assert.deepEqual(index.mutation, { measured: 2, missed: 1 })
})
