---
id: TASK-099
kind: task
title: "One run covering both host-adapter criteria"
status: cancelled
revision: 5
createdAt: 2026-12-11T13:21:44.005Z
updatedAt: 2026-12-11T13:23:47.180Z
boardId: task-mxj0lss6-5j4w62
chore: true
choreReason: "R-HOST has two measured runs, each covering one of its two criteria, and the record demands one run that covers them all; without a single driver measuring both, the requirement cannot be marked proven."
nonScope: ["No product, profile or allow-list change", "No new requirements"]
owner:
  kind: agent
  label: TESTER
  sessionId: 5e9362ca-69af-46cd-a8d3-dd4f9fc41804
preset: tester
role: TESTER
scope: [tests/w5/host-adapter.mjs]
sessions:
  - sessionId: 5e9362ca-69af-46cd-a8d3-dd4f9fc41804
    label: TESTER
    role: TESTER
    status: sleeping
    createdAt: 2026-12-10T14:35:28.314Z
---

Bring the two host-adapter checks under one measured run that covers both of the requirement's criteria, so the requirement can be proven from evidence rather than from two half-runs.
