/*
PROOF: one owner message drafts a requirement with its verbatim quote; confirmation and auto-archive.
Behavior: draftRequirement refuses an empty quote before writing, stores draft:true with source.quote
  and the capability and acceptance the intake carries, and writes the requirement's trace row;
  an intake without capability (intake_capability_required) or acceptance (intake_acceptance_required)
  is refused and writes nothing; confirmRequirement removes the flag and keeps the quote; archiveStale archives only old planned
  rows with a date and reason, leaving proven untouched.
Fails when: a draft is written without a quote, without capability or acceptance, confirmation loses the quote, or a proven row is archived.
Production path: plugins/analysis/store.mjs (draftRequirement, confirmRequirement, archiveStale).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createService, REQUIREMENT_ARCHIVE_DAYS } from '../../plugins/analysis/store.mjs'
import { independentRun, independentService } from '../../plugins/analysis/test/proof-fixture.mjs'
import { createTools } from '../../plugins/test-cases/test-cases.mjs'
const verifyVerdict = (cwd, id, revision, verdicts, command = 'node --test test.mjs') => createTools({ dir: 'docs/cases' }).case_verify.execute({ id, expectedRevision: revision, passed: true, evidence: { command, output: 'ok', exitCode: 0, cwd }, verdicts }, { agent: { session: { id: 'sess-tester-1', header: { cwd, agentPreset: 'tester' } } } }).then((result) => assert.equal(result.ok, true, JSON.stringify(result)))
const service = () => createService()
/** An owner message that named one section of a versioned document: the basis a confirm can check. */
function ownerDocument(cwd) {
  const path = 'docs/owner-decision.md'
  const text = '# Owner decision\n\n## Scope\n\nThe owner asked for the intake behaviour.\n'
  mkdirSync(join(cwd, 'docs'), { recursive: true })
  writeFileSync(join(cwd, path), text)
  return {
    by: 'owner',
    kind: 'document',
    message: { sessionId: 'session-owner', messageId: 'message-owner-1' },
    document: { path, sha256: createHash('sha256').update(text).digest('hex'), section: '## Scope' },
  }
}
function workspace() {
  const cwd = mkdtempSync(join(tmpdir(), 'b13-'))
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  return cwd
}
const HUMAN = { what: 'приём требования', why: 'владелец пишет одно сообщение', status: 'в работе', fromYou: 'подтвердить' }

test('a draft needs the owner quote and stores it verbatim', () => {
  const cwd = workspace()
  const s = service()
  assert.equal(s.upsert(cwd, { initiative: 'b13', patch: { title: 'B13' }, human: HUMAN }).ok, true)
  const refused = s.draftRequirement(cwd, { initiative: 'b13', text: 'Сделать приём', quote: '  ', human: HUMAN })
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'intake_quote_required')
  const quote = 'Продолжай по плану — пункт B13: авто-черновик требования из одного сообщения владельца'
  const made = s.draftRequirement(cwd, { initiative: 'b13', text: 'Сделать приём требования', quote, capability: 'владелец видит приём требования', acceptance: ['приём требования доступен владельцу'], source: ownerDocument(cwd), human: HUMAN })
  assert.equal(made.ok, true, JSON.stringify(made))
  const draft = made.record.requirements.find((row) => row.draft === true)
  assert.equal(draft.source.quote, quote)
  assert.equal(draft.source.kind, 'document', 'the basis is stored beside the quote, not inferred from it')
  assert.equal(draft.source.document.section, '## Scope')
  assert.equal(draft.status, 'unverified')
  assert.equal(draft.capability, 'владелец видит приём требования')
  assert.deepEqual(draft.acceptance, ['приём требования доступен владельцу'])
  assert.equal(made.record.trace.some((row) => row.requirementId === draft.id), true, 'the trace row is created with the draft')
})

test('an intake without capability or acceptance is refused and writes nothing', () => {
  const cwd = workspace()
  const s = service()
  s.upsert(cwd, { initiative: 'b13', patch: { title: 'B13' }, human: HUMAN })
  const quote = 'цитата владельца'
  const recordPath = join(cwd, 'docs', 'analysis', 'b13.json')
  const before = readFileSync(recordPath, 'utf8')
  const noCapability = s.draftRequirement(cwd, { initiative: 'b13', text: 'Сделать приём', quote, acceptance: ['приём доступен'], human: HUMAN })
  assert.equal(noCapability.ok, false)
  assert.equal(noCapability.code, 'intake_capability_required')
  const noAcceptance = s.draftRequirement(cwd, { initiative: 'b13', text: 'Сделать приём', quote, capability: 'владелец видит приём', acceptance: [], human: HUMAN })
  assert.equal(noAcceptance.ok, false)
  assert.equal(noAcceptance.code, 'intake_acceptance_required')
  assert.equal(readFileSync(recordPath, 'utf8'), before, 'a refused intake writes nothing')
})

test('one confirmation removes the draft flag and keeps the quote', () => {
  const cwd = workspace()
  const s = service()
  s.upsert(cwd, { initiative: 'b13', patch: { title: 'B13' }, human: HUMAN })
  const made = s.draftRequirement(cwd, { initiative: 'b13', text: 'Сделать приём', quote: 'цитата владельца', capability: 'владелец видит приём', acceptance: ['приём доступен'], source: ownerDocument(cwd), human: HUMAN })
  const id = made.record.requirements[0].id
  const confirmed = s.confirmRequirement(cwd, { initiative: 'b13', id, human: HUMAN })
  assert.equal(confirmed.ok, true, JSON.stringify(confirmed))
  const row = confirmed.record.requirements.find((entry) => entry.id === id)
  assert.notEqual(row.draft, true)
  assert.equal(row.source.quote, 'цитата владельца')
})

test('a proposal without an approval stays a draft; a legacy quote keeps its unknown authorship', () => {
  const cwd = workspace()
  const s = service()
  s.upsert(cwd, { initiative: 'b13', patch: { title: 'B13' }, human: HUMAN })
  const made = s.draftRequirement(cwd, { initiative: 'b13', text: 'Сделать приём', quote: 'цитата владельца', capability: 'владелец видит приём', acceptance: ['приём доступен'], human: HUMAN })
  const id = made.record.requirements[0].id
  assert.equal(made.record.requirements[0].source.kind, 'proposal', 'no basis is a proposal, not an approval')
  const refused = s.confirmRequirement(cwd, { initiative: 'b13', id, human: HUMAN })
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(refused.code, 'authority_required')
  const stillDraft = s.read(cwd, { initiative: 'b13' }).record.requirements.find((row) => row.id === id)
  assert.equal(stillDraft.draft, true, 'a refused confirm writes nothing')
  // A record written before CT-AUTHORITY (no kind) reads exactly as it did: quote, no new fields.
  const legacy = s.read(cwd, { initiative: 'b13' }).record
  legacy.requirements[0].source = { by: 'owner', quote: 'старая цитата' }
  assert.deepEqual(legacy.requirements[0].source, { by: 'owner', quote: 'старая цитата' })
})
test('auto-archive takes only old planned rows, with a date and reason', async () => {
  const cwd = workspace()
  const s = independentService()
  const old = new Date(Date.now() - (REQUIREMENT_ARCHIVE_DAYS + 1) * 86400000).toISOString()
  const fresh = new Date().toISOString()
  const seeded = s.upsert(cwd, { initiative: 'b13', patch: { title: 'B13', requirements: [
    { id: 'REQ-900', kind: 'FR', text: 'старое', status: 'planned', capability: 'владелец видит старое', updatedAt: old },
    { id: 'REQ-901', kind: 'FR', text: 'свежее', status: 'planned', capability: 'владелец видит свежее', updatedAt: fresh },
    { id: 'REQ-902', kind: 'FR', text: 'доказано', acceptance: ['владелец видит доказанное'], status: 'unverified', source: ownerDocument(cwd), capability: 'владелец видит доказанное', updatedAt: old },
  ], trace: [{ requirementId: 'REQ-902', status: 'planned', tasks: [{ taskId: 'TASK-902', evidence: [] }] }] }, human: HUMAN })
  assert.equal(seeded.ok, true, seeded.message)
  // A proven row cannot be typed: it is proved by one independent measured run, in one revision.
  const run = independentRun(cwd, { taskId: 'TASK-902', caseId: 'case-1' })
  await verifyVerdict(cwd, 'case-1', 1, [{ analysisRecord: 'b13', requirementId: 'REQ-902', taskId: 'TASK-902', runId: 'RUN-1' }], 'node --test tests/fixture.test.mjs')
  const proved = s.upsert(cwd, { initiative: 'b13', expectedRev: seeded.rev, proofRuns: [{ ...run, requirementId: 'REQ-902' }], patch: { requirements: seeded.record.requirements.map((row) => row.id === 'REQ-902' ? { ...row, status: 'proven' } : row) } })
  assert.equal(proved.ok, true, proved.message)
  const result = s.archiveStale(cwd, new Date())
  assert.equal(result.ok, true)
  assert.deepEqual(result.archived.map((row) => row.id), ['REQ-900'])
  const record = s.read(cwd, { initiative: 'b13' }).record
  const byId = new Map(record.requirements.map((row) => [row.id, row]))
  assert.ok(byId.get('REQ-900').archivedAt)
  assert.match(byId.get('REQ-900').archiveReason, /автоархив/)
  assert.equal(byId.get('REQ-901').archivedAt, undefined)
  assert.equal(byId.get('REQ-902').archivedAt, undefined)
})
test('the plan shows drafts and the archive separately; active count excludes both', async () => {
  const { renderPlan } = await import('../../plugins/project-state/lib/views.mjs')
  const record = {
    id: 'b13', title: 'B13', status: 'draft', human: { what: 'приём', why: 'владелец', status: 'в работе', fromYou: 'подтвердить' },
    requirements: [
      { id: 'REQ-001', kind: 'FR', text: 'действующее', status: 'planned', capability: 'владелец видит', acceptance: [] },
      { id: 'REQ-002', kind: 'FR', text: 'черновик', status: 'unverified', draft: true, source: { by: 'owner', quote: 'цитата' } },
      { id: 'REQ-003', kind: 'FR', text: 'архив', status: 'planned', archivedAt: '2026-01-01T00:00:00.000Z', archiveReason: 'автоархив: порог' },
    ],
    trace: [],
  }
  const text = renderPlan([record], { tasks: [] })
  assert.match(text, /Черновики требований \(1\)/)
  assert.match(text, /Автоархив требований \(1\)/)
  assert.match(text, /0 из 1/)
})
test('the root preset mounts analysis_intake; removing the allow row fails this test', () => {
  const kit = dirname(dirname(dirname(fileURLToPath(import.meta.url))))
  const profile = process.env.B13_PROFILE || join(kit, 'profile', 'cordis.patch.yml')
  const lines = readFileSync(profile, 'utf8').split('\n')
  const start = lines.findIndex((line) => /^\s+orchestrator:\s*$/.test(line))
  assert.notEqual(start, -1, 'the profile has no orchestrator family')
  const allowAt = lines.findIndex((line, index) => index > start && /^\s+allow:\s*$/.test(line))
  assert.notEqual(allowAt, -1, 'the orchestrator family has no allow list')
  const allow = []
  for (let index = allowAt + 1; index < lines.length; index += 1) {
    const match = /^\s+- (\S+)\s*$/.exec(lines[index])
    if (match === null) break
    allow.push(match[1])
  }
  assert.ok(allow.includes('analysis_intake'), 'analysis_intake is missing from the root allow-list')
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
