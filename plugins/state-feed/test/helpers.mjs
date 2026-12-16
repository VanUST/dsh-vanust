/*
PROOF: state-feed test fixtures
Behavior: a test workspace is created through the production project-state service and carries
  the architecture probe unless a test asks for an absent page; host() and agentOf() provide the
  fake host and agent shapes, and created()/preStep() drive the real feed handlers.
Fails when: the fixtures stop matching the production state service or agent contract, so the
  feed tests would pass against a harness that no longer mirrors the plugin.
*/
import { mkdtemp, mkdir, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createStateService } from "../../project-state/lib/core.mjs"
import { ARCHITECTURE_PATH } from "../lib/feed.mjs"

const clock = () => '2026-01-03T00:00:00.000Z'
/** The negative control: the harness sets this to prove the case can fail at all. */
const NEGATIVE_CONTROL = process.env.CASE_NEGATIVE_CONTROL

/** The architecture page a test workspace carries unless a test asks for an absent one. */
const ARCH_PROBE = '# Architecture probe\n\nThe feed reads projections; the architecture section is bounded.\n'

/** A fake host: collects handlers and every injected message. */
function host() {
  const handlers = { 'agent/created': [], 'agent/pre-step': [] }
  const ctx = {
    on(event, handler) {
      if (handlers[event] !== undefined) handlers[event].push(handler)
    },
    logger: { warn() {} },
  }
  return { ctx, handlers }
}

const created = async (env, agent) => {
  for (const handler of env.handlers['agent/created']) await handler({ agent })
}

/**
 * Run one pre-step. `claimed` is the batch the harness claimed before the waterfall, and
 * `next` enters the step with it — the shape dsh-agent-loop/lib/index.js:683-710 gives a
 * participant. Returns the decision the participant chain produced.
 */
const preStep = async (env, agent, turn, step, claimed = []) => {
  let decision
  for (const handler of env.handlers['agent/pre-step']) {
    decision = await handler(
      { agent, turn, step, messages: claimed },
      async () => ({ kind: 'enter', messages: claimed }),
    )
  }
  return decision
}

const human = (text = 'continue') => ({ id: `human-${text}`, role: 'user', content: [{ type: 'text', text }], source: { kind: 'user' } })

function agentOf(cwd, { id = 'root-1', depth = 0, parent } = {}) {
  const injected = []
  const agent = {
    session: { id, header: { cwd, delegationDepth: depth, ...(parent === undefined ? {} : { parentSession: parent }) } },
    inject(message) {
      injected.push(message)
    },
  }
  return { agent, injected }
}

async function workspace({ architecture = true } = {}) {
  const cwd = await mkdtemp(join(tmpdir(), 'state-feed-'))
  const state = createStateService({ cwd, now: clock })
  const req = await state.create('req', { title: 'State feed', criteria: ['L1 once', 'L2 by hash'] })
  const task = await state.create('task', { title: 'Deliver the digest', reqId: req.id })
  await state.regenerateViews()
  await writeFile(join(cwd, 'state', 'plan.yaml'), 'name: probe\nphase: delivery\n')
  if (architecture) {
    await mkdir(join(cwd, 'docs'), { recursive: true })
    await writeFile(join(cwd, ARCHITECTURE_PATH), ARCH_PROBE)
  }
  return { cwd, state, req, task }
}

export { ARCH_PROBE, clock, created, host, human, NEGATIVE_CONTROL, agentOf, preStep, workspace }
