---
id: TEST-083
kind: test
title: "H14: пресет reviewer удалён, ревью делает архитектор"
status: verified
revision: 4
createdAt: 2026-12-22T12:24:38.485Z
updatedAt: 2026-12-22T12:26:47.554Z
authorRole: tester
caseId: h14-preset-reviewer-udalen-revyu-delaet-arkhitektor
command: "node docs/cases/h14-reviewer-removed/review.mjs"
evidenceRefs: [mxyogv8r-hofbd-1:red:fail, mxyoh90m-i1b57-1:green:pass]
frozenHash: f9efa6fa15c086cee673cdf0d74912ce55fd8f4e0699728bcd9f600202a8950a
reqId: R-H56
testPath: docs/cases/h14-reviewer-removed/review.mjs
---

R-H56: пресет ревьюера удалён; в профиле и списке пресетов нет reviewer, роль REVIEWER отклоняется с понятной причиной; одиночное и пакетное ревью выполняет архитектор (preset architect), delegate_review адресует задачу ARCHITECT; план, архитектура, термины, документация и тесты оркестратора говорят о ревью архитектором.
