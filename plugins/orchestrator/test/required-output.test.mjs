/*
PROOF: the required-output form has one owner and both brief renderers read it
Behavior: the map preset → {artifact, sections} lives once in
  plugins/delegation-brief/lib/required-output.mjs (11 rows, the root row has no sections); the
  delegate_task brief (orchestrator renderBrief) and the delegation-brief renderer emit the SAME
  '## Required output' block for the same preset, and the block is exactly the map row; an unknown
  preset or role renders the general form without throwing; the common acceptance part stays in
  CHILD_POLICY and is not copied into the map.
Fails when: a renderer grows its own copy of the form, a preset renders another preset's sections,
  an unknown preset throws instead of degrading, or the general form drifts between the two paths.
Production path: plugins/orchestrator/orchestrator.mjs (renderBrief) and
  plugins/delegation-brief/lib/brief.mjs (renderBrief) reading lib/required-output.mjs.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PRESET_IDS, renderBrief as orchestratorBrief } from '../orchestrator.mjs'
import { renderBrief as delegationBrief } from '../../delegation-brief/lib/brief.mjs'
import { REQUIRED_OUTPUT, requiredOutputSection } from '../../delegation-brief/lib/required-output.mjs'

const task = (role) => ({
  id: 'task-1',
  title: 'The form',
  role,
  objective: 'render the form',
  scope: ['src/a.mjs'],
  nonScope: [],
  acceptance: [],
  verification: 'proof',
  criteria: [],
  constraints: [],
})

const register = () => ({ req: { id: 'REQ-001', title: 't', status: 'proposed', criteria: ['c'] }, decisions: [], tests: [], nonScope: [] })

/** The '## Required output' block, without the trailing blank line and the next heading. */
function blockOf(text) {
  const at = text.indexOf('## Required output')
  assert.notEqual(at, -1, 'the brief has no required-output block')
  const end = text.indexOf('\n## ', at + 1)
  return text.slice(at, end === -1 ? text.length : end).replace(/\n$/, '')
}

test('the map carries all eleven compositions, and only the root row has no sections', () => {
  const presets = ['architect', 'ux', 'presenter', 'backend', 'devops', 'research', 'gatherer', 'reviewer', 'tester', 'docs', 'orchestrator']
  assert.deepEqual(Object.keys(REQUIRED_OUTPUT).sort(), [...presets].sort())
  for (const preset of presets.filter((name) => name !== 'orchestrator')) {
    const row = REQUIRED_OUTPUT[preset]
    assert.ok(row.artifact.length > 0, preset)
    assert.ok(row.sections.length > 0, preset)
    for (const section of row.sections) assert.equal(typeof section, 'string')
  }
  assert.equal(REQUIRED_OUTPUT.orchestrator.sections.length, 0, 'the root is the reader of ROOT_POLICY, not a brief')
})

test('both renderers emit the same map row for every preset the orchestrator offers', () => {
  // REVIEWER stays in the shared map as history, but it is no longer an orchestrator preset.
  for (const preset of Object.keys(REQUIRED_OUTPUT).filter((name) => PRESET_IDS.includes(name))) {
    const expected = requiredOutputSection(preset)
    const fromTask = blockOf(orchestratorBrief(task(preset.toUpperCase()), { role: preset.toUpperCase() }))
    const fromRegister = blockOf(delegationBrief({ ...register(), preset }).text)
    assert.equal(fromTask, expected, `delegate_task brief, preset ${preset}`)
    assert.equal(fromRegister, expected, `delegation_brief, preset ${preset}`)
  }
})

test('an explicit preset wins over the role, and an unknown preset or role degrades to the general form', () => {
  const explicit = blockOf(orchestratorBrief(task('BACKEND'), { role: 'BACKEND', preset: 'ux' }))
  assert.equal(explicit, requiredOutputSection('ux'))
  const general = requiredOutputSection('no-such-preset')
  assert.match(general, /1\. Summary — at most ten lines/)
  assert.equal(blockOf(orchestratorBrief(task('WIZARD'), { role: 'WIZARD' })), general)
  assert.equal(blockOf(delegationBrief({ ...register(), preset: 'no-such-preset' }).text), general)
  assert.equal(blockOf(delegationBrief(register()).text), general)
})

test('the common acceptance part stays in CHILD_POLICY and is not in the map', () => {
  const map = JSON.stringify(REQUIRED_OUTPUT)
  assert.doesNotMatch(map, /How your result is accepted/)
  assert.doesNotMatch(map, /No case, no tester and no review/)
})
