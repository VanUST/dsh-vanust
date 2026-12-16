---
id: TASK-206
kind: task
title: "Fix check-token-reasons negative control after analyse-corpus split"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:40:14.082Z
updatedAt: 2026-12-14T12:45:13.165Z
acceptance:
  - text: "`node scripts/session/check-token-reasons.mjs` exits 0 — its negative control finds the bucket line in the module that now owns it (`scripts/lib/session/analysis-cost.mjs`), copies the entry plus `scripts/lib/session/` into its temp dir, and replaces the line there"
    done: false
  - text: "the assertion keeps its meaning: the negative control still proves the check fails when the bucket line is broken; no silent skip"
    done: false
  - text: "no product change; quote commands with exit codes; report SHORT: ≤8 lines"
    done: false
boardId: task-mxn9frwb-rnfh1h
nonScope: ["no other script, no product change", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 0ee4cd93-de63-409e-8873-59687f6f99f3
preset: backend
reqIds: [R-NAV4]
role: BACKEND
scope: [scripts/session/check-token-reasons.mjs]
sessions:
  - sessionId: 0ee4cd93-de63-409e-8873-59687f6f99f3
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:40:06.323Z
---

Fix `scripts/session/check-token-reasons.mjs` after slot S13: its negative control looked for `BUCKET_LINE` in `scripts/session/analyse-corpus.mjs` and copied only the entry plus `price-grid.mjs` into a temp dir, but the line now lives in `scripts/lib/session/analysis-cost.mjs:84`. Make the check find the source across the entry and its library modules and copy `scripts/lib/session/` into the temp dir so the negative control still breaks the line and proves the check fails. Run it and quote the exit code.
