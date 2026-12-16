---
id: TASK-353
kind: task
title: "Old leftover B-41: make tests/devops-lane/driver.mjs pass against current deployment contract"
status: cancelled
revision: 5
createdAt: 2026-12-15T15:34:27.329Z
updatedAt: 2026-12-15T15:36:49.675Z
acceptance:
  - text: "tests/devops-lane/driver.mjs (and its cases) passes against the current product behaviour: quote the run command with pass/fail counts and exit 0 (it was 10/20 failing)"
    done: false
  - text: "each changed expectation is justified by the current behaviour with file:line of the owner of that rule, not by copying current output blindly; a test for a dropped/legacy rule is rewritten to the current rule or removed with the reason named"
    done: false
  - text: "`node scripts/check-file-size.mjs` exit 0 if it was green before (report exact state; chain rollout may grow plugin files — name it if red); `node scripts/check-portability.mjs` quote; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; SHORT report ≤15 lines with before (10/20 failure summary) and after counts"
    done: false
boardId: task-mxov3mey-lkwtrf
nonScope: ["no edits outside tests/devops-lane/", "no server restarts or kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 3ed60378-81f4-4908-85e6-886e7289efd2
preset: backend
reqIds: [R-LEGACYFIX]
role: BACKEND
scope: [tests/devops-lane/]
sessions:
  - sessionId: 3ed60378-81f4-4908-85e6-886e7289efd2
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T15:34:16.618Z
---

Do the old leftover B-41 (R-LEGACYFIX): bring tests/devops-lane/driver.mjs current with the present deployment/proof contract — its expectations are stale (10/20 fail). Fix the test, not the product; quote before/after counts and exit 0. Short report.
