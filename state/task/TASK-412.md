---
id: TASK-412
kind: task
title: "Fix panel findings: editor overwrite race, missing item body/link-lost, initiatives editable (UX-4)"
status: cancelled
revision: 6
createdAt: 2026-12-16T11:03:56.397Z
updatedAt: 2026-12-16T11:53:46.605Z
acceptance:
  - text: "Fix the two panel bugs from the astra review: (1) editors — chang the plan item editor changes the number before the selected item's text loads; with equal revisions a neighbouring item can be overwritten (plugins/project-state-panel/src/plan.mjs:352-377): clear the form and forbid save until the selected record is loaded; (2) card expects the plan item body text but the projection does not pass it, and a missing 'link lost' message (plugins/project-state/lib/views-data.mjs:185-194, plugins/proj"
    done: false
  - text: "UX-4 finding: when there are no plan items the projection substitutes initiatives and the plan editor accepts the whole list as plan items (plugins/project-state/lib/views-plan-rows.mjs:442-450, plugins/project-state-panel/src/plan.mjs:398-399): do not offer editing an initiative as a plan item; show initiatives under their own name read-only (per UX-PLAN) until a plan item exists"
    done: false
  - text: "tests: DOM-less tests in plugins/project-state-panel/test and plugins/project-state/test covering: editor save refused until loaded / form cleared on selection change; card shows body/link-lost message; no plan items -> initiatives not editable; run the two suites and quote exit codes; keep existing tests passing; chain header lines when check-chain requires; check-file-size only via --write-baseline if needed (report)"
    done: false
  - text: "single complete change, reuse existing code, no new dependency; do NOT touch plugins/analysis, plugins/state-feed, plugins/taskboard, plugins/orchestrator, Makefile, docs/**; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤20 lines: files changed, tests+exit codes, skipped"
    done: false
boardId: task-mxq0vf8e-x6ks0l
chore: true
choreReason: "Astra review WRONG findings on the panel: editor can overwrite a neighbouring plan item before the selected item loads; card lacks the item body and link-lost message; initiatives are offered as editable plan items when no plan items exist. Owner: 'устрани найденные недочеты'."
nonScope: ["no plugins/analysis, state-feed, taskboard, orchestrator, Makefile, docs/** edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-UXFEEDBACK]
role: BACKEND
scope: ["panel plan editor/card/initiative fixes (project-state-panel + project-state)"]
---

Fix the three panel findings from the astra review: editor overwrite race (save forbidden until selected item loads, form cleared on switch), missing item body/link-lost message in the card, and initiatives offered as editable plan items when no plan items exist; DOM-less tests pass. Short report.
