---
id: TASK-236
kind: task
title: "Restore the four invariant rows dropped from docs/ARCHITECTURE.md for the byte budget"
status: cancelled
revision: 6
createdAt: 2026-12-14T14:31:08.275Z
updatedAt: 2026-12-14T15:24:49.511Z
acceptance:
  - text: "the four invariant rows removed for the byte budget are back in `docs/ARCHITECTURE.md` §4 with their original meaning: the request measurement has no check (the analysis/request-cache.json record removed), the map drawing is not project state (the analysis/designmap-pages.json record removed), restore adds only a missing open row, deleting a row closes its TASK first (the taskboard-restore-from-ledger record removed, no test)"
    done: false
  - text: "room is found by compressing prose, not by dropping invariants; `wc -c` stays at or under 24576, `node scripts/check-documentation.mjs` exits 0 and `node --test plugins/state-feed/test/feed.test.mjs` 26/26; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxndeek0-67nwiu
nonScope: ["no other document edit", "no restart, no commit"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-PROSE]
role: DOCS
scope: [docs/ARCHITECTURE.md]
---

Restore the four invariant rows that the previous docs edit removed from `docs/ARCHITECTURE.md` only to fit the 24576-byte budget: the request measurement has no check, the map drawing is not project state, restore adds only a missing open TASK row, deleting a row closes its TASK first. Find the bytes by compressing prose, never by dropping an invariant; then quote `wc -c`, `node scripts/check-documentation.mjs` and `node --test plugins/state-feed/test/feed.test.mjs`. Short report.
