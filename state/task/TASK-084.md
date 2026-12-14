---
id: TASK-084
kind: task
title: "Change order §4: a proven requirement is not deleted silently"
status: done
revision: 6
createdAt: 2026-12-11T11:37:37.532Z
updatedAt: 2026-12-11T11:42:51.535Z
boardId: task-mxiwvsbz-1pijxl
chore: true
choreReason: "CHANGE ORDER 1 §4: the hard delete must align with removeInitiative, which refuses a record that carries evidence — the new requirement delete currently deletes a proven requirement's row and only reports its cases."
nonScope: ["No change to the initiative delete", "No UI, no docs"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["probe on a copy of the live record through createService: R-AUTH and R-WRITE refused with requirement_has_evidence naming the requirement and pointing at initiative_has_evidence; the copy is byte-identical to the live record after both refusals", "R-CONTROL without evidence deletes: rev 23 → 24, its row and trace row gone, the tombstone written", "the initiative delete keeps its own refusal (initiative_has_evidence, currentRev 23); node --test plugins/analysis/test/*.test.mjs → 71 pass, exit 0", "one predicate carriesEvidence now serves both deletes (store.mjs:2977)"]
resultSummary: "The requirement delete now honours the same evidence protection as the initiative delete through one shared predicate: a proven requirement is refused by name and kept, one without evidence still deletes with its tombstone, and nothing is written on a refusal."
role: BACKEND
scope: [plugins/analysis/store.mjs]
---

Align the requirement delete with the protection the initiative delete already has: a requirement whose trace carries evidence is refused by name and kept; a requirement without evidence deletes as today.
