---
id: TASK-199
kind: task
title: "Extraction S9: provision-tools.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:28:50.488Z
updatedAt: 2026-12-14T12:36:22.494Z
acceptance:
  - text: "`scripts/provision-tools.mjs` and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the provision-tools tests/proofs pass (name them with exit codes) and no behaviour, refusal text or CLI flag changes"
    done: false
  - text: "moved bodies verbatim; new modules are shipped (listed where the scripts are packaged/checked, e.g. the portability paths); no module imports the entry back; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxn914xz-5uhc98
nonScope: ["other scripts, plugins, tests", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 199b41da-b427-4357-97a0-ed87974e56d4
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [scripts/provision-tools.mjs, scripts/lib/provision-tools/]
sessions:
  - sessionId: 199b41da-b427-4357-97a0-ed87974e56d4
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:28:43.371Z
---

Second extraction pass, slot (i): split `scripts/provision-tools.mjs` (1 676 lines) into modules of at most 500 lines each under `scripts/lib/provision-tools/`, bodies verbatim, the entry keeping the CLI and importing them and no module importing the entry back. Behaviour stays identical — CLI flags and exit codes stay. Run its tests/proofs and prove the script still runs from its path and the portability checks still pass. Short report.
