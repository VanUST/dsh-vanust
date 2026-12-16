---
id: TASK-404
kind: task
title: "Fix UX-PLAN.md dead anchors (astra review finding, registered doc → DOCS role)"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:49:18.153Z
updatedAt: 2026-12-16T11:16:38.321Z
acceptance:
  - text: "UX-PLAN.md dead anchors replaced so every markdown link/anchor resolves to an existing file and an existing line range in the current files: line 19 (PLAN.md#L204-L215, #L457-L473, #L91), line 102 (PLAN.md#L372-L374), line 109 (PLAN.md#L612-L613), line 113 (page-state.mjs#L170-L282) — read the current files to pick the correct target lines (the exact suggested replacements are in the task note of task-mxq09qlq-nx14lm: line 19 -> PLAN.md#L112, #L86, #L108; 102 -> #L125; 109 -> plain text; 113 ->"
    done: false
  - text: "verify: a link/anchor check over UX-PLAN.md reports 0 dead anchors (quote the script/output); `node scripts/check-documentation.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0; only UX-PLAN.md edited; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤10 lines with changed lines and exit codes"
    done: false
boardId: task-mxq0cq40-7lypxj
chore: true
choreReason: "Astra review finding: UX-PLAN.md links point to vanished lines in PLAN.md and an out-of-range line in page-state.mjs; UX-PLAN.md is registered in docs/INDEX.md so only the DOCS preset may edit it (BACKEND was refused DOCS_OWNER)."
nonScope: ["no edits outside UX-PLAN.md", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOCTRUTH]
role: DOCS
scope: [UX-PLAN.md]
---

Fix the astra review doc finding in UX-PLAN.md: replace dead PLAN.md line anchors (lines 19, 102, 109) and the out-of-range page-state.mjs link (line 113) with valid current targets; checks quoted. Only UX-PLAN.md; short report.
