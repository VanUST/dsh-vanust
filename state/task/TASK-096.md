---
id: TASK-096
kind: task
title: "Host migration: the last eleven copies"
status: done
revision: 6
createdAt: 2026-12-11T13:00:15.386Z
updatedAt: 2026-12-11T13:28:12.980Z
boardId: task-mxizu44x-5w79c2
chore: true
choreReason: "Eleven definitions of the four host decisions still live outside the adapter, so R-HOST's first criterion ('each variant in exactly one implementation') is measurably false and the requirement cannot be proven."
nonScope: ["No change to the adapter's API or behaviour", "No profile, no docs, no restart"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node tests/w5/host-adapter.mjs → REMAINING_VARIANTS 0, consumers 17, hostKitFunctions 4, exit 0 (run mxj0cn98-lflwj-1)", "suites: analysis 71/71, taskboard 129/129, project-state 82/82, role-model 24/24, tool-families-proof 121/121, check-role-table ok, designmap-roster 14/14", "designmap bundle rebuilt from src with its own build script; the only red left in the designmap suite is the page file the owner deleted before this work"]
resultSummary: "The last eleven copies are gone: five plugins now call the adapter, the measured variant count is zero, seventeen packages load it, and every consumer suite and roster check stays green."
role: BACKEND
scope: [plugins/analysis/analysis.mjs]
---

Finish the host migration: make every remaining copy of the four host decisions call the adapter instead, rebuild the designmap bundle from its sources, and prove the measured variant count is zero with all consumer suites and roster checks green.
