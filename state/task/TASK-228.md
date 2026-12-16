---
id: TASK-228
kind: task
title: "Y7 leftovers: repack outline; drop the two extra four-field blocks"
status: cancelled
revision: 7
createdAt: 2026-12-14T13:46:49.413Z
updatedAt: 2026-12-16T10:49:53.963Z
acceptance:
  - text: "`plugins/outline` is repacked after its `outline.mjs` change (`node scripts/pack-plugin.mjs --dir plugins/outline`), and `node scripts/check-portability.mjs` exits 0 with 25/25"
    done: false
  - text: "`plugins/proof-guard/proof-guard.mjs` and `plugins/taskboard/taskboard.mjs` no longer carry an extra four-field block beside the module header: `node scripts/check-inline-docs.mjs --only plugins/proof-guard/proof-guard.mjs,plugins/taskboard/taskboard.mjs,plugins/outline/outline.mjs` reports no extra-block finding (the 65 old-rule missing-block findings are W10-T3, not this slot); the proof-guard suite (14/14), taskboard suite (129/129) and outline suite (2/2) pass"
    done: false
  - text: "check-file-size exits 0 (files only shrink or stay under baseline); quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxnbtgs0-gnvdwc
nonScope: ["no W10-T3 mass application to 65 files", "no docs sentence change (CT-INLINE doc row is a separate docs/analysis item)", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-PROSE]
role: BACKEND
scope: [plugins/outline/package.json, plugins/outline/, plugins/proof-guard/proof-guard.mjs, plugins/taskboard/taskboard.mjs]
---

Finish Y7's leftovers: repack `plugins/outline` after its `outline.mjs` change so `check-portability` is 25/25 again, and remove the extra four-field block the new module-level rule flags in `plugins/proof-guard/proof-guard.mjs` and `plugins/taskboard/taskboard.mjs` (keep the module-level header and every behaviour/export). The 65 old-rule missing-block findings belong to W10-T3 and stay untouched. Run the scoped `scripts/check-inline-docs.mjs --only ...` over the three files, the three suites (outline 2/2, proof-guard 14/14, taskboard 129/129), `check-portability` and `check-file-size`. Short report.
