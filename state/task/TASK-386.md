---
id: TASK-386
kind: task
title: "Proof pack: wrong-product reds + fresh greens for relinked verified cases"
status: cancelled
revision: 6
createdAt: 2026-12-16T09:32:36.284Z
updatedAt: 2026-12-16T09:42:17.276Z
acceptance:
  - text: "for every verified acceptance case that was relinked in the last batch (the 28 from the relink report), record a WRONG-PRODUCT red run: the library requires redFirst.source = wrong-product (FR6, acceptance.mjs:214-243); a negative-control red is refused. Produce the red by running the case's driver against a wrong product where the claimed behaviour is absent or broken — an older commit clone/worktree (e.g. the repo HEAD 0d7efad or an older commit that predates the feature) or a disposable copy"
    done: false
  - text: "after the wrong-product red for a case, run its green on the current tree and record it so the case is verified with redFirst wrong-product and lastVerified fresh under the linked implementing task; cases whose surfaceFiles drifted after the last runs (R-ANSWER trebovanie-iz-dokumenta, R-CHAIN zagolovok, R-DRAW the-diagrams — surface plugins/analysis or scripts changed) must be re-run after the final edits so hashes match; do NOT edit any file under a case surface after its final green (no drive"
    done: false
  - text: "keep the case requirement text, runCommand and checks unchanged; drivers may be given a wrong-product mode only if no wrong product can make them fail behaviorally (report which and why); do not weaken checks; never touch :3080/:3081/:3082; no kit-update; no commit; no product code edits"
    done: false
  - text: "report SHORT ≤40 lines table: caseId | reqId | linkedTaskId | red runId (wrong-product) | green runId | status; cases where a wrong product could not be produced named with what was tried; final counts (verified/stale/unverified/superseded), case_list(stale) result, lint-case-surfaces exit 0, check-file-size exit 0; quote commands and exit codes"
    done: false
boardId: task-mxpxm5ra-dv7m20
chore: true
choreReason: "Proof pack final prerequisite: the analysis rule refused the proof because the relinked cases carry negative-control reds (NOT_WRONG_PRODUCT_RED; FR6 requires a wrong-product red) and three cases drifted after scripts/plugins edits; the acceptance seat must re-record wrong-product reds and fresh greens before proofRuns can be accepted."
nonScope: ["no product code edits", "no change to case requirement text / runCommand / checks", "no restart/stop :3080/:3081/:3082, no kit-update, no commit"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-SCOPEBUDGET]
role: TESTER
scope: ["case library: wrong-product red + fresh green runs for relinked verified cases (docs/cases via library; /tmp wrong products)"]
---

Proof pack final prerequisite: for the relinked verified acceptance cases record WRONG-PRODUCT red runs (negative-control reds are refused by FR6) against an older commit/disposable broken copy, then fresh green runs on the current tree after any last edits, with linkedTaskId unchanged and surfaces current; report the red/green table, any impossible red, and library counts. Short report.
