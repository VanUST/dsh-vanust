---
id: TEST-013
kind: test
title: "Compact task_update, close by run reference, no case_run in the root"
status: verified
revision: 9
createdAt: 2026-12-14T14:51:44.073Z
updatedAt: 2026-12-16T09:38:35.209Z
authorRole: tester
caseId: compact-task-update-close-by-run-reference-no-case-run-in-th
command: "node --test plugins/taskboard/test/update-compact-close-ref.test.mjs"
evidenceRefs: [mxne6byh-pumfs-1:red:fail, mxne6j7f-e7h1s-1:green:pass, mxpwicqv-0awbf-1:green:pass, mxpxdv0p-vpvt9-1:red:fail, mxpxgj12-xjbuu-1:green:pass, mxpxouxi-o07ld-1:red:fail, mxpxu4fo-v3kk7-1:green:pass]
frozenHash: 092701c5b9bd55ea00414a2a782b552ea3452fb73095f60c6cf8aeae85ba1e4c
reqId: R-CLOSE
testPath: plugins/taskboard/test/update-compact-close-ref.test.mjs
---

task_update answers with the compact row, task_close accepts case-library run references and keeps its refusal text, and the root orchestrator allow row grants no case_run (R-CLOSE; the same proof also guards R-PROSE AC-1: one refusal sentence from tool and board).
