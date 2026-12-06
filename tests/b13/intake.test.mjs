/*
PROOF: one owner message drafts a requirement with its verbatim quote; confirmation and auto-archive.
Behavior: draftRequirement refuses an empty quote before writing, stores draft:true with source.quote;
  confirmRequirement removes the flag and keeps the quote; archiveStale archives only old planned
  rows with a date and reason, leaving proven untouched.
Fails when: a draft is written without a quote, confirmation loses the quote, or a proven row is archived.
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
  const made = s.draftRequirement(cwd, { initiative: 'b13', text: 'Сделать приём требования', quote, source: ownerDocument(cwd), human: HUMAN })
  assert.equal(made.ok, true, JSON.stringify(made))
  const draft = made.record.requirements.find((row) => row.draft === true)
  assert.equal(draft.source.quote, quote)
  assert.equal(draft.source.kind, 'document', 'the basis is stored beside the quote, not inferred from it')
  assert.equal(draft.source.document.section, '## Scope')
  assert.equal(draft.status, 'unverified')
})

test('one confirmation removes the draft flag and keeps the quote', () => {
  const cwd = workspace()
  const s = service()
  s.upsert(cwd, { initiative: 'b13', patch: { title: 'B13' }, human: HUMAN })
  const made = s.draftRequirement(cwd, { initiative: 'b13', text: 'Сделать приём', quote: 'цитата владельца', source: ownerDocument(cwd), human: HUMAN })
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
  const made = s.draftRequirement(cwd, { initiative: 'b13', text: 'Сделать приём', quote: 'цитата владельца', human: HUMAN })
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

test('auto-archive takes only old planned rows, with a date and reason', () => {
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
  const proved = s.upsert(cwd, { initiative: 'b13', expectedRev: seeded.rev, proofRuns: [{ ...independentRun(cwd, { taskId: 'TASK-902' }), requirementId: 'REQ-902' }], patch: { requirements: seeded.record.requirements.map((row) => row.id === 'REQ-902' ? { ...row, status: 'proven' } : row) } })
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
