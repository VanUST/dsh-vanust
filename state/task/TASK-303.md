---
id: TASK-303
kind: task
title: "R-INTAKE: panel sends expectedRev from the preview revision"
status: cancelled
revision: 9
createdAt: 2026-12-15T12:51:58.606Z
updatedAt: 2026-12-15T14:07:13.871Z
acceptance:
  - text: "the panel's document-intake commit and decision confirmation send `expectedRev` = the revision returned by the preview they came from; the flow works end to end against the updated analysis service (analysis 0.1.80): preview → confirm at same rev succeeds; when the record moved, the panel re-shows the changes and asks to confirm again (no silent save)"
    done: false
  - text: "if the panel has no stored revision (older preview/response), it refuses to confirm and shows a short message instead of sending a commit without `expectedRev`"
    done: false
  - text: "panel tests (67+) and any intake test updated/pass; `node plugins/project-state-panel/build-client.mjs`, `node scripts/pack-plugin.mjs --dir plugins/project-state-panel`, `node scripts/check-file-size.mjs`, `node scripts/check-portability.mjs` (25/25) exit 0; report SHORT: ≤15 lines naming the changed panel files"
    done: false
boardId: task-mxoparku-wn3uil
nonScope: ["no analysis service edits", "no new screens", "no restart :3080, no commit"]
owner:
  kind: agent
  label: UX/UI
preset: ux
reqIds: [R-INTAKE]
role: UX/UI
scope: [plugins/project-state-panel/]
---

Wire the preview revision into the panel's confirmation requests (R-INTAKE): the document-intake commit and the decision confirmation send `expectedRev` equal to the revision returned by the preview; a moved revision makes the panel re-show changes and ask to confirm again; when no revision is stored the panel refuses to confirm with a short message. Update tests, rebuild client, repack panel, run gates. Short report.
