---
id: TASK-373
kind: task
title: "P5b (R-DOCTRUTH): GUIDE row for the architect answer format + owner intake confirmation"
status: cancelled
revision: 6
createdAt: 2026-12-16T08:43:49.862Z
updatedAt: 2026-12-16T10:49:26.699Z
acceptance:
  - text: "docs/GUIDE.md gains a short row/section describing the architect answer format for requirement intake and the owner/document confirmation: the answer is written in the intake blocks (Requirement|Case|Decision|Item|Plan item with fields, parser at scripts/lib/plan/intake.mjs), the owner previews and commits, the committed requirement is confirmed at intake (source.by owner) and the record stays ready; point to the parser as the one owner of the grammar (do not duplicate the full grammar table)"
    done: false
  - text: "docs/INDEX.md dates updated if guide changed; bytes within docs/ARCHITECTURE.md budget untouched (do not edit ARCHITECTURE.md if not needed); `node scripts/check-documentation.mjs` exit 0; `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` quote; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; SHORT report ≤15 lines"
    done: false
boardId: task-mxpvvi7r-r9lgie
nonScope: ["no code/test edits", "no docs/ARCHITECTURE.md edit", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOCTRUTH]
role: DOCS
scope: [docs/GUIDE.md, docs/INDEX.md, docs/TERMINOLOGY.md]
---

P5b docs half (R-DOCTRUTH, ARCH-DOCTRUTH): add the docs GUIDE row describing the architect answer format for requirement intake and the owner/document confirmation (the owner previews and commits; committed requirement is confirmed at intake with source.by owner; parser is the grammar owner), update registry dates, keep checks green. Short report.
