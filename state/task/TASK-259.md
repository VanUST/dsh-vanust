---
id: TASK-259
kind: task
title: "R-LEAN group 2: rewrite 7 panel tests from source-text scans to behaviour"
status: cancelled
revision: 5
createdAt: 2026-12-14T16:22:12.127Z
updatedAt: 2026-12-14T16:31:20.931Z
acceptance:
  - text: "the seven panel test files no longer scan product source/bundle text with regexes; each rewritten assertion exercises the real behaviour on the mounted bundle (DOM/state via the test bridge or the panel's public store/view functions) or imports the owner's exported constant; no assertion is weakened (each failure it caught before must still be caught)"
    done: false
  - text: "each rewritten test's `node --test` exits 0; `node --test plugins/project-state-panel/test/*.test.mjs` all pass; each file stays within its frozen baseline line count; `check-file-size` exit 0; report SHORT: ≤15 lines with what remains from the 19-file list"
    done: false
boardId: task-mxnhcyu7-qyebwx
nonScope: ["no edits to orchestrator/role-model/test-cases tests (group 1 in progress), designmap, tests/b5-b7", "no product edits unless a real defect", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: f7c8fdbe-e935-405e-a4a0-146fcd83a725
preset: backend
reqIds: [R-CHECK]
role: BACKEND
scope: [plugins/project-state-panel/test/debt-count.test.mjs, plugins/project-state-panel/test/docs-mode.test.mjs, plugins/project-state-panel/test/map-space.test.mjs, plugins/project-state-panel/test/requirement-inline-save.test.mjs, plugins/project-state-panel/test/requirement-record.test.mjs, plugins/project-state-panel/test/status-chip-theme.test.mjs, plugins/project-state-panel/test/status-display.test.mjs]
sessions:
  - sessionId: f7c8fdbe-e935-405e-a4a0-146fcd83a725
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T16:21:52.563Z
---

R-LEAN debt, panel group: rewrite the seven panel tests that scan product/bundle source text with regexes into behaviour assertions (mount the real bundle and drive it, or import an owner-exported constant) without weakening what each check catches. Files and lines: plugins/project-state-panel/test/debt-count.test.mjs:46-67, docs-mode.test.mjs:66-68, map-space.test.mjs:30-53, requirement-inline-save.test.mjs:128-135, requirement-record.test.mjs:167-219, status-chip-theme.test.mjs:30-48, status-display.test.mjs:59-106. Keep the frozen file-size baseline; prove each test and the panel suite pass; quote commands with exit codes. Short report.
