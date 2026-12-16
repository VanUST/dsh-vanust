---
id: TASK-214
kind: task
title: "Extraction S17: project-state views.test.mjs to 500 lines per file"
status: cancelled
revision: 5
createdAt: 2026-12-14T13:23:24.448Z
updatedAt: 2026-12-14T13:26:03.016Z
acceptance:
  - text: "`plugins/project-state/test/views.test.mjs` (621) and each new test helper are ≤500 lines; before/after counts and names quoted"
    done: false
  - text: "the project-state suite passes with the same number of tests and every assertion kept (82/82 expected for plugins/project-state/test/*.test.mjs); moved bodies verbatim; no helper imports back from the test"
    done: false
  - text: "`check-portability` exits 0; quote commands with exit codes; report SHORT: ≤10 lines"
    done: false
boardId: task-mxnazdcz-al11pt
nonScope: ["other files, plugins", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 9f56fd70-4b18-4177-9434-19bdd780c7ad
preset: backend
reqIds: [R-NAV4]
role: BACKEND
scope: [plugins/project-state/test/views.test.mjs, plugins/project-state/test/]
sessions:
  - sessionId: 9f56fd70-4b18-4177-9434-19bdd780c7ad
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:45:32.371Z
---

Second extraction pass, the last file: split `plugins/project-state/test/views.test.mjs` (621 lines) by moving helper code verbatim into a helper file beside it so the test file is ≤500 lines, keeping every assertion and the same test count. Run the project-state suite (82/82 expected) and prove `check-portability` exits 0. Short report.
