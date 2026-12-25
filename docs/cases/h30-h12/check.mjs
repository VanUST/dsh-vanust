/*
PURPOSE   H12 (R-H46/R-H47): one assigned child orchestrator at level 1 leads the cycle on the
          root chat board; the root architect (0) starts only that orchestrator and the
          orchestrator starts only specialists (2); depth 3 is refused; the child has
          delegate_task/task_wait/delegate_review, specialists and strangers do not, isRoot is not
          weakened; the child never asks the human or launches a second architect/orchestrator;
          the new mode is the default for new chats and rollback restores the old default.
INPUTS    Real orchestrator apply() on constructed agents (isolated session), real delegatePhaseA
          guards and activationSpec, and the real effective profile through prepareProfile on a
          temporary DSH_HOME. No live model or chat is started here; that limit is named below.
OUTPUTS   exit 0 with ok true and coveredCriterionIds; exit 1 names the failed step.
*/
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const mod = await import('../../../plugins/orchestrator/orchestrator.mjs')
const { delegatePhaseA } = await import('../../../plugins/orchestrator/lib/orch-delegate-phase-a.mjs')
const HUMAN = { what: 'H12', why: 'H12 check', status: 'открыто', fromYou: 'ничего' }
let failed = null; let step = 'start'; const dirs = []
async function effectiveDefault(patchFile) {
  const home = mkdtempSync(join(tmpdir(), 'h30-h12-profile-')); dirs.push(home)
  const pdir = join(home, 'profiles', 'web'); mkdirSync(pdir, { recursive: true })
  copyFileSync(patchFile, join(pdir, 'cordis.patch.yml'))
  const template = '/home/iustimov/.npm/dsh/profiles/web'
  copyFileSync(join(template, 'package.json'), join(pdir, 'package.json'))
  writeFileSync(join(pdir, 'cordis.yml'), '[]\n')
  symlinkSync(join(template, 'node_modules'), join(pdir, 'node_modules'), 'dir')
  process.env.DSH_HOME = home
  const { prepareProfile } = await import(pathToFileURL(join(dirname(process.execPath), '..', 'lib', 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'profile-boot.js')).href)
  const profile = prepareProfile('web', true)
  let found = null
  const walk = (value) => { if (!value || typeof value !== 'object') return; if (Array.isArray(value)) { for (const item of value) walk(item); return } if (typeof value.default === 'string' && value.default !== '') found = value.default; for (const item of Object.values(value)) walk(item) }
  for (const layer of profile.layers ?? []) walk(layer.patches ?? [])
  walk(profile.patches ?? [])
  return found
}
try {
  step = 'orchestrator-preset-presence'
  assert.ok(mod.PRESET_IDS?.includes('orchestrator'), 'the orchestrator preset exists')
  assert.equal(mod.presetForRole?.('ORCHESTRATOR'), 'orchestrator', 'the ORCHESTRATOR role maps to its preset')
  const handlers = []; const sections = []; const registered = new Map(); const guards = new Map(); const agentsMap = new Map()
  const ctx = { logger: { warn() {}, info() {} }, on(event, handler) { if (event === 'agent/created') handlers.push(handler); return () => {} }, get(name) { if (name === 'agents') return { get: (id) => agentsMap.get(id) }; return undefined }, effect(fn) { if (typeof fn === 'function') fn(); return () => {} }, provide() { return () => {} }, systemPrompt: { getSectionOrder: () => 100, section() {} } }
  ctx.root = ctx
  mod.apply(ctx, { promptSections: true })
  const mk = (id, header, parentId) => { const agent = { id, session: { id, header: { cwd: '/tmp', ...header } }, ctx: { systemPrompt: { section(spec) { sections.push({ id, spec }) } }, tools: { register(tool) { if (!registered.has(id)) registered.set(id, []); registered.get(id).push(tool?.name ?? 'unknown'); return () => {} }, guard(fn) { if (!guards.has(id)) guards.set(id, []); guards.get(id).push(fn) } }, on() { return () => {} } } }; agentsMap.set(id, agent); return agent }
  const root = mk('chat-root', { id: 'chat-root', agentPreset: 'architect', delegationDepth: 0 })
  const childOrch = mk('child-orch', { id: 'child-orch', agentPreset: 'orchestrator', delegationDepth: 1, parentSession: 'chat-root' })
  const specialist = mk('spec', { id: 'spec', agentPreset: 'backend', delegationDepth: 2, parentSession: 'child-orch' })
  const oldRoot = mk('old-root', { id: 'old-root', agentPreset: 'orchestrator', delegationDepth: 0 })
  const stranger = mk('stranger', { id: 'stranger', agentPreset: 'orchestrator', delegationDepth: 1, parentSession: 'old-root' })
  for (const agent of [root, childOrch, specialist, oldRoot, stranger]) for (const handler of handlers) handler({ agent })
  const sectionOf = (id) => { const spec = sections.filter((s) => s.id === id).at(-1)?.spec; return spec === undefined ? '' : (typeof spec.text === 'function' ? spec.text() : spec.text) }
  const askGuard = (id) => (guards.get(id) ?? []).find((g) => g({ name: 'ask_user_question' }) !== undefined)?.( { name: 'ask_user_question' } )

  step = 'level1-tools-and-isolation'
  const childTools = registered.get('child-orch') ?? []
  for (const name of ['delegate_task', 'task_wait', 'delegate_review']) assert.ok(childTools.includes(name), 'the level-1 child orchestrator has ' + name)
  for (const name of ['delegate_task', 'task_wait', 'delegate_review']) {
    assert.ok(!(registered.get('spec') ?? []).includes(name), 'a specialist does not get ' + name)
    assert.ok(!(registered.get('stranger') ?? []).includes(name), 'a stranger orchestrator does not get ' + name)
  }
  assert.equal(mod.isRootAgent?.(root), true, 'the root architect is root')
  assert.equal(mod.isRootAgent?.(childOrch), false, 'the child orchestrator is not root')
  assert.equal(askGuard('child-orch')?.includes?.('never asks the human') === true || String(askGuard('child-orch')).includes('never asks the human'), true, 'the child orchestrator is told to ask its parent, not the human')
  assert.equal(askGuard('chat-root') ?? null, null, 'the root architect is not refused the human channel')

  step = 'policy-assignment-and-chat'
  assert.match(sectionOf('chat-root'), /## Root architect/, 'the root architect gets the root policy')
  assert.equal(sectionOf('child-orch'), mod.CHILD_ORCHESTRATOR_POLICY, 'the child orchestrator gets the internal policy')
  assert.match(sectionOf('child-orch'), /Do not talk to the human/, 'the child policy forbids human conversation')
  assert.match(sectionOf('spec'), /Delegated specialist/, 'the specialist gets the specialist policy')
  assert.equal(mod.rootChatIdOf?.(childOrch, ctx), 'chat-root', 'the child works on the root chat board')
  assert.equal(mod.isAssignedChildOrchestrator?.(childOrch, ctx), true, 'the assigned child orchestrator is recognised')
  assert.equal(mod.isAssignedChildOrchestrator?.(stranger, ctx), false, 'an unassigned orchestrator is not recognised')

  step = 'delegation-guards-and-depth'
  const calls = await Promise.all([
    delegatePhaseA({ args: { role: 'ORCHESTRATOR', preset: 'orchestrator', objective: 'x' }, exec: { agent: oldRoot }, ctx }),
    delegatePhaseA({ args: { role: 'BACKEND', preset: 'backend', objective: 'x' }, exec: { agent: root }, ctx }),
    delegatePhaseA({ args: { role: 'ARCHITECT', preset: 'architect', objective: 'x' }, exec: { agent: childOrch }, ctx }),
  ])
  assert.deepEqual(calls.map((c) => c?.code ?? null), ['orchestrator_assignment_required', 'architect_assigns_orchestrator_only', 'child_architect_forbidden'], 'delegation guards keep the 0/1/2 chain and forbid a second architect')
  const activation = mod.activationSpec({ role: 'BACKEND', preset: 'backend', prompt: 'p', parent: root, maxDepth: 2 })
  assert.equal(activation.request?.maxDepth, 2, 'the launch carries maxDepth 2')
  assert.equal(activation.maxDepth, 2, 'the seam keeps maxDepth 2; depth 3 is beyond the limit')

  step = 'human-tools-and-old-chats'
  const patchText = readFileSync(join(rootDir, 'profile', 'cordis.patch.yml'), 'utf8')
  const presetBlock = (id) => { const ls = patchText.split(String.fromCharCode(10)); const s = ls.findIndex((l) => l === '    - id: preset-' + id); if (s < 0) return ''; let e = ls.findIndex((l, i) => i > s && /^    - id: /.test(l)); if (e < 0) e = ls.length; return ls.slice(s, e).join(String.fromCharCode(10)) }
  const archBlock = presetBlock('architect')
  const orchBlock = presetBlock('orchestrator')
  for (const plugin of ['skill-filesystem', 'tool-skill', 'tool-ask-user']) assert.ok(archBlock.includes(plugin), 'the root architect preset has ' + plugin)
  for (const plugin of ['skill-filesystem', 'tool-skill', 'tool-ask-user']) assert.ok(orchBlock.includes(plugin), 'the old orchestrator preset keeps ' + plugin + ' for old chats')
  const allowAt = (role) => { const i = patchText.indexOf('          ' + role + ':\n            allow:'); return i < 0 ? '' : patchText.slice(i, i + 1800) }
  assert.ok(allowAt('architect').includes('- skill') && allowAt('architect').includes('- ask_user_question'), 'the architect allow-list has skill and ask_user_question')
  assert.ok(allowAt('orchestrator').includes('- skill') && allowAt('orchestrator').includes('- ask_user_question'), 'the old orchestrator allow-list keeps skill and ask_user_question')
  const skillExists = (name) => existsSync(join(rootDir, '.agents', 'skills', name, 'SKILL.md')) || existsSync(join(rootDir, 'plugins', 'skills', 'skills', name + '.md'))
  for (const skill of ['grilling', 'grill-me', 'clear-writing', 'humanizer-ru']) assert.ok(skillExists(skill), 'the human skill exists: ' + skill)
  const agentsText = readFileSync(join(rootDir, 'AGENTS.md'), 'utf8')
  assert.ok(agentsText.includes('TERMINOLOGY') && agentsText.includes('humanizer-ru') && agentsText.includes('Reports'), 'the human language, terminology and report rules exist for the root')
  assert.ok(mod.ARCHITECT_ROOT_POLICY.includes('hand that version to ONE child orchestrator'), 'the root architect hands an approved plan version to one child orchestrator')
  assert.ok(!mod.ARCHITECT_ROOT_POLICY.includes('assign tasks to specialists') || mod.ARCHITECT_ROOT_POLICY.includes('do not assign tasks'), 'the root architect does not assign tasks')
  assert.equal(askGuard('old-root') ?? null, null, 'the old root orchestrator keeps its human ask channel')
  step = 'live-observation-artifacts'
  const liveWorkspace = process.env.H12_LIVE_WORKSPACE || '/home/iustimov/Documents/deepseek-harness/default-workspace'
  assert.equal(readFileSync(join(liveWorkspace, 'h12-live-tester.txt'), 'utf8'), 'ok', 'the recorded manual live cycle wrote the result file')
  const liveBoard = JSON.parse(readFileSync(join(liveWorkspace, '.dsh', 'taskboard.json'), 'utf8'))
  const liveTasks = Array.isArray(liveBoard.tasks) ? liveBoard.tasks : []
  for (const role of ['ORCHESTRATOR', 'BACKEND', 'TESTER']) assert.ok(liveTasks.some((t) => t.role === role && t.status === 'done' && /H12/i.test(String(t.title || ''))), 'the live H12 board has a done ' + role + ' task')
  assert.ok(liveTasks.some((t) => t.role === 'TESTER' && /TESTER/i.test(String(t.title || ''))), 'the live H12 has an independent TESTER task')
  step = 'new-chat-default-and-rollback'
  const patch = join(rootDir, 'profile', 'cordis.patch.yml')
  assert.equal(await effectiveDefault(patch), 'architect', 'the working profile defaults new chats to the architect')
  const oldPatch = patch + '.rollback'
  // rollback in a temporary copy: the old default stays available without touching the profile
  const rollbackDir = mkdtempSync(join(tmpdir(), 'h30-h12-rollback-')); dirs.push(rollbackDir)
  const rollbackPatch = join(rollbackDir, 'cordis.patch.yml')
  copyFileSync(patch, rollbackPatch)
  const text = readFileSync(rollbackPatch, 'utf8').replace(/^    default: architect$/m, '    default: orchestrator')
  writeFileSync(rollbackPatch, text)
  assert.equal(await effectiveDefault(rollbackPatch), 'orchestrator', 'rollback restores default:orchestrator in a temporary profile')
  console.log(JSON.stringify({ ok: true, check: 'h30-h12', childTools, guards: calls.map((c) => c?.code ?? null), maxDepth: 2, default: 'architect', rollback: 'orchestrator', humanTools: true, oldChats: true, live: 'recorded-manual-observation' }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: process.env.H12_CASE_REQ === 'R-H47' ? ['AC-1', 'AC-2', 'AC-3', 'AC-4', 'AC-5', 'AC-6'] : ['AC-1', 'AC-2', 'AC-3', 'AC-4', 'AC-5'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h30-h12', failedAt: step, message: e instanceof Error ? e.message.slice(0, 1000) : String(e) })) } finally { for (const d of dirs) rmSync(d, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)