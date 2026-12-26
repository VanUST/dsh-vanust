#!/usr/bin/env node
/**
 * PURPOSE
 *   Prove the first slice of the requirement-to-proof chain by running its pieces: the adopted
 *   module header and conformanceFor by task path, the case library's proof journal (measurement
 *   only, no duplicate on a repeat, no count from a foreign build), and the write-time rule
 *   (warns when the final bytes are unseen, refuses only when they are seen and lack the header,
 *   refusal leaves the file unchanged). Uses a temporary workspace; writes no repository file.
 *
 * INPUTS
 *   None.
 *
 * OUTPUTS
 *   One line per observed behaviour; exit 0 when every observation holds, non-zero on the first
 *   assertion failure.
 *
 * KEYWORDS
 *   proof script, ACCEPTS, PROOF, conformanceFor, proof journal, write-time rule
 */
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply } from '../plugins/proof-guard/proof-guard.mjs'
import { conformanceFor, hasChainHeader, parseChainHeader } from '../plugins/proof-guard/lib/chain.mjs'
import { recordRun } from '../plugins/test-cases/lib/runner.mjs'
import { PROOF_JOURNAL_FILE, proofBuild, proofJournalPath, proofsFor } from '../plugins/test-cases/lib/proof-journal.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const say = (line) => console.log('ok: ' + line)

// 1. The adopted module's header and the path-scoped rule selection.
const adopted = readFileSync(join(KIT, 'plugins/proof-guard/proof-guard.mjs'), 'utf8')
const header = parseChainHeader(adopted)
assert.deepEqual(header.accepts, ['R-CHAIN'])
assert.equal(header.proof, 'node scripts/chain-proof.mjs')
assert.equal(hasChainHeader(adopted), true)
say('module header declares ACCEPTS R-CHAIN and PROOF ' + header.proof)
assert.equal(conformanceFor(['plugins/proof-guard/proof-guard.mjs']).length, 1)
assert.equal(conformanceFor(['plugins/proof-guard/']).length, 1)
assert.equal(conformanceFor(['scripts/check-chain.mjs']).length, 0)
say('conformanceFor selects the header rule by task path and not for an unrelated path')

// 2. The proof journal, written only by the case library from a measured passing run.
const workspace = mkdtempSync(join(tmpdir(), 'chain-journal-'))
const HEX_A = 'a'.repeat(64)
const HEX_B = 'b'.repeat(64)
const CMD = 'node scripts/chain-proof.mjs'
const makeRun = (runId, surfaceSha) => ({
  runId,
  at: new Date().toISOString(),
  mode: 'green',
  passed: true,
  testHash: HEX_A,
  surfaceFiles: [{ path: 'plugins/proof-guard/proof-guard.mjs', sha256: surfaceSha }],
  commandSha256: 'c'.repeat(64),
  checks: [{ metric: 'passed', op: 'eq', passed: true }],
  runBy: { preset: 'tester', sessionId: 'session-probe' },
})
const makeRecord = () => ({ id: 'chain-probe-case', revision: 1, runCommand: CMD, reqIds: ['R-CHAIN'], status: 'verified', runs: [], history: [], redFirst: { at: new Date().toISOString() } })
const green = (run) => ({ attempts: [{ run }], passed: true, flaky: false, failed: false, metrics: {} })
const runA1 = makeRun('run-a1', HEX_A)
const runA2 = makeRun('run-a2', HEX_A)
recordRun(makeRecord(), { workspace, attempt: green(runA1), mode: 'green', runBy: runA1.runBy })
recordRun(makeRecord(), { workspace, attempt: green(runA2), mode: 'green', runBy: runA2.runBy })
const journalLines = () => readFileSync(proofJournalPath(workspace), 'utf8').trim().split('\n').filter(Boolean)
assert.equal(journalLines().length, 1)
assert.equal(journalLines()[0].includes('author'), false)
const buildA = proofBuild(runA1)
assert.notEqual(buildA, null)
assert.equal(proofsFor(workspace, { proof: CMD, build: buildA }).length, 1)
say('a passing measured run appends one proof; the repeat run does not duplicate it')

const buildB = proofBuild(makeRun('run-b1', HEX_B))
assert.equal(proofsFor(workspace, { proof: CMD, build: buildB }).length, 0)
say('a proof recorded on another build is not counted for this build')

const noBuild = { ...makeRun('run-x', HEX_A), testHash: null, surfaceFiles: [], head: null }
recordRun(makeRecord(), { workspace, attempt: green(noBuild), mode: 'green', runBy: noBuild.runBy })
assert.equal(journalLines().length, 1)
assert.equal(proofJournalPath(workspace).endsWith(PROOF_JOURNAL_FILE), true)
say('a run with no measurable build appends nothing')

// 3. The write-time rule: warn when exact final bytes are unseen, refuse when they are seen.
const cwd = mkdtempSync(join(tmpdir(), 'chain-guard-'))
mkdirSync(join(cwd, 'plugins', 'proof-guard'), { recursive: true })
const handlers = []
const warnings = []
const ctx = {
  on(event, handler) { if (event === 'tools/pre-execute') handlers.push(handler) },
  get() { return undefined },
  logger: { warn(...args) { warnings.push(args.join(' ')) } },
}
apply(ctx, { mode: 'deny' })
const target = 'plugins/proof-guard/proof-guard.mjs'
const absolute = join(cwd, target)
const call = async (name, args) => {
  const exec = { name, arguments: args, agent: { session: { header: { cwd, agentPreset: 'backend' } } } }
  const step = async (index) => (index >= handlers.length ? { kind: 'allow' } : handlers[index](exec, () => step(index + 1)))
  return step(0)
}
const HEADER = '/**\n * PURPOSE\n *   probe module\n *\n * ACCEPTS: R-CHAIN\n * PROOF: node scripts/chain-proof.mjs\n */\n'

const beforeDenyWarnings = warnings.length
const denied = await call('write', { file_path: target, content: 'export const value = 1\n' })
assert.equal(denied.kind, 'deny')
assert.match(denied.reason, /ACCEPTS/)
assert.ok(warnings.length > beforeDenyWarnings)
assert.match(warnings[warnings.length - 1], /without the ACCEPTS\/PROOF header/)
assert.equal(existsSync(absolute), false)
say('a write whose exact bytes lack the header warns first, is refused and leaves the file absent')

const allowed = await call('write', { file_path: target, content: HEADER + 'export const value = 1\n' })
assert.equal(allowed.kind, 'allow')
writeFileSync(absolute, HEADER + 'export const value = 1\n', 'utf8')
say('a write whose final bytes carry the header is allowed')

const editAllowed = await call('edit', { file_path: target, old_string: 'export const value = 1', new_string: 'export const value = 2' })
assert.equal(editAllowed.kind, 'allow')
writeFileSync(absolute, HEADER + 'export const value = 2\n', 'utf8')
say('an edit that keeps the existing head header is allowed')

const before = readFileSync(absolute, 'utf8')
const editDenied = await call('edit', { file_path: target, old_string: HEADER, new_string: '' })
assert.equal(editDenied.kind, 'deny')
assert.match(editDenied.reason, /ACCEPTS/)
assert.equal(readFileSync(absolute, 'utf8'), before)
say('an edit whose exact final bytes remove the header is refused and the file is unchanged')

const warnCount = warnings.length
const unseen = await call('edit', { file_path: target, new_string: 'export const value = 3\n' })
assert.equal(unseen.kind, 'allow')
assert.ok(warnings.length > warnCount)
assert.match(warnings[warnings.length - 1], /exact final bytes/)
assert.equal(readFileSync(absolute, 'utf8'), before)
say('a patch that does not show the exact final bytes warns first and is allowed')

console.log('chain-proof: all observations hold')
