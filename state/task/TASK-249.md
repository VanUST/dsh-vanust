---
id: TASK-249
kind: task
title: "R-CLOSE: per-requirement verdict gate on both confirming paths and completion staleness/architect verdict"
status: cancelled
revision: 8
createdAt: 2026-12-14T15:36:49.569Z
updatedAt: 2026-12-16T09:50:29.670Z
acceptance:
  - text: "a per-requirement verdict exists on the observation record next to its exact run (`case_verify` next to the run), naming the analysis record, requirement, task, case and run; role and session are stamped by the harness; one case may cover several requirements; a neighbour's verdict does not count; a verdict does not replace the measurement; an objection on a live criterion returns the requirement to work"
    done: false
  - text: "the analysis record checks the verdict on BOTH confirming paths (task close and direct requirement confirmation) — without a verdict naming the requirement the confirmation is refused with a named code; the direct path cannot bypass it; quote the refusal codes from probes"
    done: false
  - text: "completion refuses while a registered document is stale, computed by the core calculation (not the stored projection), and requires the architect plan-completion verdict stored with the fingerprint of plan and registry; the refusal shows the path, reason and fix"
    done: false
  - text: "probes for: close without verdict refused; direct confirmation without verdict refused; verdict naming a neighbour requirement refused; stale registered document blocks completion; fresh registry passes; affected suites and check-file-size/check-portability exit 0; quote commands with exit codes; report SHORT: ≤20 lines"
    done: false
boardId: task-mxnfqme6-nd2mt9
nonScope: ["no change to the case library's author/run independence rule; no second evidence store", "no docs edits (docs role handles ARCHITECTURE)", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-CLOSE]
role: BACKEND
scope: [plugins/test-cases/, plugins/analysis/, plugins/taskboard/, plugins/project-state/]
---

Implement the R-CLOSE gaps the ARCHITECT completion verdict named (PLAN.md:169-171, decision ARCH-CLOSE-1): (1) the per-requirement verdict is recorded on the existing observation record next to its exact run (`case_verify`), naming analysis record, requirement, task, case and run, stamped by the harness, one case may cover several requirements, a neighbour's verdict does not count, a verdict never replaces the measurement, an objection on a live criterion returns the requirement to work; the analysis record enforces the verdict on BOTH confirming paths — task close and direct requirement confirmation — so the direct path cannot bypass it; (2) completion re-checks the documentation registry staleness through the core calculation (not the stored projection) and requires the architect's plan-completion verdict stored in the analysis record with the fingerprint of the plan and registry version checked; refusal shows path, reason and fix. Add probes/tests for both refusals and the pass cases, keep the file ceiling, repack changed plugins, quote commands and exit codes. Short report.
