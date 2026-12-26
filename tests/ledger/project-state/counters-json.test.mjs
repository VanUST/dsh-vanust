/*
PROOF: counters.json carries the badge's numbers, and they are the index.json numbers
Behavior: renderViews writes state/views/counters.json beside index.json: the task counters the
  header badge draws (unfinished = neither done nor cancelled, active = status active), the
  requirement counters by the status the analysis record stores (unverified/proven/violated/
  deferred), the evidence debt's count and its oldest createdAt, the build drift's status and
  count, lastSeq and generatedAt. Every value is read off the index projection of the SAME pass:
  counting the index.json built in that pass reproduces each number, so the two files cannot
  disagree. Without a debt source or a drift comparison the keys are null - an unmeasured number
  is not a zero. regenerateViews writes the file, .hashes.json names it, verify() accepts it, and
  a manifest from a build that did not write it is not "fresh" (skipIfFresh regenerates instead of
  leaving the file absent forever).
Fails when: counters.json is missing or not named by the manifest, a counter differs from the
  same count over index.json, an unmeasured debt or drift is written as 0, or an old manifest
  makes skipIfFresh answer "fresh" with no counters.json on disk.
Production path: scripts/ledger/project-state/lib/views.mjs (indexProjection, countersProjection,
  renderViews) and regenerateViews/verify in scripts/ledger/project-state/lib/core.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService } from '../../../scripts/ledger/project-state/lib/core.mjs'
import { buildModel, renderViews } from '../../../scripts/ledger/project-state/lib/views.mjs'

const clock = () => '2026-12-06T00:00:00.000Z'

/** A journal model wide enough that every counter has a different value. */
function model() {
  const task = (id, status) => ({ id, title: 'Задача ' + id, status, reqIds: [], reqId: null, steps: [], evidenceRefs: [], links: [] })
  return buildModel({
    reqs: [
      { id: 'REQ-001', title: 'A', status: 'unverified', tasks: [], tests: [], decisions: [], links: [] },
      { id: 'REQ-002', title: 'B', status: 'unverified', tasks: [], tests: [], decisions: [], links: [] },
      { id: 'REQ-003', title: 'C', status: 'proven', tasks: [], tests: [], decisions: [], links: [] },
      { id: 'REQ-004', title: 'D', status: 'violated', tasks: [], tests: [], decisions: [], links: [] },
      { id: 'REQ-005', title: 'E', status: 'deferred', tasks: [], tests: [], decisions: [], links: [] },
      { id: 'REQ-006', title: 'F', status: 'withdrawn', tasks: [], tests: [], decisions: [], links: [] },
    ],
    tasks: [
      task('TASK-1', 'open'),
      task('TASK-2', 'active'),
      task('TASK-3', 'active'),
      task('TASK-4', 'review'),
      task('TASK-5', 'done'),
      task('TASK-6', 'cancelled'),
    ],
    tests: [],
    decisions: [],
  })
}

/** The Analysis Record's answer: two requirements owe proof, one of them the older. */
const DEBT = {
  count: 2,
  threshold: 10,
  nextExpiry: '2027-01-01T00:00:00.000Z',
  items: [
    { initiative: 'init-a', requirementId: 'R-2', text: 'newer', createdAt: '2026-12-05T00:00:00.000Z', status: 'unverified', tier: 'must' },
    { initiative: 'init-a', requirementId: 'R-1', text: 'older', createdAt: '2026-11-01T00:00:00.000Z', status: 'violated', tier: 'must' },
  ],
}

const DRIFT = { status: 'behind', count: 3, changes: [], unmeasured: [], running: null, installed: null }

function views(overrides = {}) {
  return renderViews(model(), { lastSeq: 42, generatedAt: clock(), debt: DEBT, drift: DRIFT, ...overrides })
}

const countersOf = (files) => JSON.parse(files['counters.json'])
const indexOf = (files) => JSON.parse(files['index.json'])

test('every counter is the index.json number counted over the same data', () => {
  const files = views()
  const counters = countersOf(files)
  const index = indexOf(files)
  assert.equal(counters.schemaVersion, 1)
  assert.equal(counters.generatedAt, clock())
  assert.equal(counters.lastSeq, 42)
  assert.equal(counters.lastSeq, index.lastSeq)
  // THE TASK COUNTERS, recounted here from the rows index.json carries.
  const unfinished = index.tasks.filter((task) => task.status !== 'done' && task.status !== 'cancelled').length
  const active = index.tasks.filter((task) => task.status === 'active').length
  assert.deepEqual(counters.tasks, { unfinished, active })
  assert.deepEqual(counters.tasks, { unfinished: 4, active: 2 })
  // THE REQUIREMENT COUNTERS, from the same rows.
  for (const status of ['unverified', 'proven', 'violated', 'deferred']) {
    assert.equal(counters.requirements[status], index.reqs.filter((req) => req.status === status).length, status)
  }
  assert.deepEqual(counters.requirements, { unverified: 2, proven: 1, violated: 1, deferred: 1 })
  // THE DEBT: its count and the oldest createdAt the list names.
  assert.equal(counters.debt.count, index.debt.count)
  assert.equal(counters.debt.oldest, '2026-11-01T00:00:00.000Z')
  // THE DRIFT: the comparison's own answer, never recomputed.
  assert.deepEqual(counters.drift, { status: 'behind', count: 3 })
  assert.equal(counters.drift.status, index.drift.status)
  assert.equal(counters.drift.count, index.drift.count)
})

test('an unmeasured debt or drift is null, never zero', () => {
  const files = views({ debt: undefined, drift: undefined })
  const counters = countersOf(files)
  assert.equal(counters.debt, null)
  assert.equal(counters.drift, null)
  // The same absence is what index.json shows: no key at all.
  const index = indexOf(files)
  assert.equal('debt' in index, false)
  assert.equal('drift' in index, false)
  // A drift that was compared and found clean is 0, not null.
  const inSync = countersOf(views({ drift: { status: 'in-sync', count: 0 } }))
  assert.deepEqual(inSync.drift, { status: 'in-sync', count: 0 })
})

test('the badge file stays small while the index grows', () => {
  // A WORKSPACE OF THE SIZE THIS PANEL MEETS: hundreds of rows. The badge polls the small file
  // in every open chat, so its size must not follow the index's.
  const task = (id, status) => ({ id, title: 'Задача ' + id, status, reqIds: [], reqId: null, steps: [], evidenceRefs: [], links: [] })
  const req = (id) => ({ id, title: 'REQ ' + id, status: 'unverified', tasks: [], tests: [], decisions: [], links: [] })
  const big = buildModel({
    reqs: Array.from({ length: 300 }, (_v, index) => req('REQ-' + String(index + 1).padStart(3, '0'))),
    tasks: Array.from({ length: 400 }, (_v, index) => task('TASK-' + (index + 1), index % 7 === 0 ? 'done' : 'open')),
    tests: [],
    decisions: [],
  })
  const files = renderViews(big, { lastSeq: 1, generatedAt: clock() })
  const bytes = Buffer.byteLength(files['counters.json'], 'utf8')
  const indexBytes = Buffer.byteLength(files['index.json'], 'utf8')
  assert.ok(bytes < 512, 'counters.json is ' + bytes + ' B')
  assert.ok(indexBytes > 50_000, 'the fixture index is only ' + indexBytes + ' B; the comparison proves nothing')
  assert.ok(bytes * 100 < indexBytes, 'counters.json ' + bytes + ' B is not small beside index.json ' + indexBytes + ' B')
  const counters = countersOf(files)
  assert.deepEqual(counters.tasks, { unfinished: 400 - Math.ceil(400 / 7), active: 0 })
  assert.equal(counters.requirements.unverified, 300)
})

test('regenerateViews writes counters.json, the manifest names it, verify() accepts it', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'state-counters-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases'), { recursive: true })
  const state = createStateService({ cwd, now: clock })
  await state.ready
  const first = await state.regenerateViews()
  assert.equal(first.ok, true, JSON.stringify(first))
  assert.ok(first.files.includes('counters.json'), JSON.stringify(first.files))
  const written = JSON.parse(await readFile(join(cwd, 'state', 'views', 'counters.json'), 'utf8'))
  const index = JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  assert.equal(written.schemaVersion, 1)
  assert.equal(written.lastSeq, index.lastSeq)
  assert.equal(written.tasks.unfinished, index.tasks.filter((task) => task.status !== 'done' && task.status !== 'cancelled').length)
  assert.equal(written.debt, null, 'no Analysis Record is mounted here: unknown, not zero')
  const manifest = JSON.parse(await readFile(join(cwd, 'state', 'views', '.hashes.json'), 'utf8'))
  assert.equal(typeof manifest.files['counters.json'], 'string', 'the manifest does not name counters.json')
  const verified = await state.verify()
  assert.equal(verified.ok, true, JSON.stringify(verified))
  assert.equal((verified.findings ?? []).some((finding) => String(finding.path ?? '').includes('counters.json')), false, JSON.stringify(verified.findings))
})

test('a manifest from a build that wrote no counters.json is not fresh', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'state-counters-old-'))
  await mkdir(join(cwd, 'docs', 'analysis'), { recursive: true })
  await mkdir(join(cwd, 'docs', 'cases'), { recursive: true })
  const state = createStateService({ cwd, now: clock })
  await state.ready
  await state.regenerateViews()
  // THE OLD BUILD: the file and its manifest row are gone, everything else is fresh.
  const { rm } = await import('node:fs/promises')
  await rm(join(cwd, 'state', 'views', 'counters.json'))
  const manifestPath = join(cwd, 'state', 'views', '.hashes.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  delete manifest.files['counters.json']
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
  const second = await state.regenerateViews({ skipIfFresh: true })
  assert.equal(second.fresh, false, JSON.stringify(second))
  assert.equal(second.wrote, true)
  // AND IT IS BACK: the upgrade repairs the workspace without waiting for a journal event.
  const back = JSON.parse(await readFile(join(cwd, 'state', 'views', 'counters.json'), 'utf8'))
  assert.equal(back.schemaVersion, 1)
})
