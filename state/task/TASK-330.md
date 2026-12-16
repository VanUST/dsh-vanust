---
id: TASK-330
kind: task
title: "R-AUTORESUME: state-feed wakes the root session about interrupted tasks after a reload"
status: cancelled
revision: 6
createdAt: 2026-12-15T14:28:59.053Z
updatedAt: 2026-12-15T14:51:30.260Z
acceptance:
  - text: "on harness start/reload the state-feed plugin detects, once per boot, every chat that has unclosed tasks whose linked child sessions are not running (no returned completion message after the restart) and delivers ONE followup notice to that chat's root session – the owner no longer needs to send a message first; the notice names the task ids/titles and says to continue them"
    done: false
  - text: "no notice when there is nothing waiting (no open task, or all children running), no duplicate notice on a second trigger in the same boot, and closed tasks are ignored; if the root session is busy, steer instead of followup so the notice still lands"
    done: false
  - text: "delivery reuses the existing root-notification path in plugins/state-feed (see lib/child-stopped.mjs and index.mjs: subagents.rootOf/names, followup vs steer); tests in plugins/state-feed/test/ cover: open task with dead child → one notice to root; running child → none; second call → none; closed task → none; `node --test plugins/state-feed/test/*.test.mjs` passes; `node scripts/check-file-size.mjs` exit 0; repack state-feed; NEVER touch :3080/:3081/:3082; quote commands and exit codes; report S"
    done: false
boardId: task-mxosnjsf-gmp0rs
nonScope: ["no changes outside plugins/state-feed/", "no auto-attach logic in state-feed", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 184cdabf-b14d-4ecb-a279-7543ca67e589
preset: backend
reqIds: [R-AUTORESUME]
role: BACKEND
scope: [plugins/state-feed/]
sessions:
  - sessionId: 184cdabf-b14d-4ecb-a279-7543ca67e589
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T14:25:47.178Z
---

Implement auto-resume after a harness reload (R-AUTORESUME): on plugin start the state-feed detects, once per boot, chats that have unclosed tasks whose child sessions are not running and sends each chat's root session ONE followup notice naming those tasks, so the orchestrator wakes up and continues without the owner's poke. Reuse the existing root-notification mechanics (lib/child-stopped.mjs); add tests; keep files ≤500; repack state-feed; quote commands and exit codes. Short report.
