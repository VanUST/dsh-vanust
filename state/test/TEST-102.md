---
id: TEST-102
kind: test
title: "R-H10 AC-1: блокер ядра останавливает уже активный зависимый пункт, независимый остаётся активным"
status: verified
revision: 5
createdAt: 2026-12-23T10:42:26.483Z
updatedAt: 2026-12-23T10:48:43.921Z
authorRole: tester
caseId: r-h10-ac-1-bloker-yadra-ostanavlivaet-uzhe-aktivnyy-zavisimy
command: "node docs/cases/h24-h10-gaps/r10.mjs"
evidenceRefs: [my0088ut-v79ne-1:red:fail, my008fzy-y52vo-1:green:fail, my00fao5-irpd4-1:green:pass]
frozenHash: c914d55884e30736f3288055d5ea7dd0b9062e7119ba5a49c56aab0beedf34c6
reqId: R-H10
testPath: docs/cases/h24-h10-gaps/r10.mjs
---

R-H10 AC-1: При блокере останавливаются только зависимые пункты. Проверяется через taskboard service: task-core blocked, task-dependent (dependsOn task-core) не active, task-independent active.
