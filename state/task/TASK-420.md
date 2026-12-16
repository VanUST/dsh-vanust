---
id: TASK-420
kind: task
title: "Tester: final R-DOC re-run after docs edit (evidence_drift) + verdict"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:30:48.329Z
updatedAt: 2026-12-16T11:36:16.773Z
acceptance:
  - text: "re-run R-DOC acceptance case zaregistrirovannye-dokumenty-pishet-tolko-dokumentatsionnyy on the CURRENT final tree (docs/ARCHITECTURE.md CT-BRIEF edit by DOCS is now done; tree is final): case_run with its recorded runCommand tests/cases/debt-doc.test.mjs (exit 0 expected), then case_verify verdict naming R-DOC, case and new green runId; the previous run mxq1nylx-qwksx-1 was refused evidence_drift because bytes changed before the close"
    done: false
  - text: "keep coveredCriterionIds ['AC-1','AC-2','AC-3'] and linkedTaskId task-mxmzcpso-llxz27; no driver/product edits; report SHORT ≤8 lines: new green runId, exit, verdict, case rev/status; library stale 0; lint-case-surfaces and check-file-size exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit"
    done: false
boardId: task-mxq1tv7o-dybydy
chore: true
choreReason: "Proof refused R-DOC evidence_drift: its re-run mxq1nylx-qwksx-1 happened before the final DOCS edit to docs/ARCHITECTURE.md; re-run on the now-final tree, then record the proofRuns."
nonScope: ["no product/driver edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-DOC]
role: TESTER
scope: ["R-DOC case re-run + verdict (docs/cases via library)"]
---

Re-run the R-DOC case on the final tree after the DOCS edit and record a fresh green + verdict so its proof can be recorded. Short report.
