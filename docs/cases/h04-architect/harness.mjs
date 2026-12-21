import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../../../plugins/taskboard/taskboard.mjs'

export const ARCHITECT_ROUTE = { provider: 'openai-codex', model: 'gpt-6.3-astra', reasoningEffort: 'xhigh' }
export const FLASH_ROUTE = { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'max' }
export const BRIEF = {
  question: 'Which option should the change take?',
  version: 'brief v1 / requirement version 2',
  options: ['keep the current contract', 'change the contract'],
  links: ['docs/ARCHITECTURE.md', 'docs/cases/'],
  expectedResult: 'the owner accepted option A',
  boundaries: 'only the named file; no schema change',
  doNotDuplicate: 'do not restate the plan section',
  negativeExample: 'a new architect session with the same role',
  check: 'node docs/cases/h04-architect/ask-reply.mjs',
  returnConditions: 'return an answer to the owner question',
}
export const SNAPSHOT = { questionRev: 4, initiative: 'init-1', analysisRev: 7, planRevisions: [1, 2], workHash: 'work-1' }

export function makeHarness({ actualRoute = ARCHITECT_ROUTE, register = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'h04-architect-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const registry = new Map()
  const tools = new Map()
  const commands = new Map()
  const sent = []
  const agents = new Map()
  let route = actualRoute
  const ownerAgent = { id: 'owner-1', session: { id: 'owner-1', header: { cwd: dir, agentPreset: 'orchestrator', origin: 'root' } } }
  const architectAgent = {
    id: 'arch-1',
    session: { id: 'arch-1', header: { cwd: dir, parentSession: 'owner-1', agentPreset: 'architect', origin: 'subagent' } },
    model: { current: () => route },
  }
  agents.set('owner-1', ownerAgent)
  agents.set('arch-1', architectAgent)
  const roleModel = { primaryRouteFor: (preset) => (preset === 'architect' ? { ...ARCHITECT_ROUTE } : null) }
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, value) { registry.set(name, value); return value },
    effect(fn) { fn(); return () => {} },
    on() { return () => {} },
    get(name) {
      if (name === 'agents') return { get: (id) => agents.get(id) }
      if (name === 'roleModel') return roleModel
      if (name === 'subagents') return { sendMessage: async (...args) => { sent.push(args); return { ok: true } } }
      if (name === 'credentials') return { describeRecord: async () => ({ configured: false }) }
      return undefined
    },
    tools: { register(tool) { if (typeof tool?.name === 'string') tools.set(tool.name, tool); return () => {} } },
    commands: { register(cmd) { if (typeof cmd?.name === 'string') commands.set(cmd.name, cmd); return () => {} } },
  }
  apply(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'taskboard.links.json'), lockWaitMs: 1000 })
  const service = registry.get('taskboard')
  if (register) {
    const added = service.registerAgent(dir, {
      role: 'ARCHITECT', label: 'ARCHITECT', sessionId: 'arch-1', preset: 'architect',
      chatSessionId: 'owner-1', generation: 1, messages: [],
    })
    if (added?.ok === false) throw new Error('registerAgent refused: ' + JSON.stringify(added))
  }
  const callTool = (name, args, who = 'owner') => tools.get(name).execute(args, {
    agent: who === 'architect' ? architectAgent : ownerAgent,
    signal: new AbortController().signal,
  })
  const command = (input) => commands.get('architect').handler({
    rawInput: JSON.stringify(input),
    agent: ownerAgent,
    signal: new AbortController().signal,
  })
  const row = () => service.findAgent(dir, 'ARCHITECT', 'owner-1')
  const setRoute = (next) => { route = next }
  return { dir, service, tools, commands, sent, agents, ownerAgent, architectAgent, callTool, command, row, setRoute }
}
