/*
PROOF: project-state projections
Behavior: regenerateViews() writes digest.md (hard-capped), board.md, traceability.md, one
  mermaid map per REQ, snapshot.md and a machine-readable index.json with the REQ ↔ TASK ↔
  TEST ↔ evidence links; a second run on unchanged state is byte-identical; verify() reports a
  hand-edited projection as view_modified and regeneration repairs it; the index carries every
  REQ's tasks and tests and every TEST's reqId and evidenceRefs; the snapshot carries the count of
  agents the ledger records as working.
Fails when: two regenerations differ, a manual edit goes unnoticed, the index drops a link, or
  the digest grows past its byte cap.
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
import { PLAN_INITIATIVE_ROWS, PLAN_TASK_ROWS, PLAN_YAML_LIMIT_BYTES, renderPlan, renderPlanYaml } from '../lib/views.mjs'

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
PROOF: the plan's counters agree with the lists printed beside them
Behavior: plan.md states the initiatives total, the initiatives with open tasks, the initiatives
  with unfinished requirements and the journal's open tasks; each number equals the length of the
  list under it (table rows, initiative blocks, bullets). plan.yaml names its four counters as a
  pair per view - what exists and what is listed - so a capped list of ten cannot be read as a
  total of thirty. Both projections derive the same numbers from the same planSections() call.
Fails when: a header number counts one set and the list under it shows another (the pre-fix
  header said "0 open tasks" above six of them), or plan.yaml reports a total where it printed a
  capped list, or the two files disagree about the same fact.
Production path: plugins/project-state/lib/views.mjs (renderPlan, renderPlanYaml) through
  planSections; the state core writes them in regenerateViews.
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
      requirements: [{ id: 'R1', status: 'planned' }, { id: 'R2', status: 'planned' }],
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
    assert.doesNotMatch(plan, /Открытых задач журнала:/)
    assert.doesNotMatch(yaml, /^initiativesListed:/m)
    return
  }

  // ── plan.md: every number in the header is the length of the list under it ──────────────
  const header = /Инициатив: (\d+); с открытыми задачами: (\d+); с несделанными требованиями: (\d+)\. Открытых задач журнала: (\d+); из них связаны с инициативой: (\d+)\./.exec(plan)
  assert.notEqual(header, null, 'the plan.md header no longer states both counts:\n' + plan.split('\n').slice(0, 8).join('\n'))
  const [, initiativesTotal, initiativeBlocks, withWork, journalOpen, tracedOpen] = header.map(Number)
  const lines = plan.split('\n')
  const tableRows = lines.filter((line) => line.startsWith('| ') && !line.startsWith('| Инициатива') && !line.startsWith('|---')).length
  assert.equal(initiativesTotal, tableRows, 'the initiatives total must equal the table rows')
  const initiativeHeading = /^## Открытые задачи инициатив \((\d+) инициатив, (\d+) задач\)$/m.exec(plan)
  assert.notEqual(initiativeHeading, null, 'the initiative section no longer names its own counts')
  const sectionStart = lines.findIndex((line) => /^## Открытые задачи инициатив/m.test(line))
  const journalStart = lines.findIndex((line) => /^## Открытые задачи журнала/m.test(line))
  assert.ok(sectionStart >= 0 && journalStart > sectionStart, 'both open-work sections must be there')
  const initiativeSection = lines.slice(sectionStart, journalStart)
  assert.equal(Number(initiativeHeading[1]), initiativeSection.filter((line) => line.startsWith('### ')).length, 'initiative blocks under the heading')
  assert.equal(Number(initiativeHeading[2]), initiativeSection.filter((line) => line.startsWith('- ')).length, 'tasks listed under the initiatives')
  assert.equal(initiativeBlocks, Number(initiativeHeading[1]), 'the header and the section count the same initiatives')
  assert.equal(tracedOpen, Number(initiativeHeading[2]), 'the header and the section count the same tasks')
  const journalHeading = /^## Открытые задачи журнала \((\d+)\)$/.exec(lines[journalStart])
  assert.notEqual(journalHeading, null)
  assert.equal(journalOpen, Number(journalHeading[1]), 'the header and the section count the same open tasks')
  assert.equal(Number(journalHeading[1]), lines.slice(journalStart + 1).filter((line) => line.startsWith('- ')).length, 'bullets under the journal heading')
  // The two numbers are different facts, and both are right for this input.
  assert.equal(initiativeBlocks, 2)
  assert.equal(withWork, 30)
  assert.equal(journalOpen, 12)
  assert.equal(tracedOpen, 3)

  // ── plan.yaml: total and listed, per view, with no ambiguous key ────────────────────────
  const value = (key) => {
    const match = new RegExp('^' + key + ': (\\d+)$', 'm').exec(yaml)
    assert.notEqual(match, null, 'plan.yaml lost the counter ' + key)
    return Number(match[1])
  }
  const workIds = (yaml.split(/^work:$/m)[1] ?? '').split(/^next:/m)[0].split('\n').filter((line) => line.startsWith('  - id:')).length
  const nextIds = (yaml.split(/^next:/m)[1] ?? '').split('\n').filter((line) => line.startsWith('  - id:')).length
  assert.equal(value('initiativesWithOpenWork'), 30, 'initiatives with unfinished work is the total')
  assert.equal(value('initiativesListed'), workIds, 'initiativesListed equals the rows printed under work:')
  assert.equal(value('openTasksInJournal'), 12, 'the journal total')
  assert.equal(value('openTasksListed'), nextIds, 'openTasksListed equals the rows printed under next:')
  assert.ok(value('initiativesListed') <= PLAN_INITIATIVE_ROWS, 'the list stays inside its row cap')
  assert.ok(value('openTasksListed') <= PLAN_TASK_ROWS, 'the next list stays inside its row cap')
  assert.doesNotMatch(yaml, /^initiatives: /m, 'the old ambiguous key is gone')
  assert.doesNotMatch(yaml, /^openTasks: /m, 'the old ambiguous key is gone')

  // ── the two projections count the same facts ───────────────────────────────────────────
  assert.equal(value('initiativesWithOpenWork'), withWork, 'plan.yaml and plan.md agree on the initiatives with work')
  assert.equal(value('openTasksInJournal'), journalOpen, 'plan.yaml and plan.md agree on the journal open tasks')
})


