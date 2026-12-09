---
id: TEST-191
kind: test
title: "Инвариантная миграция требует зелёного кейса и тех же критериев"
status: verified
revision: 4
createdAt: 2026-12-03T20:18:14.689Z
updatedAt: 2026-12-09T11:10:13.777Z
authorRole: tester
caseId: invariantnaya-migratsiya-trebuet-zelenogo-keysa-i-tekh-zhe-k
command: "node docs/cases/drivers/t-live-b19.mjs"
evidenceRefs: [mx7zyr9r-9lck3-1:red:fail, mx7zysw6-9uane-1:green:pass, mxg110l0-74cdf-1:green:pass]
frozenHash: 898a035652fc68136ea8cad959b43bd0c521d4ff94a2a56d76a2e2bc441c50be
reqId: W-2
testPath: docs/cases/drivers/t-live-b19.mjs
---

B19 AC-1: класс invariant допускается только при измеренно зелёном кейсе затронутого требования; на пустой библиотеке — invariant_unproven; изменённые критерии — invariant_criteria_changed.
