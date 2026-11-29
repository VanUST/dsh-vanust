/*
PROOF: the orchestrator repairs its own cases but does not retire them
Behavior: the orchestrator's case row is exactly case_record, case_update, case_list, case_get,
  case_drift, case_gate - it can retarget a requirement and change the purpose of its OWN records
  (AUTHOR_ONLY still guards case_update), but case_deprecate (retirement) is the library owner's
  (the tester's) power, not the author's. The map, the README row and the profile allow list name
  the same six verbs, with no case_deprecate.
Fails when: case_deprecate returns to the orchestrator row in any of the three places, case_update
  disappears, or the three copies disagree.
*/
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const EXPECTED = ['case_record', 'case_update', 'case_list', 'case_get', 'case_drift', 'case_gate']
const found = []
const same = (left, right) => JSON.stringify([...left].sort()) === JSON.stringify([...right].sort())
const read = (rel) => readFileSync(join(process.cwd(), rel), 'utf8')

const source = read('plugins/test-cases/test-cases.mjs')
const intake = /export const INTAKE_TOOLS = \[([^\]]*)\]/.exec(source)
const mapVerbs = intake === null ? [] : [...intake[1].matchAll(/'([a-z_]+)'/g)].map((hit) => hit[1])
if (!same(mapVerbs, EXPECTED)) found.push('INTAKE_TOOLS is ' + JSON.stringify(mapVerbs))

const readme = read('plugins/test-cases/README.md')
const row = readme.split('\n').find((line) => /^\|\s*`orchestrator`\s*\|/.test(line)) ?? ''
const readmeVerbs = [...row.matchAll(/`(case_[a-z_]+)`/g)].map((hit) => hit[1])
if (!same(readmeVerbs, EXPECTED)) found.push('README orchestrator row is ' + JSON.stringify(readmeVerbs))

const profile = read('profile/cordis.patch.yml').split(/\r?\n/)
const families = profile.findIndex((line) => /^\s*families:\s*$/.test(line))
const start = profile.findIndex((line, index) => index > families && /^\s*orchestrator:\s*$/.test(line))
const indent = start < 0 ? 0 : profile[start].match(/^\s*/)[0].length
const profileVerbs = []
for (let index = start + 1; start >= 0 && index < profile.length; index += 1) {
  const line = profile[index]
  if (line.trim() !== '' && line.match(/^\s*/)[0].length <= indent) break
  const hit = /^\s+- (case_[a-z_]+)\s*$/.exec(line)
  if (hit !== null) profileVerbs.push(hit[1])
}
if (!same(profileVerbs, EXPECTED)) found.push('profile orchestrator allow list is ' + JSON.stringify(profileVerbs))

if (process.env.CASE_NEGATIVE_CONTROL !== undefined) {
  found.push('negative control "' + process.env.CASE_NEGATIVE_CONTROL + '": the orchestrator row is not the six-verb row')
}
if (found.length > 0) {
  console.error(found.join('\n'))
  process.exit(1)
}
console.log(JSON.stringify({ ok: true, verbs: EXPECTED }))
