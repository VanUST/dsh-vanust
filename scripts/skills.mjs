#!/usr/bin/env node
/**
 * PURPOSE
 *   Role skill recipes: a role gets the skills its work needs on demand; issuance is recorded and mirrored to state/views/skills.json.
 * INPUTS
 *   --role <role>, --list or --issue <skill>, optional --json.
 * OUTPUTS
 *   Skill list or issuance result on stdout; the issued record mirrored into state/views/skills.json.
 * KEYWORDS
 *   skills, roles, recipes, issuance, state views
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const ROLES = {
  architect: ['grilling', 'visual-explanations'],
  ux: ['impeccable', 'ui-design-system', 'a11y-keyboard-audit', 'ui-testing'],
  presenter: ['visual-explanations', 'office-pptx'],
  backend: ['ponytail', 'proof-not-tests', 'research-first', 'tests-that-could-fail'],
  devops: ['test-run-observability', 'maestro-mobile-flows'],
  research: ['literature-review', 'research-first'],
  context: ['research-first', 'clear-writing'],
  reviewer: ['ponytail', 'clear-writing'],
  critic: ['proof-not-tests', 'a11y-keyboard-audit'],
  tester: ['tests-that-could-fail', 'proof-not-tests', 'test-run-observability', 'property-based-domain-tests'],
  docs: ['clear-writing', 'explain-webpage'],
  orchestrator: ['ponytail', 'clear-writing'],
}
const HELP = [
  'Usage: node scripts/skills.mjs --role <role> --list [--json]',
  '       node scripts/skills.mjs --role <role> --issue <skill> [--json]',
  '       node scripts/skills.mjs --list --issued [--json]',
  '',
  'Roles: ' + Object.keys(ROLES).join(', '),
  '',
  '--list          the role recipe (installed and recipe-only skills) and its grants',
  '--issued        with --list, print only the grants',
  '--issue         register one recipe skill for the role; state/views/skills.json is refreshed',
  '--json          machine-readable output',
  '--home <dir>    harness home (default: $DSH_HOME or ~/.dsh)',
  '--cwd <dir>     workspace holding .dsh/ and state/views (default: current directory)',
].join('\n')
const argv = process.argv.slice(2)
if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
  console.log(HELP)
  process.exit(0)
}
const value = (name, fallback = '') => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : fallback
}
const roleArg = value('--role').toLowerCase()
const home = value('--home', process.env.DSH_HOME || join(homedir(), '.dsh'))
const cwd = value('--cwd', process.cwd())
const json = argv.includes('--json')
const issuedOnly = argv.includes('--issued')
const issue = value('--issue')
if (roleArg !== '' && ROLES[roleArg] === undefined) {
  console.error('skills: unknown role "' + roleArg + '"; known: ' + Object.keys(ROLES).join(', '))
  process.exit(2)
}
function installedSkills() {
  const dir = join(home, 'skills')
  const out = new Map()
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    const file = join(dir, name, 'SKILL.md')
    if (!existsSync(file)) continue
    const text = readFileSync(file, 'utf8')
    const front = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? ''
    const field = (key) => new RegExp('^' + key + ':\\s*(.+)$', 'm').exec(front)?.[1]?.replace(/^['"]|['"]$/g, '').trim() ?? ''
    out.set(field('name') || name, field('description') || '')
  }
  return out
}
const registryPath = join(cwd, '.dsh', 'skills-issued.json')
const projectionPath = join(cwd, 'state', 'views', 'skills.json')
function readRegistry() {
  try {
    const value = JSON.parse(readFileSync(registryPath, 'utf8'))
    return value !== null && typeof value === 'object' && Array.isArray(value.grants) ? value : { grants: [] }
  } catch {
    return { grants: [] }
  }
}
function writeRegistry(registry) {
  mkdirSync(join(cwd, '.dsh'), { recursive: true })
  const temp = registryPath + '.' + process.pid + '.tmp'
  writeFileSync(temp, JSON.stringify(registry, null, 2) + '\n')
  renameSync(temp, registryPath)
  mkdirSync(join(cwd, 'state', 'views'), { recursive: true })
  const roles = {}
  for (const grant of registry.grants) {
    if (roles[grant.role] === undefined) roles[grant.role] = []
    roles[grant.role].push({ skill: grant.skill, at: grant.at, by: grant.by })
  }
  const projection = { schemaVersion: 1, generatedAt: new Date().toISOString(), roles }
  const tempView = projectionPath + '.' + process.pid + '.tmp'
  writeFileSync(tempView, JSON.stringify(projection, null, 2) + '\n')
  renameSync(tempView, projectionPath)
}
const installed = installedSkills()
const registry = readRegistry()
const grantsFor = (role) => registry.grants.filter((grant) => grant.role === role)
if (issue !== '') {
  if (roleArg === '') { console.error('skills: --issue needs --role'); process.exit(2) }
  if (!ROLES[roleArg].includes(issue)) {
    console.error(JSON.stringify({ ok: false, code: 'skill_not_in_recipe', role: roleArg, skill: issue, recipe: ROLES[roleArg] }))
    process.exit(1)
  }
  if (!grantsFor(roleArg).some((grant) => grant.skill === issue)) {
    registry.grants.push({ role: roleArg, skill: issue, at: new Date().toISOString(), by: 'agent' })
    writeRegistry(registry)
  }
  const result = { ok: true, role: roleArg, skill: issue, installed: installed.has(issue), grants: grantsFor(roleArg) }
  console.log(json ? JSON.stringify(result) : 'issued ' + issue + ' to ' + roleArg + (installed.has(issue) ? '' : ' (recipe-only, not installed in ' + join(home, 'skills') + ')') + ' -> state/views/skills.json')
  process.exit(0)
}
const roles = roleArg === '' ? Object.keys(ROLES) : [roleArg]
const report = roles.map((role) => ({
  role,
  recipe: ROLES[role].map((skill) => ({ skill, installed: installed.has(skill), description: installed.get(skill) ?? '' })),
  issued: grantsFor(role),
}))
if (json) {
  console.log(JSON.stringify(issuedOnly ? report.map((entry) => ({ role: entry.role, issued: entry.issued })) : report))
} else {
  for (const entry of report) {
    console.log(entry.role + ': ' + entry.recipe.map((item) => item.skill + (item.installed ? '' : ' [recipe]')).join(', '))
    if (issuedOnly || entry.issued.length > 0) {
      console.log('  issued: ' + (entry.issued.length === 0 ? '(none)' : entry.issued.map((grant) => grant.skill + ' @ ' + grant.at).join('; ')))
    }
  }
  console.log('skills: ' + registry.grants.length + ' grant(s); projection state/views/skills.json')
}
