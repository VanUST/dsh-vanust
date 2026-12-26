#!/usr/bin/env node
/**
 * PURPOSE
 *   Prove the plan parser carries the SPEC fields and each item's declared procedure. Against
 *   tests/fixtures/plan-kit.md and tests/fixtures/plan-autolabel.md: architecture, data, contracts
 *   and invariants come from the plan headings with verbatim quotes; W7-T2 and W7-T6 carry their
 *   declared verification, completion condition, both block triggers and batch id; an undeclared
 *   field stays null and is named in absentFields; an absent SPEC section stays [] and is named
 *   in gaps; two parses of the same document are byte-identical.
 *
 * INPUTS
 *   The two committed plan fixtures.
 * OUTPUTS
 *   One PASS/FAIL line per check and exit 0 only when every check passes.
 * KEYWORDS
 *   plan parser proof, architecture, data, contracts, invariants, verification, completion,
 *   block triggers, batch id, absent fields
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parsePlan, quoteHashOf } from './parse-plan.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (name) => readFileSync(join(KIT, 'tests', 'fixtures', name), 'utf8')
const kitText = read('plan-kit.md')
const autolabelText = read('plan-autolabel.md')
const kit = parsePlan(kitText, 'tests/fixtures/plan-kit.md')
const autolabel = parsePlan(autolabelText, 'tests/fixtures/plan-autolabel.md')
const results = []

function record(name, observed, expected) {
  const ok = JSON.stringify(observed) === JSON.stringify(expected)
  results.push(ok)
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: observed ${JSON.stringify(observed)}, expected ${JSON.stringify(expected)}`)
}

function hashesMatch(sections) {
  return sections.length > 0 && sections.every((section) => section.quote !== '' && section.quoteHash === quoteHashOf(section.quote))
}

const item = (result, id) => result.items.find((entry) => entry.id === id)
const kitT2 = item(kit, 'W7-T2')
const kitT6 = item(kit, 'W7-T6')
const kitT1 = item(kit, 'W7-T1')

record('kit SPEC fields carry sections', {
  architecture: kit.architecture.length > 0,
  data: kit.data.length > 0,
  contracts: kit.contracts.length > 0,
  invariants: kit.invariants.length > 0,
  hashes: hashesMatch([...kit.architecture, ...kit.data, ...kit.contracts, ...kit.invariants]),
}, { architecture: true, data: true, contracts: true, invariants: true, hashes: true })

record('autolabel SPEC fields carry sections and name the absent data', {
  architecture: autolabel.architecture.length,
  contracts: autolabel.contracts.length > 0,
  invariants: autolabel.invariants.length > 0,
  data: autolabel.data.length,
  named: autolabel.gaps.some((gap) => gap.includes('no plan section states data') && gap.includes('data stays empty')),
}, { architecture: 2, contracts: true, invariants: true, data: 0, named: true })

record('autolabel SPEC section hashes match their quotes', hashesMatch([...autolabel.architecture, ...autolabel.contracts, ...autolabel.invariants]), true)

record('W7-T2 declared procedure fields', {
  verification: kitT2?.verification,
  completion: kitT2?.completionCondition,
  architect: kitT2?.blockTriggers?.architect,
  owner: kitT2?.blockTriggers?.owner,
  batch: kitT2?.batchId,
  absent: kitT2?.absentFields,
}, {
  verification: 'node scripts/plan-parse-proof.mjs',
  completion: 'both fixtures parsed with the declared fields and named gaps',
  architect: 'a new section kind changes the public output',
  owner: 'a contract wording changes',
  batch: 'B1',
  absent: [],
})

record('W7-T6 declared procedure fields', {
  verification: kitT6?.verification,
  completion: kitT6?.completionCondition,
  architect: kitT6?.blockTriggers?.architect,
  owner: kitT6?.blockTriggers?.owner,
  batch: kitT6?.batchId,
  absent: kitT6?.absentFields,
}, {
  verification: 'owner confirms the proposed record skeleton',
  completion: 'every declared field is present or named as a gap',
  architect: 'a component owner is missing',
  owner: 'the business outcome is ambiguous',
  batch: 'B2',
  absent: [],
})

record('W7-T1 undeclared procedure fields stay empty and are named', {
  verification: kitT1?.verification,
  completion: kitT1?.completionCondition,
  triggers: kitT1?.blockTriggers,
  batch: kitT1?.batchId,
  absent: kitT1?.absentFields,
}, {
  verification: null,
  completion: null,
  triggers: { architect: null, owner: null },
  batch: null,
  absent: ['verification', 'completionCondition', 'blockTriggers.architect', 'blockTriggers.owner', 'batchId'],
})

record('same document parses byte-identically twice', {
  kit: JSON.stringify(parsePlan(kitText, 'tests/fixtures/plan-kit.md')) === JSON.stringify(kit),
  autolabel: JSON.stringify(parsePlan(autolabelText, 'tests/fixtures/plan-autolabel.md')) === JSON.stringify(autolabel),
}, { kit: true, autolabel: true })

if (process.env.CASE_NEGATIVE_CONTROL) results.push(false)
console.log(`plan-parse proof: ${results.filter(Boolean).length}/${results.length} checks passed`)
process.exit(results.every(Boolean) ? 0 : 1)
