---
id: TASK-423
kind: task
title: "Proof: R-DOC after self-referential surface fix (mxq1yotd-ggz2r-1)"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:35:49.739Z
updatedAt: 2026-12-16T11:41:24.147Z
acceptance:
  - text: "record proofRuns for R-DOC (read current rev first, expect 320), patch {}: case zaregistrirovannye-dokumenty-pishet-tolko-dokumentatsionnyy run mxq1yotd-ggz2r-1 task task-mxmzcpso-llxz27; the case surface no longer includes docs/cases; quote outcome; expect proven 31, unverified 15, ready, errors 0"
    done: false
  - text: "no file edits; no requirement changes; no restart/stop :3080/:3081/:3082; no kit-update; no commit; SHORT ≤8 lines"
    done: false
boardId: task-mxq20jwe-cji0r6
chore: true
choreReason: "R-DOC case self-referential surface fixed (docs/cases removed), re-measured green mxq1yotd-ggz2r-1 + verdict; record the proofRuns."
nonScope: ["no file edits", "no requirement changes", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["record proofRuns for R-DOC (analysis write)"]
---

Record the R-DOC proofRun (case zaregistrirovannye-dokumenty-pishet-tolko-dokumentatsionnyy, run mxq1yotd-ggz2r-1, task task-mxmzcpso-llxz27) via analysis_upsert; quote outcome and counts. Short report.
