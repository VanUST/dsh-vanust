---
id: TASK-029
kind: task
title: "E-W1b: analysis_schema and grouped findings"
status: done
revision: 6
createdAt: 2026-12-11T08:44:11.610Z
updatedAt: 2026-12-11T08:47:27.937Z
boardId: task-mxiqotgl-eojf9x
chore: true
choreReason: "OWNER-ADDENDUM E-W1 second half: an agent should learn the shape of any write in one call instead of reading the validator, and a malformed patch must answer with every finding at once."
nonScope: ["No store.mjs edit (if a shared constant is missing, import what exists or derive it; report design_problem rather than editing the second file)", "No change to the refusal codes' text", "No docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["fresh node process, apply() through a fake ctx: analysis_schema ok true, shape.record 26 keys, ownerOnly.record 16 with their refusal codes, ownerOnly.requirement 5, source kinds owner/message/document/proposal, sampleMatchesValidator true", "ten-field malformed requirement patch → invalid_record with 10 named findings in one response (requirements[0].bad1…bad10)", "node --test plugins/analysis/test/*.test.mjs → 71 pass, 0 fail, EXIT 0"]
resultSummary: "analysis_schema returns the record's shape, enums, source kinds, owner-only fields with their refusal codes and a worked example, all derived from the same validator the writes use (the example is re-validated on every call); a ten-field malformed requirement patch answers with ten named findings in one response."
role: BACKEND
scope: [plugins/analysis/analysis.mjs]
---

Add the analysis_schema tool: one read-only call returns the Analysis Record's shape (top level, requirement, source kinds, trace, decisions), the owner-only fields with the refusal each produces, and a worked example, all derived from the validator the writes already use. Make the patch validator answer with every finding in one response. Prove both: the schema matches the validator on a copy, and a ten-field malformed patch returns ten named findings.
