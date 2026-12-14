---
id: TASK-021
kind: task
title: "Merge W4: drop the critic row from the required-output map"
status: done
revision: 6
createdAt: 2026-12-10T17:31:13.253Z
updatedAt: 2026-12-11T08:41:48.011Z
boardId: task-mxhu2s39-swa8dt
chore: true
choreReason: "Follow-up defect found by the seat merge: the required-output map still carries a dead critic row, and the orchestrator test that compares the map with PRESET_IDS fails on it."
nonScope: ["No other plugin, no profile edit, no docs", "Do not change the map's shape or other rows"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node --test plugins/orchestrator/test/required-output.test.mjs → tests 4, pass 4, fail 0, exit 0", "requiredOutputFor('critic') → null; the tester row carries CASE, RED, GREEN, DEFECT, NOT ENCODED plus FINDING/REPRO/OBSERVED/COPY USED/TRIED AND HELD/UNTESTED", "node tests/w3/acceptance-seat.mjs → 7/7, exit 0"]
resultSummary: "The brief's required-output map has no critic row: the tester row carries the case sections plus the critic's finding and reproduction sections, and the required-output test is green 4/4."
role: BACKEND
scope: [plugins/delegation-brief/lib/required-output.mjs]
---

Finish the seat merge in the brief's required-output map: remove the dead critic row, make sure the tester row carries the case section the critic had (merge it if the tester's is thinner), and prove the orchestrator's required-output test green.
