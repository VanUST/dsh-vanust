---
id: TASK-075
kind: task
title: "Case library: no fake owner review, and the summary contract named"
status: done
revision: 6
createdAt: 2026-12-11T10:50:24.379Z
updatedAt: 2026-12-11T10:57:06.525Z
boardId: task-mxiv75ji-n1mfy8
chore: true
choreReason: "The owner's review of the case library: case_record accepted realismReviewedBy human although the owner never reviewed the scenario, and the CASE_SUMMARY contract that a driver must emit is not named where the tester reads."
nonScope: ["No change to the run contract, the gate or the evidence rules", "No case records edited"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["probe on a temp tree: realismReviewedBy human from a tool call refused with REALISM_SIGNOFF_HUMAN_CLAIM naming the field, the ban and the presets accepted; free text refused with REALISM_SIGNOFF_NOT_A_PRESET; the author's own preset refused with REALISM_SIGNOFF_SELF; a reviewer preset is accepted and stored normalised; the owner's panel path still accepts human", "CASE_SUMMARY is now named in both case_record and case_run descriptions with its four keys plus notes, and in the tester's generated guidance", "make test ONLY=plugins/test-cases → 16/16 passed, exit 0; check-prompt-budget → 4605 B of 4800, exit 0", "existing records: six cases, realismReviewedBy orchestrator in all, zero human; none rewritten"]
resultSummary: "The two review defects are closed: a tool call can no longer assert a human review of a scenario (the refusal names the field and the presets allowed, and the owner's panel path still works), and the CASE_SUMMARY contract a driver must emit is named where the tester reads it before the first run."
role: BACKEND
scope: [plugins/test-cases/test-cases.mjs]
---

Close the two defects the owner's review found: a tool call can no longer assert a human review of a scenario (only a preset other than the author's may be named, and anything else is refused by field), and the CASE_SUMMARY contract a driver must emit is named in the text the tester reads before running.
