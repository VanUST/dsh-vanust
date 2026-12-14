---
id: TASK-049
kind: task
title: "Seat case: re-measure after the orchestrator changes"
status: done
revision: 6
createdAt: 2026-12-11T09:22:24.527Z
updatedAt: 2026-12-11T12:54:23.561Z
boardId: task-mxis20uc-bgltnb
chore: true
choreReason: "The seat case records plugins/orchestrator 4a44446a… and profile bcdc7f39…; both moved (b622970b…, 184e2378…), so the case is stale and its evidence would be refused."
nonScope: ["No new case, no product change", "No close of any task"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run mxis2bgn-49yso-1: node tests/w3/acceptance-seat.mjs, exit 0, 7/7 probes, covered AC-1..AC-3, surface plugins/orchestrator b622970b…, profile 184e2378…, plugins/test-cases faf48b25…", "case_gate(task-mxhtn624-ra4euu) → ok true, redSource wrong-product, testHashOk true, drift null, reasons []"]
resultSummary: "The seat case is green on the current bytes: one acceptance seat, tester carries the critic's attack tools, PRESET_IDS lists ten seats, and the case's recorded surface hashes match the tree."
role: TESTER
scope: [tests/w3/acceptance-seat.mjs]
---

Re-measure the seat case on the current tree through the case library and report the new run id, exit code, covered criteria and the surface hashes it recorded; fix nothing.
