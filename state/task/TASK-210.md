---
id: TASK-210
kind: task
title: "Extraction S16: code-search-benchmark and state-feed test to 500 lines per file"
status: cancelled
revision: 19
createdAt: 2026-12-14T12:44:17.643Z
updatedAt: 2026-12-15T11:02:39.674Z
acceptance:
  - text: "`scripts/session/code-search-benchmark.mjs` (501) and `plugins/state-feed/test/feed.test.mjs` (659) and each new module are ≤500 lines; before/after counts and module names quoted"
    done: false
  - text: "the benchmark still runs with the same output/exit; the state-feed test suite still passes with the same number of tests (26/26) and every assertion kept"
    done: false
  - text: "`check-portability` exits 0; moved bodies verbatim; test helper modules are covered by the plugin's `files` where needed; no module imports an entry back; quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxn9kzap-29tv3h
nonScope: ["other files, plugins", "no behaviour change, no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 62bd0a08-8482-4ce9-a072-6e1a1ec8e29b
preset: backend
reqIds: [R-NAV4]
role: BACKEND
scope: [scripts/session/code-search-benchmark.mjs, scripts/lib/session-code-search/, plugins/state-feed/test/]
sessions:
  - sessionId: 62bd0a08-8482-4ce9-a072-6e1a1ec8e29b
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T12:44:09.102Z
---

Second extraction pass, slot (p): split `scripts/session/code-search-benchmark.mjs` (501 lines) and `plugins/state-feed/test/feed.test.mjs` (659 lines) into modules of at most 500 lines each (benchmark helper modules under `scripts/lib/session-code-search/`, test helper modules beside the test), bodies verbatim, entries importing them and no module importing an entry back. Prove the benchmark output/exit and the state-feed suite (26/26, every assertion kept) are unchanged and `check-portability` exits 0. Short report.
