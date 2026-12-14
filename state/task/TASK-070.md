---
id: TASK-070
kind: task
title: "W8-T2b: the case library's door for orphaned cases"
status: done
revision: 5
createdAt: 2026-12-11T10:19:19.883Z
updatedAt: 2026-12-11T10:23:25.527Z
boardId: task-mxiu2kf0-at42aq
chore: true
choreReason: "The requirement delete reports orphaned cases with marked:false because the case library exposes only tools, not a service method the analysis record could call."
nonScope: ["No change to the case record format, no deletion of a case record", "No analysis change beyond passing the adapter"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 3f82859a-e3de-4ab7-8c45-4a9eb3cfaaf4
preset: backend
resultEvidence: ["direct door probe: orphanCase → ok, status deprecated, revision 2, history {editedBy human, action deprecated, reason}; a second call returns alreadyMarked true; a call without a reason returns REASON_REQUIRED", "panel command on a copy of the live record: answer carries orphanedCases with marked true, the case on disk is deprecated with the owner's reason, the record is at rev 24 with 15 requirements and R-AUTH gone", "node --test plugins/analysis/test/*.test.mjs → 71 pass; node --test plugins/test-cases/test/*.test.mjs → 98 pass, 1 known red from missing state rows in the dirty tree"]
resultSummary: "The case library now has a service door for orphaned cases: deprecating one writes only docs/cases through its own store, with a reason and a history entry, and the requirement delete reports those cases as marked."
role: BACKEND
scope: [plugins/test-cases/test-cases.mjs]
sessions:
  - sessionId: 3f82859a-e3de-4ab7-8c45-4a9eb3cfaaf4
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-10T14:57:02.859Z
---

Give the case library a service door for orphaned cases: a method that deprecates the cases a deleted requirement leaves behind, with a reason and an event, written only through its own store; then let the analysis delete report them as marked.
