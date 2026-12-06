// Acceptance driver: the coverage matrix credits exactly the criteria a case names, a criterion id
// that two requirements share links neither of them, and a requirement no case touches stays
// visible as uncovered.
//
// Oracle: docs/analysis/harness-review.json R-5 / R5-AC-1 and HARNESS-REVIEW.md §5 ("общий кейс
// покрывает ровно названные критерии; одинаковый AC-1 не связывает чужие требования; требование
// без кейса остаётся видимым").
// Public surface: coverageProjection of plugins/project-state/lib/coverage.mjs, the function the
// state core writes into state/views/coverage.json and the panel reads.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
let coverage = null
try {
  coverage = await import(pathToFileURL(join(ROOT, 'plugins/project-state/lib/coverage.mjs')).href)
} catch {
  coverage = null
}

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const criterion = (id, text = `criterion ${id}`) => ({ id, text })

const input = {
  complete: true,
  inputs: { analysis: 'analysis-digest', cases: 'cases-digest', mirrors: '' },
  analysis: [
    {
      id: 'I-1',
      requirements: [{ id: 'R-1', criteria: [criterion('AC-1'), criterion('AC-2'), criterion('AC-3')] }],
      decisions: [{ id: 'D-1', decision: 'keep it', rationale: 'the owner asked', requirementIds: ['R-1'] }],
    },
    {
      id: 'I-2',
      requirements: [{ id: 'R-2', criteria: [criterion('X-1'), criterion('X-2'), criterion('X-3')] }],
      decisions: [],
    },
    {
      id: 'I-3',
      requirements: [
        { id: 'R-3', criteria: [criterion('AC-1'), criterion('X-9')] },
        { id: 'R-4', acceptance: ['the only criterion of R-4'] },
      ],
      decisions: [],
    },
  ],
  cases: [
    {
      id: 'shared-case', status: 'verified',
      analysisRef: { initiative: 'I-1', requirementId: 'R-1' },
      coveredCriterionIds: ['AC-1', 'AC-2', 'X-1', 'X-2', 'X-9'],
    },
  ],
  mirrors: [],
}

let document = null
try {
  document = coverage === null ? null : coverage.coverageProjection(input, { generatedAt: '2026-12-06T00:00:00.000Z' })
} catch (error) {
  document = null
}
const rows = document?.rows ?? []
const row = (initiative, requirementId, caseId = '') => rows.find((entry) => entry.initiative === initiative && entry.requirementId === requirementId && (entry.case ?? '') === caseId)

check('matrix-is-generated', document !== null && document.schemaVersion === 1 && rows.length > 0, JSON.stringify(document ?? null).slice(0, 400))

// The case's own pair is credited only where it named the criterion.
const own = row('I-1', 'R-1', 'shared-case')
check('own-case-covers-exactly-named-criteria', Array.isArray(own?.criteria) && own.criteria.map((entry) => [entry.id, entry.covered]).every(([id, covered]) => (id === 'AC-1' || id === 'AC-2') === covered), JSON.stringify(own?.criteria ?? null))
check('own-case-keeps-the-uncovered-criterion-visible', own?.criteria?.find((entry) => entry.id === 'AC-3')?.covered === false, JSON.stringify(own?.criteria ?? null))

// R5-AC-1: a criterion id two requirements declare links neither foreign requirement. AC-1 is
// declared by R-1 and by R-3; the shared case names AC-1 and R-3's own exclusive criterion X-9.
// The link row R-3 gets must come from X-9 alone, and AC-1 must stay uncovered there.
const ambiguous = row('I-3', 'R-3', 'shared-case')
check('shared-AC-1-links-no-foreign-requirement', Array.isArray(ambiguous?.criteria) && ambiguous.criteria.find((entry) => entry.id === 'AC-1')?.covered === false, JSON.stringify(ambiguous?.criteria ?? null))

// An unambiguous criterion named by another pair's case gets a link row with that pair's criteria.
check('unambiguous-foreign-criterion-is-linked', ambiguous?.reason === 'criterion link' && Array.isArray(ambiguous.criteria) && ambiguous.criteria.find((entry) => entry.id === 'X-9')?.covered === true, JSON.stringify(ambiguous ?? null))
const linkedPair = row('I-2', 'R-2', 'shared-case')
check('unambiguous-foreign-criteria-link-their-own-pair', linkedPair?.reason === 'criterion link' && Array.isArray(linkedPair.criteria) && linkedPair.criteria.filter((entry) => entry.covered).map((entry) => entry.id).join(',') === 'X-1,X-2', JSON.stringify(linkedPair?.criteria ?? null))

// A requirement no case names stays visible, with no invented evidence.
const uncovered = row('I-3', 'R-4', '')
check('requirement-without-a-case-stays-visible', uncovered !== undefined && uncovered.state === 'uncovered' && uncovered.reason === 'no active case' && Array.isArray(uncovered.criteria) && uncovered.criteria.every((entry) => entry.covered === false), JSON.stringify(uncovered ?? null))
check('decision-link-is-carried', (row('I-1', 'R-1', 'shared-case')?.decisions ?? []).includes('D-1'), JSON.stringify(row('I-1', 'R-1', 'shared-case')?.decisions ?? null))

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const pass = results.filter((entry) => entry.pass).length
const summary = {
  metrics: { checks: results.length, pass, fail: results.length - pass },
  coveredCriterionIds: ['R5-AC-1'],
  results: results.map(({ name, pass: ok, detail }) => ({ name, pass: ok, detail })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: results.filter((entry) => !entry.pass).map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(results.every((entry) => entry.pass) ? 0 : 1)
