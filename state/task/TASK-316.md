---
id: TASK-316
kind: task
title: "Re-seal analysis record rev 244 after the status repair (acceptHandEdit, empty patch)"
status: cancelled
revision: 5
createdAt: 2026-12-15T13:51:59.964Z
updatedAt: 2026-12-15T13:54:41.141Z
acceptance:
  - text: "`analysis_upsert` called with `initiative: \"harness-workflow\"`, `expectedRev: 244`, `patch: {}`, `acceptHandEdit: true` (no other field) returns ok and a new revision; quote the reply"
    done: false
  - text: "afterwards `analysis_read` (selector meta) shows `status: \"ready\"` and check ok with 0 errors, debt 0; requirements count unchanged (37), decisions unchanged (include ARCH-PLANEXEC and ARCH-DOCTRUTH)"
    done: false
  - text: "report SHORT: ≤8 lines with the revision and status"
    done: false
boardId: task-mxorfz7d-y1zdgb
chore: true
choreReason: "Re-seal the analysis record after a one-field repair (status draft → ready): the owner's approved document commit had left the record draft under the old code; the ready flag is restored and the hand edit acknowledged via acceptHandEdit."
nonScope: ["no semantic edits to the record (patch must be {})", "no source edits", "no restart of :3080, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: ["record: acknowledge the hand edit of docs/analysis/harness-workflow.json (status ready)"]
---

Acknowledge the one-field hand repair of docs/analysis/harness-workflow.json: call analysis_upsert with expectedRev 244, patch {}, acceptHandEdit true so the semantic fingerprint is re-sealed and the record keeps status ready with unchanged content. Report the new revision and the meta read.
