#!/usr/bin/env node
/*
PROOF: the role-surface lint catches both defect classes on a profile and stays clean on this tree.
Behavior: `scripts/audit-preset-composition.mjs --surface-lint` exits 1 when (A) a preset persona
  promises a tool its allow list does not grant and (B) a kit plugin registers a GLOBAL tool that
  no allow list names; the report names both. It exits 0 on the profile this tree ships, and exits
  2 with a written reason (no exception) on an empty profile. Non-tool tokens in a persona
  (`diagram`, a `file:line` citation) open no finding.
Fails when: a promised-but-not-granted token is not reported, a globally registered tool named by
  no allow list is not reported, a non-tool token is reported, the shipped profile is refused, an
  empty profile throws instead of exiting 2, or the `--surface-lint` mode is absent entirely so
  the command falls through to a measurement run.
Oracle: REQ-322 (FR1), REQ-325 (NFR1) and the documented exit contract of the mode - 0 clean,
  1 findings, 2 refused with a reason - not the lint's source.
Production path: scripts/audit-preset-composition.mjs (--surface-lint) over profile/cordis.patch.yml.
Usage: node docs/cases/drivers/surface-lint-acceptance.mjs   (CASE_NEGATIVE_CONTROL flips one
  expectation so the driver must fail: the self-check of the check).
*/
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const LINT = join(ROOT, 'scripts', 'audit-preset-composition.mjs')
const PROFILE = join(ROOT, 'profile', 'cordis.patch.yml')
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''

let failures = 0
const check = (ok, message) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + message)
  if (!ok) failures += 1
}

/**
 * Run the lint the way `make verify` does, with an optional profile override.
 *
 * `--sessions` points at an empty directory on purpose: the lint must answer from the profile and
 * the plugin sources alone (FR1 says so), and a tree whose script has no lint mode falls through
 * to the measurement run, where the real session store would make this driver slow and prove
 * nothing about the lint. An empty store keeps every run offline and short.
 */
const SESSIONS = mkdtempSync(join(tmpdir(), 'surface-lint-sessions-'))
function runLint(profile) {
  const args = [LINT, '--surface-lint', '--sessions', SESSIONS]
  if (profile !== undefined) args.push('--profile', profile)
  const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8' })
  return { status: result.status, stdout: String(result.stdout ?? ''), stderr: String(result.stderr ?? '') }
}

/**
 * A copy of the shipped profile carrying the two defects the lint exists to catch:
 *   A  the docs persona promises `task_list` (a global kit tool) and the docs allow list omits it;
 *   B  research_waive is granted to no preset, so its global registration is masked everywhere.
 * The persona also carries non-tool tokens (`diagram`, file:line) that must stay quiet.
 */
function defectProfile() {
  const lines = readFileSync(PROFILE, 'utf8').split('\n')
  const head = lines.findIndex((line) => /^\s+- id: preset-docs\s*$/.test(line))
  if (head < 0) throw new Error('the profile has no "- id: preset-docs" block to carry defect A')
  let end = lines.length
  for (let index = head + 1; index < lines.length; index += 1) {
    if (/^\s+- id: preset-[a-z]+\s*$/.test(lines[index]) || /^\s*- insert:/.test(lines[index])) { end = index; break }
  }
  const prefix = lines.findIndex((line, index) => index > head && index < end && /^(\s+)prefix: \|-?\s*$/.test(line))
  if (prefix < 0) throw new Error('the docs preset has no persona prefix block')
  const indent = lines[prefix].match(/^\s*/)[0].length + 2
  lines.splice(prefix + 1, 0, ' '.repeat(indent) + 'Call `task_list` before answering; cite file:line and the `diagram` op.')
  const withoutWaiver = lines.filter((line) => !/^\s*-\s+research_waive\s*$/.test(line))
  const dir = mkdtempSync(join(tmpdir(), 'surface-lint-acceptance-'))
  const path = join(dir, 'profile.yml')
  writeFileSync(path, withoutWaiver.join('\n'))
  return path
}

function emptyProfile() {
  const dir = mkdtempSync(join(tmpdir(), 'surface-lint-empty-'))
  const path = join(dir, 'profile.yml')
  writeFileSync(path, '')
  return path
}

const findingsOf = (stdout) => stdout.split('\n').filter((line) => /^\s+class [AB]\s/.test(line))
const tokensOf = (stdout) => findingsOf(stdout).map((line) => (/token=(\S+)/.exec(line) ?? [])[1]).filter(Boolean)

// 1. The defect profile: both classes are found, both names are printed.
const defect = runLint(defectProfile())
const defectReport = defect.stdout + defect.stderr
const defectFindings = findingsOf(defect.stdout)
check(defect.status === 1, `the defect profile is refused with exit 1 (exit ${String(defect.status)})`)
check(/class A\s+preset=docs\s+token=task_list/.test(defectReport), 'class A names the promised token the docs allow list does not grant (task_list)')
check(/class B\s+preset=\(every preset\)\s+token=research_waive/.test(defectReport), 'class B names the global tool no allow list grants (research_waive)')

// 2. Non-tool tokens stay quiet; the fixed class must not swallow them.
const nonTool = ['diagram', 'file'].filter((token) => tokensOf(defect.stdout).includes(token))
check(nonTool.length === 0, `non-tool tokens (diagram, file:line) open no finding (found: ${nonTool.join(', ') || 'none'})`)

// 3. The shipped profile is clean: the fix this task measures.
const clean = runLint()
const cleanFindings = findingsOf(clean.stdout)
check(clean.status === 0 && /surface lint: ok/.test(clean.stdout), `the profile this tree ships is clean with exit 0 (exit ${String(clean.status)})`)
check(cleanFindings.length === 0, `the clean run prints no finding (${cleanFindings.length})`)

// 4. NFR1: a profile the lint cannot read is a written refusal, not a crash.
const empty = runLint(emptyProfile())
check(empty.status === 2, `an empty profile is refused with exit 2 (exit ${String(empty.status)})`)
check(/surface-lint: exit 2: .+/.test(empty.stderr), 'the refusal names its reason on stderr')
check(!/\n\s+at /.test(empty.stderr), 'the refusal is a reason, not a stack trace')

// The driver's own control: with CASE_NEGATIVE_CONTROL set one expectation is deliberately
// wrong, so the driver must fail. It proves the assertions above can fail at all.
if (CONTROL !== '') check(defect.status === 0, `negative control "${CONTROL}": the defect profile is expected to exit 0 (false on purpose)`)

const summary = process.env.CASE_SUMMARY
if (typeof summary === 'string' && summary !== '') {
  writeFileSync(summary, `${JSON.stringify({
    metrics: {
      defectExit: Number.isInteger(defect.status) ? defect.status : -1,
      defectFindings: defectFindings.length,
      cleanExit: Number.isInteger(clean.status) ? clean.status : -1,
      cleanFindings: cleanFindings.length,
      emptyProfileExit: Number.isInteger(empty.status) ? empty.status : -1,
    },
    notes: `defect profile findings: ${defectFindings.length}; clean profile findings: ${cleanFindings.length}`,
  }, null, 2)}\n`)
}

console.log('')
console.log(failures === 0 ? 'surface-lint acceptance: PASS' : `surface-lint acceptance: ${failures} check(s) failed`)
process.exit(failures === 0 ? 0 : 1)
