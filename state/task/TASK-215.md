---
id: TASK-215
kind: task
title: "Ceiling gate: scripts/check-file-size.mjs wired into make verify"
status: cancelled
revision: 5
createdAt: 2026-12-14T13:23:53.347Z
updatedAt: 2026-12-14T13:33:19.741Z
acceptance:
  - text: "a check script (`scripts/check-file-size.mjs`) fails (exit 1) naming file, line count and the 500-line ceiling for any tracked source file over 500 lines among `plugins/**/` sources (generated build outputs excluded by an explicit list), `scripts/**`, `tests/**`; `node scripts/check-file-size.mjs` exits 0 on the current tree (after S17 lands the last split) and names the count it measured"
    done: false
  - text: "the check runs from `make verify` as one more step; it does not scan untracked scratch (`.tmp/`) or the vendored third-party bundle under `.agents/skills/impeccable/` (excluded with a comment naming why)"
    done: false
  - text: "`check-portability` exits 0 and `check-documentation` exits 0; no product source changed; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxnazx1y-3apx1s
nonScope: ["no source extraction beyond the check itself", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: aaaf47aa-6bc9-4fa1-8645-c8122a713f7d
preset: backend
reqIds: [R-NAV4]
role: BACKEND
scope: [scripts/check-file-size.mjs, Makefile]
sessions:
  - sessionId: aaaf47aa-6bc9-4fa1-8645-c8122a713f7d
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T13:23:44.287Z
---

Add the ceiling gate the owner asked for (R-NAV3/R-NAV4 AC-2): a new script `scripts/check-file-size.mjs` that lists tracked source files the kit ships — `plugins/**` sources, `scripts/**`, `tests/**`, with generated build outputs (`client.js` bundles, `designmap/dist/index.mjs`) and the vendored third-party bundle excluded by an explicit named list and comment — and exits 1 naming file, measured line count and the 500 ceiling when any file is over 500 lines; wire it into the `verify` target of the Makefile. Run it on the current tree (S17 is splitting the last file `plugins/project-state/test/views.test.mjs` 621 concurrently; if it is still over, quote it rather than editing it), and prove `check-portability` and `check-documentation` exit 0. Short report.
