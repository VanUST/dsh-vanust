#!/usr/bin/env node
/**
 * PURPOSE
 *   One command that measures the eleven kit presets on composition: what each role's stated
 *   tasks need, what its profile row grants, what its first request costs in bytes, and how
 *   often the system+tool prefix changed underneath a running session (which re-bills the
 *   provider cache). It prints a markdown report; save it under reports/ (gitignored), never in
 *   docs/ - docs/ holds contracts, not dated results.
 *   With --surface-lint it stops being a measurement and becomes a GATE over the same parse:
 *   it fails when a role's stated surface disagrees with what the profile grants, in either
 *   direction. Class A: a tool the preset's persona promises (a `backticked` or snake_case
 *   identifier in the persona text) that the preset's allow list does not grant. Class B: a
 *   tool a kit plugin registers GLOBALLY (a bare `ctx.tools.register()`) that no allow list
 *   grants - the registry holds it, tools.restrict masks it for every preset, and no role can
 *   call it. An agent-scoped registration (`agent.ctx.tools.register()`) is never class B:
 *   it survives tools.restrict, so naming it in no allow list does not make it unreachable.
 *   A token that is not a tool cannot open a finding: class A counts a token only when it is
 *   a globally registered kit tool or a tool this preset's allow list names, so an op name
 *   like `workflow` and a citation format like file:line stay quiet.
 *   INPUTS (all read-only)
 *   --profile <file>   profile patch (default profile/cordis.patch.yml)
 *   --plugins <dir>    plugin sources the surface lint reads (default plugins/)
 *   --sessions <dir>   harness home holding sessions/ (default resolveHome())
 *   --json             machine-readable output instead of the markdown tables
 *   --personas         dump each preset's persona prefix to stdout and stop
 *   --surface-lint     lint the role surfaces and stop: class A promised-but-not-granted and
 *   class B registered-globally-but-granted-nowhere (dead). Reads the
 *   profile and the plugin sources only: no session store, no server.
 *   Exit 0 when clean, 1 on a finding, 2 when the profile cannot be linted
 *   (missing, empty, no families table, or a preset with no allow table).
 *   --limit <n>        decode at most n session logs (smoke run)
 * INPUTS
 *   Profile rows, preset configs, role task needs and session history of first requests.
 * OUTPUTS
 *   A composition report per preset: tools, first-request bytes and prefix-change count; exit 1 on problems.
 * KEYWORDS
 *   presets, composition, first request, prompt bytes, cache, audit
 *
 * WHAT IT DOES NOT DO
 *   It never writes to the repository, the profile or the session store. It never restarts
 *   anything. A number it cannot measure is printed as "unmeasured" with the reason.
 *   The lint's tool universe is the kit's own plugins plus every name the profile's allow
 *   lists name. A tool the INSTALLED harness registers (read, bash, web_search ...) is in it
 *   only when an allow list names it, because this repository does not own those names; a
 *   tool a kit plugin registers but no allow list names is exactly the class B defect.
 *   A global tool that is deliberately outside every allow list is declared with a profile
 *   line `# retired tools: <names>` (the taskboard block carries one); the lint reads that
 *   line and does not report those names, so the next dead registration still fails.
 */
import { readFileSync, existsSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveHome } from './session/session-log.mjs'
import { PRESETS } from './lib/audit-preset-composition/common.mjs'
import { personaPrefixes, policyBlock, budgetsFrom, familyRows, presetPlugins } from './lib/audit-preset-composition/profile.mjs'
import { surfaceFindings } from './lib/audit-preset-composition/surface.mjs'
import { scanSessions, aggregateSessions } from './lib/audit-preset-composition/sessions.mjs'
import { capabilityOf } from './lib/audit-preset-composition/capability.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const value = (name) => { const at = argv.indexOf(name); return at >= 0 && at + 1 < argv.length ? argv[at + 1] : '' }
const flag = (name) => argv.includes(name)
const profilePath = value('--profile') !== '' ? resolve(value('--profile')) : join(KIT, 'profile', 'cordis.patch.yml')
const home = value('--sessions') !== '' ? resolve(value('--sessions')) : resolveHome()
const limit = value('--limit') !== '' ? Number(value('--limit')) : 0

// The profile text is parsed by indentation because the kit deliberately keeps no YAML
// dependency; scripts/context-budget.mjs reads the same tables the same way.
const profileExists = existsSync(profilePath)
const profileText = profileExists ? readFileSync(profilePath, 'utf8') : ''
const profileLines = profileText.split('\n')
// A measurement run with no profile is a failure, as it always was; the surface lint reads it
// itself and exits 2 with its own reason, so it is the one mode allowed to continue to its check.
if (!profileExists && !flag('--surface-lint')) {
  console.error('audit-preset-composition: no profile at ' + profilePath)
  process.exit(2)
}
const personas = personaPrefixes(profileLines)
const policy = policyBlock(profileLines)
const budgets = budgetsFrom(policy)
const families = familyRows(policy)
const pluginRows = presetPlugins(profileLines)

if (flag('--personas')) {
  for (const preset of PRESETS) {
    const persona = personas[preset]
    console.log('===== ' + preset + ' ' + (persona === undefined ? 'MISSING' : persona.bytes + ' B, profile line ' + persona.line) + ' =====')
    console.log(persona === undefined ? '' : persona.text)
    console.log('')
  }
  process.exit(0)
}
const pluginsRoot = value('--plugins') !== '' ? resolve(value('--plugins')) : join(KIT, 'plugins')

if (flag('--surface-lint')) {
  const result = surfaceFindings({ profilePath, profileText, families, personas, profileLines, pluginsRoot })
  if (result.code === 2) {
    console.error('surface-lint: exit 2: ' + result.reason)
    process.exit(2)
  }
  const globals = [...result.tools.values()].filter((tool) => tool.global).length
  if (result.findings.length === 0) console.log('surface lint: ok — ' + PRESETS.length + ' presets, ' + globals + ' global kit tool(s), ' + result.retired.size + ' retired name(s)')
  else {
    console.log('surface lint: ' + result.findings.length + ' finding(s)')
    for (const finding of result.findings) console.log('  class ' + finding.kind + '  preset=' + finding.preset + '  token=' + finding.token + '  ' + finding.where + ' — ' + finding.reason)
  }
  process.exit(result.code)
}

// ── the scan ─────────────────────────────────────────────────────────────────
const { allFiles, sessions, unreadable } = scanSessions(home, limit)

const pct = (value) => (value === null || value === undefined ? 'unmeasured' : (value * 100).toFixed(1) + '%')
const num = (value) => (value === null || value === undefined ? 'unmeasured' : String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' '))
const perPreset = aggregateSessions(sessions)

const capability = Object.fromEntries(PRESETS.map((preset) => [preset, capabilityOf(preset, families, perPreset)]))
const out = {
  measuredAt: new Date().toISOString(),
  home,
  profile: profilePath,
  files: allFiles.length,
  decoded: sessions.length,
  unreadable: unreadable.length,
  unreadableSamples: unreadable.slice(0, 5),
  presets: perPreset,
  capability,
  personas: Object.fromEntries(PRESETS.map((preset) => [preset, { bytes: personas[preset]?.bytes ?? null, line: personas[preset]?.line ?? null }])),
  budgets: Object.fromEntries(PRESETS.map((preset) => [preset, budgets[preset] ?? null])),
  allow: Object.fromEntries(PRESETS.map((preset) => [preset, (families[preset]?.allow ?? []).map((entry) => ({ name: entry.name, line: entry.line }))])),
}
if (flag('--json')) {
  console.log(JSON.stringify(out))
  process.exit(0)
}

console.log('## M1 capability fit')
console.log('| preset | tasks | coverage | gaps (tool missing for the task) | granted | never invoked: named tools | never invoked: family tools |')
console.log('|---|---|---|---|---|---|---|')
for (const preset of PRESETS) {
  const row = capability[preset]
  const gaps = row.gaps.length === 0 ? 'none' : row.gaps.map((gap) => gap.need + ' (' + gap.task + ')').join('; ')
  console.log('| ' + preset + ' | ' + row.tasks.length + ' | ' + pct(row.coverage) + ' | ' + gaps + ' | ' + row.granted + ' | ' + row.neverNamed.length + ' | ' + row.neverFamilyTools + ' |')
}
console.log('')
console.log('## M2 context overhead (first request of the latest measured session)')
console.log('| preset | session | persona B | tools | schema B | system B | reminders B | system share of promptBytes | schema+system+reminders share |')
console.log('|---|---|---|---|---|---|---|---|---|')
for (const preset of PRESETS) {
  const row = perPreset[preset]
  const budget = budgets[preset] ?? {}
  if (row.latest === null) { console.log('| ' + preset + ' | unmeasured: no session | ' + num(personas[preset]?.bytes) + ' | - | - | - | - | - | - |'); continue }
  const systemShare = budget.promptBytes === undefined ? null : row.latest.systemBytes / budget.promptBytes
  const total = row.latest.systemBytes + row.latest.reminderBytes + row.latest.schemaBytes
  const totalShare = budget.promptBytes === undefined ? null : total / budget.promptBytes
  console.log('| ' + preset + ' | ' + String(row.latest.id).slice(0, 8) + ' d' + row.latest.depth + ' | ' + num(personas[preset]?.bytes) + ' | ' + num(row.latest.tools) + ' | ' + num(row.latest.schemaBytes) + ' | ' + num(row.latest.systemBytes) + ' | ' + num(row.latest.reminderBytes) + ' | ' + pct(systemShare) + ' | ' + pct(totalShare) + ' |')
}
console.log('')
console.log('## M2 contributors (reminder bytes by kind, and the system-prompt parts)')
console.log('| preset | system parts | reminders by kind (bytes) |')
console.log('|---|---|---|')
for (const preset of PRESETS) {
  const row = perPreset[preset]
  if (row.latest === null) { console.log('| ' + preset + ' | unmeasured | unmeasured |'); continue }
  const kinds = Object.entries(row.latest.remindersByKind ?? {}).sort((a, b) => b[1] - a[1]).map((pair) => pair[0] + ' ' + num(pair[1])).join(', ')
  console.log('| ' + preset + ' | ' + num(row.latest.systemParts) + ' | ' + (kinds === '' ? 'none' : kinds) + ' |')
}
console.log('')
console.log('## M3 prefix cache (every decoded session of the preset)')
console.log('| preset | sessions | >1 request | median distinct prefixes | tool-list changes | system appends | mid-turn | turn boundary | cache-read share | after a tool change | after a system append | unchanged prefix |')
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|')
for (const preset of PRESETS) {
  const row = perPreset[preset]
  if (row.measured === 0) { console.log('| ' + preset + ' | unmeasured: no session with usage | - | - | - | - | - | - | - | - |'); continue }
  console.log('| ' + preset + ' | ' + row.sessions + ' | ' + row.transitions + ' | ' + num(row.prefixes.median) + ' | ' + row.prefixes.toolsChanges + ' | ' + row.prefixes.systemChanges + ' | ' + row.prefixes.midTurn + ' | ' + row.prefixes.boundary + ' | ' + pct(row.cache.share) + ' | ' + pct(row.changedTools.share) + ' | ' + pct(row.changedSystem.share) + ' | ' + pct(row.unchanged.share) + ' |')
}
console.log('')
console.log('## M3 mechanism: every destructive (tool-list) change and every mid-turn change')
console.log('| preset | session | turn | step | mid-turn | changed | source |')
console.log('|---|---|---|---|---|---|---|')
for (const preset of PRESETS) {
  for (const row of perPreset[preset].mechanisms) {
    console.log('| ' + preset + ' | ' + String(row.session).slice(0, 8) + ' | ' + num(row.turn) + ' | ' + num(row.step) + ' | ' + (row.midTurn ? 'yes' : 'no') + ' | ' + (row.toolsMoved ? 'tool list' : 'system text') + ' | ' + (row.kind ?? '?') + ':' + (row.source ?? '?') + ' |')
  }
}
console.log('')
console.log('files ' + allFiles.length + '  decoded ' + sessions.length + '  unreadable ' + unreadable.length)
