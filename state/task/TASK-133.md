---
id: TASK-133
kind: task
title: "Acceptance case: task_wait wakes on any board change (R-WAIT)"
status: review
revision: 4
createdAt: 2026-12-14T09:15:48.268Z
updatedAt: 2026-12-14T09:18:44.656Z
acceptance:
  - text: "case_record returns a caseId for an automated acceptance case linked to TASK-131's board id task-mxn215sa-tm896c, with failsWhen, trigger, oracle, realism, testPath, runCommand and surfaceFiles"
    done: false
  - text: "a measured wrong-product red exists on a copy of the previous version (the new behaviour absent there makes the driver fail), recorded as a red run against that copy"
    done: false
  - text: "a measured green exists on the workspace tree and is recorded"
    done: false
  - text: "the return names caseId, the green runId and the criterion ids the case covers (AC-1, AC-2)"
    done: false
boardId: task-mxn250dp-99opxz
nonScope: ["no product edit, no profile edit", "no restart", "no criteria invented beyond AC-1 and AC-2"]
owner:
  kind: agent
  label: TESTER
  sessionId: 551d980f-76ed-4812-bc45-e09e1e8aadd7
preset: tester
reqIds: [R-WAIT]
role: TESTER
scope: [tests/, docs/cases/]
sessions:
  - sessionId: 551d980f-76ed-4812-bc45-e09e1e8aadd7
    label: TESTER
    role: TESTER
    status: sleeping
    createdAt: 2026-12-14T08:49:18.763Z
---

Write, record and measure ONE automated acceptance case for the task_wait fix (R-WAIT): the wait wakes on ANY task change on the board and names the changed task; a finished named task still returns its result and evidence; a timeout returns the state and does not stop the child. Link the case to the implementing task's board id `task-mxn215sa-tm896c` and return caseId, run ids and covered criteria. The wrong product is a clone of HEAD (the fix is uncommitted): there a neighbour finishing does not wake the wait, so the driver must fail.
