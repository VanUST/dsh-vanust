/**
 * PURPOSE
 *   Prove, on the real taskboard service with the real case gate and the real change classifier,
 *   that one close answers with EVERY blocker and takes its own row's corrections in the same
 *   call: a row that is independent without criteria, declares L1 over an L2 diff and owes a run
 *   returns one refusal naming all four blockers with the action that clears each; a close that
 *   carries changeClass records it and closes; a close that carries criteria hands them to the
 *   independent gate in that call; a lighter class and a lowered level are still refused.
 *
 * INPUTS
 *   A disposable git worktree with an edited package.json (the L2 file) and plugins/x.mjs, a
 *   disposable board of five rows, the real cases.gateForTask (plugins/test-cases) and the real
 *   changeClass.classify (plugins/orchestrator). Nothing in the caller's workspace is read or
 *   written.
 * OUTPUTS
 *   One PASS/FAIL line per check, then `close one call proof: PASS|FAIL (n checks)`; exit 0 only
 *   on PASS.
 * KEYWORDS
 *   taskboard, close, blockers, findings, changeClass, criteria, verification level, proof
 * ACCEPTS: R-LIFECYCLE
 * PROOF: node plugins/taskboard/proof/close-one-call.mjs
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { apply as applyTaskboard } from '../taskboard.mjs'
import { gateForTask } from '../../test-cases/test-cases.mjs'
import { computeChangeClass } from '../../orchestrator/orchestrator.mjs'

const AT = '2026-01-05T00:00:00.000Z'
const workspace = mkdtempSync(join(tmpdir(), 'close-one-call-proof-'))
mkdirSync(join(workspace, '.dsh'), { recursive: true })
mkdirSync(join(workspace, 'plugins'), { recursive: true })
writeFileSync(join(workspace, 'plugins', 'x.mjs'), 'export const x = 1\n')
writeFileSync(join(workspace, 'package.json'), '{"name":"x"}\n')
const git = (...args) => execFileSync('git', ['-c', 'user.email=proof@example.com', '-c', 'user.name=Proof', ...args], { cwd: workspace, encoding: 'utf8' })
git('init', '-q')
git('add', '-A')
git('commit', '-qm', 'base')
const baseCommit = git('rev-parse', 'HEAD').trim()
const hash = (path) => createHash('sha256').update(readFileSync(join(workspace, path))).digest('hex')
const baseline = { 'plugins/x.mjs': hash('plugins/x.mjs'), 'package.json': hash('package.json') }
writeFileSync(join(workspace, 'plugins', 'x.mjs'), 'export const x = 2\n')
writeFileSync(join(workspace, 'package.json'), '{"name":"x","version":"2"}\n')

const row = (id, over = {}) => ({
  id, revision: 1, title: id, status: 'review', role: 'BACKEND', preset: 'backend',
  chatId: 'chat-1', parentSessionId: 'sess-1', priority: 'normal', caseIds: [],
  childSessionIds: [], createdAt: AT, updatedAt: AT,
  baseCommit, baseline, scope: ['plugins/x.mjs', 'package.json'],
  ...over,
})
const rows = [
  row('task-multi', { verification: 'independent', criteria: [], changeClass: 'L1', reqIds: ['REQ-1'] }),
  row('task-fix', { verification: 'proof', changeClass: 'L1', result: { summary: 'done', evidence: ['node x.mjs'] } }),
  row('task-criteria', { verification: 'independent', criteria: [], changeClass: 'L2', result: { summary: 'done', evidence: ['node x.mjs'] } }),
  row('task-a', { verification: 'proof', changeClass: 'L1', result: { summary: 'done', evidence: ['node a.mjs'] } }),
  row('task-b', { verification: 'proof', changeClass: 'L1' }),
  row('task-lower', { verification: 'independent', criteria: [{ id: 'AC-1', text: 'the product closes one task' }], changeClass: 'L2', result: { summary: 'done', evidence: ['node x.mjs'] } }),
]
const boardPath = join(workspace, '.dsh', 'taskboard.json')
writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 1, tasks: rows }, null, 2) + '\n')

const registry = new Map()
registry.set('cases', { gateForTask: (cwd, id, context) => gateForTask(cwd, id, context) })
registry.set('changeClass', { classify: (input) => computeChangeClass(input) })
const ctx = {
  logger: { warn() {}, info() {} },
  provide(name, service) { registry.set(name, service); return service },
  effect(fn) { fn(); return () => {} },
  on() {},
  get(name) { return registry.get(name) },
  tools: { register() { return () => {} } },
  commands: { register() { return () => {} } },
}
applyTaskboard(ctx, { file: boardPath, linksFile: join(workspace, '.dsh', 'links.json'), lockWaitMs: 1000 })
const service = registry.get('taskboard')
const board = () => JSON.parse(readFileSync(boardPath, 'utf8'))
const closeArgs = { chatId: 'chat-1', parentSessionId: 'sess-1' }
const codes = (refusal) => (Array.isArray(refusal.findings) ? refusal.findings.map((entry) => entry.code) : [])

const results = []
const check = (scenario, ok, detail) => {
  results.push({ scenario, ok, detail })
  console.log((ok ? 'PASS  ' : 'FAIL  ') + scenario + (detail === undefined ? '' : '  ' + detail))
}

const multi = service.close(workspace, { ...closeArgs, id: 'task-multi' })
const want = ['CRITERIA_REQUIRED', 'class_mismatch', 'needs_result', 'needs_run']
check('one close names every blocker at once', multi.ok === false && want.every((code) => codes(multi).includes(code)) && codes(multi).length === want.length, codes(multi).join(', '))
check('every blocker names its action', Array.isArray(multi.findings) && multi.findings.every((entry) => typeof entry.action === 'string' && entry.action.trim() !== ''))
check('a refused close leaves the row as it was', board().tasks.find((entry) => entry.id === 'task-multi').status === 'review' && (board().tasks.find((entry) => entry.id === 'task-multi').criteria ?? []).length === 0)

const fixed = service.close(workspace, { ...closeArgs, id: 'task-fix', changeClass: 'L2' })
check('a close records changeClass and closes in one call', fixed.ok === true && fixed.task.changeClass === 'L2' && fixed.task.status === 'done', JSON.stringify({ ok: fixed.ok, code: fixed.code ?? null }))

const criteriaClose = service.close(workspace, { ...closeArgs, id: 'task-criteria', criteria: [{ id: 'AC-1', text: 'the product closes one task' }] })
check('criteria supplied with the close reach the independent gate', criteriaClose.code === 'CRITERIA_UNCOVERED' && Array.isArray(criteriaClose.coverage) && criteriaClose.coverage.some((entry) => entry.id === 'AC-1'), String(criteriaClose.code))

const lighter = service.close(workspace, { ...closeArgs, id: 'task-criteria', changeClass: 'L1', criteria: [{ id: 'AC-1', text: 'the product closes one task' }] })
check('a class still lighter than the diff is refused in the same answer', lighter.ok === false && codes(lighter).includes('class_mismatch') && codes(lighter).includes('CRITERIA_UNCOVERED'), codes(lighter).join(', '))

const lowered = service.close(workspace, { ...closeArgs, id: 'task-lower', verification: 'case' })
check('a close may not lower the verification level', lowered.ok === false && codes(lowered).includes('verification_lowered'), codes(lowered).join(', '))

const batch = service.closeMany(workspace, { ...closeArgs, ids: ['task-a', 'task-b'], results: [{ id: 'task-a', changeClass: 'L2' }, { id: 'task-b', changeClass: 'L2', summary: 'done', evidence: ['node b.mjs'] }] })
const batchRows = board().tasks.filter((entry) => entry.id === 'task-a' || entry.id === 'task-b')
check('a batch applies each row correction and closes both in one call', batch.ok === true && batch.closed === 2 && batchRows.every((entry) => entry.status === 'done' && entry.changeClass === 'L2'), JSON.stringify({ ok: batch.ok, closed: batch.closed }))

rmSync(workspace, { recursive: true, force: true })
const failed = results.filter((entry) => entry.ok !== true).length
console.log('close one call proof: ' + (failed === 0 ? 'PASS' : 'FAIL') + ' (' + results.length + ' checks)')
process.exit(failed === 0 ? 0 : 1)