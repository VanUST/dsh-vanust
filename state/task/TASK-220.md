---
id: TASK-220
kind: task
title: "Register UX-PLAN.md in docs/INDEX.md"
status: cancelled
revision: 6
createdAt: 2026-12-14T13:28:56.638Z
updatedAt: 2026-12-14T13:36:06.481Z
acceptance:
  - text: "`UX-PLAN.md` has a row in `docs/INDEX.md` (type plan, purpose, owner, next review, link to UX-PLAN.md) and is listed as a live document; `node scripts/check-documentation.mjs` exits 0"
    done: false
  - text: "the row's links resolve; no other document is edited for style; quote commands with exit codes; report SHORT: ≤8 lines"
    done: false
boardId: task-mxnb6f3b-btpvam
chore: true
choreReason: "The owner's new root document blocks the documentation gate; the docs role owns the registry and only it can register it."
nonScope: ["no code, no edit of UX-PLAN.md", "no other document", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
role: DOCS
scope: [docs/INDEX.md]
---

Register the owner's new root document `UX-PLAN.md` in the document registry `docs/INDEX.md` so the documentation gate passes: add one row with the document's type (plan), purpose, owner, next review date and the link to UX-PLAN.md, matching the row shape used by PLAN.md. Do not edit UX-PLAN.md itself; then quote `node scripts/check-documentation.mjs` with its exit code.
