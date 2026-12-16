---
id: TASK-145
kind: task
title: "Extraction row B: analysis and test-cases to 500 lines per file"
status: done
revision: 5
createdAt: 2026-12-14T10:07:35.294Z
updatedAt: 2026-12-14T10:21:59.390Z
acceptance:
  - text: "every file in the row is ≤500 lines, with before/after line counts quoted per file"
    done: false
  - text: "the analysis and test-cases suites pass after the move (command + exit code), and `node scripts/check-portability.mjs` exits 0 after repacking"
    done: false
  - text: "no new module only forwards; the service keeps its single write and the evidence gate keeps its order"
    done: false
  - text: "no acceptance condition, refusal text or data format changed"
    done: false
boardId: task-mxn3zkru-yhik5t
nonScope: ["taskboard, project-state, orchestrator, panel, scripts — other rows", "no behaviour change, no new feature", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 5960a4de-55eb-4525-bace-d79e81429429
preset: backend
reqIds: [R-SPLIT]
role: BACKEND
scope: [plugins/analysis/, plugins/test-cases/]
sessions:
  - sessionId: 5960a4de-55eb-4525-bace-d79e81429429
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T10:07:30.324Z
---

Execute extraction row B of PLAN ADDITION 9, following the seams already named in TASK-143's note. Split `plugins/analysis/store.mjs` (4 482 lines), `plugins/analysis/analysis.mjs` (1 284), `plugins/test-cases/test-cases.mjs` (2 111) and `plugins/test-cases/lib/acceptance.mjs` (559) so that every resulting source file is at most 500 lines. Move whole units — the write mask and fingerprints, the basis and shape checks, readiness, merge and owner actions, impacts, evidence admission; for the case library the run preparation, authoring, run and suite, read and drift. The entry points keep `createService`, `apply` and the tool registration; exported names stay. Behaviour must not change: one mask for schema and write, `proven` still needs an independent run on the right task and live criteria, an undeterminable executor still refuses acceptance. Then run both plugin suites and repack what you touched, quoting commands and exit codes. Keep the report short.
