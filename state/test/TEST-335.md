---
id: TEST-335
kind: test
title: "R-H61: архитектор получает терминал, все 14 пресетов работают через PTC, живой :3080 не перезапускается"
status: verified
revision: 3
createdAt: 2026-12-23T10:29:20.521Z
updatedAt: 2026-12-23T10:29:45.059Z
authorRole: tester
caseId: r-h61-arkhitektor-poluchaet-terminal-vse-14-presetov-rabotay
command: "node docs/cases/h23-r61/check.mjs"
evidenceRefs: [mxzzqsw4-4slz4-1:red:fail, mxzzqvwz-6ddar-1:green:pass]
frozenHash: 2ccfffa86dcb1af8f5cd950f62ac78c28cba67d6bb291cfd4d0c73f373d97b3f
reqId: R-H61
testPath: docs/cases/h23-r61/check.mjs
---

R-H61 AC-1: пресет архитектора содержит инструмент терминала и его системная инструкция не запрещает выполнять команды. AC-2: все пресеты, включая standard, по умолчанию работают в режиме PTC; каждый скоуп получает один исполнитель. AC-3: откат возвращает прежний выбор исполнителя и убирает терминал у архитектора; живой :3080 без отдельной задачи DEVOPS не перезапускается.
