/*
PROOF: the coverage row carries the requirement's criteria, its covered criterion ids and the decisions that named it, and a case covering another pair's criteria links to it only when the id is unambiguous
Behavior: coverageProjection reads criteria from requirements[].criteria (explicit ids) or by position
  from acceptance (AC-1, AC-2, ...); a row's criteria say covered and which case, coveredCriterionIds
  carries the ids the case measured, decisions carries the ids of the record's decisions that named
  the requirement. A case linked to one pair that names criteria of another pair gives that other pair
  a row with reason 'criterion link' - but only when the criterion id is declared by exactly one pair:
  a shared AC-1 declared by two pairs links nothing. A requirement with no active case stays a row
  with state 'uncovered' and reason 'no active case'. A record written before criteria existed shows
  AC-1..N from its acceptance list.
Fails when: the row loses criteria, coveredCriterionIds or decisions; a case's own pair is credited
  with criteria it did not cover; an ambiguous id links two pairs; or a requirement without a case
  disappears from the matrix.
Production path: scripts/ledger/project-state/lib/coverage.mjs (coverageProjection), written to
  state/views/coverage.json by scripts/ledger/project-state/lib/core.mjs (regenerateViews) and read by the
  panel's coverage matrix.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coverageProjection, COVERAGE_SCHEMA_VERSION } from '../../../scripts/ledger/project-state/lib/coverage.mjs'

const criterion = (id) => ({ id, text: 'criterion ' + id })

const input = {
  complete: true,
  inputs: { analysis: 'a-digest', cases: 'c-digest', mirrors: '' },
  analysis: [
    {
      id: 'I-1',
      requirements: [{ id: 'R-1', criteria: [criterion('AC-1'), criterion('AC-2'), criterion('AC-3')] }],
      decisions: [
        { id: 'D-1', decision: 'kept', rationale: 'because', requirementIds: ['R-1'] },
        { id: 'D-2', decision: 'unlinked', rationale: 'no requirement named' },
      ],
    },
    {
      id: 'I-2',
      requirements: [{ id: 'R-2', criteria: [criterion('I-2-C01'), criterion('I-2-C02'), criterion('I-2-C03')] }],
      decisions: [],
    },
    {
      id: 'I-3',
      requirements: [
        { id: 'R-3', acceptance: ['first criterion', 'second criterion'] },
        { id: 'R-4', acceptance: ['only criterion'] },
      ],
      decisions: [],
    },
  ],
  cases: [
    {
      id: 'shared-suite',
      status: 'verified',
      analysisRef: { initiative: 'I-1', requirementId: 'R-1' },
      coveredCriterionIds: ['AC-1', 'AC-2', 'I-2-C01', 'I-2-C02', 'I-2-C03'],
    },
    {
      id: 'pair-three-case',
      status: 'verified',
      analysisRef: { initiative: 'I-3', requirementId: 'R-3' },
      coveredCriterionIds: ['AC-1'],
    },
  ],
  mirrors: [],
}

const document = coverageProjection(input, { generatedAt: '2026-01-08T00:00:00.000Z' })
const rowOf = (initiative, requirementId, caseId) => document.rows.find((row) => row.initiative === initiative && row.requirementId === requirementId && row.case === caseId)

test('the schema version stays 1 and the row carries criteria, coveredCriterionIds and decisions', () => {
  assert.equal(document.schemaVersion, COVERAGE_SCHEMA_VERSION)
  const row = rowOf('I-1', 'R-1', 'shared-suite')
  assert.ok(row, JSON.stringify(document.rows))
  assert.ok(Array.isArray(row.criteria))
  assert.ok(Array.isArray(row.coveredCriterionIds))
  assert.ok(Array.isArray(row.decisions))
  // The case covered two of the three criteria of its own pair; the third is drawn as not covered.
  assert.deepEqual(row.criteria.map((entry) => [entry.id, entry.covered, entry.case]), [
    ['AC-1', true, 'shared-suite'],
    ['AC-2', true, 'shared-suite'],
    ['AC-3', false, ''],
  ])
  assert.deepEqual(row.coveredCriterionIds, ['AC-1', 'AC-2', 'I-2-C01', 'I-2-C02', 'I-2-C03'])
  assert.deepEqual(row.decisions, ['D-1'])
})

test('a case covering another pair criteria gives that pair a criterion-link row', () => {
  const link = rowOf('I-2', 'R-2', 'shared-suite')
  assert.ok(link, JSON.stringify(document.rows.map((row) => [row.initiative, row.requirementId, row.case, row.reason])))
  assert.equal(link.reason, 'criterion link')
  assert.deepEqual(link.criteria.map((entry) => [entry.id, entry.covered]), [
    ['I-2-C01', true],
    ['I-2-C02', true],
    ['I-2-C03', true],
  ])
  // I-2 has no case of its own: it is still visible as uncovered beside the linked row.
  const own = rowOf('I-2', 'R-2', '')
  assert.equal(own.state, 'uncovered')
  assert.equal(own.reason, 'no active case')
  for (const entry of own.criteria) assert.equal(entry.covered, false)
})

test('an ambiguous criterion id links nothing, and criteria fall back to positional AC-n', () => {
  // AC-1 is declared by I-1#R-1 and by I-3#R-3 (positional), so it names no single pair.
  const links = document.rows.filter((row) => row.reason === 'criterion link' && row.case === 'pair-three-case')
  assert.deepEqual(links, [], JSON.stringify(links))
  const row = rowOf('I-3', 'R-3', 'pair-three-case')
  assert.deepEqual(row.criteria.map((entry) => [entry.id, entry.text, entry.covered]), [
    ['AC-1', 'first criterion', true],
    ['AC-2', 'second criterion', false],
  ])
})

test('a requirement without an active case stays a row, and an old record shows AC-1..N', () => {
  const uncovered = rowOf('I-3', 'R-4', '')
  assert.ok(uncovered, JSON.stringify(document.rows.filter((row) => row.requirementId === 'R-4')))
  assert.equal(uncovered.state, 'uncovered')
  assert.equal(uncovered.reason, 'no active case')
  assert.deepEqual(uncovered.criteria.map((entry) => [entry.id, entry.text]), [['AC-1', 'only criterion']])
  assert.deepEqual(uncovered.decisions, [])
})
