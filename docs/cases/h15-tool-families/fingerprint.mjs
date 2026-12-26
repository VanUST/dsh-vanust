/*
PURPOSE   R-H59 independent acceptance: the tool-families restriction is recomputed when the
          global tool surface changes; a new tool outside the allow list is denied on the next
          application, the old restriction is lifted instead of stacked, a session without a
          project.godot marker and without an allow for mcp__godot__* gets no Godot tools and
          cannot call the live editor, and a session whose preset has no policy row (PTC) keeps
          its full surface without a probe or restriction.
INPUTS    plugins/tool-families/tool-families.mjs apply() over the real test registry shape
          (tools.schemas, agent-scoped tools.restrict with disposer) and a temp cwd with no
          project.godot; the product tool-families test file.
OUTPUTS   exit 0 with ok true and CASE_SUMMARY metrics ok 1 coveredCriterionIds AC-1..AC-3;
          exit 1 at the first failed expectation.
KEYWORDS  H15, R-H59, tool-families, allow, MCP, godot, fingerprint, PTC, AC-1, AC-2, AC-3
*/
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply } from '../../../plugins/tool-families/tool-families.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

function harness({ preset = 'backend', families = { backend: { allow: ['read'] } }, cwd, projectMarkers = {} } = {}) {
  const handlers = new Map()
  const restricts = []
  const lifted = []
  const provided = new Map()
  const schemas = ['read', 'bash', 'mcp__godot__scene_open'].map((name) => ({ name, description: '', inputSchema: { type: 'object' } }))
  const ctx = {
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, [])
      handlers.get(event).push(handler)
    },
    provide(name, service) { provided.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    get() { return undefined },
    tools: { schemas: () => schemas },
    logger: { info() {} },
    systemPrompt: { section() {} },
  }
  ctx.root = ctx
  apply(ctx, { families, projectMarkers })
  const agent = {
    session: { id: 'tool-families-case', header: { agentPreset: preset, cwd } },
    ctx: {
      tools: {
        schemas: () => schemas,
        restrict(filter) {
          for (const name of filter.deny ?? []) {
            if (!schemas.some((schema) => schema.name === name)) throw new Error('tools.restrict() names unknown global tool ' + name)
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
  const visibleNames = () => {
    const deny = new Set(restricts.at(-1)?.deny ?? [])
    return schemas.map((schema) => schema.name).filter((name) => !deny.has(name))
  }
  const canCall = (name) => visibleNames().includes(name)
  return {
    restricts,
    lifted,
    provided,
    schemas,
    agent,
    created: () => run('agent/created'),
    preStep: () => run('agent/pre-step'),
    addTool: (name) => schemas.push({ name, description: '', inputSchema: { type: 'object' } }),
    visibleNames,
    canCall,
  }
}

const tempDir = mkdtempSync(join(tmpdir(), 'h15-tool-families-'))
try {
  assert.equal(existsSync(join(tempDir, 'project.godot')), false, 'the session cwd has no project.godot')

  // AC-1/AC-2: restriction applied; a late global tool outside allow is denied on the next pass.
  const env = harness({ cwd: tempDir, projectMarkers: { 'mcp__godot__*': 'project.godot' } })
  await env.created()
  assert.equal(env.restricts.length, 1, 'the first application installs one restriction')
  assert.ok((env.restricts[0].deny ?? []).includes('bash'), 'a tool outside allow is denied')
  assert.ok((env.restricts[0].deny ?? []).includes('mcp__godot__scene_open'), 'the Godot tool is denied without an allow')
  assert.equal(env.canCall('mcp__godot__scene_open'), false, 'the Godot tool is absent from the visible set')
  const service = env.provided.get('toolFamilies')
  assert.ok(service, 'the toolFamilies service is published')
  assert.equal(service.allows(env.agent, 'mcp__godot__scene_open'), false, 'the session cannot call the Godot tool')
  assert.equal(service.allows(env.agent, 'read'), true, 'an allowed tool stays callable')
  assert.ok(!(env.restricts[0].deny ?? []).includes('mcp__late_bridge__new'), 'the late tool did not exist in the first pass')

  env.addTool('mcp__late_bridge__new')
  await env.preStep()
  assert.equal(env.restricts.length, 2, 'the changed global tool surface recomputes the restriction')
  assert.ok(env.lifted.length >= 1, 'the old restriction is lifted instead of stacked')
  assert.equal(env.lifted[0], env.restricts[0], 'the lifted restriction is the previously installed one')
  assert.ok((env.restricts[1].deny ?? []).includes('mcp__late_bridge__new'), 'the new tool outside allow is denied')
  assert.ok((env.restricts[1].deny ?? []).includes('mcp__godot__scene_open'), 'the recomputed restriction still denies Godot')
  assert.equal(env.canCall('mcp__late_bridge__new'), false, 'the late tool is absent from the visible set')
  assert.equal(env.canCall('read'), true, 'the allowed tool remains visible after recompute')

  // AC-1: a new tool that matches allow stays visible after the recompute.
  const allowedEnv = harness({
    cwd: tempDir,
    families: { backend: { allow: ['read', 'mcp__ok__*'] } },
    projectMarkers: { 'mcp__godot__*': 'project.godot' },
  })
  await allowedEnv.created()
  allowedEnv.addTool('mcp__ok__new')
  await allowedEnv.preStep()
  assert.equal(allowedEnv.restricts.length, 2, 'the changed surface recomputes with an allow pattern too')
  assert.ok(!(allowedEnv.restricts[1].deny ?? []).includes('mcp__ok__new'), 'a new tool matching allow is not denied')
  assert.equal(allowedEnv.canCall('mcp__ok__new'), true, 'a new tool matching allow stays visible')

  // AC-3: a session with no policy row (PTC) is neither probed nor restricted and keeps its surface.
  const ptcEnv = harness({
    preset: 'ptc',
    cwd: tempDir,
    families: { backend: { allow: ['read'] } },
    projectMarkers: { 'mcp__godot__*': 'project.godot' },
  })
  await ptcEnv.created()
  await ptcEnv.preStep()
  assert.equal(ptcEnv.restricts.length, 0, 'PTC has no restriction installed')
  assert.equal(ptcEnv.lifted.length, 0, 'PTC has no old restriction to lift')
  assert.equal(ptcEnv.canCall('mcp__godot__scene_open'), true, 'PTC keeps its full tool surface')
  const ptcService = ptcEnv.provided.get('toolFamilies')
  assert.equal(ptcService.allows(ptcEnv.agent, 'mcp__godot__scene_open'), true, 'PTC is out of policy and admits the tool')

  // AC-3: the product tests for the recompute pass.
  execFileSync(process.execPath, ['--test', 'plugins/tool-families/test/tool-families.test.mjs'], { cwd: root, encoding: 'utf8', stdio: 'pipe' })

  if (control !== '') throw new Error('unexpected negative control for the H15 live case: ' + control)
  console.log(JSON.stringify({
    ok: true,
    check: 'h15-tool-families',
    recomputed: { firstDeny: env.restricts[0].deny.length, secondDeny: env.restricts[1].deny.length, lifted: env.lifted.length },
    lateToolDenied: env.canCall('mcp__late_bridge__new') === false,
    allowedToolVisible: allowedEnv.canCall('mcp__ok__new') === true,
    godotAbsentWithoutMarker: env.canCall('mcp__godot__scene_open') === false,
    ptcRestrictions: ptcEnv.restricts.length,
  }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} finally {
  rmSync(tempDir, { recursive: true, force: true })
}
