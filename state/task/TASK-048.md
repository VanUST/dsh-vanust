---
id: TASK-048
kind: task
title: "W1 cases: re-measure after the analysis batch"
status: done
revision: 6
createdAt: 2026-12-11T09:21:39.145Z
updatedAt: 2026-12-11T09:22:29.317Z
boardId: task-mxis11ee-6k2yd9
chore: true
choreReason: "The plugins/analysis surface moved five times today (tolerant read, schema, meta/debt, deltas, close-guard), so the W1 case runs describe older bytes and any close citing them would drift."
nonScope: ["No new case, no product change, no close of any task"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run mxis1cw9-b01gh-1: node tests/w1/authority-basis.mjs, exit 0, 3/3 probes, covered AC-1..AC-3, surface plugins/analysis 726e323f…", "case_run mxis1f8g-9tb39-1: node tests/w1/write-mask.mjs, exit 0, 5/5 probes, covered AC-1..AC-2, surface plugins/analysis 726e323f…", "case_gate for task-mxho9k2w-9ppp4o and task-mxho9mf8-yjqi98 → ok true, redSource wrong-product, testHashOk true, drift null, reasons []"]
resultSummary: "Both W1 cases are green on the current bytes: the agent submission still mints a proposal plus a draft, the owner-field patch is still refused by name, and both gate verdicts are ok with no drift."
role: TESTER
scope: [tests/w1/write-mask.mjs]
---

Re-measure the two W1 acceptance cases on the current tree through the case library and report the new run ids, exit codes, covered criteria and recorded surface hashes; fix nothing.
