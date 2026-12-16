---
id: TASK-204
kind: task
title: "Extraction S13: session/analyse-corpus.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:36:36.158Z
updatedAt: 2026-12-14T12:45:09.436Z
acceptance:
  - text: "`scripts/session/analyse-corpus.mjs` (663) and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the script's output (e.g. --help and one real run with its JSON) is identical before/after; tests touching it pass; `check-portability` exits 0"
    done: false
  - text: "moved bodies verbatim; new modules are shipped (covered by portability); no module imports the entry back; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn9b45t-b21ht0
nonScope: ["other scripts, proofs, tests", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 882ca480-bbd7-473f-bf55-5de2478ff794
preset: backend
reqIds: [R-NAV4]
role: BACKEND
scope: [scripts/session/analyse-corpus.mjs, scripts/lib/session/]
sessions:
  - sessionId: 882ca480-bbd7-473f-bf55-5de2478ff794
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:36:28.837Z
---

Second extraction pass, slot (m): split `scripts/session/analyse-corpus.mjs` (663 lines) into modules of at most 500 lines each under `scripts/lib/session/`, bodies verbatim, the entry keeping the CLI and importing them and no module importing the entry back. Prove its output is identical before and after, the touched tests pass, and `check-portability` exits 0. Short report.
