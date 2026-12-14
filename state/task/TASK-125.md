---
id: TASK-125
kind: task
title: "Acceptance case: one acceptance seat and the prompt-layer gates"
status: done
revision: 6
createdAt: 2026-12-14T08:54:53.150Z
updatedAt: 2026-12-14T09:17:11.730Z
acceptance:
  - text: "case_record returns caseId for an automated acceptance case linked to TASK-121 (board id task-mxn1408y-snjvd2) with failsWhen, trigger, oracle, realism, testPath, runCommand and surfaceFiles"
    done: false
  - text: "a measured red exists: the driver fails in a `git archive HEAD` copy (exit non-zero) and the run is recorded with mode red against that copy"
    done: false
  - text: "a measured green exists: the driver passes on the workspace tree and the run is recorded"
    done: false
  - text: "the return names caseId, the green runId and the criterion ids the case covers"
    done: false
boardId: task-mxn1e6gw-uhv1th
nonScope: ["no product edit, no profile or profile-adjacent edit", "do not invent criteria beyond the requirement's AC ids", "no restart"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-SEAT, R-CLOSE, R-DOC]
role: TESTER
scope: [tests/, docs/cases/]
---

Write, record and measure ONE automated acceptance case for the prompt-layer change of 2026-12-14, so the tasks traced to R-SEAT and R-CLOSE can close with a measured run instead of a text claim. The behaviour: the tree offers exactly one acceptance seat (no `preset-critic`; the role spelling `CRITIC` resolves to the tester preset), the playbooks gate accepts that tree (exit 0), and the backend seat is not granted `case_record`/`case_update`. The driver is a test file you own under tests/ that invokes the kit's own gates as a user would. The wrong product is `git archive HEAD` in /tmp (already at /tmp/verify-head if still present, otherwise make a fresh one): there the playbooks gate exits 1, so the driver must fail. Record the red and then the green, link the case to the implementing task's board id `task-mxn1408y-snjvd2`, and return the case id and run ids.
