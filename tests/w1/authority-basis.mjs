/*
PROOF: R-AUTH / REQ-001 acceptance (AC-1..AC-3, the owner basis).

Behavior: createService().upsert - the function analysis_upsert calls - is the public write path:
  AC-1  an agent submission mints a proposal and a draft, not an owner basis;
  AC-2  a human-origin submission mints an owner basis whose quote hash is recomputed on read;
  AC-3  a quote altered by one byte is refused and the record bytes stay unchanged.
The owner basis shape {kind:'owner', by:'owner', quote, quoteHash, capturedAt} and
quoteHash = sha256(quote bytes) are named by PLAN.md D15 / ARCH-AUTH-2, not by the implementation.

Fails when: an agent submission is stored as an owner basis, a human owner basis is refused or
reads unapproved, a changed quote still reads approved, a tampered quote is written, or a refused
write changes the record bytes.

Production path: scripts/ledger/analysis/store.mjs (createService.upsert, authorityOf), reached through
scripts/ledger/analysis/store.mjs (analysis_upsert -> service.upsert).

Run from the tree root:  node tests/w1/authority-basis.mjs
The CASE_SUMMARY file is written when CASE_SUMMARY is set by the case runner.
*/
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { authorityOf, createService } from '../../scripts/ledger/analysis/store.mjs'

const HUMAN = { what: 'кейс приёмки основы', why: 'проверить, кто создаёт основание', status: 'в работе', fromYou: 'W1-T5' }
const QUOTE = 'Owner said: the basis is the owner own words, marker A.'
const TAMPERED = 'Owner said: the basis is the owner own words, marker B.'
const CAPTURED = '2026-12-10T00:00:00.000Z'
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''
const failures = []

const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex')
const service = () => createService({}, { warn() {}, info() {} })
const assert = (condition, message) => {
  if (condition !== true) throw new Error(message)
}

function workspace() {
  const cwd = mkdtempSync(join(tmpdir(), 'w1-authority-'))
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  return cwd
}

const ownerSource = (overrides = {}) => ({
  kind: 'owner',
  by: 'owner',
  quote: QUOTE,
  quoteHash: sha256(QUOTE),
  capturedAt: CAPTURED,
  ...overrides,
})

const requirement = (id, source) => ({
  id,
  kind: 'FR',
  text: 'The owner basis can be recorded without a file.',
  acceptance: ['the basis is stored and verified'],
  capability: 'The owner can record the basis of a requirement in the owner own words.',
  status: 'unverified',
  source,
})

function create(cwd, by, source, initiative = 'w1') {
  return service().upsert(cwd, {
    initiative,
    by,
    human: HUMAN,
    patch: { title: 'Owner basis case', requirements: [requirement('R1', source)] },
  })
}

function readRow(cwd, initiative = 'w1') {
  const read = service().read(cwd, { initiative })
  assert(read.ok === true && read.record !== undefined, `the record cannot be read: ${read.code}`)
  return { row: read.record.requirements[0], rev: read.rev, record: read.record }
}

function probe(name, body) {
  try {
    const note = body()
    console.log(`ok   ${name}${note === undefined ? '' : ` - ${note}`}`)
    return true
  } catch (error) {
    failures.push({ probe: name, message: error.message })
    console.log(`FAIL ${name} - ${error.message}`)
    return false
  }
}

// AC-1: an agent submission is a proposal plus a draft, never an owner basis.
probe('AC-1 agent submission mints a proposal and a draft', () => {
  const cwd = workspace()
  const made = create(cwd, 'agent', ownerSource())
  assert(made.ok === true, `the agent submission was refused (${made.code}): ${made.message ?? JSON.stringify(made.findings?.slice(0, 3))}`)
  const { row } = readRow(cwd)
  const expectedKind = CONTROL === 'break-authority' ? 'owner' : 'proposal'
  assert(row.source?.kind === expectedKind, `the stored basis kind is "${row.source?.kind}", expected "${expectedKind}"`)
  assert(row.draft === true, `the requirement is not a draft (draft=${String(row.draft)})`)
  const verdict = authorityOf(row)
  assert(verdict.approved === false, 'an agent-minted proposal must not read as an owner approval')
  return `kind=${row.source.kind} draft=${row.draft}`
})

// AC-2: a human submission mints an owner basis, and the hash is recomputed on every read.
probe('AC-2 human submission mints an owner basis verified on read', () => {
  const cwd = workspace()
  const made = create(cwd, 'human', ownerSource())
  assert(made.ok === true, `the human submission was refused (${made.code}): ${made.message ?? JSON.stringify(made.findings?.slice(0, 3))}`)
  const { row } = readRow(cwd)
  assert(row.source?.kind === 'owner', `the stored basis kind is "${row.source?.kind}", expected "owner"`)
  assert(row.source.quoteHash === sha256(QUOTE), 'the stored quoteHash is not sha256 of the stored quote')
  const verdict = authorityOf(row, { cwd })
  assert(verdict.approved === true, `the owner basis does not read approved (${verdict.code})`)
  const altered = { ...row, source: { ...row.source, quote: TAMPERED } }
  const alteredVerdict = authorityOf(altered, { cwd })
  assert(alteredVerdict.approved === false, 'a quote changed by one byte still reads as an approval: the stored hash was trusted, not recomputed')
  return 'approved, then refused after the quote changed'
})

// AC-3: a submission whose quoteHash does not describe its quote is refused, and nothing is written.
probe('AC-3 a tampered quote is refused and the record bytes stay unchanged', () => {
  const cwd = workspace()
  const made = create(cwd, 'human', ownerSource())
  assert(made.ok === true, `the baseline owner write was refused (${made.code}): ${made.message ?? JSON.stringify(made.findings?.slice(0, 3))}`)
  const path = join(cwd, 'docs', 'analysis', 'w1.json')
  const before = readFileSync(path)
  const { rev } = readRow(cwd)
  const refused = service().upsert(cwd, {
    initiative: 'w1',
    expectedRev: rev,
    by: 'human',
    patch: { requirements: [{ id: 'R1', source: ownerSource({ quote: TAMPERED, quoteHash: sha256(QUOTE) }) }] },
  })
  assert(refused.ok === false, 'a quote whose quoteHash describes different bytes was written')
  const after = readFileSync(path)
  assert(Buffer.compare(before, after) === 0, 'the refused write changed the record bytes')
  return `refused (${refused.code}) with identical bytes`
})

const summary = {
  metrics: { failedProbes: failures.length, probes: 3 },
  coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
  notes: failures.map((failure) => `${failure.probe}: ${failure.message}`).join(' | ').slice(0, 2000),
}
if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary), 'utf8')
}
console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
process.exit(failures.length === 0 ? 0 : 1)
