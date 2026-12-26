/*
PROOF: R-WRITE / REQ-002 acceptance (AC-4..AC-5, the field mask).

Behavior: createService().upsert - the function analysis_upsert calls - applies the origin from
  `by` to a patch on an existing record:
  AC-4  an agent patch that touches a field outside status, trace, proof runs or evidence is
        refused, naming the field;
  AC-5  a human-origin patch writes any field.
The allowed execution fields and the refusal code `owner_only_field` are named by PLAN.md
ARCH-WRITE-1 / CT-WRITE and the W1-T2 task, not by the implementation. The driver first writes a
record as a human origin (the panel path), then patches it as both origins.

Fails when: an agent patch writes a requirement text or the record title, the refusal does not name
the field or does not use `owner_only_field`, a refused write changes the record bytes, an agent
cannot write requirement status, or a human cannot write the requirement text.

Production path: scripts/ledger/analysis/store.mjs (createService.upsert), reached through
scripts/ledger/analysis/store.mjs (analysis_upsert -> service.upsert).

Run from the tree root:  node tests/w1/write-mask.mjs
The CASE_SUMMARY file is written when CASE_SUMMARY is set by the case runner.
*/
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createService } from '../../scripts/ledger/analysis/store.mjs'

const HUMAN = { what: 'кейс приёмки маски', why: 'проверить, кто пишет поля', status: 'в работе', fromYou: 'W1-T5' }
const CONTROL = process.env.CASE_NEGATIVE_CONTROL ?? ''
const failures = []
const service = () => createService({}, { warn() {}, info() {} })
const assert = (condition, message) => {
  if (condition !== true) throw new Error(message)
}

function workspace() {
  const cwd = mkdtempSync(join(tmpdir(), 'w1-write-mask-'))
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  return cwd
}

const requirement = {
  id: 'R1',
  kind: 'FR',
  text: 'The original requirement text.',
  acceptance: ['the field mask holds'],
  capability: 'The owner can see which fields an agent may write.',
  status: 'unverified',
  source: { kind: 'proposal' },
}

function createRecord(cwd) {
  const made = service().upsert(cwd, {
    initiative: 'w1',
    by: 'human',
    human: HUMAN,
    patch: { title: 'Original title', requirements: [requirement] },
  })
  assert(made.ok === true, `the human baseline write was refused (${made.code}): ${made.message ?? JSON.stringify(made.findings?.slice(0, 3))}`)
}

function current(cwd) {
  const read = service().read(cwd, { initiative: 'w1' })
  assert(read.ok === true && read.record !== undefined, `the record cannot be read: ${read.code}`)
  return read
}

const recordPath = (cwd) => join(cwd, 'docs', 'analysis', 'w1.json')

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

// AC-4: the agent may not rewrite a requirement's text; the refusal names the field.
probe('AC-4 agent patch of requirements[].text is refused by name', () => {
  const cwd = workspace()
  createRecord(cwd)
  const path = recordPath(cwd)
  const before = readFileSync(path)
  const rev = current(cwd).rev
  const refused = service().upsert(cwd, {
    initiative: 'w1',
    expectedRev: rev,
    by: 'agent',
    patch: { requirements: [{ id: 'R1', text: 'The agent rewrote the requirement.' }] },
  })
  if (CONTROL === 'break-write-mask') assert(refused.ok === true, 'negative control: a refused owner-field write was forced to pass')
  assert(refused.ok === false, 'an agent-origin patch rewrote a requirement text')
  assert(refused.code === 'owner_only_field', `the refusal code is "${refused.code}", expected "owner_only_field"`)
  assert(String(refused.message ?? '').toLowerCase().includes('text'), `the refusal does not name the field: ${refused.message}`)
  assert(Buffer.compare(before, readFileSync(path)) === 0, 'the refused write changed the record bytes')
  return `${refused.code}: ${String(refused.message).slice(0, 80)}`
})

// AC-4: the record title is owner-authored too, and the refusal names it.
probe('AC-4 agent patch of the record title is refused by name', () => {
  const cwd = workspace()
  createRecord(cwd)
  const path = recordPath(cwd)
  const before = readFileSync(path)
  const rev = current(cwd).rev
  const refused = service().upsert(cwd, {
    initiative: 'w1',
    expectedRev: rev,
    by: 'agent',
    patch: { title: 'The agent renamed the record' },
  })
  assert(refused.ok === false, 'an agent-origin patch rewrote the record title')
  assert(refused.code === 'owner_only_field', `the refusal code is "${refused.code}", expected "owner_only_field"`)
  assert(String(refused.message ?? '').toLowerCase().includes('title'), `the refusal does not name the field: ${refused.message}`)
  assert(Buffer.compare(before, readFileSync(path)) === 0, 'the refused write changed the record bytes')
  return `${refused.code}: ${String(refused.message).slice(0, 80)}`
})

// The mask is not "agents cannot write": requirement status is execution state and stays writable.
probe('AC-4 control: agent patch of requirements[].status is accepted', () => {
  const cwd = workspace()
  createRecord(cwd)
  const rev = current(cwd).rev
  const allowed = service().upsert(cwd, {
    initiative: 'w1',
    expectedRev: rev,
    by: 'agent',
    patch: { requirements: [{ id: 'R1', status: 'planned' }] },
  })
  assert(allowed.ok === true, `an allowed status patch was refused (${allowed.code}): ${allowed.message}`)
  assert(current(cwd).record.requirements[0].status === 'planned', 'the agent status patch did not reach the record')
  return 'status=planned'
})

// AC-5: a human-origin patch writes the owner-authored text.
probe('AC-5 human patch of requirements[].text is accepted', () => {
  const cwd = workspace()
  createRecord(cwd)
  const next = 'The owner rewrote the requirement text.'
  const rev = current(cwd).rev
  const allowed = service().upsert(cwd, {
    initiative: 'w1',
    expectedRev: rev,
    by: 'human',
    patch: { title: 'The owner renamed the record', requirements: [{ id: 'R1', text: next }] },
  })
  assert(allowed.ok === true, `a human-origin patch was refused (${allowed.code}): ${allowed.message ?? JSON.stringify(allowed.findings?.slice(0, 3))}`)
  const row = current(cwd).record.requirements[0]
  assert(row.text === next, 'the human patch did not reach the requirement text')
  assert(current(cwd).record.title === 'The owner renamed the record', 'the human patch did not reach the title')
  return 'text and title written'
})

const summary = {
  metrics: { failedProbes: failures.length, probes: 5 },
  // The requirement register numbers R-WRITE's criteria AC-1 and AC-2; the W1-T5 task calls the
  // same two claims AC-4 and AC-5. The case stores the ids the requirement declares.
  coveredCriterionIds: ['AC-1', 'AC-2'],
  notes: failures.map((failure) => `${failure.probe}: ${failure.message}`).join(' | ').slice(0, 2000),
}
if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary), 'utf8')
}
console.log(`CASE_SUMMARY ${JSON.stringify(summary)}`)
process.exit(failures.length === 0 ? 0 : 1)
