/*
PROOF: state-feed reports a child stopped between turns to the root that delegated it
Behavior: when a delegated child session's turn ends without completing — the owner interrupted
  it by hand, it failed, or it ran out of room — the feed posts one notice to the subagent tree
  root, naming the child's model-facing name and the reason, without the root polling the board.
  An idle root is woken with followup; a running root receives steer. The source is a `notice`
  with a bounded summary.
Fails when: a manual interrupt (`turn/end` aborted by `user`; no `subagent/end` and no
  settlement notice exist for a continuable child) reaches the root with nothing, the notice is
  injected without waking an idle root, a notice names no child or reason, a settled child whose
  direct parent is the root gets a second notice the harness already sends, or a completed turn,
  a parent-initiated stop, or the root's own turn end produces a notice.
Production path: plugins/state-feed/index.mjs (apply, session/event handler) with
  lib/feed.mjs (childStoppedMessage); the notice reaches the root through its own Agent
  followup/steer (dsh-agent-loop/lib/index.js:579-587) and wakes an idle driver.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../index.mjs'

/** A fake host carrying the two services the child-stopped notice reads and the registered handlers. */
const host = ({ agents, subagents }) => {
  const handlers = { 'agent/created': [], 'agent/pre-step': [], 'session/event': [] }
  const ctx = {
    on(event, handler) {
      if (handlers[event] !== undefined) handlers[event].push(handler)
    },
    get(name) {
      if (name === 'agents') return { get: (id) => agents.get(id) }
      if (name === 'subagents') return subagents
      return undefined
    },
    logger: { warn() {} },
  }
  return { ctx, handlers }
}

/** Append one durable session event through the real feed handlers. */
const sessionEvent = async (env, session, event) => {
  for (const handler of env.handlers['session/event']) await handler(session, event)
}

const rootOf = (id = 'root-1', status = 'idle') => {
  const seen = { followup: [], steer: [], inject: [] }
  return {
    seen,
    agent: {
      id,
      status,
      session: { id, header: { cwd: '/tmp/state-feed', delegationDepth: 0 } },
      followup(message) { seen.followup.push(message) },
      steer(message) { seen.steer.push(message) },
      inject(message) { seen.inject.push(message) },
    },
  }
}

const parked = { id: 'parked-1', role: 'user', content: [{ type: 'text', text: 'queued steer' }], source: { kind: 'user' } }
const childOf = (id, parentId, pending = [parked]) => ({
  id,
  status: 'idle',
  inbox: { nextTurn: [], nextStep: pending },
  session: { id, header: { cwd: '/tmp/state-feed', origin: 'subagent', delegationDepth: 1, parentSession: parentId } },
})

const envFor = ({ root, child, name = 'ux-ui' }) => {
  const env = host({
    agents: new Map([[root.id, root], [child.id, child]]),
    subagents: {
      rootOf: () => root,
      namesOf: (agent) => (agent.id === root.id ? { self: 'lead' } : { self: name, parent: 'lead' }),
    },
  })
  apply(env.ctx)
  return env
}

const turnEnd = (reason) => ({ type: 'turn/end', data: { turn: 3, reason } })

test('manual interrupt of an idle-root child posts one notice and wakes the root', async () => {
  const { agent: root, seen } = rootOf()
  const child = childOf('child-1', root.id)
  const env = envFor({ root, child })
  await sessionEvent(env, child.session, turnEnd({ kind: 'aborted', reason: { kind: 'user' } }))
  assert.equal(seen.followup.length, 1)
  assert.equal(seen.steer.length, 0)
  assert.equal(seen.inject.length, 0)
  const notice = seen.followup[0]
  assert.equal(notice.role, 'user')
  assert.equal(typeof notice.id, 'string')
  assert.ok(notice.id.length > 0)
  const text = notice.content[0].text
  assert.match(text, /Background subagent ux-ui was interrupted by hand before it finished\./)
  assert.match(text, /will do no further work unless you send it more/)
  assert.equal(notice.source.kind, 'state-feed')
  assert.equal(notice.source.form, 'notice')
  assert.ok(notice.source.summary.length <= 120)
})

test('a running root takes the notice at its next step (steer)', async () => {
  const { agent: root, seen } = rootOf('root-1', 'running')
  const child = childOf('child-2', root.id)
  const env = envFor({ root, child })
  await sessionEvent(env, child.session, turnEnd({ kind: 'aborted', reason: { kind: 'user' } }))
  assert.equal(seen.followup.length, 0)
  assert.equal(seen.steer.length, 1)
  assert.match(seen.steer[0].content[0].text, /was interrupted by hand/)
})

test('an error end of a resident child reaches the root through the same path', async () => {
  const { agent: root, seen } = rootOf()
  const child = childOf('child-3', root.id)
  const env = envFor({ root, child })
  await sessionEvent(env, child.session, turnEnd({ kind: 'error', error: { message: 'timeout', code: 'UNKNOWN' } }))
  assert.equal(seen.followup.length, 1)
  assert.match(seen.followup[0].content[0].text, /Background subagent ux-ui failed before it finished\./)
})

test('a completed turn, a parent stop and the root turn stay quiet', async () => {
  const { agent: root, seen } = rootOf()
  const child = childOf('child-4', root.id)
  const env = envFor({ root, child })
  await sessionEvent(env, child.session, turnEnd({ kind: 'completed' }))
  await sessionEvent(env, child.session, turnEnd({ kind: 'aborted', reason: { kind: 'parent' } }))
  await sessionEvent(env, child.session, turnEnd({ kind: 'aborted', reason: { kind: 'disposed' } }))
  await sessionEvent(env, root.session, turnEnd({ kind: 'aborted', reason: { kind: 'user' } }))
  assert.equal(seen.followup.length, 0)
  assert.equal(seen.steer.length, 0)
})

test('a child with an empty inbox settles to the root: the harness notice owns it', async () => {
  const { agent: root, seen } = rootOf()
  // Empty inbox: watchLocalSettlement settles the activation and notifySettlement tells this root.
  const child = childOf('child-5', root.id, [])
  const env = envFor({ root, child })
  await sessionEvent(env, child.session, turnEnd({ kind: 'aborted', reason: { kind: 'user' } }))
  assert.equal(seen.followup.length, 0)
  assert.equal(seen.steer.length, 0)
})

test('a settled child whose direct parent is below the root still reports to the root', async () => {
  const { agent: root, seen } = rootOf()
  const child = childOf('child-6', 'mid-1', [])
  const env = envFor({ root, child })
  await sessionEvent(env, child.session, turnEnd({ kind: 'error', error: { message: 'timeout', code: 'UNKNOWN' } }))
  assert.equal(seen.followup.length, 1)
  assert.match(seen.followup[0].content[0].text, /failed before it finished/)
})
