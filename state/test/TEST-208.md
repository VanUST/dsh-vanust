---
id: TEST-208
kind: test
title: "B-1: доска закрывает задачу по объявленным правилам — четыре гейта и портируемость"
status: verified
revision: 8
createdAt: 2026-12-04T16:44:20.072Z
updatedAt: 2026-12-05T19:31:33.354Z
authorRole: tester
caseId: b-1-doska-zakryvaet-zadachu-po-obyavlennym-pravilam-chetyre
command: "node docs/cases/drivers/t-live-board-gates.mjs"
evidenceRefs: [mx97rhp6-9chqw-1:red:fail, mx97rn1c-u5mya-1:green:pass, mx980hh8-i5joc-1:red:fail, mx980kk2-7ej18-1:green:pass, mxat68qe-9k3qw-1:green:pass]
frozenHash: 16880804ea79e74aab4f1c640b22d2449395831500893bd940b029220d343bf2
reqId: REQ-016
testPath: docs/cases/drivers/t-live-board-gates.mjs
---

B-1 (REQ-016): доска закрывает задачу по объявленным правилам — task_update применяет объявленный changeClass, класс при закрытии считается по изменениям самой задачи, гейт критериев засчитывает criterionId или coveredCriterionIds, shellResolution всегда требует совпадающий пресет, а владелец зоны разрешает запись своим инструментом и accept-task передаёт резолюцию.
