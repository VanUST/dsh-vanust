/*
PURPOSE   H06 AC-1: the real role presets are validated by the kit's own checks (preset configs,
          role table, composition audit, prompt budget); Ponytail full text is not duplicated in
          the profile; UX/UI names the UI skills on request; the gatherer is read-only while docs
          can write and not every role may write; the reviewer prompt carries R-H28; the measured
          instruction cost is current.
INPUTS    The working tree's profile/cordis.patch.yml and the four check scripts; disposable temp
          dirs for the check runs are not needed.
OUTPUTS   exit 0 with ok true when every H06 rule holds, exit 1 at the first failure.
KEYWORDS  H06, presets, role checks, Ponytail, UI skills, read-only, R-H28, prompt budget
*/
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const profilePath = join(root, 'profile', 'cordis.patch.yml')
const profile = readFileSync(profilePath, 'utf8')
const bytes = statSync(profilePath).size
const run = (script) => {
  const child = spawnSync(process.execPath, [join(root, 'scripts', script)], { cwd: root, encoding: 'utf8' })
  assert.equal(child.status, 0, script + ' exited ' + child.status + ': ' + (child.stderr || child.stdout).slice(0, 400))
  return (child.stdout + child.stderr).trim()
}
const blockOf = (id) => {
  const marker = `- id: preset-${id}`
  const start = profile.indexOf(marker)
  assert.ok(start >= 0, `preset ${id} is present in the profile`)
  const next = profile.indexOf('\n    - id: preset-', start + marker.length)
  return profile.slice(start, next < 0 ? profile.length : next)
}

const presetOut = run('check-preset-configs.mjs')
assert.match(presetOut, /133 row\(s\) validated, 1 unverifiable, 0 refused/, 'all presets load from the real config')
const roleOut = run('check-role-table.mjs')
assert.match(roleOut, /role table ok/, 'the role table is valid')
const auditOut = run('audit-preset-composition.mjs')
assert.match(auditOut, /unreadable 0/, 'the composition audit decodes every file')
assert.match(auditOut, /files (\d+)\s+decoded \1\b/, 'the audit decoded every preset file it found')
const budgetOut = run('check-prompt-budget.mjs')
const maxMatch = /prompt-budget: max (\d+) B, budget (\d+) B, (\d+) prefixes/.exec(budgetOut)
assert.ok(maxMatch, 'the prompt budget reports its maximum')
assert.equal(Number(maxMatch[1]), 4410, 'the current maximum prefix is 4410 B')
assert.equal(Number(maxMatch[3]), 11, 'the budget covers 11 prefixes')
assert.ok(Number(maxMatch[1]) <= Number(maxMatch[2]), 'the maximum prefix is within the budget')
assert.equal(bytes, 150729, 'the current profile size is 150729 B')
assert.ok(4794 > Number(maxMatch[1]), 'the instruction cost decreased from the documented before value 4794 B to 4410 B')
assert.ok(155771 > bytes, 'the profile decreased from the documented before size 155771 B to 150729 B')

for (const phrase of ['You are a lazy senior developer', 'The best code is the code never written', 'Levels: **lite**, **full**']) {
  assert.equal(profile.includes(phrase), false, 'the Ponytail full text is not duplicated: ' + phrase)
}
assert.match(profile, /Load the `ponytail` skill for the full smallest-complete-change rules; do not duplicate its full text in this prompt\./, 'roles point to the ponytail skill instead of pasting it')

const ux = blockOf('ux')
for (const skill of ['ui-testing', 'ui-design-system', 'visual-golden-tests', 'a11y-keyboard-audit', 'canvas-test-bridge']) {
  assert.ok(ux.includes('`' + skill + '`'), 'UX/UI names the available UI skill ' + skill)
}
assert.match(ux, /on request for the interface under test/, 'UX/UI names the UI skills on request')

const gatherer = blockOf('gatherer')
assert.match(gatherer, /id: tool-fs[\s\S]*write: false[\s\S]*edit: false/, 'the context gatherer has write:false and edit:false')
const docs = blockOf('docs')
assert.match(docs, /id: tool-fs\b/, 'the docs role has the filesystem tool')
assert.doesNotMatch(docs, /write: false|edit: false/, 'the docs role can write and edit')
const writeFalse = [...profile.matchAll(/write: false/g)].length
assert.ok(writeFalse >= 2, 'write is not granted to every role')
assert.ok(profile.includes('id: preset-reviewer') && profile.includes('id: preset-gatherer'), 'both the reviewer and gatherer presets are present')

const reviewer = blockOf('reviewer')
for (const phrase of [
  "Before you read the implementer's explanation, form your own view from the requirements and the result",
  'duplication of a rule',
  'cost of the next similar change',
  'new entities and dependencies',
  'what should be deleted',
  'Do not add agents or model families by default',
]) {
  assert.ok(reviewer.includes(phrase), 'the reviewer instructions carry R-H28: ' + phrase)
}
assert.match(reviewer, /write: false[\s\S]*edit: false/, 'the reviewer remains read-only')

console.log(JSON.stringify({ ok: true, check: 'h06-roles', bytes, maxPrefix: Number(maxMatch[1]), prefixes: Number(maxMatch[3]), presets: '133/1/0', audit: '209/209/0', writeFalse, skills: ['ui-testing', 'ui-design-system', 'visual-golden-tests', 'a11y-keyboard-audit', 'canvas-test-bridge'], rH28: true }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1'] }))
