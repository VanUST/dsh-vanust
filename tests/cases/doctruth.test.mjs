/*
PROOF: acceptance case R-DOCTRUTH - the documentation states the current plan-item model
Behaviour: runs check-documentation, check-file-size and check-portability and reads the declared
  sentences from docs/ARCHITECTURE.md and docs/TERMINOLOGY.md; writes CASE_SUMMARY.
Fails when: CT-PLAN, section 7 or the glossary states the old model, or documentation, file-size or
  portability checks fail.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const run = (args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' })
const jobs = {
  docttruth_docs_exit: ['scripts/check-documentation.mjs'],
  docttruth_size_exit: ['scripts/check-file-size.mjs'],
  docttruth_portability_exit: ['scripts/check-portability.mjs'],
}
const metrics = {}
const tails = {}
for (const [name, args] of Object.entries(jobs)) {
  const r = run(args)
  metrics[name] = r.status ?? -1
  tails[name] = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').slice(-1)[0].slice(0, 160)
}
let markers = 0
try {
  const architecture = readFileSync(join(root, 'docs', 'ARCHITECTURE.md'), 'utf8')
  if (architecture.includes('CT-PLAN')) markers++
  if (architecture.includes('S-9')) markers++
  if (architecture.includes('условиями исполнения')) markers++
  if (readFileSync(join(root, 'docs', 'TERMINOLOGY.md'), 'utf8').includes('Пункт плана')) markers++
} catch {}
metrics.docttruth_markers = markers
const summary = { metrics, hashes: {}, artifacts: [], coveredCriterionIds: ['AC-1', 'AC-2'], notes: JSON.stringify(tails) }
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary, null, 2) + '\n')
test('R-DOCTRUTH: the docs state the plan-item model and doc, size, portability checks pass', () => {
  for (const name of Object.keys(jobs)) assert.equal(metrics[name], 0, `${name} exited ${metrics[name]}: ${tails[name]}`)
  assert.equal(metrics.docttruth_markers, 4, 'a declared sentence is missing from the docs')
})

test('negative control: CASE_NEGATIVE_CONTROL breaks the driver on its own check', () => {
  if (process.env.CASE_NEGATIVE_CONTROL) assert.fail('negative control: the driver was asked to fail')
})
