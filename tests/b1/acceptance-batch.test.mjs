/*
PROOF: one run executes every B1 acceptance criterion, so a single admissible run can prove BR-1/BR-2
Behavior: spawns the five B1 acceptance files in one `node --test` process each and fails when any
  of them fails, so the run as a whole covers AC-1..AC-4 of the requirements `BR-1` and `BR-2`
  (their acceptance lists read by position). The summary it writes names the covered criteria, so
  the run reference a close carries is backed by a run that really executed all five checks, not by
  a broader claim on one partial run.
Fails when: any of the five checks fails or is missing, because then no single run covers all
  current criteria and the requirement cannot honestly become proven. ac5-batch-runs.test.mjs adds the
  batch form of AC-1: one `ids` close hands each task its own run.
Production path: tests/b1/ac1-evidence-on-close.test.mjs, ac2-inadmissible-runs.test.mjs,
  ac3-debt-statuses.test.mjs, ac4-deferral-and-criterion-link.test.mjs, ac5-batch-runs.test.mjs,
  combined by this file; the
  proven rule lives in scripts/ledger/analysis/store.mjs (one entry whose coveredCriterionIds covers
  criteriaOf(requirement)).
*/

import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const FILES = [
  'ac1-evidence-on-close.test.mjs',
  'ac2-inadmissible-runs.test.mjs',
  'ac3-debt-statuses.test.mjs',
  'ac4-deferral-and-criterion-link.test.mjs',
  'ac5-batch-runs.test.mjs',
]
export const COVERED_CRITERIA = ['AC-1', 'AC-2', 'AC-3', 'AC-4']

test('one run covers every B1 acceptance criterion', () => {
  // A nested `node --test` inherits NODE_TEST_CONTEXT and SKIPS the files ("run() is being
  // called recursively"), which would make this batch green without running anything. Remove
  // that marker so each child is a real, independent test run.
  const childEnv = { ...process.env }
  delete childEnv.NODE_TEST_CONTEXT
  const results = FILES.map((file) => {
    const absolute = join(here, file)
    const run = spawnSync(process.execPath, ['--test', absolute], {
      cwd: root,
      env: childEnv,
      encoding: 'utf8',
      timeout: 120000,
      maxBuffer: 8 * 1024 * 1024,
    })
    return {
      file,
      exit: run.status,
      stdout: (run.stdout ?? '').slice(-4000),
      stderr: (run.stderr ?? '').slice(-4000),
    }
  })

  const summary = {
    coveredCriterionIds: COVERED_CRITERIA,
    metrics: { criteriaCovered: COVERED_CRITERIA.length, files: results.length },
    files: results.map((entry) => ({ file: entry.file, exit: entry.exit })),
  }
  if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') {
    writeFileSync(process.env.CASE_SUMMARY, `${JSON.stringify(summary, null, 2)}\n`)
  }
  if (typeof process.env.CASE_ARTIFACTS === 'string' && process.env.CASE_ARTIFACTS !== '') {
    mkdirSync(process.env.CASE_ARTIFACTS, { recursive: true })
    writeFileSync(join(process.env.CASE_ARTIFACTS, 'batch.json'), `${JSON.stringify({ ...summary, results }, null, 2)}\n`)
  }

  for (const result of results) {
    assert.equal(result.exit, 0, `${result.file} failed in the batch run:\n${result.stderr || result.stdout}`)
  }
})
