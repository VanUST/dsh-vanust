---
id: TASK-226
kind: task
title: "ADDITION 7 Y7: amend inline-doc rule to module-level four-field block (Y-C1)"
status: cancelled
revision: 5
createdAt: 2026-12-14T13:37:02.820Z
updatedAt: 2026-12-14T13:49:02.170Z
acceptance:
  - text: "the rule the check enforces is the amended one: ONE four-field block (PURPOSE/INPUTS/OUTPUTS/KEYWORDS) per module, above the module entry, and inside the module one-line why comments instead of a block above every exported symbol; `scripts/check-inline-docs.mjs` and the outline purpose text (`plugins/outline/outline.mjs` PURPOSE_SECTIONS) agree with that rule and no copy contradicts the other"
    done: false
  - text: "`node scripts/check-inline-docs.mjs` runs on the current tree and exits 0 (or names only the files the old rule allowed to fail, quoting them), the outline suite passes (`make test ONLY=outline` 2/2), `check-portability` 25/25 and `check-file-size` exit 0; quote commands with exit codes"
    done: false
  - text: "no product behaviour change beyond the doc-block rule text and its check; no restart :3080; commit nothing; report SHORT: ≤12 lines"
    done: false
boardId: task-mxnbgmti-eftckk
nonScope: ["no docs edit (docs role returns the sentence later)", "no other plugin", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: a73005f5-20e4-4790-8c5d-c61075db7408
preset: backend
reqIds: [R-PROSE]
role: BACKEND
scope: [plugins/outline/outline.mjs, plugins/outline/lib/, plugins/outline/test/, scripts/check-inline-docs.mjs]
sessions:
  - sessionId: a73005f5-20e4-4790-8c5d-c61075db7408
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T13:36:44.208Z
---

ADDITION 7 Y-C1/Y7: amend the inline-doc rule its owner holds. Change the rule from CT-INLINE's four-field block above every exported symbol to one module-level four-field block per module (PURPOSE/INPUTS/OUTPUTS/KEYWORDS above the module entry) with one-line why comments inside; update `plugins/outline/outline.mjs` PURPOSE_SECTIONS (the W10-T1 rule text) and `scripts/check-inline-docs.mjs` so they enforce the amended rule and agree with each other. Return the exact sentence of `docs/ARCHITECTURE.md` (CT-INLINE) that must change for the docs role. Run check-inline-docs, the outline suite, check-portability and check-file-size; quote outputs. Short report.
