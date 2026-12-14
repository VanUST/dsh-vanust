---
id: TASK-018
kind: task
title: "Merge W1: acceptance case — one seat measures and attacks"
status: done
revision: 3
createdAt: 2026-12-10T17:11:48.842Z
updatedAt: 2026-12-11T09:09:37.055Z
boardId: task-mxhtdu0v-ws88w3
nonScope: ["No product edit: this row authors the case only", "Do not touch tests/w1/ or tests/w2/", "Do not change the independence rule or the case library"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-016]
role: TESTER
scope: [tests/w3/, docs/cases/]
---

Author the independent acceptance case for R-SEAT before the merge. It must measure the catalog: exactly one acceptance seat, carrying both the tester's and the critic's tools, with no critic preset left; and the seat can do both jobs — write and measure a case, and attack a product on a disposable copy to report the smallest reproducible failure with its command. Measure the red on the current tree (the critic preset still exists and the tester lacks its tools), record the case with its criteria, then stop: the green run belongs to the merged catalog.
