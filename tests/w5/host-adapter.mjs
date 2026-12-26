/*
PROOF: R-HOST / REQ-009 - one host adapter owns the four host decisions, and the rosters did not move.

Behavior: plugins/host-kit/index.mjs defines each of the four host decisions exactly once -
presetOf, surfaceAllows, workingDir and installPresetGate - and at least twelve plugin packages
load that adapter through the package name or the sibling fallback. The same run then executes
tests/w5/rosters.mjs, which compares the pre-migration and current roster computations on the
same current profile; its metric is merged into this summary. One run covers both R-HOST
criteria (AC-1 adapter and consumers, AC-2 roster computation unchanged).

Fails when: the adapter is absent or does not define all four decisions, a decision is defined
more than once inside the adapter, fewer than twelve plugin packages load it, or the roster
computations disagree on any preset.

Production path: plugins/host-kit/index.mjs (the adapter), the plugin packages importing it, and
plugins/tool-families/tool-families.mjs at the base commit and in the tree (the roster check).

Run from the tree root:  node tests/w5/host-adapter.mjs
The CASE_SUMMARY file is written when CASE_SUMMARY is set by the case runner.
*/
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'

const DECISIONS = ['presetOf', 'surfaceAllows', 'workingDir', 'installPresetGate']
const ADAPTER = join('plugins', 'host-kit', 'index.mjs')
const EXPECTED_CONSUMERS = 12
const failures = []

const assert = (condition, message) => {
  if (condition !== true) throw new Error(message)
}

function sourceFiles(dir) {
  const out = []
  for (const name of readdirSync(dir).sort()) {
    if (name === 'node_modules' || name === '.git') continue
    const path = join(dir, name)
    const stat = statSync(path)
    if (stat.isDirectory()) out.push(...sourceFiles(path))
    else if (/\.(mjs|cjs|js)$/.test(name)) out.push(path)
  }
  return out
}

function definitionsOf(text, name) {
  const pattern = new RegExp(`(?:^|\\n)[ \\t]*(?:export[ \\t]+)?(?:async[ \\t]+)?function[ \\t]+${name}\\b|(?:^|\\n)[ \\t]*(?:export[ \\t]+)?(?:const|let|var)[ \\t]+${name}[ \\t]*=`, 'g')
  return (text.match(pattern) ?? []).length
}

const files = sourceFiles('plugins')
const definitions = new Map()
for (const file of files) {
  let text
  try { text = readFileSync(file, 'utf8') } catch { continue }
  for (const name of DECISIONS) {
    const count = definitionsOf(text, name)
    if (count === 0) continue
    const list = definitions.get(name) ?? []
    list.push({ file: file.split(sep).join('/'), count })
    definitions.set(name, list)
  }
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

const adapterAt = ADAPTER.split(sep).join('/')
probe('plugins/host-kit defines each of the four host decisions exactly once', () => {
  assert(existsSync(ADAPTER), `the adapter ${adapterAt} is absent`)
  const text = readFileSync(ADAPTER, 'utf8')
  for (const decision of DECISIONS) {
    const count = definitionsOf(text, decision)
    assert(count === 1, `${adapterAt} defines ${decision} ${count} time(s), expected 1`)
  }
  return DECISIONS.join(', ')
})

const consumers = new Set()
for (const file of files) {
  const path = file.split(sep).join('/')
  if (path.startsWith('plugins/host-kit/') || path.includes('/test/') || path.endsWith('.test.mjs')) continue
  let text
  try { text = readFileSync(file, 'utf8') } catch { continue }
  if (!text.includes("'@cc/dsh-host-kit'") || !text.includes("'../host-kit/index.mjs'")) continue
  const parts = path.split('/')
  if (parts.length > 2) consumers.add(parts[1])
}

probe(`at least ${EXPECTED_CONSUMERS} plugin packages load the adapter with the package name and the sibling fallback`, () => {
  const list = [...consumers].sort()
  assert(list.length >= EXPECTED_CONSUMERS, `${list.length} plugin package(s) load the adapter: ${list.join(', ')}`)
  return `${list.length}: ${list.join(', ')}`
})

const remaining = []
for (const [name, list] of [...definitions.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  for (const entry of list) {
    if (entry.file === adapterAt) continue
    remaining.push(`${name} @ ${entry.file}`)
  }
}

probe('the remaining out-of-adapter definitions are counted and reported, not hidden', () => {
  console.log(`REMAINING_VARIANTS ${remaining.length}`)
  for (const entry of remaining) console.log(`  ${entry}`)
  return `${remaining.length} definition(s) in ${new Set(remaining.map((entry) => entry.split(' @ ')[1])).size} file(s)`
})

const rosterSummaryPath = join(mkdtempSync(join(tmpdir(), 'w5-roster-run-')), 'summary.json')
const rosterRun = spawnSync(process.execPath, [join('tests', 'w5', 'rosters.mjs')], {
  cwd: process.cwd(),
  encoding: 'utf8',
  env: { ...process.env, CASE_SUMMARY: rosterSummaryPath },
})
let roster = null
try { roster = JSON.parse(readFileSync(rosterSummaryPath, 'utf8')) } catch { /* no summary written */ }

probe('the pre-migration and current roster computations agree on one profile', () => {
  assert(roster !== null, `the roster check wrote no summary (exit ${rosterRun.status}): ${(rosterRun.stdout + rosterRun.stderr).trim().split('\n').slice(-2).join(' / ')}`)
  const differing = roster.metrics?.differingRosters
  assert(typeof differing === 'number' && differing === 0, `differingRosters=${String(differing)}: ${String(roster.notes ?? '').slice(0, 300)}`)
  return `${roster.metrics.presetsCompared} presets, 0 differences`
})

const summary = {
  metrics: {
    hostKitFunctions: DECISIONS.filter((decision) => (definitions.get(decision) ?? []).some((entry) => entry.file === adapterAt)).length,
    consumers: consumers.size,
    remainingVariants: remaining.length,
    differingRosters: typeof roster?.metrics?.differingRosters === 'number' ? roster.metrics.differingRosters : -1,
    presetsCompared: typeof roster?.metrics?.presetsCompared === 'number' ? roster.metrics.presetsCompared : 0,
  },
  coveredCriterionIds: ['AC-1', 'AC-2'],
  notes: [remaining.join(' | '), String(roster?.notes ?? '')].filter((part) => part !== '').join(' | ').slice(0, 2000),
}
if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary), 'utf8')
}
console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
if (process.env.CASE_NEGATIVE_CONTROL) failures.push('negative control')
process.exit(failures.length === 0 ? 0 : 1)
