---
id: TASK-221
kind: task
title: "UX-1: panel opens and takes a requirement (crash paths, one draft form)"
status: cancelled
revision: 5
createdAt: 2026-12-14T13:31:57.827Z
updatedAt: 2026-12-14T13:49:01.316Z
acceptance:
  - text: "`node plugins/project-state-panel/bench/first-paint.mjs` exits 0 without any browser-side patch; the `props is not defined` and `setViewsNote is not defined` crash paths are fixed at their source, and the unreadable-summary case still shows a warning, one plain explanation and a «Повторить» button"
    done: false
  - text: "one «Add requirement» form exists: the draft command sends `capability` and `acceptance` (and the basis), the separate «New requirement» form is merged, and a refused save keeps the entered text and shows the refusal reason"
    done: false
  - text: "the panel client is rebuilt from source with build-client.mjs, the panel suite passes (66/66 or more), the panel is repacked, check-portability exits 0 and check-file-size exits 0; quote commands with exit codes"
    done: false
  - text: "no other screen changed in this slot; no restart :3080; commit nothing; report SHORT: ≤15 lines"
    done: false
boardId: task-mxnbacjb-37shuk
nonScope: ["UX stages 2-5 (numbers, first screen layout/theme/a11y, plan edits, load) — later slots", "no other plugin", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: d1d331d9-7f5d-41ef-93d3-108ef4b38433
preset: backend
reqIds: [R-UX]
role: BACKEND
scope: [plugins/project-state-panel/src/, plugins/project-state-panel/bench/, plugins/project-state-panel/package.json]
sessions:
  - sessionId: d1d331d9-7f5d-41ef-93d3-108ef4b38433
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T13:31:50.704Z
---

UX-1 (UX-PLAN.md stage 1, requirement R-UX): make the state panel open and take a requirement. Fix at the source the two crash paths — the page passes props but `src/page/page-state.mjs:7-11` does not extract them, and `page-state.mjs:117-132` calls `setViewsNote` declared in `page/page-status-actions.mjs:16` out of scope (show one plain explanation and a «Повторить» button; keep the existing unreadable-summary warning and re-read path) — then give the panel one «Add requirement» form whose draft command sends `capability` and `acceptance` with the basis (the analysis service refuses without both; merge the separate «New requirement» form), and a refusal keeps the entered text with its reason. Rebuild the client with build-client.mjs (never hand-edit client.js), run `node plugins/project-state-panel/bench/first-paint.mjs` (was exit 1; expect 0 with no browser-side patch) and the panel suite, repack the panel, and prove check-portability and check-file-size exit 0. Short report.
