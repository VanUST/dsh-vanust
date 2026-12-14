/*
PROOF: R-HOST AC-2 - the roster computation after the host migration is the same computation.

Behavior: both sides read the SAME current profile bytes. The pre-migration roster computation is
plugins/tool-families/tool-families.mjs at commit 1418c5b71a3ed21e694a66a1c2e9baa374f018a1, read
through git show; the current computation is the same plugin in the tree. For every preset both
`decide()` calls receive the same profile families and the same visible tool names, and their
allow/deny/removed results must be identical. A migration that stops honoring the allow list
changes the computed rosters and fails the case.

Fails when: the two computations disagree on any preset's allow, deny or removed list, or the
pre-migration source cannot be read.

Production path: plugins/tool-families/tool-families.mjs (normalizeConfig, decide) at the recorded
base commit and in the current tree, fed profile/cordis.patch.yml's tool-families families.

Run from the tree root:  node tests/w5/rosters.mjs
The CASE_SUMMARY file is written when CASE_SUMMARY is set by the case runner.
*/
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const BASE = '1418c5b71a3ed21e694a66a1c2e9baa374f018a1'
const PROFILE = 'profile/cordis.patch.yml'
const MODULE = 'plugins/tool-families/tool-families.mjs'
const failures = []

const assert = (condition, message) => {
  if (condition !== true) throw new Error(message)
}

/** The tool-families `families` config: the allow roster of every preset in the profile. */
function familiesOf(text) {
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((line) => /^\s*-\s*id:\s*tool-families\s*$/.test(line))
  assert(start >= 0, 'the profile has no tool-families insert')
  const families = {}
  let at = start + 1
  while (at < lines.length) {
    const key = lines[at].match(/^\s{10}([a-z][a-z0-9-]*):\s*$/)
    if (key !== null && /^\s{12}allow:\s*$/.test(lines[at + 1] ?? '')) {
      const allow = []
      let index = at + 2
      while (index < lines.length) {
        const entry = lines[index].match(/^\s{14}-\s*'?([^'\s]+)'?\s*$/)
        if (entry === null) break
        allow.push(entry[1])
        index += 1
      }
      families[key[1]] = { allow }
      at = index
      continue
    }
    at += 1
  }
  return families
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

let pre = null
try {
  const source = execFileSync('git', ['show', `${BASE}:${MODULE}`], { encoding: 'utf8' })
  const dir = join(tmpdir(), 'w5-rosters-base')
  mkdirSync(dir, { recursive: true })
  try { symlinkSync(join(process.cwd(), 'node_modules'), join(dir, 'node_modules'), 'dir') } catch { /* already linked or no deps */ }
  const path = join(dir, 'tool-families-base.mjs')
  writeFileSync(path, source, 'utf8')
  pre = await import(pathToFileURL(path).href)
  assert(typeof pre.decide === 'function' && typeof pre.normalizeConfig === 'function', 'the base module exports no normalizeConfig/decide')
  console.log(`ok   the pre-migration roster computation is read from the recorded base commit - ${BASE.slice(0, 12)}, ${source.length} bytes`)
} catch (error) {
  failures.push({ probe: 'base computation', message: error.message })
  console.log(`FAIL the pre-migration roster computation is read from the recorded base commit - ${error.message}`)
}

if (pre === null) {
  const summary = { metrics: { differingRosters: -1, presetsCompared: 0 }, coveredCriterionIds: ['AC-2'], notes: 'the base computation could not be read' }
  if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
    writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary), 'utf8')
  }
  console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
  process.exit(1)
}

const current = await import(pathToFileURL(join(process.cwd(), MODULE)).href)
const families = familiesOf(readFileSync(PROFILE, 'utf8'))
const visible = [...new Set(Object.values(families).flatMap((entry) => entry.allow))].sort()
const preConfig = pre.normalizeConfig({ families })
const nowConfig = current.normalizeConfig({ families })
const presets = Object.keys(families).sort()
const differences = []
for (const preset of presets) {
  const before = pre.decide(preConfig, preset, { visible })
  const after = current.decide(nowConfig, preset, { visible })
  const left = JSON.stringify({ allow: before.allow, deny: before.deny, removed: before.removed })
  const right = JSON.stringify({ allow: after.allow, deny: after.deny, removed: after.removed })
  if (left !== right) differences.push({ preset, before: left, after: right })
}

probe('the pre-migration and current computations give every preset the same roster', () => {
  assert(differences.length === 0, `${differences.length} preset(s) differ: ${differences.map((entry) => entry.preset).join(', ')}`)
  return `${presets.length} presets, ${visible.length} visible tools`
})

if (differences.length > 0) {
  console.log('DIFFERING_ROSTERS ' + differences.length)
  for (const entry of differences) console.log(`  ${entry.preset}: ${entry.before} != ${entry.after}`)
}

const summary = {
  metrics: { differingRosters: differences.length, presetsCompared: presets.length },
  coveredCriterionIds: ['AC-2'],
  notes: differences.map((entry) => `${entry.preset}: ${entry.before} != ${entry.after}`).join(' | ').slice(0, 2000),
}
if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary), 'utf8')
}
console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
process.exit(failures.length === 0 ? 0 : 1)
