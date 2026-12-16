---
id: TASK-317
kind: task
title: "Re-seal analysis record rev 244 after the status repair (ARCHITECT has analysis_upsert)"
status: cancelled
revision: 6
createdAt: 2026-12-15T13:52:35.547Z
updatedAt: 2026-12-15T14:42:20.159Z
acceptance:
  - text: "`analysis_upsert` with `initiative: \"harness-workflow\"`, `expectedRev: 244`, `patch: {}`, `acceptHandEdit: true` returns ok with a new rev; quote the reply"
    done: false
  - text: "afterwards `analysis_read` (meta) shows `status: \"ready\"`, check ok with 0 errors, debt 0, 37 requirements, decisions still include ARCH-PLANEXEC and ARCH-DOCTRUTH"
    done: false
  - text: "report SHORT ≤8 lines: new revision and status; if the tool refuses, quote the exact code and message and change nothing"
    done: false
boardId: task-mxorgqv7-rxzvd0
chore: true
choreReason: "Re-seal the analysis record after a one-field repair (status draft → ready): accept the hand edit via analysis_upsert and recompute the semantic fingerprint so delegations are not refused analysis_stale."
nonScope: ["no semantic edits to the record (patch must be {})", "no source edits", "no restart :3080, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record: acknowledge the hand edit of docs/analysis/harness-workflow.json (status ready)"]
---

Acknowledge the one-field hand repair of docs/analysis/harness-workflow.json: call analysis_upsert with expectedRev 244, patch {}, acceptHandEdit true so the semantic fingerprint is re-sealed and the record keeps status ready with unchanged content. Report the new revision and the meta read.
