/*
PROOF: the design-map family is mounted for the orchestrator and architect rosters and nowhere else.

Behavior: profile/cordis.patch.yml mounts @cc/dsh-designmap with an explicit presets list; the
shipped plugin (plugins/designmap/dist/index.mjs, the package main) registers its five page tools
(map_list, map_read, map_lint, map_edit, map_render) only for a preset in that list. The driver
reads the mount from the profile, applies the shipped plugin to a fake host, and fires
agent/created for every seat.

Fails when: the profile names a different preset set; either the orchestrator or architect roster
misses one of the five tools or carries an extra map tool; any other seat receives a design-map
tool; or the profile's designmap block disappears.

Production path: profile/cordis.patch.yml (the designmap insert) and plugins/designmap/dist/index.mjs
(apply -> installPresetGate -> agent.ctx.tools.register).

Run from the tree root:  node tests/w2/designmap-roster.mjs
The CASE_SUMMARY file is written when CASE_SUMMARY is set by the case runner.
*/
import { readFileSync, writeFileSync } from 'node:fs'
import { apply } from '../../plugins/designmap/dist/index.mjs'

const MAP_TOOLS = ['map_list', 'map_read', 'map_lint', 'map_edit', 'map_render']
const TARGETS = ['orchestrator', 'architect']
const OTHER_SEATS = ['backend', 'frontend', 'tester', 'reviewer', 'docs', 'gatherer', 'devops', 'research', 'critic', 'presenter', 'ux']
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''
const failures = []

const assert = (condition, message) => {
  if (condition !== true) throw new Error(message)
}

/** The `presets` list of the `- id: designmap` insert in the profile patch. */
function designmapPresets(text) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((line) => /^\s*-\s*id:\s*designmap\s*$/.test(line))
  assert(start >= 0, 'profile/cordis.patch.yml has no designmap insert')
  const indent = lines[start].match(/^\s*/)[0].length
  const block = []
  for (let at = start + 1; at < lines.length; at += 1) {
    const line = lines[at]
    if (/^\s*-\s*id:\s*/.test(line) && line.match(/^\s*/)[0].length === indent) break
    block.push(line)
  }
  const presetsAt = block.findIndex((line) => /^\s*presets:\s*$/.test(line))
  assert(presetsAt >= 0, 'the designmap insert names no presets list')
  const presets = []
  for (let at = presetsAt + 1; at < block.length; at += 1) {
    const line = block[at]
    if (/^\s*$/.test(line) || /^\s*#/.test(line)) continue
    const match = line.match(/^\s*-\s*([a-z][a-z0-9-]*)\s*$/)
    if (match === null) break
    presets.push(match[1])
  }
  return presets
}

function fire(preset) {
  const handlers = new Map()
  const ctx = {
    on(event, callback) { handlers.set(event, callback) },
    get() { return undefined },
    root: { on() {} },
    commands: { register() {} },
  }
  apply(ctx, { dir: 'designmap', presets: designmapPresets(readFileSync('profile/cordis.patch.yml', 'utf8')) })
  const created = handlers.get('agent/created')
  assert(typeof created === 'function', 'the designmap plugin did not listen for agent/created')
  const names = []
  const agent = {
    session: { header: { agentPreset: preset, cwd: process.cwd() } },
    ctx: { tools: { register(tool) { names.push(tool.name); return () => {} } } },
  }
  created({ agent })
  return names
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

probe('the profile mounts designmap for exactly the orchestrator and architect presets', () => {
  const presets = designmapPresets(readFileSync('profile/cordis.patch.yml', 'utf8'))
  assert(presets.length === TARGETS.length, `the designmap presets are ${JSON.stringify(presets)}, expected ${JSON.stringify(TARGETS)}`)
  assert(TARGETS.every((preset) => presets.includes(preset)), `the designmap presets are ${JSON.stringify(presets)}, expected ${JSON.stringify(TARGETS)}`)
  return presets.join(', ')
})

for (const preset of TARGETS) {
  probe(`${preset} receives exactly the five map tools`, () => {
    const expected = CONTROL === 'break-roster' ? [...MAP_TOOLS, 'map_missing'] : MAP_TOOLS
    const names = fire(preset)
    assert(JSON.stringify([...names].sort()) === JSON.stringify([...expected].sort()), `${preset} received ${JSON.stringify(names)}, expected ${JSON.stringify(expected)}`)
    return names.join(', ')
  })
}

for (const preset of OTHER_SEATS) {
  probe(`${preset} receives no design-map tool`, () => {
    const names = fire(preset)
    assert(names.length === 0, `${preset} received ${JSON.stringify(names)}`)
    return 'none'
  })
}

const summary = {
  metrics: { failedProbes: failures.length, probes: 1 + TARGETS.length + OTHER_SEATS.length },
  coveredCriterionIds: ['AC-2'],
  notes: failures.map((failure) => `${failure.probe}: ${failure.message}`).join(' | ').slice(0, 2000),
}
if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary), 'utf8')
}
console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
process.exit(failures.length === 0 ? 0 : 1)
