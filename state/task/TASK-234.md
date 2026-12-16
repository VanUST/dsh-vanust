---
id: TASK-234
kind: task
title: "UX-5: load measurements (one read per record, documents on open, scale check)"
status: done
revision: 6
createdAt: 2026-12-14T14:18:11.222Z
updatedAt: 2026-12-15T11:12:09.855Z
acceptance:
  - text: "each analysis record is read once per panel opening and document bodies are fetched only when the owner opens a document; a repeated open shows whether the read count dropped — measured with the existing bench (plugins/project-state-panel/bench/) or a driver beside it, numbers quoted before/after"
    done: false
  - text: "a check on scale (50 requirements, 41 initiatives, realistic cases) measures the first screen and the repeated open (time and read count) and states the result; no unbounded request loop; visible behaviour unchanged from UX-1..UX-4"
    done: false
  - text: "client rebuilt from source, panel suite passes, check-portability 25/25 after repacking, check-file-size exit 0; the release check on the installed build stays named as the owner's install+restart step (do not restart :3080); quote commands with exit codes; report SHORT: ≤15 lines"
    done: false
boardId: task-mxncxroz-32zw6s
nonScope: ["no install/restart (owner's step)", "no other plugin", "no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-UX]
role: BACKEND
scope: [plugins/project-state-panel/, plugins/project-state-panel/package.json]
---

UX-5 (UX-PLAN.md stage 5, R-UX): load and release checks. Measure and, where needed, cache: one analysis read per record per panel opening; document bodies fetched only when a document is opened; a scale check on 50 requirements and 41 initiatives with realistic cases measuring the first screen and the repeated open (time and number of reads); a regression must not appear. Use the existing bench or a driver beside it; state the release-check list to run on the installed build (the owner installs and restarts; do not restart :3080). Rebuild the client, run the panel suite, repack and prove check-portability and check-file-size exit 0. Short report.
