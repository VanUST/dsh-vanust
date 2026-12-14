---
id: TASK-117
kind: task
title: "Registry: drop the deleted addendum, point at the plan"
status: done
revision: 5
createdAt: 2026-12-14T08:03:51.037Z
updatedAt: 2026-12-14T08:05:16.510Z
boardId: task-mxmzkjvk-uig43x
chore: true
choreReason: "The plan merge deleted OWNER-ADDENDUM.md, but the document registry still lists it, so the documentation check now reports a missing document and the registry no longer describes the tree."
nonScope: ["No other registry row", "No code"]
owner:
  kind: agent
  label: DOCS
  sessionId: 302925ad-1ac2-4f79-b59a-95e610ac7b26
preset: docs
resultEvidence: ["check-documentation: before the change a FAIL row said the registry names a missing document; after it, documentation ok, exit 0", "check-glossary exit 0; the registry holds eight live rows and none names a deleted file", "the guide's navigation names PLAN.md as the plan of record and no longer calls it a registered document"]
resultSummary: "The registry matches the tree again: the row for the deleted addendum is gone, the guide points at the single plan, and both documentation checks exit 0."
role: DOCS
scope: [docs/INDEX.md]
sessions:
  - sessionId: 302925ad-1ac2-4f79-b59a-95e610ac7b26
    label: DOCS
    role: DOCS
    status: sleeping
    createdAt: 2026-12-10T15:24:40.903Z
---

Bring the document registry back in line with the tree after the plan merge: drop the row for the deleted addendum, point the guide at the single plan, and leave the documentation check green.
