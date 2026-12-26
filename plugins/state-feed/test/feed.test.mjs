/*
PROOF: state-feed delivery contract
Behavior: a root session receives L1 exactly once as a model-visible message containing the
  digest, the open tasks, the last snapshot and the pointer paths (plan and architecture text
  stay out of the message); a workspace without state/views/digest.md gets
  nothing; a delegated worker gets nothing; at a turn boundary one aggregated L2 delta enters
  the step through the agent/pre-step decision only when the projection hash changed, capped at
  1200 bytes, and never twice in the same turn even when the state changes more than once.
  Both the first message and the delta name the active task count and list the open tasks
  (open, active and review; each count is that status's own) from state/views/board.md, at most
  twelve titles with a "+N more" line, and say "no open tasks" when there are none. The L2
  counts block carries the snapshot's - DEBT: line when the workspace has the analysis row, and
  says nothing about debt when it does not.
Fails when: L1 repeats, a worker or a stateless workspace receives an injection, L2 fires on an
  unchanged hash, a second change inside one turn produces a second delta, the pre-step
  participant writes the session itself (agent.inject() inside the hook, which parks the delta
  behind the step it was preparing), a capped delta keeps a section header with no rows, the
  full architecture or plan text is copied into an injected message, or the open-task section
  names a closed task, drifts past twelve titles, or is missing from L1.
Production path: plugins/state-feed/index.mjs (apply) with lib/feed.mjs; the loop appends the
  decision's messages as user/message (dsh-agent-loop/lib/index.js:873-878), so the state is in
  the conversation and "model-visible means logged" still holds.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ARCHITECTURE_PATH, L1_HEADER, L2_HEADER, L2_LIMIT_BYTES, composeL1, composeL2, readState, stateMessage } from '../lib/feed.mjs'
import { apply, isRootAgent } from '../index.mjs'

import { ARCH_PROBE, NEGATIVE_CONTROL, agentOf, created, host, human, preStep, workspace } from "./helpers.mjs"
import "./feed-board.mjs"

test('root receives L1 once, with the digest, the open tasks and the pointers', async () => {
  const { cwd } = await workspace()
  const env = host()
  apply(env.ctx)
  const { agent, injected } = agentOf(cwd)
  await created(env, agent)
  assert.equal(injected.length, 1)
  const text = injected[0].content[0].text
  assert.ok(text.startsWith(L1_HEADER))
  assert.match(text, /REQ 1 · TASK 1/)
  assert.match(text, /## Open tasks/)
  assert.match(text, /## Pointers/)
  assert.match(text, /state\/views\/plan\.md/)
  assert.match(text, /docs\/ARCHITECTURE\.md/)
  assert.equal(text.includes('name: probe'), false, 'L1 copied plan.yaml')
  assert.equal(text.includes('Architecture probe'), false, 'L1 copied the architecture page')
  assert.equal(injected[0].source.kind, 'state-feed')
  const decision = await preStep(env, agent, 2, 1, [human()])
  assert.equal(injected.length, 1, 'L1 is never repeated')
  assert.equal(decision.messages.length, 1, 'a first step with no delta enters only the claimed batch')
})

/*
PROOF: the architecture page is hashed and pointed at, never copied into the messages
Behavior: readState() hashes the raw docs/ARCHITECTURE.md bytes (an absent page and an empty one are
  two different hashes) and composeL1() carries only the pointer paths — digest, plan.md, coverage,
  snapshot and the architecture page — not the architecture text. When the architecture changes
  for a warm session, the next delta names the page path and appends no page text; a delta from
  any other change stays within L2_LIMIT_BYTES and carries no Architecture section.
Fails when: L1 or L2 carries the architecture body (the big repeated copy), the pointer to
  docs/ARCHITECTURE.md is missing, an architecture edit leaves the hash where it was, an absent
  page and an empty one share a hash, or every delta carries an Architecture section.
Production path: plugins/state-feed/lib/feed.mjs (readState, composeL1, composeL2),
  delivered by index.mjs as the first user/message and as the pre-step delta.
*/
test('L1 carries pointers instead of the architecture page text', async () => {
  const { cwd } = await workspace()
  const state = readState(cwd)
  const l1 = composeL1(state)
  assert.ok(l1.includes('## Pointers'), 'L1 has no pointers section')
  for (const path of ['state/views/digest.md', 'state/views/plan.md', 'state/views/coverage.json', ARCHITECTURE_PATH]) {
    assert.ok(l1.includes(`- ${path}`), `L1 does not point at ${path}`)
  }
  assert.equal(l1.includes('Architecture probe'), false, 'L1 copied the architecture page text')
  if (NEGATIVE_CONTROL !== undefined) assert.equal(l1.includes(ARCHITECTURE_PATH), false, `negative control "${NEGATIVE_CONTROL}": L1 must not point at the architecture page`)
})

test('an architecture page is part of the state hash; an edit moves it, absent and empty differ', async () => {
  const { cwd } = await workspace()
  const before = readState(cwd)
  await writeFile(join(cwd, ARCHITECTURE_PATH), ARCH_PROBE + '\n- a second invariant\n')
  const edited = readState(cwd)
  assert.notEqual(edited.hash, before.hash, 'an architecture edit left the state hash where it was')
  const absentCwd = (await workspace({ architecture: false })).cwd
  const emptyCwd = (await workspace()).cwd
  await writeFile(join(emptyCwd, ARCHITECTURE_PATH), '')
  const absent = readState(absentCwd)
  const empty = readState(emptyCwd)
  assert.equal(absent.architectureTag, 'absent')
  assert.equal(empty.architectureTag, 'empty')
  assert.notEqual(empty.hash, absent.hash, 'an empty page hashes like a missing one')
  if (NEGATIVE_CONTROL !== undefined) assert.equal(empty.hash, absent.hash, `negative control "${NEGATIVE_CONTROL}": the two states must share one hash`)
})

test('an architecture edit reaches a warm session as a pointer; a normal delta stays small', async () => {
  const { cwd, state: service, req } = await workspace()
  const env = host()
  apply(env.ctx)
  const { agent, injected } = agentOf(cwd)
  await created(env, agent)
  assert.equal(injected.length, 1)
  assert.equal(injected[0].content[0].text.includes(ARCH_PROBE.trim()), false, 'L1 copied the architecture page')
  // A change that is not the architecture: a new task. The delta stays a small delta.
  await service.create('task', { title: 'Second task', reqId: req.id })
  await service.regenerateViews()
  const normal = (await preStep(env, agent, 2, 1, [])).messages[0].content[0].text
  assert.ok(Buffer.byteLength(normal, 'utf8') <= L2_LIMIT_BYTES, 'the ordinary delta is ' + Buffer.byteLength(normal, 'utf8') + ' bytes')
  assert.equal(normal.includes('## Architecture'), false, 'an unchanged architecture travelled in the delta')
  // The architecture changes: the delta names the page path, not its text.
  const edit = '- a new invariant: the delta points at the page'
  await writeFile(join(cwd, ARCHITECTURE_PATH), ARCH_PROBE + '\n' + edit + '\n')
  const delta = (await preStep(env, agent, 3, 1, [])).messages[0].content[0].text
  assert.ok(delta.startsWith(L2_HEADER))
  assert.ok(delta.includes('## Architecture'), 'the architecture delta carries no section')
  assert.ok(delta.includes(ARCHITECTURE_PATH), 'the architecture delta does not point at the page')
  assert.equal(delta.includes(edit), false, 'the architecture delta copied the page text')
  assert.ok(Buffer.byteLength(delta, 'utf8') <= L2_LIMIT_BYTES + 128, 'the architecture delta is past the delta budget')
  if (NEGATIVE_CONTROL !== undefined) assert.equal(delta.includes('## Architecture'), false, `negative control "${NEGATIVE_CONTROL}": the delta must not carry the section`)
})

test('no state/views/digest.md means no injection at all', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'state-feed-empty-'))
  const env = host()
  apply(env.ctx)
  const { agent, injected } = agentOf(cwd)
  await created(env, agent)
  const claimed = [human()]
  const decision = await preStep(env, agent, 2, 1, claimed)
  assert.equal(injected.length, 0)
  assert.deepEqual(decision.messages, claimed)
})

test('a delegated worker receives neither L1 nor L2', async () => {
  const { cwd } = await workspace()
  const env = host()
  apply(env.ctx)
  const { agent, injected } = agentOf(cwd, { depth: 1 })
  await created(env, agent)
  const claimed = [human()]
  const decision = await preStep(env, agent, 2, 1, claimed)
  assert.equal(injected.length, 0)
  assert.deepEqual(decision.messages, claimed)
  assert.equal(isRootAgent(agent), false)
})

/*
PROOF: the delta enters the step through the decision, never through a session write in the hook
Behavior: the agent/pre-step participant awaits the rest of the waterfall and returns its
  decision with the delta appended after the claimed batch; agent.inject() is not called for L2,
  so the delta cannot be parked in the "next-step" inbox behind the step it was preparing, and a
  second step of the same turn adds no second delta.
Fails when: the participant calls agent.inject() before returning next() (the shipped defect: the
  message went to the next-step inbox, inject never wakes the driver, and a turn with no further
  step left the delta pending until a new user message woke it), or a turn gets two deltas.
*/
test('the delta enters the step decision and never the session inbox', async () => {
  const { cwd, state, req } = await workspace()
  const env = host()
  apply(env.ctx)
  const { agent, injected } = agentOf(cwd)
  await created(env, agent)
  assert.equal(injected.length, 1)
  await state.create('task', { title: 'Second task', reqId: req.id })
  await state.regenerateViews()
  const claimed = [human()]
  const decision = await preStep(env, agent, 3, 1, claimed)
  assert.equal(injected.length, 1, 'the pre-step participant makes no session write: no inject() call')
  assert.equal(decision.kind, 'enter')
  assert.equal(decision.messages.length, 2, 'the claimed batch plus exactly one delta')
  assert.equal(decision.messages[0], claimed[0])
  const delta = decision.messages[1]
  assert.equal(delta.source.kind, 'state-feed')
  assert.ok(delta.content[0].text.startsWith(L2_HEADER))
  // The next step of the same turn sees the newest hash already, so nothing is added again.
  const second = await preStep(env, agent, 3, 2, [])
  assert.equal(second.messages.length, 0, 'one delta per turn')
  assert.equal(injected.length, 1)
})

test('L2 fires once on a changed hash and not again in the same turn', async () => {
  const { cwd, state, req } = await workspace()
  const env = host()
  apply(env.ctx)
  const { agent, injected } = agentOf(cwd)
  await created(env, agent)
  assert.equal(injected.length, 1)
  // Unchanged state: a turn boundary adds nothing.
  assert.equal((await preStep(env, agent, 2, 1, [])).messages.length, 0)
  // A real change between turns: one delta, capped.
  await state.create('task', { title: 'Second task', reqId: req.id })
  await state.regenerateViews()
  const first = await preStep(env, agent, 3, 1, [])
  assert.equal(first.messages.length, 1)
  const delta = first.messages[0].content[0].text
  assert.ok(delta.startsWith(L2_HEADER))
  assert.ok(Buffer.byteLength(delta, 'utf8') <= L2_LIMIT_BYTES)
  // Two more changes inside turn 3 still produce no second delta for that turn.
  await state.create('task', { title: 'Third task', reqId: req.id })
  await state.regenerateViews()
  await preStep(env, agent, 3, 1, [])
  await preStep(env, agent, 3, 2, [])
  assert.equal(injected.length, 1)
  // The next turn sees the newest hash.
  const next = await preStep(env, agent, 4, 1, [])
  assert.equal(next.messages.length, 1)
  assert.ok(next.messages[0].content[0].text.startsWith(L2_HEADER))
})

test('L1 that missed agent/created arrives in the first step, before the delta', async () => {
  const { cwd } = await workspace()
  const env = host()
  apply(env.ctx)
  const { agent, injected } = agentOf(cwd)
  // No created event: the state appeared after the session began.
  const claimed = [human()]
  const decision = await preStep(env, agent, 2, 1, claimed)
  assert.equal(injected.length, 0)
  assert.equal(decision.messages.length, 2)
  assert.ok(decision.messages[0].content[0].text.startsWith(L1_HEADER))
  assert.equal(decision.messages[1], claimed[0])
})

test('the delta counts the evidence debt when the snapshot carries it', async () => {
  const snapshot = '# State snapshot\n\n- last journal event: 9\n- REQ: 3\n- DEBT: 11 (oldest alpha/FR1 since 2026-01-01T00:00:00.000Z)\n'
  const delta = composeL2({ digest: '', snapshot, hash: 'a'.repeat(64) }, 'b'.repeat(64))
  assert.match(delta, /## Counts/)
  assert.match(delta, /^- DEBT: 11 \(oldest alpha\/FR1 since 2026-01-01T00:00:00\.000Z\)$/m, 'the evidence debt travels in the same counts block as REQ/TASK/TEST')
  const without = composeL2({ digest: '', snapshot: '# State snapshot\n\n- last journal event: 9\n- REQ: 3\n', hash: 'a'.repeat(64) }, 'b'.repeat(64))
  assert.doesNotMatch(without, /^- DEBT:/m, 'a composition without the analysis row says nothing about debt')
})

test('composeL2 aggregates several changes into one bounded delta', async () => {
  const { cwd, state, req } = await workspace()
  const before = readState(cwd)
  await state.create('task', { title: 'A', reqId: req.id })
  await state.create('task', { title: 'B', reqId: req.id })
  await state.regenerateViews()
  const after = readState(cwd)
  const delta = composeL2(after, before.hash)
  assert.ok(delta.includes(L2_HEADER))
  assert.ok(Buffer.byteLength(delta, 'utf8') <= L2_LIMIT_BYTES)
  assert.match(delta, /- TASK: 3/)
  assert.equal(delta.includes('\n- TASK: 1\n'), false)
})

/*
PROOF: a capped delta does not end on a section header with no rows
Behavior: when the byte cap cuts a section before its rows, the header and the blank line after
  it are dropped with them and the truncation marker names where to read the rest.
Fails when: the kept prefix ends on "## Counts" (or any "## " header) followed by nothing but
  the marker — the artefact a reader saw as a header with no rows under it.
*/
test('a capped delta never leaves a section header with no rows', () => {
  // The snapshot's counts line is what usually makes a delta long; one long line pushes the
  // "## Counts" header past the budget while the header itself still fits.
  const snapshot = `- last journal event: ${'x'.repeat(4000)}\n- REQ: 1`
  const text = composeL2({ digest: '', snapshot, hash: 'a'.repeat(64) }, 'b'.repeat(64))
  assert.ok(Buffer.byteLength(text, 'utf8') <= L2_LIMIT_BYTES)
  assert.ok(text.includes('[state delta truncated; read state/views/digest.md]'))
  assert.equal(text.includes('## Counts'), false, 'the header went with the rows it introduced')
  const lines = text.split('\n')
  for (let index = 0; index < lines.length; index += 1) {
    if (!lines[index].startsWith('## ')) continue
    const rows = lines.slice(index + 1).filter((line) => line.trim() !== '' && !line.startsWith('['))
    assert.ok(rows.length > 0, `header "${lines[index]}" has no rows under it`)
  }
})

test('composeL1 keeps the digest, the snapshot and the pointers in a fixed order', async () => {
  const { cwd } = await workspace()
  const state = readState(cwd)
  const text = composeL1(state)
  const digestAt = text.indexOf(state.digest.trim())
  const snapshotAt = text.indexOf('## Last snapshot')
  const pointersAt = text.indexOf('## Pointers')
  assert.ok(digestAt >= 0 && snapshotAt > digestAt && pointersAt > snapshotAt)
})

/*
PROOF: an injected message carries the identity the session log requires
Behavior: every injected message has a fresh non-empty `id` alongside its role, source and
  content, so the harness's `adoptSessionEvent` accepts the user/message event it writes.
Fails when: the message is composed without an `id` (the defect shipped in 0.1.1: the session
  persisted the message verbatim and every later load was refused with "session event at seq N
  lacks an identified message"), or two injections reuse one identity.
*/
test('every injected message carries a fresh identity', async () => {
  const { cwd } = await workspace()
  const env = host()
  apply(env.ctx)
  const { agent, injected } = agentOf(cwd)
  await created(env, agent)
  const decision = await preStep(env, agent, 2, 1, [])
  assert.equal(injected.length, 1)
  const message = injected[0]
  assert.equal(typeof message.id, 'string')
  assert.ok(message.id.length > 0)
  assert.equal(message.role, 'user')
  assert.equal(message.source.kind, 'state-feed')
  assert.ok(Array.isArray(message.content))
  assert.equal(decision.messages.length, 0)
  // A second injection must not reuse the first identity.
  assert.notEqual(stateMessage('another').id, message.id)
})
