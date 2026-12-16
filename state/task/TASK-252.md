---
id: TASK-252
kind: task
title: "Update 7 old acceptance tests to record the critic verdict; full make test"
status: cancelled
revision: 6
createdAt: 2026-12-14T15:56:09.237Z
updatedAt: 2026-12-14T16:10:17.336Z
acceptance:
  - text: "the 7 old acceptance tests that close requirements now record the critic verdict through the real path (`case_verify` / whatever the case library exposes) in their fixtures before proving, so they test the contract as it now stands; none of the assertions is weakened — each still asserts its original invariant and the verdict fixture is real (stored through the service, not a hand-written field)"
    done: false
  - text: "unrelated existing tests untouched; `node --test` on each of the 7 exits 0; `make test` runs to completion and the summary is quoted (or the exact remaining failing step); `make verify` 15/15 quoted if re-run; no product code edited; no restart; commit nothing; report SHORT: ≤15 lines"
    done: false
  - text: "also state on the record whether the 8 new files not yet in `scripts/file-size-baseline.json` (measured 572 vs baseline 564, stale 0) need a rebaseline or are accepted as new files under the ceiling"
    done: false
boardId: task-mxngfqft-zn8k0n
nonScope: ["no product code edits; no weakening of assertions", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CLOSE]
role: TESTER
scope: [tests/b1/ac1-evidence-on-close.test.mjs, tests/b1/ac5-batch-runs.test.mjs, tests/b1/acceptance-batch.test.mjs, tests/b10/bytes.test.mjs, tests/b13/intake.test.mjs, tests/b18/refactor.test.mjs, tests/b21/coverage.test.mjs]
---

Update the 7 old acceptance tests the new R-CLOSE verdict gate turned red: they prove requirements without recording a critic verdict; the contract now refuses with `verdict_required`. In each test's fixture record the verdict through the real case_verify path (case library service) before proving, keeping every assertion's meaning; list the 7 tests, quote the per-file `node --test` results, then run `make test` to completion and quote the summary (or the exact remaining failing step). Say whether the 8 new files not in scripts/file-size-baseline.json (572 measured vs 564 baseline, stale 0) need a rebaseline. Short report.
