---
id: TEST-054
kind: test
title: "Отчёт анализа сессий записывает длительность работы и честно сравнивает её с базой 1.4"
status: verified
revision: 5
createdAt: 2026-12-16T10:59:50.203Z
updatedAt: 2026-12-16T11:26:36.149Z
authorRole: tester
caseId: otchet-analiza-sessiy-zapisyvaet-dlitelnost-raboty-i-chestno
command: "node scripts/session/check-batching-baseline.mjs"
evidenceRefs: [mxq0qu6o-6nmhy-1:red:fail, mxq0r023-zxzz8-1:green:pass, mxq1p19h-g2i2e-1:green:pass]
frozenHash: 22095b4423413e553318013a0f36e04efc56d8d84edf21049f070035e34ee24e
reqId: R-DURATION
testPath: scripts/session/check-batching-baseline.mjs
---

Отчёт анализа сессий записывает длительность работы (поля времени начала/конца или длительность) и выводит её в отчёте наравне с вызовами инструментов и долей контекста; повторный замер 3.3 показывает длительность корректно и сравнивает её с базой 1.4 или честно говорит, что сравнить нельзя и почему. Критерии R-DURATION AC-1 и AC-2.
