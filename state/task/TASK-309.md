---
id: TASK-309
kind: task
title: "Acceptance cases batch 1: R-PLAN, R-INTAKE, R-CHAIN, R-BRIEFCTX, R-LIFECYCLE, R-VERDICT"
status: cancelled
revision: 12
createdAt: 2026-12-15T13:08:09.283Z
updatedAt: 2026-12-15T13:25:40.111Z
acceptance:
  - text: "for each of R-PLAN, R-INTAKE, R-CHAIN, R-BRIEFCTX, R-LIFECYCLE, R-VERDICT the TESTER owns an automated acceptance case in docs/cases/ (one case may cover several requirements; keep primary reqId) with: covered criteria ids that the requirement actually declares, a real test file/driver under a repo path, the exact run command, a measured red (negative control or the old behaviour) and a measured green run on the current build; `case_run`/`case_verify` store the runs and a tester verdict naming t"
    done: false
  - text: "cases state the expected result from the requirement text, never from the implementation; they fail if the behaviour is wrong (name the defect each catches); the commands exit 0 and the quoted output shows the measurement"
    done: false
  - text: "a requirement is left unverified (not proven) where a criterion cannot yet be measured (e.g. R-INTAKE AC-2 no document identity in persisted entities — measure or say why not); report SHORT: ≤25 lines: per requirement case id, red evidence, green evidence, verdict; what is left unmeasured and why"
    done: false
boardId: task-mxopvlme-nqllwo
chore: true
choreReason: "Acceptance cases and measured runs for the requirements built in this batch; TESTER owns case authorship and measurement."
nonScope: ["no product code edits", "no panel edits", "no restart :3080, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-CHAIN]
role: TESTER
scope: [docs/cases/, tests/cases/]
---

Write and measure acceptance cases for R-PLAN, R-INTAKE, R-CHAIN, R-BRIEFCTX, R-LIFECYCLE, R-VERDICT (the TESTER is the single acceptance seat): derive expected results from the requirements, write automated case drivers in the repo, measure a wrong-product red (negative control) and the green on the current build, record runs and tester verdicts in the case library, leave any unmeasurable criterion explicitly unverified. Short report.
