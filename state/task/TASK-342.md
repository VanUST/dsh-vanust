---
id: TASK-342
kind: task
title: "R-AUTORESUME fix: one readiness listener (auto-resume joins the feed's onReady)"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:09:19.357Z
updatedAt: 2026-12-15T15:21:51.419Z
acceptance:
  - text: "the invariant stays: exactly ONE appReady/readiness listener is registered by the state-feed plugin (the test tests/b2/drift.test.mjs:119 keeps its assertion, not weakened); auto-resume's scan runs from that same readiness path (e.g. the single onReady fires both the start event and the auto-resume scan, or auto-resume exports `scan` that the existing callback invokes) — no second `onReady` registration anywhere in plugins/state-feed"
    done: false
  - text: "`node --test plugins/state-feed/test/*.test.mjs` passes (count), `node --test tests/b2/drift.test.mjs` passes; `node scripts/check-file-size.mjs` exit 0; repack state-feed (new version quoted); NEVER touch :3080/:3081/:3082; no kit-update; no commit; quote commands and exit codes; report SHORT ≤15 lines"
    done: false
boardId: task-mxou7cbp-v6tptr
nonScope: ["no edits outside plugins/state-feed/", "no change to tests/b2/drift.test.mjs assertion", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-AUTORESUME]
role: BACKEND
scope: [plugins/state-feed/]
---

Fix the boundary failure (R-AUTORESUME): auto-resume registered a second appReady/readiness listener in state-feed, breaking the 'exactly one readiness listener' invariant (tests/b2/drift.test.mjs:119, 2 !== 1). Keep ONE readiness registration serving both the start event and the auto-resume scan, keep the test intact, run state-feed tests + drift test, repack state-feed, quote commands and exit codes. Short report.
