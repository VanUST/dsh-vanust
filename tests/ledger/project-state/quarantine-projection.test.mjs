/*
PROOF: the quarantine count in the projection stays zero after the next journal write
Behavior: a fresh state service writes state/views/index.json with quarantine.count 0 and an empty
  items list because TEST_QUARANTINE is empty; after one more journal record and the regeneration
  the caller runs, the same projection is still zero and its lastSeq moved.
Fails when: the projection is stale, carries the removed six quarantine rows, or a later journal
  write brings them back.
Production path: scripts/ledger/project-state/lib/views-render.mjs (indexProjection quarantine),
  scripts/ledger/project-state/lib/views-data.mjs (TEST_QUARANTINE), scripts/ledger/project-state/lib/core.mjs
  (createStateService, regenerateViews).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService } from '../../../scripts/ledger/project-state/lib/core.mjs'

const clock = () => '2026-01-07T00:00:00.000Z'
const quarantineOf = async (cwd) => JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))

test('quarantine is zero and stays zero after the next journal write', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'quarantine-projection-'))
  const service = createStateService({ cwd, now: clock })
  await service.ready
  const before = await quarantineOf(cwd)
  assert.equal(before.quarantine.count, 0, JSON.stringify(before.quarantine))
  assert.deepEqual(before.quarantine.items, [])
  const written = await service.journal({ code: 'probe', reason: 'next journal write', by: 'human' })
  assert.equal(typeof written.seq, 'number', JSON.stringify(written))
  const regenerated = await service.regenerateViews()
  assert.equal(regenerated.ok, true, JSON.stringify(regenerated))
  const after = await quarantineOf(cwd)
  assert.equal(after.lastSeq > before.lastSeq, true, 'the journal write did not move the projection')
  assert.equal(after.quarantine.count, 0, JSON.stringify(after.quarantine))
  assert.deepEqual(after.quarantine.items, [])
})
