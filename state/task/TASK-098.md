---
id: TASK-098
kind: task
title: "Case: rosters unchanged by the host migration"
status: cancelled
revision: 10
createdAt: 2026-12-11T13:15:42.268Z
updatedAt: 2026-12-11T13:21:47.820Z
boardId: task-mxj0e1o3-hq8ysz
chore: true
choreReason: "R-HOST's second criterion — per-preset tool rosters unchanged by the migration — has no case, so the requirement cannot be marked proven even though the first criterion is measured."
nonScope: ["No product, profile or allow-list change", "No new case; update the existing one"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [tests/w5/rosters.mjs]
---

Prove the migration did not move any preset's tools: a case that compares every preset's roster against the pre-migration tree, fails when one roster differs, and records both runs against R-HOST's second criterion.
