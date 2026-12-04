// Independent B7 (change classifier and the light lane) driver.
// Drives the product the way the contract promises: the class is counted from the DECLARED scope
// (scope/files and architectureImpact) and compared with the declared one; a mismatch is refused
// as change_class_mismatch; L0 passes the analysis gate without a record, with a proof run and no
// case; a contract/architecture/data path is L2 and does not start without the analysis record.
// The implementer named the limit: the class is counted from the declared scope, not from the
// actual git diff at close. This driver checks exactly that promise and never claims the diff.
// Run: node docs/cases/drivers/t-live-b7.mjs
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { computeChangeClass } from '../../../plugins/orchestrator/orchestrator.mjs'
import { createService } from '../../../plugins/analysis/store.mjs'
import { apply } from '../../../plugins/taskboard/taskboard.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}

// AC-1: the class is counted from the declared scope and an architectureImpact.
check('one local file is L0', computeChangeClass({ scope: ['plugins/project-state-panel/client.js'] }) === 'L0', computeChangeClass({ scope: ['plugins/project-state-panel/client.js'] }))
check('contained multi-file work is L1', computeChangeClass({ scope: ['plugins/x/a.mjs', 'plugins/x/b.mjs'] }) === 'L1', computeChangeClass({ scope: ['plugins/x/a.mjs', 'plugins/x/b.mjs'] }))
check('a directory is L1, not a one-file paint', computeChangeClass({ scope: ['plugins/x/'] }) === 'L1', computeChangeClass({ scope: ['plugins/x/'] }))
check('docs/ARCHITECTURE.md is L2', computeChangeClass({ scope: ['docs/ARCHITECTURE.md'] }) === 'L2', computeChangeClass({ scope: ['docs/ARCHITECTURE.md'] }))
check('docs/analysis/ is L2', computeChangeClass({ scope: ['docs/analysis/init-wave3.json'] }) === 'L2', computeChangeClass({ scope: ['docs/analysis/init-wave3.json'] }))
check('package.json is L2', computeChangeClass({ scope: ['package.json'] }) === 'L2', computeChangeClass({ scope: ['package.json'] }))
check('state/ is L2', computeChangeClass({ scope: ['state/events.jsonl'] }) === 'L2', computeChangeClass({ scope: ['state/events.jsonl'] }))
check('architectureImpact turns a local file into L2', computeChangeClass({ scope: ['plugins/x/a.mjs'], architectureImpact: true }) === 'L2', computeChangeClass({ scope: ['plugins/x/a.mjs'], architectureImpact: true }))

const orchestrator = readFileSync(join(process.cwd(), 'plugins/orchestrator/orchestrator.mjs'), 'utf8')
check('the declared class is compared with the counted one', /args\.changeClass !== computedClass/.test(orchestrator) && /computeChangeClass\(\{ scope: args\.scope, architectureImpact: args\.architectureImpact === true \}\)/.test(orchestrator), '')
check('a mismatch is refused by name with declared and computed', /change_class_mismatch/.test(orchestrator) && /declared: args\.changeClass/.test(orchestrator) && /computed: computedClass/.test(orchestrator), '')

// AC-2: L0 passes the gate without a record, gets a proof run, holds no case and no requirement.
const gate = createService({}, { warn() {}, info() {} }).gate
const cwd = mkdtempSync(join(tmpdir(), 'b7-driver-'))
const l0Gate = gate(cwd, { changeClass: 'L0' })
check('L0 passes the analysis gate without a record', l0Gate?.ok === true && l0Gate?.analysisRequired === false, JSON.stringify({ ok: l0Gate?.ok, analysisRequired: l0Gate?.analysisRequired }))
const boardDir = mkdtempSync(join(tmpdir(), 'b7-board-'))
mkdirSync(join(boardDir, '.dsh'), { recursive: true })
writeFileSync(join(boardDir, 'taskboard.json'), JSON.stringify({ version: 1, revision: 1, tasks: [] }) + '\n')
const registry = new Map()
const ctx = {
  logger: { warn() {}, info() {} },
  provide(name, service) { registry.set(name, service); return service },
  effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
  tools: { register() { return () => {} } }, commands: { register() { return () => {} } },
}
apply(ctx, { file: join(boardDir, 'taskboard.json'), linksFile: join(boardDir, 'links.json'), lockWaitMs: 1000 })
const taskboard = registry.get('taskboard')
const row = taskboard.create(boardDir, { title: 'L0 row', role: 'BACKEND', chatId: 'chat-1', chore: true, choreReason: 'b7 L0 lane', scope: ['plugins/x/a.mjs'], verification: 'proof' })
check('an L0 row carries the proof verification', row?.verification === 'proof', JSON.stringify(row?.verification))
check('an L0 row holds no requirement and no case', (row?.reqIds === undefined || (Array.isArray(row.reqIds) && row.reqIds.length === 0)) && Array.isArray(row?.caseIds) && row.caseIds.length === 0, JSON.stringify({ reqIds: row?.reqIds, caseIds: row?.caseIds }))
check('the delegate_task default verification is proof', /verification: \{ type: 'string', enum: \['proof', 'case', 'independent'\]/.test(orchestrator) && /Default proof/.test(orchestrator), '')

// AC-3: a contract/architecture/data path is L2 and stays without a record.
check('a contract path is counted L2 before the gate', computeChangeClass({ scope: ['docs/ARCHITECTURE.md'] }) === 'L2' && computeChangeClass({ scope: ['package.json'] }) === 'L2', '')
const l2Gate = gate(cwd, { changeClass: 'L2' })
check('L2 without a record is refused analysis_required', l2Gate?.ok === false && l2Gate?.code === 'analysis_required', JSON.stringify({ ok: l2Gate?.ok, code: l2Gate?.code }))
check('the delegate_task refuses without the analysis record', /analysis_required/.test(orchestrator) && /analysisGate\?\.analysisRequired === true/.test(orchestrator), '')

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
