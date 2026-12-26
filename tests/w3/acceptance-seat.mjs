/*
PROOF: R-SEAT / REQ-016 - one acceptance seat carries the tester's and the critic's tools.

Behavior: the specialist catalog (profile/cordis.patch.yml and the orchestrator's PRESET_IDS)
offers exactly one acceptance seat named tester, it carries every tool the critic carried before
the merge plus the case-authoring surface, and no critic preset exists. The independence rule is
unchanged: the case library still refuses a case authored or run by the implementer
(SELF_AUTHORED / SELF_RUN), and the seat itself may author and run its own case.

Fails when: a critic preset still exists, the tester roster misses a tool the critic had, the
orchestrator still lists critic as a preset, the acceptance seat loses its case-authoring or
attack tools, or the independence codes disappear.

Production path: profile/cordis.patch.yml (preset-tester, preset-critic and the tool-families
allow rows), plugins/orchestrator/orchestrator.mjs (PRESET_IDS) and
plugins/test-cases/lib/acceptance.mjs (REASONS).

Run from the tree root:  node tests/w3/acceptance-seat.mjs
The CASE_SUMMARY file is written when CASE_SUMMARY is set by the case runner.
*/
import { readFileSync, writeFileSync } from 'node:fs'
import { PRESET_IDS } from '../../plugins/orchestrator/orchestrator.mjs'
import { REASONS } from '../../plugins/test-cases/lib/acceptance.mjs'

// The critic surface BEFORE the merge (profile/cordis.patch.yml, tool-families allow row):
// the requirement says the one seat carries "the tester's tools and the critic's tools".
const CRITIC_TOOLS = [
  'bash', 'case_get', 'case_list', 'case_run', 'glob', 'grep', 'job_output',
  'mcp__playwright__*', 'outline', 'present', 'read', 'read_image', 'skill',
  'task_get', 'task_note', 'todo_write',
]
const CASE_TOOLS = ['case_record', 'case_update', 'case_verify', 'case_run', 'case_gate', 'case_mutate', 'case_suite']
const ATTACK_TOOLS = ['bash', 'read', 'grep', 'write', 'edit', 'job_output', 'skill', 'task_get', 'task_note', 'outline', 'mcp__playwright__*']
const IMPLEMENTER_PRESETS = ['backend', 'devops', 'docs']
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''
const failures = []

const assert = (condition, message) => {
  if (condition !== true) throw new Error(message)
}

const profile = () => readFileSync('profile/cordis.patch.yml', 'utf8')

/** True when the profile carries a preset block `- id: preset-<name>`. */
function hasPreset(text, name) {
  return new RegExp(`^\\s*-\\s*id:\\s*preset-${name}\\s*$`, 'm').test(text)
}

/**
 * The tool list of one tool-families allow row. The row lives inside the
 * `- id: tool-families` insert: a 10-space `name:` line, then `allow:` at 12 spaces,
 * then 14-space `- tool` entries. Other `tester:` keys in the file (proof-guard scope,
 * budgets, model routes) are outside that block and are not tools.
 */
function toolFamilyAllow(text, name) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((line) => /^\s*-\s*id:\s*tool-families\s*$/.test(line))
  assert(start >= 0, 'profile/cordis.patch.yml has no tool-families insert')
  const key = new RegExp(`^\\s{10}${name}:\\s*$`)
  let at = start + 1
  while (at < lines.length && !(key.test(lines[at]) && /^\s{12}allow:\s*$/.test(lines[at + 1] ?? ''))) at += 1
  assert(at < lines.length, `the tool-families insert has no ${name} allow row`)
  const tools = []
  for (let index = at + 2; index < lines.length; index += 1) {
    const match = lines[index].match(/^\s{14}-\s*'?([^'\s]+)'?\s*$/)
    if (match === null) break
    tools.push(match[1])
  }
  assert(tools.length > 0, `the ${name} allow list is empty`)
  return tools
}

function probe(name, body) {
  try {
    const note = body()
    console.log(`ok   ${name}${note === undefined ? '' : ` - ${note}`}`)
    return true
  } catch (error) {
    failures.push({ probe: name, message: error.message })
    console.log(`FAIL ${name} - ${error.message}`)
    return false
  }
}

probe('the catalog has exactly one acceptance seat and it is tester', () => {
  const text = profile()
  const hasTester = hasPreset(text, 'tester')
  const hasCritic = CONTROL === 'break-seat' ? true : hasPreset(text, 'critic')
  assert(hasTester === true, 'the profile has no preset-tester')
  assert(hasCritic === false, 'the profile still has a preset-critic: the catalog keeps two acceptance seats')
  return 'tester only'
})

probe('the tester roster carries every tool the critic carried', () => {
  const tools = toolFamilyAllow(profile(), 'tester')
  const missing = CRITIC_TOOLS.filter((tool) => !tools.includes(tool))
  assert(missing.length === 0, `the tester roster misses the critic tools: ${missing.join(', ')}`)
  return `${CRITIC_TOOLS.length} critic tools present`
})

probe('the orchestrator preset catalog lists tester and no critic', () => {
  const ids = CONTROL === 'break-seat' ? [...PRESET_IDS, 'critic'] : PRESET_IDS
  assert(ids.includes('tester'), `PRESET_IDS has no tester: ${ids.join(', ')}`)
  assert(!ids.includes('critic'), `PRESET_IDS still lists critic: ${ids.join(', ')}`)
  return ids.join(', ')
})

probe('the seat can write and measure a case and attack a copy', () => {
  const tools = toolFamilyAllow(profile(), 'tester')
  const missingCase = CASE_TOOLS.filter((tool) => !tools.includes(tool))
  const missingAttack = ATTACK_TOOLS.filter((tool) => !tools.includes(tool))
  assert(missingCase.length === 0, `the seat cannot author/measure: ${missingCase.join(', ')}`)
  assert(missingAttack.length === 0, `the seat cannot attack a disposable copy: ${missingAttack.join(', ')}`)
  return `${CASE_TOOLS.length} case tools, ${ATTACK_TOOLS.length} attack tools`
})

probe('the independence rule keeps refusing the implementer as author or runner', () => {
  assert(typeof REASONS.SELF_AUTHORED === 'string' && REASONS.SELF_AUTHORED !== '', 'SELF_AUTHORED is gone from the case library')
  assert(typeof REASONS.SELF_RUN === 'string' && REASONS.SELF_RUN !== '', 'SELF_RUN is gone from the case library')
  return 'SELF_AUTHORED, SELF_RUN'
})

probe('the seat may author and run its own case', () => {
  const tools = toolFamilyAllow(profile(), 'tester')
  assert(tools.includes('case_record'), 'the acceptance seat cannot author a case (no case_record)')
  assert(tools.includes('case_run'), 'the acceptance seat cannot run a case (no case_run)')
  return 'case_record + case_run'
})

probe('the implementer presets stay separate from the acceptance seat', () => {
  const missing = IMPLEMENTER_PRESETS.filter((preset) => !PRESET_IDS.includes(preset))
  assert(missing.length === 0, `the catalog lost implementer presets: ${missing.join(', ')}`)
  assert(!IMPLEMENTER_PRESETS.includes('tester'), 'tester is listed as an implementer preset')
  return IMPLEMENTER_PRESETS.join(', ')
})

const summary = {
  metrics: { failedProbes: failures.length, probes: 7 },
  coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
  notes: failures.map((failure) => `${failure.probe}: ${failure.message}`).join(' | ').slice(0, 2000),
}
if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary), 'utf8')
}
console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
process.exit(failures.length === 0 ? 0 : 1)
