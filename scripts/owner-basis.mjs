#!/usr/bin/env node
/**
 * THE OWNER'S ONE-LINE DOOR TO THE RECORD (W1-T4 / R-AUTH, ARCH-AUTH-2).
 *
 * The owner's own submission is the only human door into a record that no model tool may write.
 * This script is that door from a terminal, in two modes chosen by the prepared file's shape:
 *
 *   basis  `{initiative, requirements: [{id, quote}]}` - mints the owner's quote as the basis of
 *          each requirement (quote + recomputed quoteHash + capturedAt).
 *   patch  `{initiative, patch: {...}}` - writes any owner patch through the same service: the
 *          capability and the criteria of a requirement, a readiness change, a plan edit. The
 *          patch keys are the record's own field names, so an unknown key is the service's
 *          refusal (invalid_record), not a silent no-op.
 *
 * Both modes print what they will write, refuse unless stdin is a TTY, ask for the exact phrase
 * `CONFIRM <initiative> <rev>`, and only then call the analysis service with `by: 'human'`.
 *
 *   node scripts/owner-basis.mjs [file] [--rev <n>]
 *   node scripts/owner-basis.mjs --help
 *
 * The revision in the phrase is the revision the write must expect. Without --rev it is read from
 * the record just before the prompt, so the owner never has to know or retype a number; --rev is
 * the explicit override for a caller that holds a revision on purpose. A wrong phrase, a stale
 * revision, a missing requirement or a non-TTY stdin writes nothing and names the reason:
 * human_tty_required, basis_input_invalid, analysis_required, basis_requirement_missing,
 * confirmation_phrase_mismatch, or the service's own code (stale, analysis_incomplete, ...).
 *
 * Only the basis changes: the patch carries `{id, source}` per requirement and nothing else.
 * The service (plugins/analysis/store.mjs) is the only writer of the record and it computes
 * quoteHash over the stored quote bytes; this script never touches the file.
 *
 * Exit codes: 0 every basis row was minted and reads back approved; 2 refused, nothing written.
 */
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { authorityOf, createService, criteriaOf } from '../plugins/analysis/store.mjs'

const USAGE = `Usage: node scripts/owner-basis.mjs [file] [--rev <n>]

Write one owner submission from a prepared file, in one of two shapes:
  basis   {initiative, requirements:[{id, quote}]}  - the owner's words become the basis
  patch   {initiative, patch:{...}}                 - any owner patch, keys as the record names them
  file        default reports/w1-basis.json
  --rev <n>   the revision the confirmation phrase names; default: the record's current revision
  --help      this text

The owner must run it in a terminal: stdin is read for the confirmation phrase. Nothing is written
until the phrase matches exactly, so a wrong phrase or a stale revision leaves the record untouched.`

const argv = process.argv.slice(2)
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(USAGE)
  process.exit(0)
}
const refuse = (code, message, extra = {}) => {
  console.log(JSON.stringify({ ok: false, code, message, ...extra }))
  process.exit(2)
}
const revIndex = argv.indexOf('--rev')
if (revIndex >= 0 && (revIndex + 1 >= argv.length || argv[revIndex + 1].startsWith('-'))) {
  refuse('basis_input_invalid', '--rev needs a revision number')
}
const revFlag = revIndex >= 0 ? argv[revIndex + 1] : undefined
const file = argv.find((arg, at) => !arg.startsWith('-') && (revIndex < 0 || at !== revIndex + 1)) ?? 'reports/w1-basis.json'

// THE TTY CHECK COMES FIRST, BEFORE ANY READ: the service's read path runs the auto-archive over
// the store, and "refuses and writes nothing" has to stay true literally.
if (process.stdin.isTTY !== true) {
  refuse('human_tty_required', 'the owner basis is minted from a terminal, not from a pipe or a script: run it by hand and type the confirmation phrase')
}

let input
try {
  input = JSON.parse(readFileSync(file, 'utf8'))
} catch (error) {
  refuse('basis_input_invalid', `${file} is not readable JSON: ${error.message}`)
}
if (input === null || typeof input !== 'object' || typeof input.initiative !== 'string' || input.initiative.trim() === '') {
  refuse('basis_input_invalid', `${file} must carry {initiative, requirements:[{id, quote}]} or {initiative, patch:{...}}; initiative is missing`)
}
// THE MODE IS THE FILE'S SHAPE: a `patch` object is an owner patch, a `requirements` array is the
// basis list. One file, one mode - a file carrying both is ambiguous and refused.
const patchMode = input.patch !== undefined && input.patch !== null
if (patchMode && input.requirements !== undefined) {
  refuse('basis_input_invalid', `${file} carries both requirements and patch; write one of the two`)
}
if (patchMode && (typeof input.patch !== 'object' || Array.isArray(input.patch))) {
  refuse('basis_input_invalid', `${file}: patch must be an object of record fields`)
}
const rows = []
if (!patchMode) {
  if (!Array.isArray(input.requirements) || input.requirements.length === 0) {
    refuse('basis_input_invalid', `${file} carries no requirements: name at least one {id, quote}`)
  }
  const seen = new Set()
  for (const [at, row] of input.requirements.entries()) {
    const id = typeof row?.id === 'string' ? row.id.trim() : ''
    const quote = typeof row?.quote === 'string' ? row.quote.trim() : ''
    if (id === '') refuse('basis_input_invalid', `requirements[${at}].id is empty`)
    if (quote === '') refuse('basis_input_invalid', `requirements[${at}] (${id}) needs the owner's verbatim quote; quote is empty`)
    if (seen.has(id)) refuse('basis_input_invalid', `requirements[${at}]: "${id}" is listed twice`)
    seen.add(id)
    rows.push({ id, quote })
  }
}
const initiative = input.initiative.trim()
const service = createService({}, { warn(message) { console.error(message) }, info() {} })
const cwd = process.cwd()

const loaded = service.read(cwd, { initiative })
if (loaded.ok !== true) refuse(loaded.code ?? 'invalid_record', loaded.message ?? 'the record cannot be read', { initiative })
if (loaded.exists !== true) refuse('analysis_required', `no Analysis Record "${initiative}" in ${cwd}/docs/analysis`, { initiative })
const record = loaded.record
// A PATCH THAT NAMES REQUIREMENTS MUST NAME EXISTING ONES. The service merges a named row by id and
// would append an unknown id as a new requirement - a door for typos, not for the owner's intent.
const patchRows = patchMode && Array.isArray(input.patch.requirements) ? input.patch.requirements : []
const named = (patchMode ? patchRows.map((row) => (row !== null && typeof row === 'object' && typeof row.id === 'string' ? row.id.trim() : '')).filter((id) => id !== '') : rows.map((row) => row.id))
const missing = named.filter((id) => !record.requirements.some((requirement) => requirement.id === id))
if (missing.length > 0) {
  refuse(patchMode ? 'patch_requirement_missing' : 'basis_requirement_missing', `the record has no requirement ${missing.join(', ')}; nothing was written`, { initiative, missing })
}

// THE REVISION THE PHRASE NAMES. Without --rev it is the revision this write expects - read here,
// so the owner confirms a number the script chose from the record itself. --rev is the explicit
// override: a stale one is refused by the service and nothing is written.
let rev
if (revFlag !== undefined) {
  if (!/^\d+$/.test(String(revFlag))) refuse('basis_input_invalid', `--rev expects a revision number, got "${revFlag}"`)
  rev = Number(revFlag)
} else {
  rev = record.rev
}
const phrase = `CONFIRM ${initiative} ${rev}`

if (patchMode) {
  console.log(`owner patch - ${initiative}`)
  console.log(`  the record is at revision ${record.rev}; this write expects revision ${rev}`)
  console.log('  the fields this patch writes, as the record names them:')
  for (const line of JSON.stringify(input.patch, null, 2).split('\n')) console.log(`    ${line}`)
} else {
  console.log(`owner basis - ${initiative}`)
  console.log(`  the record is at revision ${record.rev}; this write expects revision ${rev}`)
  console.log(`  ${rows.length} requirement(s) will carry the owner's own words:`)
  for (const row of rows) console.log(`    ${row.id.padEnd(14)} ${row.quote}`)
}
console.log('')
console.log(`Type exactly: ${phrase}`)
console.log('Anything else aborts and writes nothing.')

const readline = createInterface({ input: process.stdin, output: process.stdout })
let answer = ''
try {
  answer = (await readline.question('> ')).trim()
} finally {
  readline.close()
}
if (answer !== phrase) {
  refuse('confirmation_phrase_mismatch', `the phrase did not match "${phrase}"; the record was not touched`)
}

// THE ONE WRITE. Human origin, compare-and-set on the revision the phrase named, and the patch
// exactly as the file carried it - the basis mode wraps its rows in the owner source, the patch
// mode passes the owner's fields through unchanged. Both go through the same service.
const writePatch = patchMode
  ? input.patch
  : { requirements: rows.map((row) => ({ id: row.id, source: { kind: 'owner', quote: row.quote } })) }
const written = service.upsert(cwd, { initiative, expectedRev: rev, by: 'human', patch: writePatch })
if (written.ok !== true) {
  refuse(written.code ?? 'basis_write_refused', written.message ?? 'the analysis service refused the write', { initiative, ...(written.currentRev === undefined ? {} : { currentRev: written.currentRev }) })
}

// READ BACK: the record is the truth, not this script's input. authorityOf recomputes the hash
// over the stored quote, so "verified" means the bytes on disk hash to the stored quoteHash.
const after = service.read(cwd, { initiative })
if (after.ok !== true) refuse(after.code ?? 'invalid_record', after.message ?? 'the record cannot be read back', { initiative })
if (patchMode) {
  // THE PATCH MODE READS BACK WHAT THE RECORD NOW CARRIES. No authority verdict here: the owner
  // wrote whatever fields the file named, and the record's own status and criteria ids are the
  // answer this door owes the owner.
  const readBack = named.map((id) => {
    const stored = after.record.requirements.find((requirement) => requirement.id === id)
    return { id, status: stored?.status ?? null, criteria: stored === undefined ? [] : criteriaOf(stored).map((criterion) => criterion.id) }
  })
  console.log('')
  console.log(`written; the record is now at revision ${after.record.rev}, status ${after.record.status}`)
  for (const row of readBack) console.log(`    ${row.id.padEnd(14)} status=${row.status ?? 'none'} criteria=${row.criteria.join(',') || 'none'}`)
  console.log(JSON.stringify({ ok: true, initiative, rev: after.record.rev, status: after.record.status, requirements: readBack }))
  process.exit(0)
}
const minted = []
for (const row of rows) {
  const stored = after.record.requirements.find((requirement) => requirement.id === row.id)
  const verdict = authorityOf(stored, { cwd })
  minted.push({ id: row.id, kind: stored?.source?.kind ?? null, verified: verdict.approved === true })
}
const failed = minted.filter((row) => row.kind !== 'owner' || row.verified !== true)
console.log('')
console.log(`minted ${rows.length - failed.length}/${rows.length} owner basis row(s); the record is now at revision ${after.record.rev}`)
for (const row of minted) console.log(`    ${row.id.padEnd(14)} kind=${row.kind ?? 'none'} quoteHash=${row.verified ? 'verified' : 'NOT VERIFIED'}`)
console.log(JSON.stringify({ ok: failed.length === 0, initiative, rev: after.record.rev, minted }))
process.exit(failed.length === 0 ? 0 : 2)
