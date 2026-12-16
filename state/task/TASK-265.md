---
id: TASK-265
kind: task
title: "R-VERDICT: verdict author authority on both paths and plan completion; oracle test; refresh projection"
status: cancelled
revision: 6
createdAt: 2026-12-14T16:49:31.110Z
updatedAt: 2026-12-14T17:05:47.238Z
acceptance:
  - text: "the analysis verdict gate checks the verdict author's role: a per-requirement verdict written by a role other than the acceptance seat (the tester preset) is refused on BOTH confirming paths (task close and direct requirement confirmation) with a named refusal code, and a tester-authored verdict for the same run is accepted"
    done: false
  - text: "plan completion requires the architect verdict to be authored by the architect role: a verdict from another role is refused with a named code; an architect verdict with current fingerprints is accepted"
    done: false
  - text: "`tests/e2/oracle.test.mjs:39-46` no longer reads implementation text — rewritten to assert behaviour or an owner-exported constant with the same coverage, and passes; `node --test tests/e2/oracle.test.mjs` exit 0"
    done: false
  - text: "state/views projection refreshed so it no longer shows the old six quarantined checks (quarantine count 0); repack changed plugins; check-file-size and check-portability exit 0; affected suites green; quote commands with exit codes; report SHORT: ≤18 lines"
    done: false
boardId: task-mxniccp0-0bdqha
nonScope: ["no change to what a verdict means or to the independence rule; no second store", "no docs edits (ARCHITECTURE sentence handled by DOCS after this)", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-VERDICT]
role: BACKEND
scope: [plugins/analysis/, plugins/test-cases/, plugins/orchestrator/, tests/e2/oracle.test.mjs]
---

Implement R-VERDICT (the ARCHITECT delta verdict finding): the per-requirement verdict must be authored by the acceptance seat (tester role) — reject a verdict from another role on both confirming paths (task close and direct requirement confirmation) with a named code, accept the tester verdict for the same run; the plan-completion verdict must be authored by the architect role — reject another role's verdict with a named code, accept the architect verdict with current fingerprints. Add probes/tests for both rejections and acceptances. Also rewrite `tests/e2/oracle.test.mjs:39-46` from implementation-text reading to behaviour/owner constant, and regenerate `state/views/` so the projection shows zero quarantined checks. Repack changed plugins, keep the ceiling, quote commands and exit codes. Short report.
