---
id: TASK-037
kind: task
title: "W1 cases: re-measure on the current tree"
status: done
revision: 6
createdAt: 2026-12-11T08:57:12.156Z
updatedAt: 2026-12-11T09:21:42.984Z
boardId: task-mxir5m2y-dcpinb
chore: true
choreReason: "The plugins/analysis surface changed three times today, so the two W1 runs no longer describe the current bytes and any close citing them would be refused as evidence drift."
nonScope: ["No new case, no product change, no docs change", "No close of any task: the orchestrator closes"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [tests/w1/authority-basis.mjs]
---

Re-measure the W1 acceptance cases on the current tree: run each stored command through the case library, report the new run ids, exit codes and covered criteria, and name any failure exactly. Fix nothing.
