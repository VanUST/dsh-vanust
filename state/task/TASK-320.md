---
id: TASK-320
kind: task
title: "R-DOCTRUTH: CT-PLAN, §7 and glossary updated to the plan-item model"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:54:41.954Z
updatedAt: 2026-12-15T14:58:49.541Z
acceptance:
  - text: "docs/ARCHITECTURE.md CT-PLAN paragraph states the current model (the state core stores plan items with execution conditions and links; the architect proposes, the owner confirms by revision; intake hands plan items, requirements and cases to their services; absence never deletes; the record id stays internal); §7 gets one row naming the state core as owner of the execution-condition mask; docs/TERMINOLOGY.md plan-item definition matches"
    done: false
  - text: "`node scripts/check-file-size.mjs`, `node scripts/check-documentation.mjs`, `node scripts/check-portability.mjs` exit 0; only docs/ARCHITECTURE.md and docs/TERMINOLOGY.md edited; report SHORT: ≤12 lines naming changed lines/sections and quoting exit codes"
    done: false
boardId: task-mxorj6z6-2p6rl6
nonScope: ["no edits outside docs/ARCHITECTURE.md and docs/TERMINOLOGY.md", "no new terms or invariants; do not edit PLAN.md or UX-PLAN.md", "no restart or stop of :3080, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOCTRUTH]
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/TERMINOLOGY.md]
---

Update the documentation to the current plan model (R-DOCTRUTH, ARCH-DOCTRUTH approved): docs/ARCHITECTURE.md CT-PLAN and §7, docs/TERMINOLOGY.md plan-item definition — the state core stores plan items with execution conditions and links, the architect proposes and the owner confirms by revision, intake hands plan items, requirements and cases to their services, absence never deletes, the record id stays internal. Stay within the byte budget. Quote check exit codes. Short report.
