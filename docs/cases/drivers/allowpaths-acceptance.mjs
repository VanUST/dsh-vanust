#!/usr/bin/env node
/*
PROOF: research-first lets a new file under the directories the profile declares pass without a
lookup, and still refuses a new code file outside them.
Behavior: the profile's research-first row carries `allowPaths` with the relative prefixes docs/,
  reports/ and .dsh/; the plugin's real `tools/pre-execute` hook, given that row's config, returns
  "next" for a new file under each of the three and "deny" with the research-first reason for a
  new code file outside them. No lookup is recorded in the session: the pass comes from the
  declaration, not from research.
Fails when: a declared prefix is missing from the profile, a new file under docs/, reports/ or
  .dsh/ is refused without research, a new code file outside the prefixes is allowed, or the
  research-first row/config is absent so the plugin has no prefixes at all.
Oracle: REQ-323 (FR2) - the three directories, relative prefixes, and the code file still refused -
  not the plugin's source.
Production path: plugins/research-first/research-first.mjs, driven through its exported `apply`
  with the config the profile passes it; profile/cordis.patch.yml declares that config.
Usage: node docs/cases/drivers/allowpaths-acceptance.mjs   (CASE_NEGATIVE_CONTROL flips one
  expectation so the driver must fail: the self-check of the check).
*/
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const PROFILE = join(ROOT, 'profile', 'cordis.patch.yml')
const PLUGIN = join(ROOT, 'plugins', 'research-first', 'research-first.mjs')
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''
const DECLARED = ['docs/', 'reports/', '.dsh/']

let failures = 0
const check = (ok, message) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + message)
  if (!ok) failures += 1
}

/** The research-first row's config, read from the profile the way the harness reads it. */
function researchFirstConfig(text) {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => /^\s+- id: research-first\s*$/.test(line))
  if (start < 0) return { found: false, allowPaths: [] }
  let end = lines.length
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^\s*- insert:/.test(lines[index]) || /^\s+- id: preset-[a-z]+\s*$/.test(lines[index])) { end = index; break }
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

const config = researchFirstConfig(readFileSync(PROFILE, 'utf8'))
check(config.found, 'the profile declares a research-first row')
const declaredPrefixes = DECLARED.filter((prefix) => config.allowPaths.includes(prefix)).length
check(declaredPrefixes === DECLARED.length, `allowPaths declares ${DECLARED.join(' ')} as relative prefixes (declared: ${JSON.stringify(config.allowPaths)})`)

let apply = null
try {
  const plugin = await import(pathToFileURL(PLUGIN).href)
  apply = typeof plugin.apply === 'function' ? plugin.apply : null
} catch (error) {
  console.log(`     the research-first plugin did not load: ${error instanceof Error ? error.message : String(error)}`)
}
check(apply !== null, 'the research-first plugin loads and exports apply')

// Drive the hook the harness drives: the profile's config in, one pre-execute decision out.
const handlers = []
const NEXT = { kind: 'next' }
if (apply !== null) {
  apply({
    on: (event, handler) => { if (event === 'tools/pre-execute') handlers.push(handler) },
    inject: () => {},
    logger: { warn: () => {} },
    tools: { register: () => () => {} },
  }, { allowPaths: config.allowPaths })
}
check(handlers.length === 1, `the plugin installs one tools/pre-execute hook (${handlers.length})`)

const cwd = mkdtempSync(join(tmpdir(), 'allowpaths-acceptance-'))
mkdirSync(join(cwd, 'src'), { recursive: true })
const decide = async (relative) => {
  if (handlers.length === 0) return { kind: 'no-hook' }
  return handlers[0]({ name: 'write', arguments: { file_path: join(cwd, relative) }, agent: { id: 'allowpaths-acceptance', session: { header: { cwd } } } }, async () => NEXT)
}
const allowed = (decision) => decision === NEXT || decision?.kind === 'next'

let allowedWrites = 0
for (const relative of ['docs/new-page.md', 'reports/new-report.md', '.dsh/new-note.md']) {
  const decision = await decide(relative)
  const pass = allowed(decision)
  if (pass) allowedWrites += 1
  check(pass, `a new file under ${relative.split('/')[0]}/ passes without research (${decision?.kind ?? 'next'})`)
}
const refused = await decide('src/new-code.mjs')
const refusedCode = refused?.kind === 'deny' && /research-first/.test(String(refused?.reason)) ? 1 : 0
check(refusedCode === 1, `a new code file outside the prefixes is refused with the research-first reason (${refused?.kind ?? 'next'})`)

// The driver's own control: with CASE_NEGATIVE_CONTROL set one expectation is deliberately
// wrong, so the driver must fail. It proves the assertions above can fail at all.
if (CONTROL !== '') check(allowedWrites === DECLARED.length + 1, `negative control "${CONTROL}": four directories are expected to pass (false on purpose)`)

const summary = process.env.CASE_SUMMARY
if (typeof summary === 'string' && summary !== '') {
  writeFileSync(summary, `${JSON.stringify({
    metrics: {
      declaredPrefixes,
      allowedWrites,
      refusedCode,
    },
    notes: `allowPaths: ${JSON.stringify(config.allowPaths)}; ${allowedWrites}/3 directories passed, code file refused=${refusedCode === 1}`,
  }, null, 2)}\n`)
}

console.log('')
console.log(failures === 0 ? 'allowPaths acceptance: PASS' : `allowPaths acceptance: ${failures} check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
