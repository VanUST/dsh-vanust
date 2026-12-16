---
id: TASK-001
kind: task
title: "Проверка задачи владельца"
status: active
revision: 9
createdAt: 2026-12-15T10:47:26.045Z
updatedAt: 2026-12-15T10:57:48.386Z
acceptance:
  - text: "a child session stopped by hand (the owner interrupts a subagent from the UI/harness) produces a delivered notice to the root session that delegated it — the root learns which task/child stopped and that it was interrupted, without the root polling the board; name the event the harness emits for a manually interrupted child and the call path that delivers the notice"
    done: false
  - text: "the delivery works while the root is idle (no running step) — say which mechanism wakes it (message/event/inject) and prove the unit with a probe; the same path also covers an error/timeout end"
    done: false
  - text: "if the harness exposes no event or no way to wake an idle root for a manual interrupt, say so with file:line from the harness checkout and name the smallest alternative (e.g. the taskboard write + state-feed delta on the root's next step) and what stays lost; do not fake a notice"
    done: false
  - text: "tests added for the notice path; affected suites and `check-file-size` exit 0; `check-portability` exit 0 after repacking; quote commands and exit codes; report SHORT: ≤15 lines"
    done: false
boardId: task-mxokpnqi-flvua3
nonScope: ["no edits in plugins/taskboard/, plugins/orchestrator/, plugins/project-state-panel/", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 4e72dd30-877c-4d16-96f5-1cfcdc80da72
preset: backend
reqIds: [R-LIFECYCLE]
role: BACKEND
scope: [plugins/state-feed/]
sessions:
  - sessionId: 4e72dd30-877c-4d16-96f5-1cfcdc80da72
    label: BACKEND
    role: BACKEND
    status: active
    createdAt: 2026-12-15T10:43:28.197Z
---

Fix the second half of R-LIFECYCLE: when the owner stops a subagent by hand (interrupt from the UI), the root session that delegated it must receive a notice about the state change. Investigate the harness event on a manual interrupt (subagent/end payload, parent/root identity, stop reason) and the delivery path to an idle root session; wire the smallest delivery in plugins/state-feed/, cover an error/timeout end too, add tests, quote commands and exit codes. If the harness exposes no wake path for an idle root, say so with file:line and name the limit honestly. Short report.
