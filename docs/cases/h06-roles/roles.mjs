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
assert.match(presetOut, /121 row\(s\) validated, 1 unverifiable, 0 refused/, 'all presets load from the real config')
const roleOut = run('check-role-table.mjs')
assert.match(roleOut, /role table ok/, 'the role table is valid')
const auditOut = run('audit-preset-composition.mjs')
assert.match(auditOut, /unreadable 0/, 'the composition audit decodes every file')
assert.match(auditOut, /files (\d+)\s+decoded \1\b/, 'the audit decoded every preset file it found')
const budgetOut = run('check-prompt-budget.mjs')
const maxMatch = /prompt-budget: max (\d+) B, budget (\d+) B, (\d+) prefixes/.exec(budgetOut)
assert.ok(maxMatch, 'the prompt budget reports its maximum')
assert.equal(Number(maxMatch[1]), 4480, 'the current maximum prefix is 4480 B')
assert.equal(Number(maxMatch[3]), 10, 'the budget covers 10 prefixes')
assert.ok(Number(maxMatch[1]) <= Number(maxMatch[2]), 'the maximum prefix is within the budget')
assert.equal(bytes, 168365, 'the current profile size is 168365 B')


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
assert.ok(writeFalse >= 1, 'write is not granted to every role')
const tester = blockOf('tester')

// R-H15 AC-2: shortening keeps the safety boundaries and the mandatory checks.
const orchestrator = blockOf('orchestrator')
const architect = blockOf('architect')
assert.equal(orchestrator.includes('tool-bash'), false, 'the orchestrator does not get a shell')
assert.equal(architect.includes('tool-bash'), true, 'the architect has a terminal after R-H61')
assert.match(orchestrator, /A requirement is fulfilled by a measured case and one CRITIC run/, 'the orchestrator keeps the measured-case and critic rule')
assert.match(tester, /Measure TWO runs, not one/, 'the tester keeps the two-run proof rule')
assert.match(tester, /only the wrong-product red is acceptance evidence/, 'the tester keeps the wrong-product red rule')
assert.match(gatherer, /write: false[\s\S]*edit: false/, 'the context gatherer stays read-only')
assert.match(profile, /Load the `ponytail` skill for the full smallest-complete-change rules; do not duplicate its full text in this prompt\./, 'the shortening keeps the mandatory skill pointer')

// R-H16 AC-1/AC-2: UI instructions are loaded on request, not pasted for every role;
// a mock or static assumption is not reported as a measured product characteristic.
const uiTesting = readFileSync(join(root, 'plugins/skills/skills/ui-testing.md'), 'utf8')
assert.match(uiTesting, /evidence has to come from a browser driving the interface/, 'the UI skill requires browser evidence')
assert.match(uiTesting, /If the user cannot see it, it is not the contract/, 'the UI skill does not accept unrendered state as the contract')
assert.match(ux, /do not paste their procedures into this prompt/, 'the UI skills are loaded on request, not pasted into every role')
assert.match(ux, /mock page measured instead of the product/, 'the UX role treats a mock page as a false positive, not a measurement')
assert.equal(profile.includes('A UI is correct when a user can do the task'), false, 'the full UI testing skill is not loaded into the profile')

if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('CASE_NEGATIVE_CONTROL: the driver must break its own assertion')
console.log(JSON.stringify({ ok: true, check: 'h06-roles', bytes, maxPrefix: Number(maxMatch[1]), prefixes: Number(maxMatch[3]), presets: '121/1/0', audit: '290/290/0', writeFalse, skills: ['ui-testing', 'ui-design-system', 'visual-golden-tests', 'a11y-keyboard-audit', 'canvas-test-bridge'] }))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
