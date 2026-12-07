#!/usr/bin/env node
/**
 * PURPOSE
 *   Prove the research-first allowPaths contract that the profile now declares, by running the
 *   plugin's own `tools/pre-execute` hook against the config the profile passes it. The gate
 *   refuses a NEW file built from memory unless the session looked something up; the profile
 *   exempts the directories where a role writes about the working home (docs/, reports/, .dsh/)
 *   and nothing else. This checks the four decisions the owner asked for, offline:
 *
 *     reports/new.md   allowed (under a declared prefix)
 *     docs/new.md      allowed (under a declared prefix)
 *     .dsh/new.md      allowed (under a declared prefix)
 *     src/new-code.mjs refused with the research-first reason (a code file outside the prefixes)
 *   plus: an EXISTING code file passes (editing is never blocked) and the prefixes are matched as
 *   path prefixes, not globs (`docs/` does not exempt `docs2/x`).
 *
 * WHY IT EXISTS
 *   The config is YAML read at boot; a typo in it (or a profile row that loses the block) is
 *   silent until a role is refused in a live session. This proof reads the profile, hands the
 *   parsed config to the plugin's real `apply`, and drives the hook the harness drives.
 *
 * INPUTS
 *   --profile <file>   profile patch (default profile/cordis.patch.yml)
 *   Nothing is written outside a temporary directory.
 *
 * OUTPUTS
 *   One PASS/FAIL line per decision, then `n/m checks passed`; exit 0 only when every decision
 *   is the expected one and the profile row still carries the three prefixes.
 *
 * KEYWORDS
 *   research-first, allowPaths, pre-execute, profile config, proof
 *
 * BEHAVIOUR ON EDGE CASES
 *   A missing research-first row, an empty allowPaths or an import that fails is a FAIL with the
 *   reason, never a skip: the check exists to catch a config that stopped being wired.
 */
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const value = (name) => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : ''
}
const profilePath = value('--profile') !== '' ? resolve(value('--profile')) : join(KIT, 'profile', 'cordis.patch.yml')

/** The research-first row's config, read the way the kit's other scripts read the profile. */
function researchFirstConfig(text) {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => /^\s+- id: research-first\s*$/.test(line))
  if (start < 0) return { found: false, reason: 'no "- id: research-first" row in ' + profilePath }
  let end = lines.length
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^\s*- insert:/.test(lines[index]) || /^\s+- id: preset-/.test(lines[index])) { end = index; break }
  }
  const allowAt = lines.findIndex((line, index) => index > start && index < end && /^\s+allowPaths:\s*$/.test(line))
  if (allowAt < 0) return { found: true, allowPaths: [] }
  const base = lines[allowAt].match(/^\s*/)[0].length
  const allowPaths = []
  for (let index = allowAt + 1; index < end; index += 1) {
    const line = lines[index]
    if (line.trim() === '' || line.trim().startsWith('#')) continue
    if (line.match(/^\s*/)[0].length <= base) break
    const item = /^\s*-\s+(\S+)\s*$/.exec(line)
    if (item !== null) allowPaths.push(item[1])
  }
  return { found: true, allowPaths }
}

const checks = []
const check = (name, ok, detail) => {
  checks.push(ok)
  console.log('  [' + (ok ? 'PASS' : 'FAIL') + '] ' + name + (detail === undefined ? '' : ' — ' + detail))
}

const parsed = researchFirstConfig(await import('node:fs').then((fs) => fs.readFileSync(profilePath, 'utf8')))
if (!parsed.found) {
  check('the profile declares research-first', false, parsed.reason)
} else {
  check('the profile declares research-first', true, profilePath)
  check('allowPaths is docs/, reports/, .dsh/', ['docs/', 'reports/', '.dsh/'].every((prefix) => parsed.allowPaths.includes(prefix)), JSON.stringify(parsed.allowPaths))
}

const plugin = await import(new URL('../plugins/research-first/research-first.mjs', import.meta.url).href).catch((error) => ({ error }))
if (plugin.error !== undefined) {
  check('the research-first plugin loads', false, String(plugin.error.message ?? plugin.error))
} else {
  check('the research-first plugin loads', true, 'apply and normalizeConfig exported')
}

const cwd = mkdtempSync(join(tmpdir(), 'research-first-proof-'))
const existing = join(cwd, 'src', 'existing.mjs')
await import('node:fs').then((fs) => fs.mkdirSync(join(cwd, 'src'), { recursive: true }))
writeFileSync(existing, 'export const existing = true\n')
writeFileSync(join(cwd, 'README.md'), '# fixture\n')

const handlers = []
const registered = []
const ctx = {
  on: (event, handler) => { if (event === 'tools/pre-execute') handlers.push(handler) },
  inject: () => {},
  logger: { warn: () => {} },
  tools: { register: (definition) => { registered.push(definition); return () => {} } },
}
if (plugin.apply !== undefined) {
  plugin.apply(ctx, { allowPaths: parsed.allowPaths ?? [], mode: 'deny', newFilesOnly: true })
}
check('the plugin installs one pre-execute hook', handlers.length === 1, String(handlers.length))
check('the waiver tool is registered (allowWaiver default)', registered.some((definition) => definition.name === 'research_waive'))

const hook = handlers[0]
const exec = (file) => ({ name: 'write', arguments: { file_path: file }, agent: { id: 'proof-session', session: { header: { cwd } } } })
const NEXT = { kind: 'next' }
const decide = async (file) => (hook === undefined ? { kind: 'no-hook' } : await hook(exec(file), async () => NEXT))
const allowed = (decision) => decision === NEXT || decision?.kind === 'next'

for (const target of ['reports/new-report.md', 'docs/new-page.md', '.dsh/new-note.md']) {
  const decision = await decide(join(cwd, target))
  check('a new file under ' + target.split('/')[0] + '/ passes without research', allowed(decision), JSON.stringify(decision?.kind ?? 'next'))
}
const refused = await decide(join(cwd, 'src', 'new-code.mjs'))
check('a new code file outside the prefixes is refused', refused?.kind === 'deny' && /research-first/.test(String(refused.reason)), String(refused?.kind ?? 'next'))
const edited = await decide(existing)
check('an existing file still passes (editing is never blocked)', allowed(edited), JSON.stringify(edited?.kind ?? 'next'))
const nearMiss = await decide(join(cwd, 'docs2', 'new.md'))
check('docs/ is a path prefix, not a glob (docs2/ is refused)', nearMiss?.kind === 'deny', String(nearMiss?.kind ?? 'next'))

const passed = checks.filter(Boolean).length
console.log('')
console.log(passed + '/' + checks.length + ' checks passed')
process.exit(passed === checks.length ? 0 : 1)
