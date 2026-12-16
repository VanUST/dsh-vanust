---
id: TASK-143
kind: task
title: "Split plan: every source file over 500 lines, its seam and order (W-1/W-2)"
status: done
revision: 6
createdAt: 2026-12-14T09:59:24.118Z
updatedAt: 2026-12-14T10:21:37.232Z
acceptance:
  - text: "every source file over 500 lines is listed with its exact line count, its top-level exports and the modules that import it"
    done: false
  - text: "for each monolith: the seam proposed for splitting, the order of extraction, and the invariant that must survive the split"
    done: false
  - text: "the number of new files and the expected net line delta are estimated"
    done: false
  - text: "what cannot be split without a contract change is named, with the reason"
    done: false
boardId: task-mxn3p2te-qtr4qh
nonScope: ["no edits, no code, no delegation", "no decision about the product wave order (that is ADDITION 9's W-3)"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [R-SPLIT]
role: ARCHITECT
scope: ["the split plan for every source file over 500 lines: read-only measurement and seams"]
---

Answer one question from measurement, not from memory: which source files in this kit exceed 500 lines, and where does each one split without inventing structure? For every such file give the exact line count, its top-level exports, who imports it, the seam that already exists inside it (a section boundary, a data owner, a call family), the order in which its parts move out, and the invariant that must survive the move. Say which files must not be split at all (generated bundles, dist, data). Estimate the number of new files and the net line delta. This is the input for the extraction wave — no edits.
