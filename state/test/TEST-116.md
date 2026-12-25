---
id: TEST-116
kind: test
title: "R-H46/R-H47: дочерний оркестратор уровня 1, специалисты уровня 2, корневой архитектор и новый режим"
status: verified
revision: 8
createdAt: 2026-12-23T15:56:40.083Z
updatedAt: 2026-12-24T10:36:30.629Z
authorRole: tester
caseId: r-h46-r-h47-docherniy-orkestrator-urovnya-1-spetsialisty-uro
command: "H12_CASE_REQ=R-H46 node docs/cases/h30-h12/check.mjs"
evidenceRefs: [my0bfh6i-6yazj-1:red:fail, my0bfita-fbh0y-1:green:pass, my1dt352-mz6f4-1:green:pass, my1ffam0-f8fvj-1:red:fail, my1fffgd-m72yz-1:green:pass]
frozenHash: beb5cb646e16f8d82e0a15cf8195d913de0c19c9265215c36a6f4d7558691ce4
reqId: R-H46
testPath: docs/cases/h30-h12/check.mjs
---

R-H46/R-H47: на уровне 1 дочерний оркестратор получает delegate_task/task_wait/delegate_review, специалист и посторонний — нет; архитектор (0) запускает только назначенного оркестратора (1), оркестратор — только специалистов (2), глубина 3 отклоняется; общий чат корня; школьный оркестратор не говорит с человеком и не запускает архитектора/оркестратора; новый режим по умолчанию architect для новых чатов, откат на orchestrator.
