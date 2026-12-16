---
id: TASK-159
kind: task
title: "Analysis S3: remaining store.mjs helpers to 500 lines per file"
status: done
revision: 6
createdAt: 2026-12-14T10:41:08.032Z
updatedAt: 2026-12-14T10:51:36.430Z
acceptance:
  - text: "`plugins/analysis/store.mjs` is ≤500 lines and every new module is ≤500, with before/after counts and module names quoted"
    done: false
  - text: "the analysis suite passes 74/74 with exit 0 and packaging is 25/25 after repacking"
    done: false
  - text: "one `PATCHABLE` declaration and the re-exported public names are unchanged; moved bodies are the same code"
    done: false
  - text: "the entry point still exports what importers expect (`createService`, `service`, the validation and mask names)"
    done: false
boardId: task-mxn56mmx-59m8r6
nonScope: ["analysis.mjs, test-cases, orchestrator, panel — other slots", "no behaviour change"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-NAV]
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/analysis/lib/, plugins/analysis/package.json]
---

Analysis slot S3: move the remaining top-level helpers of `plugins/analysis/store.mjs` (1 337 lines) into named modules of at most 500 lines each so that `store.mjs` itself ends at or under 500 lines and only keeps constants, the single `PATCHABLE` mask declaration, the re-exports of public names and the wiring of `createService`. Do not touch the seven service factory modules that already moved. Then run the analysis suite (expect 74/74), add new modules to `files`, repack and prove `check-portability` exits 0. Short report.
