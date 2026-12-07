/*
PROOF: project-state projections
Behavior: regenerateViews() writes digest.md (hard-capped), board.md, traceability.md, one
  mermaid map per REQ, snapshot.md and a machine-readable index.json with the REQ ↔ TASK ↔
  TEST ↔ evidence links; a second run on unchanged state is byte-identical; verify() reports a
  hand-edited projection as view_modified and regeneration repairs it; the index carries every
  REQ's tasks and tests and every TEST's reqId and evidenceRefs; the snapshot carries the count of
  agents the ledger records as working; the Analysis Record's debt answer arrives in index.json
  and as a - DEBT: line in snapshot.md, stores createdAt and no computed age, and is absent from
  both when no debt source is mounted.
Fails when: two regenerations differ, a manual edit goes unnoticed, the index drops a link, the
  digest grows past its byte cap, or the debt projection invents an age or survives without its
  owner.
Production path: plugins/project-state/lib/core.mjs (regenerateViews, verify) with
  plugins/project-state/lib/views.mjs; the panel reads index.json instead of parsing markdown.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { createStateService } from '../lib/core.mjs'
import { PLAN_INITIATIVE_ROWS, PLAN_TASK_ROWS, PLAN_YAML_LIMIT_BYTES, renderIndex, renderPlan, renderPlanYaml } from '../lib/views.mjs'

const clock = () => '2026-01-02T00:00:00.000Z'
const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex')

/** The harness's negative control: with the variable set, the new hierarchy checks must fail. */
const NEGATIVE_CONTROL = process.env.CASE_NEGATIVE_CONTROL

async function workspace() {
  const cwd = await mkdtemp(join(tmpdir(), 'project-state-views-'))
  return { cwd, state: createStateService({ cwd, now: clock }) }
}

/** Every file under state/views, keyed by its path relative to it. */
async function viewFiles(cwd) {
  const base = join(cwd, 'state', 'views')
  const out = {}
  const walk = async (dir, prefix) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const rel = prefix === '' ? entry.name : `${prefix}/${entry.name}`
      if (entry.isDirectory()) await walk(join(dir, entry.name), rel)
      else out[rel] = await readFile(join(dir, entry.name), 'utf8')
    }
  }
  await walk(base, '')
  return out
}

async function seeded() {
  const { cwd, state } = await workspace()
  const req = await state.create('req', { title: 'Budget gate', criteria: ['it fails above 1.5x', 'warn above the table'] })
  const covered = await state.create('req', { title: 'Coverage', criteria: ['every link is in the index'] })
  const task = await state.create('task', { title: 'Implement the gate', reqId: req.id })
  const chore = await state.create('task', { title: 'Bump the docs', chore: true, choreReason: 'doc rot' })
  const test = await state.create('test', { title: 'Gate is red', reqId: req.id, authorRole: 'orchestrator', command: 'node --test' })
  await state.link(task.id, req.id)
  await state.link(test.id, req.id)
  await state.link(test.id, task.id)
  await state.regenerateViews()
  return { cwd, state, req, covered, task, chore, test }
}

test('regenerateViews writes every projection and is byte-identical on a second run', async () => {
  const { cwd, state } = await seeded()
  const first = await viewFiles(cwd)
  for (const name of ['digest.md', 'board.md', 'traceability.md', 'snapshot.md', 'index.json', '.hashes.json', 'map/REQ-001.mmd', 'map/REQ-002.mmd']) {
    assert.ok(first[name] !== undefined, `missing ${name}`)
  }
  assert.ok(Buffer.byteLength(first['digest.md'], 'utf8') <= 3072)
  const before = await state.snapshot()
  const again = await state.regenerateViews()
  assert.equal(again.ok, true)
  const second = await viewFiles(cwd)
  assert.deepEqual(second, first)
  assert.deepEqual(await state.snapshot(), before, 'regeneration never rewrites the entities')
})

test('the debt projection carries the Analysis Record answer and no computed age', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'project-state-debt-'))
  const debt = {
    ok: true,
    count: 11,
    threshold: 10,
    items: [
      { initiative: 'alpha', requirementId: 'FR1', text: 'oldest one', createdAt: '2026-01-01T00:00:00.000Z' },
      { initiative: 'beta', requirementId: 'FR2', text: 'second one', createdAt: '2026-01-02T00:00:00.000Z' },
    ],
    lastTracedClosure: { taskId: 'TASK-9', initiative: 'alpha', requirementId: 'FR9', at: '2026-01-03T00:00:00.000Z', proved: false },
  }
  const state = createStateService({ cwd, now: clock, debtSource: () => debt })
  await state.regenerateViews()
  const index = JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  assert.equal(index.debt.count, 11)
  assert.equal(index.debt.threshold, 10)
  // The CT-DEBT projection now carries WHY a requirement is in debt and the next deferral
  // (B3): status, tier, expiresAt on an item and nextExpiry on the answer. The age is still
  // never computed: createdAt travels as stored.
  assert.deepEqual(index.debt.items, [
    { initiative: 'alpha', requirementId: 'FR1', text: 'oldest one', createdAt: '2026-01-01T00:00:00.000Z', status: '', tier: '' },
    { initiative: 'beta', requirementId: 'FR2', text: 'second one', createdAt: '2026-01-02T00:00:00.000Z', status: '', tier: '' },
  ])
  assert.equal(index.debt.nextExpiry, null)
  assert.deepEqual(Object.keys(index.debt.items[0]).sort(), ['createdAt', 'initiative', 'requirementId', 'status', 'text', 'tier'], 'the projection stores the date, never a computed age')
  const snapshot = await readFile(join(cwd, 'state', 'views', 'snapshot.md'), 'utf8')
  assert.match(snapshot, /^- DEBT: 11 \(oldest alpha\/FR1 since 2026-01-01T00:00:00\.000Z\)$/m)

  // Unchanged records give the same bytes: the source is asked again, the projection is identical.
  const first = await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8')
  await state.regenerateViews()
  assert.equal(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'), first)
})

test('without the analysis source the projections carry no debt key and no DEBT line', async () => {
  const { cwd } = await seeded()
  const index = JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  assert.equal('debt' in index, false, 'a composition without the analysis plugin has no debt projection')
  const snapshot = await readFile(join(cwd, 'state', 'views', 'snapshot.md'), 'utf8')
  assert.doesNotMatch(snapshot, /^- DEBT:/m)
})

test('a hand-edited projection is a view_modified finding and regeneration repairs it', async () => {
  const { cwd, state } = await seeded()
  const path = join(cwd, 'state', 'views', 'digest.md')
  const original = await readFile(path, 'utf8')
  await writeFile(path, `${original}\nhand edit\n`)
  const verdict = await state.verify()
  const modified = verdict.findings.filter((finding) => finding.code === 'view_modified')
  assert.equal(modified.length, 1, JSON.stringify(verdict.findings))
  assert.equal(modified[0].path, 'views/digest.md')
  const repaired = await state.regenerateViews()
  assert.equal(repaired.ok, true)
  assert.equal(await readFile(path, 'utf8'), original)
  const clean = await state.verify()
  assert.equal(clean.findings.some((finding) => finding.code === 'view_modified'), false)
})

test('index.json is the full link contract: REQ tasks/tests, TEST reqId and evidenceRefs', async () => {
  const { cwd, state, req, covered, task, test } = await seeded()
  const index = JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  assert.equal(index.schemaVersion, 1)
  const reqRow = index.reqs.find((row) => row.id === req.id)
  const coveredRow = index.reqs.find((row) => row.id === covered.id)
  assert.deepEqual(reqRow.tasks, [task.id])
  assert.deepEqual(reqRow.tests, [test.id])
  assert.deepEqual(coveredRow.tasks, [])
  const testRow = index.tests.find((row) => row.id === test.id)
  assert.equal(testRow.reqId, req.id)
  assert.deepEqual(testRow.evidenceRefs.map((ref) => ref.id), [task.id])
  assert.equal(index.counts.req, 2)
  assert.equal(index.counts.task, 2)
  assert.equal(index.counts.test, 1)
})

/*
PROOF: the hierarchy's first level reads the index alone
Behavior: a REQ row in state/views/index.json carries `initiative` and `requirementId` from the
  REQ's analysisRef, so the panel does not read state/req/*.md to find the initiative; the keys
  the row already had keep their names and values.
Fails when: the row drops the initiative, invents one, or renames an existing key.
*/
test('a REQ row carries its initiative and requirement id', async () => {
  const { cwd, state } = await workspace()
  const req = await state.create('req', {
    title: 'Hierarchy',
    criteria: ['the panel can group it'],
    analysisRef: { initiative: 'panel-hierarchy', requirementId: 'R2' },
  })
  await state.regenerateViews()
  const index = JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  const row = index.reqs.find((entry) => entry.id === req.id)
  // The negative control: with CASE_NEGATIVE_CONTROL set, the row must NOT carry the initiative.
  if (NEGATIVE_CONTROL !== undefined) assert.equal(row.initiative, null, `negative control "${NEGATIVE_CONTROL}": the REQ row must not carry the initiative`)
  assert.equal(row.initiative, 'panel-hierarchy')
  assert.equal(row.requirementId, 'R2')
  assert.equal(row.title, 'Hierarchy', 'the keys the row already had keep their names')
  assert.deepEqual(row.tasks, [])
})

/*
PROOF: the hierarchy's third level reads one generated file
Behavior: state/views/cases.json lists every record in docs/cases, with the last run taken from
  the record's own runs[] (runId, mode, exitCode, at, passed), the number of recorded runs, and a
  reqMark of "missing" or "unknown" when the reqId is absent or names no REQ in state/.
Fails when: a case is dropped, a run is taken from the artifact directory instead of the record,
  the last run is not the last entry, or an unlinked case is hidden instead of marked.
*/
test('cases.json indexes every case, its last recorded run and its requirement mark', async () => {
  const { cwd, state } = await workspace()
  const req = await state.create('req', { title: 'A requirement', criteria: ['x'] })
  await mkdir(join(cwd, 'docs', 'cases'), { recursive: true })
  const write = (name, record) => writeFile(join(cwd, 'docs', 'cases', `${name}.json`), JSON.stringify(record, null, 2))
  await write('a-linked', {
    id: 'a-linked',
    title: 'Linked case',
    status: 'verified',
    reqId: req.id,
    linkedTaskId: 'task-1',
    automated: true,
    runs: [
      { runId: 'r1', mode: 'red', exitCode: 1, at: '2026-01-01T00:00:00.000Z', passed: false },
      { runId: 'r2', mode: 'green', exitCode: 0, at: '2026-01-02T00:00:00.000Z', passed: true },
    ],
  })
  await write('b-no-req', { id: 'b-no-req', title: 'No requirement', status: 'unverified', automated: false })
  await write('c-unknown-req', { id: 'c-unknown-req', title: 'Unknown requirement', status: 'stale', reqId: 'REQ-999', automated: true, runs: [] })
  await state.regenerateViews()
  const cases = JSON.parse(await readFile(join(cwd, 'state', 'views', 'cases.json'), 'utf8'))
  // The negative control: with CASE_NEGATIVE_CONTROL set, the index must NOT list the cases.
  if (NEGATIVE_CONTROL !== undefined) assert.equal(cases.length, 0, `negative control "${NEGATIVE_CONTROL}": the case index must not list cases`)
  assert.equal(cases.length, 3, 'every case in docs/cases is in the index')
  const linked = cases.find((entry) => entry.id === 'a-linked')
  assert.equal(linked.reqMark, null)
  assert.equal(linked.linkedTaskId, 'task-1')
  assert.equal(linked.automated, true)
  assert.deepEqual(linked.lastRun, { runId: 'r2', mode: 'green', exitCode: 0, at: '2026-01-02T00:00:00.000Z', passed: true }, 'the last entry of runs[], not the artifact directory')
  assert.equal(linked.runCount, 2)
  const missing = cases.find((entry) => entry.id === 'b-no-req')
  assert.equal(missing.reqId, null)
  assert.equal(missing.reqMark, 'missing')
  assert.equal(missing.lastRun, null)
  assert.equal(missing.runCount, 0)
  const unknown = cases.find((entry) => entry.id === 'c-unknown-req')
  assert.equal(unknown.reqId, 'REQ-999')
  assert.equal(unknown.reqMark, 'unknown')
})

/*
PROOF: the snapshot names the agents the ledger records as working
Behavior: snapshot.md carries "- active agents: N", counted from the sessions on the task rows:
  a session whose recorded status is active or running counts once, a sleeping or paused session
  does not count, and one session id on two rows is one agent. It is the ledger's record, not a
  live probe: regenerating with the sessions settled reads zero.
Fails when: the snapshot drops the line, counts a settled session, or counts one session twice.
*/
test('snapshot.md counts the working sessions the ledger records', async () => {
  const { cwd, state } = await workspace()
  const req = await state.create('req', { title: 'Agents', criteria: ['the snapshot names them'] })
  const first = await state.create('task', {
    title: 'A task with a working session',
    reqId: req.id,
    sessions: [
      { sessionId: 'sess-working', label: 'BACKEND', status: 'active' },
      { sessionId: 'sess-sleeping', label: 'TESTER', status: 'sleeping' },
      { sessionId: 'sess-paused', label: 'REVIEWER', status: 'paused' },
    ],
  })
  const second = await state.create('task', {
    title: 'A second task, one session and one repeat',
    reqId: req.id,
    sessions: [
      { sessionId: 'sess-running', label: 'ARCHITECT', status: 'running' },
      { sessionId: 'sess-working', label: 'BACKEND', status: 'active' },
    ],
  })
  await state.regenerateViews()
  const snapshot = await readFile(join(cwd, 'state', 'views', 'snapshot.md'), 'utf8')
  assert.match(snapshot, /^- active agents: 2$/m, 'active + running count once each; sleeping and paused do not count')

  const settledFirst = await state.update(first.id, { expectedRevision: 1, sessions: [{ sessionId: 'sess-working', status: 'sleeping' }] })
  const settledSecond = await state.update(second.id, { expectedRevision: 1, sessions: [] })
  assert.equal(settledFirst.ok, true, JSON.stringify(settledFirst))
  assert.equal(settledSecond.ok, true, JSON.stringify(settledSecond))
  await state.regenerateViews()
  const settled = await readFile(join(cwd, 'state', 'views', 'snapshot.md'), 'utf8')
  assert.match(settled, /^- active agents: 0$/m, 'settled sessions are not working agents')
})

test('digest stays inside its byte cap and truncates deterministically', async () => {
  const { cwd, state } = await workspace()
  for (let index = 0; index < 60; index += 1) {
    await state.create('req', { title: `Requirement ${index} with a reasonably long title for the digest budget`, criteria: ['c'] })
  }
  const generated = await state.regenerateViews()
  assert.equal(generated.ok, true)
  const digest = await readFile(join(cwd, 'state', 'views', 'digest.md'), 'utf8')
  assert.ok(Buffer.byteLength(digest, 'utf8') <= 3072, `digest is ${Buffer.byteLength(digest, 'utf8')} B`)
  // PROOF: the digest summarises instead of growing — open requirements are listed by id (up to
  // 20) and the gaps section reports the missing links, so the hard cap bounds the lists rather
  // than cutting the text mid-sentence. Behavior: a register of 60 REQ with one criterion each
  // stays under 3072 bytes and names its gaps and open requirements. Fails when: the digest
  // either drops the gaps line or grows past the byte budget.
  assert.match(digest, /## Gaps/)
  assert.match(digest, /REQ without TASK: 60/)
  assert.match(digest, /## Open requirements \(60\)/)
  assert.match(digest, /- REQ-001 proposed:/)
  const second = await state.regenerateViews()
  assert.equal(second.ok, true)
  const again = await readFile(join(cwd, 'state', 'views', 'digest.md'), 'utf8')
  assert.equal(again, digest)
})

/*
PROOF: a retired TEST row stays in the register and stops counting as live work
Behavior: a TEST row whose case was retired (status deprecated) is kept with its reqId and shown in
  the traceability table as terminal; the snapshot's TEST figure counts only live rows and names the
  retired ones beside it ("- TEST: 1 (1 retired)"), the digest carries the same figure, and index.json
  reports counts.test as live plus counts.testRetired. A register with no retired row prints the figure
  it always printed, and the panel's index count agrees with the snapshot.
Fails when: the figure counts a retired row, the retired row disappears from the register, or the
  index count and the snapshot disagree.
*/
test('a retired TEST row stays in the register and stops counting as live work', async () => {
  const { cwd, state } = await workspace()
  const req = await state.create('req', { title: 'Retired cases', criteria: ['the figure counts live rows'] })
  const live = await state.create('test', { title: 'A live case', reqId: req.id, status: 'unverified' })
  const retired = await state.create('test', { title: 'A retired case', reqId: req.id, status: 'deprecated' })
  assert.equal(retired.ok, true)
  assert.equal(live.ok, true)
  const regenerated = await state.regenerateViews()
  assert.equal(regenerated.ok, true)
  const snapshot = await readFile(join(cwd, 'state', 'views', 'snapshot.md'), 'utf8')
  assert.match(snapshot, /^- TEST: 1 \(1 retired\)$/m)
  const digest = await readFile(join(cwd, 'state', 'views', 'digest.md'), 'utf8')
  assert.match(digest, /TEST 1 \(1 retired\)/)
  const index = JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  assert.equal(index.counts.test, 1)
  assert.equal(index.counts.testRetired, 1)
  const traceability = await readFile(join(cwd, 'state', 'views', 'traceability.md'), 'utf8')
  assert.match(traceability, new RegExp(`\\| ${retired.id} \\| ${req.id} \\| deprecated \\|`))
  const kept = await state.get(retired.id)
  assert.equal(kept.ok, true)
  assert.equal(kept.frontmatter.status, 'deprecated')
  assert.equal(kept.frontmatter.reqId, req.id)
})

/*
PROOF: the plan carries the journal's decisions
Behavior: a DECISION created through the core with a link to a REQ appears in BOTH plan
  projections — state/plan.yaml (id, status, initiative, title) and state/views/plan.md (a
  "Решения" table) — where the initiative comes from the linked REQ's analysisRef; a
  superseded decision leaves the plan; and when the decisions alone would push plan.yaml past
  PLAN_YAML_LIMIT_BYTES the generator drops rows and names the rest, so the file stays inside
  the cap and no YAML row is cut in half.
Fails when: the plan shows initiatives and open tasks but not the order and stop conditions the
  journal already decided, when a decision cannot be traced to its initiative, or when adding
  decisions pushes plan.yaml past its byte cap.
Production path: plugins/project-state/lib/views.mjs (planDecisions, renderPlan, renderPlanYaml)
  called from core.mjs regenerateViews.
*/
test('the plan carries the journal decision with the initiative it was linked to', async () => {
  const { cwd, state } = await workspace()
  const req = await state.create('req', { title: 'Docs', criteria: ['three documents'], analysisRef: { initiative: 'documentation-owners', requirementId: 'R1' } })
  const decision = await state.create('decision', { title: 'Порядок трёх проблем и правила документации', status: 'accepted', body: 'Порядок работ.' })
  assert.equal(decision.ok, true)
  const linked = await state.link(decision.id, req.id)
  assert.equal(linked.ok, true)
  const regenerated = await state.regenerateViews()
  assert.equal(regenerated.ok, true)
  const planYaml = await readFile(join(cwd, 'state', 'plan.yaml'), 'utf8')
  // The negative control: the harness sets this to prove the assertion can fail at all.
  if (process.env.CASE_NEGATIVE_CONTROL !== undefined) assert.doesNotMatch(planYaml, /^decisions: /m, `negative control "${process.env.CASE_NEGATIVE_CONTROL}": the plan must not show decisions`)
  assert.match(planYaml, /^decisions: 1$/m)
  // One compact, human-readable row: id, initiative, short title.
  assert.match(planYaml, new RegExp('  - \\{ id: "' + decision.id + '", initiative: "documentation-owners", title: "[^"]+" \\}'))
  const plan = await readFile(join(cwd, 'state', 'views', 'plan.md'), 'utf8')
  assert.match(plan, /## Решения \(1\)/)
  assert.match(plan, new RegExp('\\| ' + decision.id + ' \\| accepted \\| documentation-owners \\|'))
  // A retired decision is history: the plan shows the rules that still hold.
  const successor = await state.create('decision', { title: 'Порядок работ, редакция вторая', status: 'accepted', body: 'Порядок работ.' })
  const current = await state.get(decision.id)
  const retired = await state.update(decision.id, { expectedRevision: current.frontmatter.revision, status: 'superseded', supersededBy: successor.id, reason: 'replaced by the second wording' })
  assert.equal(retired.ok, true)
  assert.equal((await state.regenerateViews()).ok, true)
  const after = await readFile(join(cwd, 'state', 'plan.yaml'), 'utf8')
  assert.doesNotMatch(after, new RegExp('id: "' + decision.id + '"'))
  assert.match(after, new RegExp('id: "' + successor.id + '"'))
})

test('the plan drops the OLDEST decision rows instead of leaving plan.yaml past its byte cap', async () => {
  const { cwd, state } = await workspace()
  const ids = []
  for (let index = 0; index < 40; index += 1) {
    const created = await state.create('decision', { title: 'Правило ' + String(index).padStart(2, '0') + ': правило контекста меняется только по замеру до и после', status: 'accepted', body: 'Правило.' })
    assert.equal(created.ok, true)
    ids.push(created.id)
  }
  const regenerated = await state.regenerateViews()
  assert.equal(regenerated.ok, true)
  const planYaml = await readFile(join(cwd, 'state', 'plan.yaml'), 'utf8')
  assert.ok(Buffer.byteLength(planYaml, 'utf8') <= PLAN_YAML_LIMIT_BYTES, 'plan.yaml is ' + Buffer.byteLength(planYaml, 'utf8') + ' bytes; the cap is ' + PLAN_YAML_LIMIT_BYTES)
  assert.match(planYaml, /^decisions: 40$/m)
  // The NEWEST decision survives the cap, the oldest one does not, and the marker says where the
  // rest are instead of pretending the list is complete.
  assert.match(planYaml, new RegExp('id: "' + ids[ids.length - 1] + '"'))
  assert.doesNotMatch(planYaml, new RegExp('id: "' + ids[0] + '"'))
  assert.match(planYaml, /# \+\d+ older decisions: state\/views\/plan\.md/)
  const plan = await readFile(join(cwd, 'state', 'views', 'plan.md'), 'utf8')
  assert.match(plan, /## Решения \(40\)/)
  // plan.md is not capped: it still carries the oldest decision and the newest.
  assert.match(plan, new RegExp(ids[0]))
  assert.match(plan, new RegExp(ids[ids.length - 1]))
})

/*
PROOF: the plan counts proven capabilities and no journal task without a requirement
Behavior: plan.md states the initiatives total, the initiatives with open tasks and the
  initiatives with unfinished requirements; each number equals the length of the list under it.
  A plan item is a requirement with a capability and status proven: a proven requirement without
  a capability is not counted and is listed under "Proven без возможности". The journal's open
  tasks are not listed at all: board.md carries them, and a chore or a closed task does not move
  a plan number. plan.yaml carries the same counts and a capped deficit list, not a total where
  it printed a capped list.
Fails when: a header number counts one set and the list under it shows another, a proven
  requirement without capability is counted as plan progress, a journal task without a
  requirement is listed in the plan, or the two files disagree about the same fact.
Production path: plugins/project-state/lib/views.mjs (planSections, renderPlan, renderPlanYaml)
  through planSections; the state core writes them in regenerateViews.
*/
test('the plan counters equal the lists under them, in both projections', () => {
  const open = (id, title) => ({ id, title, status: 'active' })
  const initiatives = []
  for (let index = 1; index <= 30; index += 1) {
    const id = 'init-' + String(index).padStart(2, '0')
    initiatives.push({
      id,
      title: 'Initiative ' + index,
      status: 'ready',
      requirements: [
        { id: 'R1', status: 'proven', capability: 'The owner can see initiative ' + index + '.' },
        { id: 'R2', status: 'proven' },
      ],
      // The first two initiatives carry traced open tasks: 1 + 2 = 3 open tasks under initiatives.
      trace: index === 1 ? [{ requirementId: 'R1', tasks: [{ taskId: 'task-a' }] }]
        : index === 2 ? [{ requirementId: 'R1', tasks: [{ taskId: 'task-b' }, { taskId: 'task-c' }] }]
          : [],
    })
  }
  const tasks = [open('task-a', 'A'), open('task-b', 'B'), open('task-c', 'C')]
  // Nine more open tasks that no analysis record traces - the journal's own work.
  for (let index = 1; index <= 9; index += 1) tasks.push(open('task-open-' + index, 'Open ' + index))
  tasks.push({ id: 'task-done', title: 'Done', status: 'done' })

  const plan = renderPlan(initiatives, { tasks })
  const yaml = renderPlanYaml(initiatives, { tasks })
  const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

  // The pre-fix shape this change removes: a header that counts only initiatives while the list
  // below it shows the journal's open tasks. It must be ABSENT from the fixed output.
  if (control === 'expect-pre-fix') {
    assert.doesNotMatch(plan, /## Proven без возможности/)
    assert.doesNotMatch(yaml, /^provenWithoutCapability:/m)
    return
  }

  // ── plan.md: every number in the header is the length of the list under it ──────────────
  const header = /Инициатив: (\d+); с открытыми задачами: (\d+); с несделанными требованиями: (\d+)\./.exec(plan)
  assert.notEqual(header, null, 'the plan.md header no longer states its three counts:\n' + plan.split('\n').slice(0, 8).join('\n'))
  const [, initiativesTotal, initiativeBlocks, withWork] = header.map(Number)
  const lines = plan.split('\n')
  const tableRows = lines.filter((line) => line.startsWith('| ') && !line.startsWith('| Инициатива') && !line.startsWith('|---')).length
  assert.equal(initiativesTotal, tableRows, 'the initiatives total must equal the table rows')
  assert.match(plan, /\| init-01 — Initiative 1 \| ready \| 1 из 2 \| R2 \| task-a \|/, 'a capability+proven is the plan item; the proven requirement without capability is remaining')
  const initiativeHeading = /^## Открытые задачи инициатив \((\d+) инициатив, (\d+) задач\)$/m.exec(plan)
  assert.notEqual(initiativeHeading, null, 'the initiative section no longer names its own counts')
  const sectionStart = lines.findIndex((line) => /^## Открытые задачи инициатив/m.test(line))
  const initiativeSection = lines.slice(sectionStart)
  assert.equal(Number(initiativeHeading[1]), initiativeSection.filter((line) => line.startsWith('### ')).length, 'initiative blocks under the heading')
  assert.equal(Number(initiativeHeading[2]), initiativeSection.filter((line) => line.startsWith('- ')).length, 'tasks listed under the initiatives')
  assert.equal(initiativeBlocks, Number(initiativeHeading[1]), 'the header and the section count the same initiatives')
  assert.equal(initiativeBlocks, 2)
  assert.equal(withWork, 30)
  // The journal's own open tasks are not plan work: the board carries them.
  assert.doesNotMatch(plan, /^## Открытые задачи журнала/m)
  assert.doesNotMatch(plan, /task-open-1/)
  assert.match(plan, /^## Proven без возможности \(capability\) \(30\)$/m)
  assert.match(plan, /^- init-01\/R2$/m)
  assert.match(plan, /^- init-30\/R2$/m)

  // ── plan.yaml: total and listed, per view, with no ambiguous key ────────────────────────
  const value = (key) => {
    const match = new RegExp('^' + key + ': (\\d+)$', 'm').exec(yaml)
    assert.notEqual(match, null, 'plan.yaml lost the counter ' + key)
    return Number(match[1])
  }
  const workIds = (yaml.split(/^work:$/m)[1] ?? '').split(/^provenWithoutCapabilityItems:/m)[0].split('\n').filter((line) => line.startsWith('  - id:')).length
  const deficitIds = (yaml.split(/^provenWithoutCapabilityItems:$/m)[1] ?? '').split(/^decisions:/m)[0].split('\n').filter((line) => line.startsWith('  - id:')).length
  assert.equal(value('initiativesWithOpenWork'), 30, 'initiatives with unfinished work is the total')
  assert.equal(value('initiativesListed'), workIds, 'initiativesListed equals the rows printed under work:')
  assert.equal(value('provenWithoutCapability'), 30, 'the derived deficit total')
  assert.equal(value('provenWithoutCapabilityListed'), deficitIds, 'the deficit list count equals its rows')
  assert.ok(value('initiativesListed') <= PLAN_INITIATIVE_ROWS, 'the list stays inside its row cap')
  assert.ok(value('provenWithoutCapabilityListed') <= PLAN_TASK_ROWS, 'the deficit list stays inside its row cap')
  assert.doesNotMatch(yaml, /^openTasksInJournal:/m, 'the journal task total is gone')
  assert.doesNotMatch(yaml, /^next:/m, 'the journal task list is gone')
  assert.doesNotMatch(yaml, /task-open-1/, 'a journal task without a requirement is not plan work')
  assert.doesNotMatch(yaml, /^initiatives: /m, 'the old ambiguous key is gone')
  assert.doesNotMatch(yaml, /^openTasks: /m, 'the old ambiguous key is gone')

  // ── the two projections count the same facts ───────────────────────────────────────────
  assert.equal(value('initiativesWithOpenWork'), withWork, 'plan.yaml and plan.md agree on the initiatives with work')
})

test('a closed task and a chore do not move the plan numbers; a planned capability is not a plan item', () => {
  const initiative = {
    id: 'init-a',
    title: 'A',
    status: 'active',
    requirements: [
      { id: 'R1', status: 'proven', capability: 'The owner can see the proven capability.' },
      { id: 'R2', status: 'planned', capability: 'The owner can see the planned capability.' },
    ],
    trace: [],
  }
  const plan = renderPlan([initiative], {
    tasks: [
      { id: 'TASK-1', title: 'A closed task', status: 'done' },
      { id: 'TASK-2', title: 'A chore', status: 'active', chore: true, choreReason: 'cleanup' },
    ],
  }, [])
  assert.match(plan, /\| init-a — A \| active \| 1 из 2 \| R2 \| — \|/)
  assert.doesNotMatch(plan, /TASK-1|TASK-2/, 'the plan does not count a closed task or a chore')
})

/*
PROOF: a case that stopped being verified returns its requirement to work in the plan
Behavior: a requirement whose analysis status is confirmed stops counting as confirmed the moment a
  case that names it (through the REQ's analysisRef bridge to the analysis requirement) is stale,
  failing, flaky or superseded; the SAME requirement row moves to "Осталось", the case and the day
  it changed are named under "Требования без доказательства", and plan.yaml lists the initiative
  under work with a lower confirmed count. When the case is verified again the count and both lists
  go back. No requirement row, analysis record or plan row is created by the return, and plan.yaml
  stays inside its 4096-byte budget.
Fails when: a fallen case still counts as proof (the pre-fix shape), the reason is a bare number,
  the return duplicates the initiative row, or the return survives the case going back to verified.
Production path: plugins/project-state/lib/views.mjs (planSections through renderPlan and
  renderPlanYaml); the state core passes loadCases() into both in regenerateViews().
*/
test('a case that stopped being verified returns its requirement to work', () => {
  const initiative = {
    id: 'init-a',
    title: 'Initiative A',
    status: 'active',
    requirements: [
      { id: 'R1', status: 'proven', capability: 'The owner can see the first capability.' },
      { id: 'R2', status: 'proven', capability: 'The owner can see the second capability.' },
      { id: 'R3', status: 'proven', capability: 'The owner can see the third capability.' },
    ],
    trace: [],
  }
  // The case records name the STATE REQ; the plan names the ANALYSIS requirement. analysisRef is
  // the bridge the derivation reads.
  const model = {
    tasks: [],
    reqs: [
      { id: 'REQ-1', status: 'done', analysisRef: { initiative: 'init-a', requirementId: 'R1' }, tasks: [], tests: [], decisions: [] },
      { id: 'REQ-2', status: 'done', analysisRef: { initiative: 'init-a', requirementId: 'R2' }, tasks: [], tests: [], decisions: [] },
      { id: 'REQ-3', status: 'done', analysisRef: { initiative: 'init-a', requirementId: 'R3' }, tasks: [], tests: [], decisions: [] },
    ],
  }
  // R1 falls; R2 stays verified; R3 has a stale case AND a verified one, so its proof still stands.
  const cases = (status) => [
    { id: 'case-r1', reqId: 'REQ-1', status, updatedAt: '2026-11-29T10:00:00.000Z', runs: [] },
    { id: 'case-r2', reqId: 'REQ-2', status: 'verified', updatedAt: '2026-11-28T10:00:00.000Z', runs: [] },
    { id: 'case-r3a', reqId: 'REQ-3', status: 'stale', updatedAt: '2026-11-27T10:00:00.000Z', runs: [] },
    { id: 'case-r3b', reqId: 'REQ-3', status: 'verified', updatedAt: '2026-11-26T10:00:00.000Z', runs: [] },
  ]

  // ── red: the case fell to stale ─────────────────────────────────────────────────────────────
  const stale = renderPlan([initiative], model, cases('stale'))
  assert.match(stale, /\| init-a — Initiative A \| active \| 2 из 3 \| R1 \| — \|/, 'the returned requirement is not confirmed and is listed as remaining')
  assert.match(stale, /## Требования без доказательства \(1\)/)
  assert.match(stale, /- init-a\/R1: case-r1 — stale, 2026-11-29/, 'the reason names the case and the day')
  assert.doesNotMatch(stale, /- init-a\/R3/, 'a requirement with a verified case beside a fallen one keeps its proof')
  assert.equal((stale.match(/^\| init-a /gm) ?? []).length, 1, 'the return does not duplicate the initiative row')
  const staleYaml = renderPlanYaml([initiative], model, cases('stale'))
  assert.match(staleYaml, /id: "init-a"/, 'the initiative is back in the work list')
  assert.match(staleYaml, /confirmed: 2/)
  assert.ok(Buffer.byteLength(staleYaml, 'utf8') <= PLAN_YAML_LIMIT_BYTES, 'plan.yaml stays inside its byte budget')

  // ── green: the case is verified again ───────────────────────────────────────────────────────
  const verified = renderPlan([initiative], model, cases('verified'))
  assert.match(verified, /\| init-a — Initiative A \| active \| 3 из 3 \| — \| — \|/)
  assert.doesNotMatch(verified, /Требования без доказательства/)
  const verifiedYaml = renderPlanYaml([initiative], model, cases('verified'))
  assert.match(verifiedYaml, /work: \[\]/, 'an all-confirmed initiative is not in the work list')
  assert.doesNotMatch(verifiedYaml, /id: "init-a"/)

  // A record with no REQ row still names its own fallen case by the analysis id.
  const direct = renderPlan(
    [{ id: 'init-b', title: 'B', status: 'active', requirements: [{ id: 'R9', status: 'proven', capability: 'The owner can see R9.' }], trace: [] }],
    { tasks: [], reqs: [] },
    [{ id: 'case-r9', reqId: 'R9', status: 'failing', updatedAt: '2026-11-29T10:00:00.000Z', runs: [] }],
  )
  assert.match(direct, /- init-b\/R9: case-r9 — failing, 2026-11-29/)
})

/*
PROOF: the state index carries the full initiative title the plan view had to cut
Behavior: renderIndex() lists every analysis record with its WHOLE title beside the req rows, so the
  panel can draw the card without the ellipsis plan.md and plan.yaml use to stay inside their byte
  budgets. The plan view keeps its cut title and its 4096-byte cap; the index keeps every key the
  panel already reads.
Fails when: a title in the index is cut, the index loses an existing key, or plan.yaml grows past
  PLAN_YAML_LIMIT_BYTES for a long title.
Production path: plugins/project-state/lib/views.mjs (renderIndex through renderViews); the panel
  reads state/views/index.json on its first paint.
*/
test('the index carries the full initiative title while the plan view keeps its cut one', () => {
  const longTitle = 'An initiative title that is far longer than the ninety characters one plan row can spend, so the plan view must cut it with an ellipsis and only the index can carry the whole name'
  const initiatives = [{ id: 'init-a', title: longTitle, status: 'active', requirements: [], trace: [] }]
  const model = { reqs: [], tasks: [], tests: [], decisions: [] }
  const index = JSON.parse(renderIndex(model, { initiatives }))
  assert.equal(index.initiatives.length, 1)
  assert.equal(index.initiatives[0].id, 'init-a')
  assert.equal(index.initiatives[0].title, longTitle, 'the index carries the whole title')
  assert.equal(index.initiatives[0].status, 'active')
  for (const key of ['counts', 'reqs', 'tasks', 'tests', 'decisions']) assert.ok(key in index, 'the existing key ' + key + ' keeps its name')
  // The plan view keeps the cut, which is exactly why the index has to carry the whole one.
  const plan = renderPlan(initiatives, model)
  assert.match(plan, /…/)
  assert.ok(!plan.includes(longTitle), 'the plan view does not carry the whole title')
  const yaml = renderPlanYaml(initiatives, model)
  assert.ok(Buffer.byteLength(yaml, 'utf8') <= PLAN_YAML_LIMIT_BYTES, 'plan.yaml stays inside its byte budget')
})



