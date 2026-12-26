/*
PURPOSE
  Build a disposable Analysis Record for the H03 rights/version acceptance drivers: one
  owner-sourced requirement, one unsourced draft, and proof runs/verdict that are not an owner
  acceptance. Never writes the workspace.
INPUTS
  plugins/analysis/store.mjs (createService), plugins/analysis/lib/analysis-check.mjs (emptyRecord).
OUTPUTS
  { cwd, initiative, service, record } and readRecord(cwd).
KEYWORDS  H03, fixture, analysis record, owner basis, draft, disagreement
*/
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../../plugins/analysis/store.mjs'

export const HUMAN = { what: 'согласие владельца', why: 'приёмка версии', status: 'в работе', fromYou: 'принимаю версию' }
const sha256 = (v) => createHash('sha256').update(v).digest('hex')
const stable = (v) => Array.isArray(v) ? v.map(stable) : (v !== null && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, stable(v[k])])) : v)
export const RUNNING_A = { profileHash: 'profile-hash-h03', plugins: { '@cc/dsh-analysis': '0.1.95' } }
export const RUNNING_B = { profileHash: 'profile-hash-h03-b', plugins: { '@cc/dsh-analysis': '0.1.95' } }
export const BUILD_A = 'sha256:' + sha256(JSON.stringify(stable(RUNNING_A)))
export const BUILD_B = 'sha256:' + sha256(JSON.stringify(stable(RUNNING_B)))
export const writeMeasurement = (cwd, running) => {
  mkdirSync(join(cwd, 'state', 'views'), { recursive: true })
  writeFileSync(join(cwd, 'state', 'views', 'index.json'), JSON.stringify({ drift: { status: 'in-sync', running } }))
}

export async function makeFixture() {
  const cwd = mkdtempSync(join(tmpdir(), 'h03-consent-'))
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  const initiative = 'h03-consent'
  const quote = 'Принимаю эту версию для проверки.'
  const requirement = (id, draft, source) => ({
    id, kind: 'FR', text: `Requirement ${id}`, acceptance: ['AC-1: the behaviour is visible'],
    capability: `the owner can check ${id}`, status: 'unverified', source, draft, updatedAt: '2026-12-16T00:00:00.000Z',
  })
  const requirements = [
    requirement('R-OWN', false, { kind: 'owner', by: 'owner', quote, quoteHash: sha256(quote), capturedAt: '2026-12-16T00:00:00.000Z' }),
    requirement('R-NEW', true, { kind: 'proposal', by: 'agent', quote: 'агент предлагает текст' }),
    requirement('R-OWN2', false, { kind: 'owner', by: 'owner', quote, quoteHash: sha256(quote), capturedAt: '2026-12-16T00:00:00.000Z' }),
    requirement('R-OWN3', false, { kind: 'owner', by: 'owner', quote, quoteHash: sha256(quote), capturedAt: '2026-12-16T00:00:00.000Z' }),
    requirement('R-OWN4', false, { kind: 'owner', by: 'owner', quote, quoteHash: sha256(quote), capturedAt: '2026-12-16T00:00:00.000Z' }),
  ]
  const trace = requirements.map((r) => ({ requirementId: r.id, processId: 'P-1', componentId: 'C-1', status: 'planned', tasks: [{ taskId: 'TASK-001', role: 'run', at: '2026-12-16T00:00:00.000Z' }] }))
  const service = createService({}, { warn() {}, info() {} })
  // THE RECORD IS BUILT THROUGH THE PUBLIC WRITE PATH. The write computes the semantic
  // fingerprint, checks the schema and keeps the owner's basis; the fixture never edits the JSON.
  const created = await service.upsert(cwd, {
    initiative, by: 'human', human: HUMAN, expectedRev: 0,
    patch: {
      title: 'H03 consent fixture', requestedSolution: 'Записать согласие владельца отдельно от прогонов и вердикта.', status: 'ready',
      businessOutcome: { problem: 'Владелец не отличает согласование от приёмки.', outcome: 'Согласие владельца записывается отдельно от прогонов.' },
      process: { current: [{ id: 'P-1', name: 'Согласование и приёмка', actors: ['owner'], steps: ['view', 'accept'] }], target: [] },
      architecture: { contractImpact: 'none', components: [{ id: 'C-1', name: 'Ядро анализа', responsibility: 'Хранит запись анализа и права.', owner: 'backend', owns: [], dependsOn: [] }] },
      sizing: { class: 'L1', reasons: ['кейс приёмки H03'] },
      requirements, trace,
      architectVerdict: { verdict: 'approved', role: 'architect', at: '2026-12-16T00:00:00.000Z', findings: [] },
    },
  })
  if (created?.ok === false) throw new Error('the fixture record was refused by the public write: ' + JSON.stringify(created))
  writeMeasurement(cwd, RUNNING_A)
  return { cwd, initiative, service, record: readRecord(cwd, initiative), writeMeasurement }
}

export function readRecord(cwd, initiative) {
  return JSON.parse(readFileSync(join(cwd, 'docs', 'analysis', `${initiative}.json`), 'utf8'))
}

export function acceptance(id, requirementId, buildHash, extra = {}) {
  return {
    id, decision: 'accepted', at: '2026-12-16T00:10:00.000Z', by: 'owner',
    version: 'v1', buildHash, scope: [{ requirementId, version: 1 }],
    runs: [{ taskId: 'TASK-001', requirementId, exitCode: 0 }],
    verdict: { role: 'architect', verdict: 'pass', at: '2026-12-16T00:09:00.000Z' },
    limitations: ['работающая сборка не измерена полностью'],
    returnTo: 'вернуть на доработку по принятым требованиям',
    ...extra,
  }
}
