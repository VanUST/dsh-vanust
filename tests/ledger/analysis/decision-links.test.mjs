/*
PROOF: a decision may name the requirements of its own analysis record, an id outside the record is refused on write, and a record written before the field existed still reads
Behavior: normalizeRecord keeps decisions[i].requirementIds as given when every id names a requirement
  of the same record; an id that names no requirement of the record is refused as an invalid record
  (invalid_record) with the path decisions[i].requirementIds; a decision without the field reads with
  an empty list, so no migration is needed.
Fails when: the field is dropped on read, an unknown id is accepted (a dangling link would then look
  like a real requirement link in the matrix), or an old record without the field is refused.
Production path: scripts/ledger/analysis/store.mjs (normalizeRecord, through analysis_upsert and every read
  of docs/analysis/*.json); the coverage matrix reads decisions[].requirementIds from the record.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeRecord } from '../../../scripts/ledger/analysis/store.mjs'

const record = (decisions) => ({
  title: 'Decision links',
  requirements: [{ id: 'FR-1', kind: 'FR', text: 'A decision names the requirement it settles.', acceptance: ['the link is stored'] }],
  decisions,
})

test('a decision naming a requirement of the same record keeps the link', () => {
  const normalized = normalizeRecord(record([{ id: 'D-1', decision: 'keep the link', rationale: 'the matrix reads it', requirementIds: ['FR-1'] }]), 'init-1')
  assert.deepEqual(normalized.decisions[0].requirementIds, ['FR-1'])
})

test('a decision naming an unknown requirement is refused with the path', () => {
  assert.throws(
    () => normalizeRecord(record([{ id: 'D-1', decision: 'keep the link', rationale: 'the matrix reads it', requirementIds: ['FR-9'] }]), 'init-1'),
    (error) => {
      assert.match(String(error.message), /decisions\[0\]\.requirementIds/)
      assert.match(String(error.message), /FR-9/)
      return true
    },
  )
})

test('a decision without the field reads as naming no requirement', () => {
  const normalized = normalizeRecord(record([{ id: 'D-1', decision: 'old record', rationale: 'written before the field' }]), 'init-1')
  assert.deepEqual(normalized.decisions[0].requirementIds, [])
})
