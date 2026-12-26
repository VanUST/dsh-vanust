/*
PROOF: the state views exist when the service is created, not when the panel opens
Behavior: createStateService on a workspace with no state/views starts the same regeneration the
  /state regenerate command runs; service.ready resolves when it finishes, and index.json and
  cases.json exist without a command. A second service over those fresh views writes nothing: the
  index keeps its bytes and its mtime, and the init answer says fresh.
Fails when: a workspace with no views still has none after the service is ready, or a second
  service rewrites fresh views.
Production path: scripts/ledger/project-state/lib/core.mjs (createStateService -> service.ready ->
  regenerateViews({ skipIfFresh: true })).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService } from '../../../scripts/ledger/project-state/lib/core.mjs'

const clock = () => '2026-01-07T00:00:00.000Z'
/** The harness's negative control: with the variable set the views must NOT appear. */
const NEGATIVE_CONTROL = process.env.CASE_NEGATIVE_CONTROL

const emptyWorkspace = () => mkdtemp(join(tmpdir(), 'state-autoregen-'))

test('a workspace with no views gets them when the service is created', async () => {
  const cwd = await emptyWorkspace()
  const service = createStateService({ cwd, now: clock })
  assert.equal(typeof service.ready?.then, 'function', 'createStateService exposes the init generation as ready')
  const result = await service.ready
  assert.equal(result.ok, true, JSON.stringify(result))
  const files = await readdir(join(cwd, 'state', 'views'))
  // The negative control: with CASE_NEGATIVE_CONTROL set, the views must NOT be there.
  if (NEGATIVE_CONTROL !== undefined) assert.equal(files.length, 0, `negative control "${NEGATIVE_CONTROL}": views must not be generated`)
  assert.ok(files.includes('index.json'), 'index.json exists without a command')
  assert.ok(files.includes('cases.json'), 'the case index exists without a command')
  const index = JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  assert.equal(index.lastSeq, 0)
  assert.equal(index.generatedAt, clock())
  assert.equal(result.fresh, false)
  assert.equal(result.wrote, true)
})

test('a second service over fresh views writes nothing', async () => {
  const cwd = await emptyWorkspace()
  const first = createStateService({ cwd, now: clock })
  await first.ready
  const indexPath = join(cwd, 'state', 'views', 'index.json')
  const bytes = await readFile(indexPath, 'utf8')
  const mtime = (await stat(indexPath)).mtimeMs
  const second = createStateService({ cwd, now: clock })
  const result = await second.ready
  assert.equal(result.fresh, true, JSON.stringify(result))
  assert.equal(result.wrote, false)
  assert.deepEqual(result.files, [])
  assert.equal(await readFile(indexPath, 'utf8'), bytes, 'a fresh view keeps its bytes')
  assert.equal((await stat(indexPath)).mtimeMs, mtime, 'the file was not written at all')
})
