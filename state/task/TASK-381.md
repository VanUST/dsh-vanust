---
id: TASK-381
kind: task
title: "Proof pack: re-run all stale verified acceptance cases on the current tree"
status: cancelled
revision: 9
createdAt: 2026-12-16T09:01:05.699Z
updatedAt: 2026-12-16T09:19:37.447Z
acceptance:
  - text: "case_drift reports all 40 cases stale now (surface component dirs changed since lastVerified); re-run every stale automated verified acceptance case on the current tree with its recorded exact run command (use the case library run tool so the run is recorded under this tester session and the case returns to verified; do not rewrite the case requirements/commands/checks)"
    done: false
  - text: "for each case report: id, runId (new), exit code, pass/fail; cases whose green passes are verified again; a case that fails is named with its exit code and output excerpt (do not weaken or edit the case — report the defect)"
    done: false
  - text: "after the re-runs `case_drift` reports no stale case (or names exactly the ones whose surface is still unsettled); `node scripts/lint-case-surfaces.mjs` exit 0; NEVER touch/stop :3080/:3081/:3082; no kit-update; no commit; no product edits; SHORT report ≤25 lines with counts (verified / failing) and any failure details"
    done: false
boardId: task-mxpwhi46-l173v9
chore: true
choreReason: "Proof pack prerequisite: after this week's changes every verified acceptance case is stale (case_drift reports 40 stale because their component surface dirs changed); re-running them on the current tree restores verified evidence so the record can accept proofRuns."
nonScope: ["no product code edits", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-SCOPEBUDGET]
role: TESTER
scope: ["the five stale acceptance drivers (tests/ and plugins/*/test files) + case library runs for them"]
---

Proof pack prerequisite: re-run all stale automated verified acceptance cases on the current tree via the case library run tool so each gets a fresh green run recorded under the tester seat (runId quoted per case). Report counts verified/failing and any genuine failure; do not edit case definitions or product code. Short report.
