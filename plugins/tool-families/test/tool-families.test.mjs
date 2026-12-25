/*
PROOF: a tool restriction is recomputed when the global tool surface changes
Behavior: after a preset's allow-list restriction is applied, a new global tool appears; the next
  step lifts the old restriction and installs a new deny that includes the new tool, so the
  allow-list complement still decides the visible global surface. A session whose preset has no
  policy row is neither probed nor restricted.
Fails when: applyTo returns early on an unchanged preset and the new tool stays visible, or a
  no-policy preset (PTC/standard) starts paying for a policy probe or restriction.
Production path: plugins/tool-families/tool-families.mjs (applyTo, restrictableNames fingerprint).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../tool-families.mjs'

function harness({ preset = 'backend', families = { backend: { allow: ['read'] } } } = {}) {
  const handlers = new Map()
  const restricts = []
  const lifted = []
  const schemas = ['read', 'bash', 'mcp__godot__scene_open'].map((name) => ({ name, description: '', inputSchema: { type: 'object' } }))
  const names = () => schemas.map((schema) => schema.name)
  const ctx = {
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, [])
      handlers.get(event).push(handler)
    },
    provide(_name, service) { return service },
    effect(fn) { fn(); return () => {} },
    get() { return undefined },
    tools: { schemas: () => schemas },
    logger: { info() {} },
    systemPrompt: { section() {} },
  }
  ctx.root = ctx
  apply(ctx, { families, projectMarkers: {} })
  const agent = {
    session: { id: 'tool-families-test', header: { agentPreset: preset, cwd: process.cwd() } },
    ctx: {
      tools: {
        schemas: () => schemas,
        restrict(filter) {
          if ((filter.deny ?? []).includes('__tool_families_probe__')) {
            throw new Error('tools.restrict() names unknown global tool "__tool_families_probe__"; known global tools: ' + names().join(', '))
          }
          restricts.push(filter)
          return () => lifted.push(filter)
        },
      },
    },
  }
  const run = async (event) => {
    for (const handler of handlers.get(event) ?? []) {
      if (event === 'agent/pre-step') await handler({ agent }, async () => {})
      else await handler({ agent })
    }
  }
  return {
    restricts,
    lifted,
    created: () => run('agent/created'),
    preStep: () => run('agent/pre-step'),
    addTool: (name) => schemas.push({ name, description: '', inputSchema: { type: 'object' } }),
  }
}

test('a new global tool outside the allow list is denied by the recomputed restriction', async () => {
  const env = harness()
  await env.created()
  assert.equal(env.restricts.length, 1, 'the first pass installs one restriction')
  assert.ok(!(env.restricts[0].deny ?? []).includes('mcp__late_bridge__new'), 'the new tool did not exist yet')

  env.addTool('mcp__late_bridge__new')
  await env.preStep()
  assert.equal(env.restricts.length, 2, 'the changed tool surface recomputes the restriction')
  assert.ok(env.lifted.length >= 1, 'the old restriction is lifted instead of stacked')
  assert.ok((env.restricts[1].deny ?? []).includes('mcp__late_bridge__new'), 'the new tool outside allow is denied')
})

test('a session without a policy row is neither probed nor restricted', async () => {
  const env = harness({ preset: 'ptc', families: { backend: { allow: ['read'] } } })
  await env.created()
  await env.preStep()
  assert.equal(env.restricts.length, 0)
  assert.equal(env.lifted.length, 0)
})
