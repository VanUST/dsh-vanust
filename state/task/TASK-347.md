---
id: TASK-347
kind: task
title: "Old leftover 3.3: record wall-clock duration in session analysis + re-measure baseline"
status: cancelled
revision: 6
createdAt: 2026-12-15T15:24:26.110Z
updatedAt: 2026-12-16T10:59:50.213Z
acceptance:
  - text: "the session analysis report records work duration per session (startedAt/finishedAt or durationMs from the session's own timestamps, plus total) and prints it beside tool calls / context share in the same report/JSON; `node scripts/session-analysis.mjs` (or the actual report script name read from the tree) on the fixture shows the new fields; a before/after sample line is quoted"
    done: false
  - text: "measurement 3.3 step becomes measurable with the new field: the check script and baseline record the duration (re-measured on a fixture or the available corpus) and the report says whether it is comparable to the 1.4 baseline; if the baseline cannot be compared, it says so with the reason rather than inventing numbers"
    done: false
  - text: "tests: `node --test scripts/...` section tests / tests/cases/* relevant pass; `node scripts/check-file-size.mjs` exit 0; `node scripts/check-portability.mjs` 25/25 exit 0 (if script files changed only, portability unaffected — quote it); `scripts/chain...` untouched; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; report SHORT ≤20 lines"
    done: false
boardId: task-mxouq45t-58a0cn
nonScope: ["no edits in plugins/ or scripts/check-chain.mjs / scripts/chain-proof.mjs", "no new state field or dependency", "no restart/stop of :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 8f0acdb5-c48f-48e6-8d24-095c3b848ed5
preset: backend
reqIds: [R-DURATION]
role: BACKEND
scope: [scripts/session/, scripts/lib/session/, scripts/check-batching-baseline.mjs, tests/]
sessions:
  - sessionId: 8f0acdb5-c48f-48e6-8d24-095c3b848ed5
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-15T15:23:46.370Z
---

Do the old programme's 3.3 leftover (R-DURATION): make the session analysis record the wall-clock work duration from real session event timestamps and print it beside calls/context share; re-measure the 3.3 baseline with duration and state comparability to the 1.4 baseline honestly. Tests and checks as usual; quote commands and exit codes. Short report.
