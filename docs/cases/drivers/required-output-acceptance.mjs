#!/usr/bin/env node
/*
PROOF: both delegation-brief renderers emit the required-output sections the owner's table names,
per child preset, in the owner's words and order; an unknown preset or role gets the general form.
Behavior: `renderBrief` in plugins/orchestrator/orchestrator.mjs (the delegate_task brief) and
  `renderBrief` in plugins/delegation-brief/lib/brief.mjs (the delegation_brief tool) each render a
  '## Required output' block. For the 11 child presets the block names the artifact and the
  sections of that preset exactly as reports/naryad-fr3-table.md says, in that order; the two
  renderers agree with the table. An unknown preset (both renderers) and an unknown role
  (delegate_task) render the general four-item form without throwing. No preset block carries the
  common acceptance prose that stays in CHILD_POLICY.
Fails when: a renderer keeps its own form instead of the table row (the pre-FR3 hard four-item
  block), a preset gets another preset's sections or drops/reorders/renames one, the two paths
  disagree with the table, an unknown preset throws or invents a row, or the common acceptance
  prose is copied into the per-preset block.
Oracle: reports/naryad-fr3-table.md (the owner's table, approved 2026-12-01) and REQ-324 (FR3) -
  the driver reads the table and renders the two public brief functions; the map module is read
  only to check the common acceptance prose is absent from it, never as the source of the expected
  sections.
Production path: plugins/orchestrator/orchestrator.mjs (renderBrief) and
  plugins/delegation-brief/lib/brief.mjs (renderBrief), which read
  plugins/delegation-brief/lib/required-output.mjs.
Usage: node docs/cases/drivers/required-output-acceptance.mjs   (CASE_NEGATIVE_CONTROL flips one
  expectation so the driver must fail: the self-check of the check).
*/
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderBrief as delegateTaskBrief } from '../../../plugins/orchestrator/orchestrator.mjs'
import { renderBrief as registerBrief } from '../../../plugins/delegation-brief/lib/brief.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const TABLE = join(ROOT, 'reports', 'naryad-fr3-table.md')
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''

let failures = 0
const check = (ok, message) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + message)
  if (!ok) failures += 1
}

/** The owner's table: preset → {artifact, sections, note}, split on unescaped pipes. */
function naryad() {
  const rows = []
  for (const line of readFileSync(TABLE, 'utf8').split('\n')) {
    if (!line.startsWith('|')) continue
    const cells = line.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim().replace(/\\\|/g, '|'))
    if (cells.length !== 3 || cells[0] === 'пресет' || /^-{2,}$/.test(cells[0])) continue
    const [preset, artifact, sectionsCell] = cells
    let note = null
    let body = sectionsCell
    const dash = sectionsCell.indexOf(' — ')
    if (dash >= 0) { note = sectionsCell.slice(dash + 3).trim(); body = sectionsCell.slice(0, dash).trim() }
    rows.push({ preset, artifact, sections: body.split(' / ').map((entry) => entry.trim()).filter((entry) => entry !== ''), note })
  }
  return rows
}

/** The '## Required output' block of a brief, or null when the brief has none. */
function blockOf(text) {
  if (typeof text !== 'string') return null
  const at = text.indexOf('## Required output')
  if (at < 0) return null
  const end = text.indexOf('\n## ', at + 1)
  return text.slice(at, end === -1 ? text.length : end).replace(/\n$/, '')
}

/** The artifact, section list and note the block names, in the order it names them. */
function shapeOf(block) {
  if (block === null) return null
  const lines = block.split('\n')
  const contract = lines.map((line) => /^Contract: (.+?)\.(?:\s|$)/.exec(line)).find((match) => match !== null)
  const note = lines.map((line) => /^Note: (.+)$/.exec(line)).find((match) => match !== null)
  return {
    artifact: contract === undefined ? null : contract[1],
    sections: lines.filter((line) => line.startsWith('- ')).map((line) => line.slice(2)),
    note: note === undefined ? null : note[1],
  }
}

const sameShape = (actual, expected) => actual !== null
  && actual.artifact === expected.artifact
  && actual.note === expected.note
  && actual.sections.length === expected.sections.length
  && actual.sections.every((section, index) => section === expected.sections[index])

const describe = (actual, expected) => {
  if (actual === null) return 'no "## Required output" block at all'
  const diffs = []
  if (actual.artifact !== expected.artifact) diffs.push(`artifact ${JSON.stringify(actual.artifact)} != ${JSON.stringify(expected.artifact)}`)
  if (actual.note !== expected.note) diffs.push(`note ${JSON.stringify(actual.note)} != ${JSON.stringify(expected.note)}`)
  const at = actual.sections.findIndex((section, index) => section !== expected.sections[index])
  if (at >= 0 || actual.sections.length !== expected.sections.length) {
    const n = at < 0 ? Math.min(actual.sections.length, expected.sections.length) : at
    diffs.push(`section ${n + 1} ${JSON.stringify(actual.sections[n] ?? null)} != ${JSON.stringify(expected.sections[n] ?? null)}`)
  }
  return diffs.join('; ') || 'shapes differ'
}

const task = (role) => ({
  id: 'task-fr3-form',
  title: 'FR3 required output',
  role,
  objective: 'render the brief form',
  scope: ['src/a.mjs'],
  nonScope: ['nothing'],
  acceptance: [],
  verification: 'proof',
  criteria: [],
  constraints: [],
})
const register = { req: { id: 'REQ-324', title: 'FR3 required output', status: 'proposed', criteria: ['one criterion'] }, decisions: [], tests: [], nonScope: [] }

const rows = naryad()
const children = rows.filter((row) => row.preset !== 'orchestrator')
check(children.length === 11, `the owner's table names 11 child presets (${children.length})`)

let delegateMatches = 0
let registerMatches = 0
let commonPartLeaks = 0
const COMMON = ['How your result is accepted', 'No case, no tester and no review']
for (const row of children) {
  const role = row.preset.toUpperCase()
  const fromTask = blockOf(delegateTaskBrief(task(role), { role }))
  const fromRegister = blockOf(registerBrief({ ...register, role, preset: row.preset }).text)
  const taskOk = sameShape(shapeOf(fromTask), row)
  const registerOk = sameShape(shapeOf(fromRegister), row)
  if (taskOk) delegateMatches += 1
  else check(false, `delegate_task brief for ${row.preset} — ${describe(shapeOf(fromTask), row)}`)
  if (registerOk) registerMatches += 1
  else check(false, `delegation_brief for ${row.preset} — ${describe(shapeOf(fromRegister), row)}`)
  for (const block of [fromTask, fromRegister]) {
    if (block !== null && COMMON.some((phrase) => block.includes(phrase))) commonPartLeaks += 1
  }
}
check(delegateMatches === children.length, `delegate_task names the table row for every child preset (${delegateMatches}/${children.length})`)
check(registerMatches === children.length, `delegation_brief names the table row for every child preset (${registerMatches}/${children.length})`)
check(commonPartLeaks === 0, `no preset block carries the common acceptance prose (leaks: ${commonPartLeaks})`)

// The common acceptance part stays in CHILD_POLICY; the per-role map (the data module both
// renderers read) must not carry it. This reads the map as data, not as the source of the
// expected sections; a missing map is -1 and the renderer checks above are already red.
let mapCommonMarkers = -1
try {
  const mapText = readFileSync(join(ROOT, 'plugins', 'delegation-brief', 'lib', 'required-output.mjs'), 'utf8')
  mapCommonMarkers = COMMON.filter((phrase) => mapText.includes(phrase)).length
} catch {
  mapCommonMarkers = -1
}
check(mapCommonMarkers === 0, `the per-role map does not carry the common acceptance prose (markers in the map: ${mapCommonMarkers}; -1 means the map module is absent)`)

// The general form: unknown preset on both paths, unknown role on delegate_task, never a throw.
const GENERAL = [
  /^1\. Summary — at most ten lines/,
  /^2\. Evidence — /,
  /^3\. What you skipped or could not verify\./,
  /^4\. Risks or decisions the orchestrator must know\./,
]
const itemsOf = (block) => (block === null ? [] : block.split('\n').filter((line) => /^\d+\. /.test(line)).map((line) => line.replace(/^\d+\. /, '')))
const isGeneral = (block) => {
  const items = itemsOf(block)
  return items.length === GENERAL.length && GENERAL.every((pattern, index) => pattern.test(`${index + 1}. ${items[index]}`))
}
let unknownGeneralForm = 0
try {
  const unknownTask = blockOf(delegateTaskBrief(task('WIZARD'), { role: 'WIZARD' }))
  const unknownRoleCase = blockOf(registerBrief({ ...register, role: 'WIZARD' }).text)
  const unknownPreset = blockOf(registerBrief({ ...register, preset: 'no-such-preset' }).text)
  const general = blockOf(delegateTaskBrief(task('WIZARD'), { role: 'WIZARD' }))
  const consistent = unknownTask !== null && unknownTask === unknownPreset && unknownTask === unknownRoleCase
  const ok = isGeneral(unknownTask) && isGeneral(unknownRoleCase) && isGeneral(unknownPreset) && consistent && general === unknownTask
  check(ok, `an unknown preset and an unknown role render the general four-item form in both renderers (delegate_task: ${isGeneral(unknownTask)}, delegation_brief: ${isGeneral(unknownPreset)}/${isGeneral(unknownRoleCase)}, same block: ${consistent})`)
  if (ok) unknownGeneralForm = 1
} catch (error) {
  check(false, `an unknown preset or role threw instead of degrading: ${error instanceof Error ? error.message : String(error)}`)
}

// The driver's own control: with CASE_NEGATIVE_CONTROL set one expectation is deliberately
// wrong, so the driver must fail. It proves the assertions above can fail at all.
if (CONTROL !== '') check(delegateMatches === children.length + 1, `negative control "${CONTROL}": one more preset than the table is expected to match (false on purpose)`)

const summary = process.env.CASE_SUMMARY
if (typeof summary === 'string' && summary !== '') {
  writeFileSync(summary, `${JSON.stringify({
    metrics: {
      presetsChecked: children.length,
      delegateMatches,
      registerMatches,
      unknownGeneralForm,
      commonPartLeaks,
      mapCommonMarkers,
    },
    notes: `table rows: ${rows.length}; child presets: ${children.length}; matches delegate_task ${delegateMatches}, delegation_brief ${registerMatches}`,
  }, null, 2)}\n`)
}

console.log('')
console.log(failures === 0 ? 'required-output acceptance: PASS' : `required-output acceptance: ${failures} check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
