---
id: TASK-422
kind: task
title: "Tester: fix R-DOC self-referential surface docs/cases, re-measure + verdict"
status: cancelled
revision: 5
createdAt: 2026-12-16T11:33:36.595Z
updatedAt: 2026-12-16T11:36:15.247Z
acceptance:
  - text: "R-DOC case zaregistrirovannye-dokumenty-pishet-tolko-dokumentatsionnyy is self-invalidating: surfaceFiles includes docs/cases (case record lines ~42/604) and writing the verdict changes that directory hash → proof refused evidence_drift twice. Read the case, fix the metadata via case_update (expectedRevision): remove docs/cases from surfaceFiles (narrow surface to the real public surface the driver reads/tests, e.g. plugins/proof-guard and the registry text it checks — not the case library); che"
    done: false
  - text: "after the edit the case is stale/drops verification: re-run its driver tests/cases/debt-doc.test.mjs on the final tree (exit 0), then case_verify verdict naming R-DOC + case + new green runId; ensure coveredCriterionIds ['AC-1','AC-2','AC-3'] and linkedTaskId task-mxmzcpso-llxz27 stay; report SHORT ≤10 lines: new surfaceFiles, case rev, new green runId, exit, verdict; library stale 0; lint-case-surfaces exit 0; check-file-size exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit"
    done: false
boardId: task-mxq1xgxa-njwngq
chore: true
choreReason: "R-DOC proof refused evidence_drift because the case's surfaceFiles includes docs/cases — the verdict write changes the very hash it was measured against; the acceptance seat narrows the surface and re-measures."
nonScope: ["no product/driver/docs edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
  sessionId: 551d980f-76ed-4812-bc45-e09e1e8aadd7
preset: tester
reqIds: [R-DOC]
role: TESTER
scope: ["R-DOC case surface fix + re-measure (docs/cases via library)"]
sessions:
  - sessionId: 551d980f-76ed-4812-bc45-e09e1e8aadd7
    label: TESTER
    role: TESTER
    status: sleeping
    createdAt: 2026-12-14T08:49:18.763Z
---

Fix the self-invalidating R-DOC case surface (remove docs/cases from surfaceFiles; narrow to the real public surface), re-measure red if needed then green, record verdict; report other cases with the same defect. Short report.
