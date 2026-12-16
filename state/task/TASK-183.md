---
id: TASK-183
kind: task
title: "Fix the red acceptance tests and surface-lint fixture after the contract changes"
status: cancelled
revision: 5
createdAt: 2026-12-14T11:55:27.407Z
updatedAt: 2026-12-14T12:23:10.850Z
acceptance:
  - text: "`scripts/test/surface-lint.test.mjs` passes: its PRESETS fixture matches the eleven real presets (no `critic`), the unknown-preset assertion stays"
    done: false
  - text: "each of the 13 red acceptance tests and `scripts/taskboard-role-proof.mjs` is either fixed to the current contract with the old rule named in the change, or reported as a real product defect with its failing line"
    done: false
  - text: "`make test` is run after the fixes and its summary or the exact remaining failing step is quoted"
    done: false
  - text: "`make verify` stays green (14 checks); quote commands with exit codes; no restart; report SHORT: ≤20 lines"
    done: false
boardId: task-mxn7tya6-ttfe3f
nonScope: ["no product change unless a test exposes a real defect — then report it", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: e20afd01-8e4e-46a2-9bd7-10eb79170cb8
preset: backend
reqIds: [R-LEAN]
role: BACKEND
scope: [scripts/test/surface-lint.test.mjs, tests/, scripts/taskboard-role-proof.mjs]
sessions:
  - sessionId: e20afd01-8e4e-46a2-9bd7-10eb79170cb8
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T11:16:16.483Z
---

Make `make test` pass the red steps the final run found. (1) `scripts/test/surface-lint.test.mjs` still lists `critic` in its PRESETS fixture — update it to the eleven real presets and keep the unknown-preset assertion. (2) 13 acceptance tests under `tests/` (b17/change, b18/refactor, b21/coverage, b4/ac1-export-after-size, b4/ac2-panel-projection-after-restart, b4/ac3-lock-after-crash, b4/ac4-both-c1-repros, b4/nfr4-batch, b5/incident, b6/preemption, b7/change-class, e2/oracle, w2/class-close) and `scripts/taskboard-role-proof.mjs` fail when run separately: inspect each failure, name the old contract it asserted, update it to the current contract deliberately — or, if the failure is a real product defect, report it with the failing line instead of editing the test. Then run `make test` and quote the outcome. Short report.
