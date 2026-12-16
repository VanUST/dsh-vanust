---
id: TASK-202
kind: task
title: "Extraction S11: usage analytics scripts to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:34:00.553Z
updatedAt: 2026-12-14T12:36:22.683Z
acceptance:
  - text: "`scripts/usage/analytics.mjs` (917) and `scripts/usage-analytics.mjs` (573) and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "their tests/proofs pass (name them with exit codes) and no behaviour, CLI flag or exit code changes"
    done: false
  - text: "moved bodies verbatim; new modules are shipped (covered by portability); no module imports an entry back; `check-portability` exits 0; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn97pwa-kj24mz
nonScope: ["other scripts, plugins, tests", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: e4e0429e-4b97-49a8-8c7f-7720f9393769
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [scripts/usage/analytics.mjs, scripts/usage-analytics.mjs, scripts/lib/usage/]
sessions:
  - sessionId: e4e0429e-4b97-49a8-8c7f-7720f9393769
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:30:25.086Z
---

Second extraction pass, slot (k): split `scripts/usage/analytics.mjs` (917 lines) and `scripts/usage-analytics.mjs` (573 lines) into modules of at most 500 lines each under `scripts/lib/`, bodies verbatim, the entries keeping the CLI and importing them and no module importing an entry back. Behaviour stays identical — flags and exit codes stay. Run their tests and prove `check-portability` exits 0. Short report.
