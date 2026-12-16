---
id: TASK-198
kind: task
title: "Extraction S8: kit-update.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T12:25:50.881Z
updatedAt: 2026-12-14T12:36:22.424Z
acceptance:
  - text: "`scripts/kit-update.mjs` and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the kit-update tests and proof scripts pass (name them with exit codes) and no behaviour, refusal text or CLI flag changes"
    done: false
  - text: "moved bodies verbatim; new modules are shipped (listed where the scripts are packaged/checked, e.g. portability paths) and the script still runs from its own path; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxn8xaey-zvyfik
nonScope: ["other scripts, plugins, tests", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: f10ab88f-2a70-4de6-922a-d30ceaf1bd9a
preset: backend
reqIds: [R-NAV3]
role: BACKEND
scope: [scripts/kit-update.mjs, scripts/lib/kit-update/]
sessions:
  - sessionId: f10ab88f-2a70-4de6-922a-d30ceaf1bd9a
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:25:43.740Z
---

Second extraction pass, slot (h): split `scripts/kit-update.mjs` (1 968 lines) into modules of at most 500 lines each under `scripts/lib/kit-update/`, bodies verbatim, the entry keeping the CLI and importing them and no module importing the entry back. Behaviour stays identical — the guard that refuses `--apply` while the server runs stays, CLI flags and exit codes stay. Run the kit-update tests and prove the script still runs from its path and the portability checks still pass. Short report.
