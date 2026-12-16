---
id: TASK-325
kind: task
title: "Acceptance cases: R-PLANEXEC, R-DOCTRUTH, R-INLINE"
status: cancelled
revision: 12
createdAt: 2026-12-15T14:18:13.607Z
updatedAt: 2026-12-15T15:04:58.412Z
acceptance:
  - text: "for each of R-PLANEXEC, R-DOCTRUTH, R-INLINE the TESTER owns an automated acceptance case in docs/cases/ (one case may cover several requirements; keep the primary reqId) with covered criteria ids that exist on the requirement, a real test file/command under the repo, a measured red (wrong product) and a measured green run on the current tree, and a tester verdict naming the requirement"
    done: false
  - text: "cases fail if the behaviour is wrong (name the defect each catches): R-PLANEXEC — spec/specProposal refused as unknown field and spec.confirm as unknown op, old record reads unchanged, no analysis-spec modules; R-DOCTRUTH — CT-PLAN/§7/TERMINOLOGY sentences present and check-documentation passes; R-INLINE — check-inline-docs in make verify with the frozen baseline and a new missing module failing"
    done: false
  - text: "report SHORT ≤25 lines: per requirement case id, red evidence, green evidence, verdict, and what could not be measured; lint-case-surfaces exit 0; never touch :3080 or :3081; no product edits; no commit"
    done: false
boardId: task-mxosdcvr-ucvxa0
chore: true
choreReason: "Acceptance cases and measured runs for three finished requirements (spec removal, docs truth, inline-doc gate)."
nonScope: ["no product code edits", "no panel edits", "no stop/restart of :3080, :3081 or :3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-PLANEXEC, R-DOCTRUTH, R-INLINE]
role: TESTER
scope: [docs/cases/, tests/cases/]
---

Write and measure acceptance cases for R-PLANEXEC, R-DOCTRUTH, R-INLINE (TESTER is the single acceptance seat): derive expected results from the requirements, write automated case drivers in the repo, measure a wrong-product red and a green on the current build, record runs and tester verdicts, leave anything unmeasurable explicitly unverified. Short report.
