/*
PROOF: the role-surface lint catches both classes and stays quiet on non-tool tokens
Behavior: `scripts/audit-preset-composition.mjs --surface-lint` fails with exit 1 when (A) a
  preset persona promises a tool its allow list does not grant, and (B) a kit plugin registers a
  GLOBAL tool that no allow list grants; it does not report an agent-scoped registration
  (`agent.ctx.tools.register`), an op name in backticks (`diagram`), a citation format
  (file:line), or a name the profile declares retired; it exits 0 when the surface is clean and
  exits 2 with a written reason on an empty profile, a profile without a families table, or a
  families table that names a preset PRESETS does not know.
Fails when: either class stops being detected, an agent-scoped tool or a non-tool token opens a
  finding, the retired line stops being read, or a profile it cannot lint throws instead of
  exiting 2.
Production path: scripts/audit-preset-composition.mjs (surfaceFindings, the --surface-lint mode).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deriveRoleTools } from '../../plugins/orchestrator/role-tools.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
// The mode under test is one script; SURFACE_LINT_SCRIPT points the test at a variant, which
// is how the detector's red is measured (remove one class from a copy and the test must fail).
const SCRIPT = process.env.SURFACE_LINT_SCRIPT ?? join(KIT, 'scripts', 'audit-preset-composition.mjs')
const PRESETS = ['orchestrator', 'architect', 'ux', 'presenter', 'backend', 'devops', 'research', 'gatherer', 'reviewer', 'critic', 'tester', 'docs']

/** One plugin source that declares the named tools the way the kit does. */
function pluginSource(names, scope) {
  return names.map((name) => `${scope === 'agent' ? 'agent.ctx' : 'ctx'}.tools.register(defineTool({
  name: '${name}',
  description: 'fixture tool',
  parameters: {},
  output: { schema: { type: 'json' }, render: () => [] },
  execute: async () => ({}),
}))`).join('\n')
}

function fixture({ allow = {}, personas = {}, plugins = {}, retired = [], extraPreset = null, profile = null }) {
  const root = mkdtempSync(join(tmpdir(), 'surface-lint-'))
  const profilePath = join(root, 'profile.yml')
  if (profile !== null) writeFileSync(profilePath, profile)
  else {
    const rows = PRESETS.map((preset) => {
      // The surface lint also enforces the role work (class C): a clean fixture grants the
      // tools the role derives, plus whatever the test adds to exercise class A/B.
      const names = [...new Set([...(allow[preset] ?? []), ...deriveRoleTools(preset).tools])]
      return `          ${preset}:\n            allow:\n` + names.map((name) => `              - ${name}`).join('\n')
    })
    if (extraPreset !== null) rows.push(`          ${extraPreset}:\n            allow:\n              - read`)
    const personaRows = Object.entries(personas).map(([preset, text]) => `- insert:
    - id: preset-${preset}
      name: '@deepseek-ai/dsh-agent-preset'
      config:
        id: ${preset}
        plugins:
          - id: persona
            name: '@deepseek-ai/dsh-persona'
            config:
              prefix: |-
` + text.split('\n').map((line) => '                ' + line).join('\n')).join('\n')
    const retiredLine = retired.length === 0 ? '' : `        # retired tools: ${retired.join(' ')}\n`
    writeFileSync(profilePath, `- insert:
    - id: taskboard-fixture
      name: '@cc/dsh-taskboard'
    - id: cases-fixture
      name: '@cc/dsh-test-cases'
    - id: tool-families
      name: '@cc/dsh-tool-families'
      config:
${retiredLine}        families:
${rows.join('\n')}
${personaRows}
`)
  }
  const pluginsRoot = join(root, 'plugins')
  for (const [dir, source] of Object.entries(plugins)) {
    const path = join(pluginsRoot, dir, 'plugin.mjs')
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, source)
  }
  mkdirSync(pluginsRoot, { recursive: true })
  return { root, profilePath, pluginsRoot }
}

function run({ profilePath, pluginsRoot }) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, '--surface-lint', '--profile', profilePath, '--plugins', pluginsRoot], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return { code: 0, stdout, stderr: '' }
  } catch (error) {
    return { code: error.status ?? 1, stdout: String(error.stdout ?? ''), stderr: String(error.stderr ?? '') }
  }
}

const redFixture = () => fixture({
  allow: { devops: ['read'] },
  personas: { orchestrator: 'You promised `promised_tool` and the op `diagram`; cite file:line.' },
  plugins: {
    'fixture-global': pluginSource(['promised_tool'], 'global'),
    'fixture-dead': pluginSource(['dead_tool'], 'global'),
    'fixture-agent': pluginSource(['agent_only'], 'agent'),
  },
})

test('class A and class B are findings; an agent-scoped tool and non-tool tokens are not', () => {
  const result = run(redFixture())
  assert.equal(result.code, 1, result.stderr)
  assert.match(result.stdout, /class A\s+preset=orchestrator\s+token=promised_tool/, result.stdout)
  assert.match(result.stdout, /class B\s+preset=\(every preset\)\s+token=dead_tool/, result.stdout)
  assert.doesNotMatch(result.stdout, /agent_only/)
  assert.doesNotMatch(result.stdout, /token=diagram/)
  assert.doesNotMatch(result.stdout, /token=file/)
})

test('a surface that grants both tools is clean', () => {
  const result = run(fixture({
    allow: { orchestrator: ['read', 'promised_tool'], devops: ['read', 'dead_tool'] },
    personas: { orchestrator: 'You promised `promised_tool`.' },
    plugins: { 'fixture-global': pluginSource(['promised_tool', 'dead_tool'], 'global') },
  }))
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /surface lint: ok/)
})

test('a retired global tool is not a finding, an unretired one is', () => {
  const result = run(fixture({
    retired: ['retired_tool'],
    plugins: { 'fixture-global': pluginSource(['retired_tool', 'dead_tool'], 'global') },
  }))
  assert.equal(result.code, 1, result.stderr)
  assert.match(result.stdout, /token=dead_tool/, result.stdout)
  assert.doesNotMatch(result.stdout, /token=retired_tool/)
})

test('an empty profile is refused with a reason, not an exception', () => {
  const result = run(fixture({ profile: '' }))
  assert.equal(result.code, 2)
  assert.match(result.stderr, /surface-lint: exit 2: .* is empty/)
  assert.doesNotMatch(result.stderr, /\n\s+at /)
})

test('a profile without a families table is refused with a reason', () => {
  const result = run(fixture({ profile: '# nothing but a comment\n' }))
  assert.equal(result.code, 2)
  assert.match(result.stderr, /no families\.<preset>\.allow table/)
})

test('a families row for a preset PRESETS does not know is refused', () => {
  const result = run(fixture({ extraPreset: 'mystery' }))
  assert.equal(result.code, 2)
  assert.match(result.stderr, /unknown mystery/)
})
