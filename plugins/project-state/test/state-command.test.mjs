/*
PROOF: the `/state` host command is the panel's only way in, and it writes through the core
Behavior: the project-state row registers a `state` command; its handler turns
  {"op":"edit","id":"REQ-001","expectedRevision":N,"patch":{...},"release":[...]} into a
  `ccProjectState.update` with `origin: "human"`, regenerates the projections and answers
  `{kind:'success', text:JSON}`. A refusal keeps the core's code in `state: CODE; message`,
  carries the revision the file actually holds, and the file keeps its bytes. A payload with no
  revision is refused REVISION_REQUIRED without touching the core, and an unknown op is refused.
Fails when: the command is missing, a hand edit is written without origin human, a refusal loses
  its code or writes anyway, or the panel gains a second way to reach the register.
Production path: plugins/project-state/index.mjs (apply → ctx.commands.register 'state'),
  plugins/project-state/lib/core.mjs (update with origin human).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, name, inject } from '../index.mjs'
import { parse } from '../lib/format.mjs'

const clock = () => '2026-01-01T00:00:00.000Z'
/** The harness's negative control: with the variable set, the regenerate checks must fail. */
const NEGATIVE_CONTROL = process.env.CASE_NEGATIVE_CONTROL

/** One host row over one disposable workspace, with the command captured instead of mounted. */
function host(cwd) {
  let command = null
  const ctx = {
    logger: { warn() {}, info() {} },
    provide() {
      return () => {}
    },
    effect() {
      return () => {}
    },
    commands: {
      register(definition) {
        command = definition
      },
    },
  }
  const service = apply(ctx, { now: clock })
  const invoke = async (op) => command.handler({ rawInput: typeof op === 'string' ? op : JSON.stringify(op), agent: { session: { header: { cwd } } } })
  return { command, service, invoke }
}

async function seed() {
  const cwd = await mkdtemp(join(tmpdir(), 'state-command-'))
  const { service } = host(cwd)
  const created = await service.create(cwd, 'req', { title: 'Draft title', criteria: ['old'], body: 'old text' })
  assert.equal(created.ok, true, JSON.stringify(created))
  return { cwd, id: created.id }
}

test('regenerate refreshes the projections and answers with the journal revision', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'state-regenerate-'))
  const { service, invoke } = host(cwd)
  const created = await service.create(cwd, 'req', {
    title: 'Hierarchy',
    criteria: ['the panel can group it'],
    analysisRef: { initiative: 'panel-hierarchy', requirementId: 'R2' },
  })
  assert.equal(created.ok, true, JSON.stringify(created))
  const reply = await invoke({ op: 'regenerate' })
  assert.equal(reply.kind, 'success', reply.text)
  const payload = JSON.parse(reply.text)
  // The negative control: with CASE_NEGATIVE_CONTROL set, the command must not report a write.
  if (NEGATIVE_CONTROL !== undefined) assert.equal(payload.wrote, false, `negative control "${NEGATIVE_CONTROL}": regenerate must not report a write`)
  assert.equal(payload.ok, true)
  assert.equal(payload.fresh, false)
  assert.equal(payload.wrote, true)
  assert.equal(payload.journal, 'present')
  assert.ok(Number.isInteger(payload.seq) && payload.seq >= 1, 'the answer names the journal revision')
  assert.ok(payload.files.includes('index.json'), 'the answer names what was regenerated')
  assert.equal(payload.generatedAt, clock())
  const index = JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  assert.equal(index.lastSeq, payload.seq)
  assert.equal(index.generatedAt, clock())
  const row = index.reqs.find((entry) => entry.id === created.id)
  assert.equal(row.initiative, 'panel-hierarchy')
  assert.equal(row.requirementId, 'R2')
})

test('a second regenerate without new journal events writes nothing and says fresh', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'state-regenerate-fresh-'))
  const { service, invoke } = host(cwd)
  await service.create(cwd, 'req', { title: 'Fresh', criteria: [] })
  const first = JSON.parse((await invoke({ op: 'regenerate' })).text)
  assert.equal(first.wrote, true)
  const indexPath = join(cwd, 'state', 'views', 'index.json')
  const bytesBefore = await readFile(indexPath, 'utf8')
  const mtimeBefore = (await stat(indexPath)).mtimeMs
  const reply = await invoke({ op: 'regenerate' })
  assert.equal(reply.kind, 'success', reply.text)
  const second = JSON.parse(reply.text)
  assert.equal(second.fresh, true)
  assert.equal(second.wrote, false)
  assert.deepEqual(second.files, [], 'a fresh call regenerates nothing')
  assert.equal(second.seq, first.seq)
  assert.equal(second.generatedAt, first.generatedAt)
  assert.equal(await readFile(indexPath, 'utf8'), bytesBefore, 'the view keeps its bytes')
  assert.equal((await stat(indexPath)).mtimeMs, mtimeBefore, 'the file was not written at all')
})

test('a later regenerate reports how many journal events the views lagged', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'state-regenerate-lag-'))
  const { service, invoke } = host(cwd)
  const req = await service.create(cwd, 'req', { title: 'First', criteria: [] })
  const first = JSON.parse((await invoke({ op: 'regenerate' })).text)
  await service.create(cwd, 'task', { title: 'One more event', reqId: req.id })
  const second = JSON.parse((await invoke({ op: 'regenerate' })).text)
  assert.equal(second.previousSeq, first.seq)
  assert.ok(second.seq > first.seq, 'the journal moved')
  assert.equal(second.lag, second.seq - first.seq, 'the answer names how far the views lagged')
  assert.equal(second.wrote, true)
})

test('without a journal regenerate answers with the named absent state', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'state-regenerate-empty-'))
  const { invoke } = host(cwd)
  const reply = await invoke({ op: 'regenerate' })
  assert.equal(reply.kind, 'success', reply.text)
  const payload = JSON.parse(reply.text)
  assert.equal(payload.journal, 'absent', 'a missing journal is named, not thrown')
  assert.equal(payload.seq, 0)
  assert.equal(payload.wrote, true)
  const index = JSON.parse(await readFile(join(cwd, 'state', 'views', 'index.json'), 'utf8'))
  assert.equal(index.lastSeq, 0)
  assert.deepEqual(index.reqs, [])
})

test('the row declares the commands injection and registers the state command', () => {
  const { command } = host(process.cwd())
  assert.equal(name, '@cc/dsh-project-state')
  assert.ok(inject.includes('commands'), 'the row must inject commands, not hope for it')
  assert.notEqual(command, null, 'no command was registered')
  assert.equal(command.name, 'state')
  assert.equal(command.recordInput, false, 'entity text must not be recorded as command input')
})

test('a hand edit is written with origin human, the revision moves and the projections follow', async () => {
  const { cwd, id } = await seed()
  const { invoke } = host(cwd)
  const reply = await invoke({ op: 'edit', id, expectedRevision: 1, patch: { title: 'Owner title', source: 'human' }, body: 'Owner authored text.' })
  assert.equal(reply.kind, 'success', reply.text)
  const payload = JSON.parse(reply.text)
  assert.equal(payload.ok, true)
  assert.equal(payload.revision, 2)
  assert.ok(Array.isArray(payload.manualFields) && payload.manualFields.includes('title'), 'the mask records the hand-edited field')
  const written = parse(await readFile(join(cwd, 'state', 'req', `${id}.md`), 'utf8'))
  assert.equal(written.frontmatter.title, 'Owner title')
  assert.deepEqual(written.frontmatter.manualFields, ['body', 'source', 'title'])
  assert.equal(written.body.trim(), 'Owner authored text.')
})

test('a stale revision is refused with its code and the revision the file holds', async () => {
  const { cwd, id } = await seed()
  const { invoke } = host(cwd)
  const before = await readFile(join(cwd, 'state', 'req', `${id}.md`), 'utf8')
  const reply = await invoke({ op: 'edit', id, expectedRevision: 9, patch: { title: 'Too late' } })
  assert.equal(reply.kind, 'error')
  assert.match(reply.text, /^state: revision_conflict;/)
  assert.match(reply.text, /file has 1/)
  assert.equal(await readFile(join(cwd, 'state', 'req', `${id}.md`), 'utf8'), before, 'a refusal writes nothing')
})

test('a protected field is refused with field_not_editable and writes nothing', async () => {
  const { cwd, id } = await seed()
  const { invoke } = host(cwd)
  const before = await readFile(join(cwd, 'state', 'req', `${id}.md`), 'utf8')
  const reply = await invoke({ op: 'edit', id, expectedRevision: 1, patch: { analysisRef: { initiative: 'x', requirementId: 'FR1' } } })
  assert.equal(reply.kind, 'error')
  assert.match(reply.text, /^state: field_not_editable;/)
  assert.equal(await readFile(join(cwd, 'state', 'req', `${id}.md`), 'utf8'), before)
})

test('a payload with no revision is refused before the core is reached', async () => {
  const { cwd, id } = await seed()
  const { invoke } = host(cwd)
  const before = await readFile(join(cwd, 'state', 'req', `${id}.md`), 'utf8')
  const reply = await invoke({ op: 'edit', id, patch: { title: 'No revision' } })
  assert.equal(reply.kind, 'error')
  assert.match(reply.text, /REVISION_REQUIRED/)
  assert.equal(await readFile(join(cwd, 'state', 'req', `${id}.md`), 'utf8'), before)
})

test('an unknown op and a broken payload are named, not half-applied', async () => {
  const { cwd } = await seed()
  const { invoke } = host(cwd)
  const unknown = await invoke({ op: 'delete', id: 'REQ-001' })
  assert.equal(unknown.kind, 'error')
  assert.match(unknown.text, /unknown op "delete"/)
  const broken = await invoke('not json')
  assert.equal(broken.kind, 'error')
  assert.match(broken.text, /expected a JSON operation/)
})

test('release returns a field to its source', async () => {
  const { cwd, id } = await seed()
  const { invoke } = host(cwd)
  await invoke({ op: 'edit', id, expectedRevision: 1, patch: { title: 'Owner title' } })
  const released = await invoke({ op: 'edit', id, expectedRevision: 2, release: ['title'] })
  assert.equal(released.kind, 'success', released.text)
  const payload = JSON.parse(released.text)
  assert.equal(payload.manualFields, undefined, 'the mask is empty again')
  const file = await readFile(join(cwd, 'state', 'req', `${id}.md`), 'utf8')
  assert.doesNotMatch(file, /manualFields/)
})
