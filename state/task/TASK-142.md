---
id: TASK-142
kind: task
title: "Fix the stale plugin count and the seven stale registry rows (B-29)"
status: done
revision: 6
createdAt: 2026-12-14T09:57:45.874Z
updatedAt: 2026-12-14T11:37:33.394Z
acceptance:
  - text: "`node scripts/check-documentation.mjs` exits 0, or its remaining findings are quoted"
    done: false
  - text: "every stated plugin count equals the committed inventory count (30) in README.md, docs/GUIDE.md and rules/DEPLOYMENT.md"
    done: false
  - text: "each of the seven `document_stale` rows is either re-reviewed (date moved, page checked against the tree) or has its dependency list corrected"
    done: false
  - text: "no other document is edited for style, and no product code is touched"
    done: false
boardId: task-mxn3n1ij-nkwi9r
nonScope: ["no product code, no profile", "no change to the registry format", "no restart"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-DOC]
role: DOCS
scope: [README.md, docs/GUIDE.md, rules/DEPLOYMENT.md, docs/INDEX.md, docs/AGENTS.md, docs/ARCHITECTURE.md, docs/TERMINOLOGY.md, docs/OWNER-BRIEF.md]
---

Make the documentation gate pass. `make verify` stops at `check-documentation` because the stated plugin count is stale — README.md, docs/GUIDE.md and rules/DEPLOYMENT.md say "29 plugins" while the committed inventory holds 30 — and seven registered documents are marked `document_stale` because their dependencies changed on 2026-12-14 after their review. Find which plugin is the thirtieth, correct every stated count, and for each stale row read the page against the tree, fix what is false about it, then record the review. Quote `node scripts/check-documentation.mjs` with its exit code.
