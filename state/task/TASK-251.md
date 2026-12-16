---
id: TASK-251
kind: task
title: "Boundary run after R-CLOSE + acceptance cases for R-CLOSE AC-1/AC-2"
status: cancelled
revision: 6
createdAt: 2026-12-14T15:52:05.955Z
updatedAt: 2026-12-14T16:09:12.487Z
acceptance:
  - text: "`make verify` runs to completion and every check's exit code is quoted (15 checks; check-file-size should show 572 files, longest 500; check-portability 25/25)"
    done: false
  - text: "`make test` runs to completion; quote its summary (passed/total, quarantined) or the first failing step with the rest separately; name any red caused by the new R-CLOSE gate (existing tests closing tasks/requirements without a verdict now expect `verdict_required`)"
    done: false
  - text: "acceptance cases for R-CLOSE AC-1 (verdict gate on both confirming paths, objection returns the requirement) and AC-2 (completion refused on stale registry via core calculation, architect verdict with fingerprints) recorded in docs/cases/ with a red on the HEAD clone `/tmp/wave-accept-head` (feature absent: modules missing) and a green on the working tree; drivers are the new test files (plugins/analysis/test/r-close.test.mjs, plugins/test-cases/test/requirement-verdict.test.mjs); `lint-case-sur"
    done: false
boardId: task-mxngaj4y-vsvv8f
nonScope: ["no product edits; no patch of failing product tests", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CLOSE]
role: TESTER
scope: [tests/, docs/cases/]
---

Run the boundary after the R-CLOSE implementation: `make verify` to completion (quote every check and exit code; check-file-size should now count 572 files) and `make test` to completion (quote the summary or the first failing step with the remaining separately; name any red a new verdict requirement caused in existing tests). Then record the acceptance cases for R-CLOSE AC-1 (verdict gate on both confirming paths; objection returns the requirement) and AC-2 (completion refused on stale registry through the core calculation and on missing/stale architect verdict) in docs/cases/ with a wrong-product red on the HEAD clone /tmp/wave-accept-head (modules absent) and the green on the working tree, drivers plugins/analysis/test/r-close.test.mjs and plugins/test-cases/test/requirement-verdict.test.mjs. Keep lint-case-surfaces exit 0. Short report.
