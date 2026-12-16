---
id: TASK-254
kind: task
title: "Diagnose/repair three quarantined checks: presentation-proof, context-bounds-proof, register-closure"
status: cancelled
revision: 6
createdAt: 2026-12-14T16:10:17.102Z
updatedAt: 2026-12-14T16:14:45.077Z
acceptance:
  - text: "each of `scripts/presentation-proof.mjs`, `scripts/context-bounds-proof.mjs` and `plugins/test-cases/test/register-closure.test.mjs` has a measured diagnosis: the command run, its output and exit code, the failing assertion with file:line, and the cause (test fixture vs product defect); if the fix is test-only, fix it and prove it passes; if product code owns the defect, report it with the smallest repro and do not patch product code"
    done: false
  - text: "if a check now passes after the test fix, name it and leave the TEST_QUARANTINE edit to the seat that owns that file (do not edit plugins/project-state/lib/views-data.mjs); quote commands with exit codes; report SHORT: ≤18 lines"
    done: false
boardId: task-mxngxu55-08290o
nonScope: ["no product edits; no edits to the shared quarantine list or the other three checks", "no restart, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CHECK]
role: TESTER
scope: [scripts/presentation-proof.mjs, scripts/context-bounds-proof.mjs, plugins/test-cases/test/register-closure.test.mjs]
---

Diagnose and repair the three remaining quarantined checks: `scripts/presentation-proof.mjs`, `scripts/context-bounds-proof.mjs`, `plugins/test-cases/test/register-closure.test.mjs`. Run each, quote the failing assertion with file:line and the cause; fix test-side causes only (fixture, stale expectation) and prove the check passes; report product defects with the smallest repro instead of patching product code. Do not edit `plugins/project-state/lib/views-data.mjs` (the parallel seat owns the quarantine list). Short report.
